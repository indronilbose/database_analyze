# Create a new file: utils/gemini_utils.py
import google.generativeai as genai
import logging
import re
import json
from typing import Any, List, Optional, Dict

logger = logging.getLogger(__name__)

# List of Gemini model variants for fallback (in order of preference)

GEMINI_MODELS = [     
    "gemini-2.5-flash-lite",         
    "gemini-2.5-flash",               
    "gemini-robotics-er-1.5-preview"
]

# Errors that warrant a fallback (e.g., rate limits, timeouts, model-specific issues)
FALLBACK_ERRORS = [
    "quota", "rate limit", "429", "resource has been exhausted", "exceeded your current quota",
    "deadline exceeded", "timeout", "timed out", "service unavailable", "unavailable",
    "internal error", "backend error", "502", "503", "504",
    "model not found", "user location is not supported"
]

def should_fallback(error: Exception) -> bool:
    """
    Determine if we should fallback to another model based on the error.
    """
    error_msg = str(error).lower()
    return any(marker in error_msg for marker in FALLBACK_ERRORS)

def get_concise_error_message(error: Exception) -> str:
    """
    Convert verbose API errors into concise, user-friendly messages.
    """
    error_msg = str(error).lower()
    
    if "quota" in error_msg or "exceeded your current quota" in error_msg:
        return "Server is busy. Please try again after some time."
    elif "rate limit" in error_msg or "429" in error_msg:
        return "Rate limit reached. Please wait a moment and try again."
    elif "timeout" in error_msg or "deadline exceeded" in error_msg or "timed out" in error_msg:
        return "Request timed out. Please try again."
    elif "unavailable" in error_msg or "503" in error_msg or "502" in error_msg:
        return "Service temporarily unavailable. Please try again."
    elif "not found" in error_msg or "404" in error_msg:
        return "Model not found. Please check configuration."
    elif "user location is not supported" in error_msg:
        return "Service not available in your location."
    else:
        return "An error occurred while processing your request."

def generate_content_with_fallback(
    prompt: str,
    image_parts: Optional[List[Any]] = None,
    generation_config: Optional[Dict] = None
) -> Any:
    """
    Generate content using Gemini with model fallback.
    Tries models sequentially until success or all fail.

    Args:
        prompt: The text prompt.
        image_parts: Optional list of image parts for multimodal.
        generation_config: Optional config for generation (e.g., temperature).

    Returns:
        The generation response.

    Raises:
        Exception: If all models fail.
    """
    content = [prompt]
    if image_parts:
        content += image_parts

    failures = []
    last_error = None
    
    for model_name in GEMINI_MODELS:
        try:
            model = genai.GenerativeModel(model_name)
            response = model.generate_content(
                content,
                generation_config=generation_config or {}
            )
            logger.info(f"✓ Successfully used model: {model_name}")
            return response
        except Exception as e:
            last_error = e
            concise_msg = get_concise_error_message(e)
            
            if not should_fallback(e):
                # Non-retryable error, propagate immediately with concise message
                logger.error(f"✗ {model_name}: {concise_msg}")
                raise Exception(concise_msg)
            
            failures.append(concise_msg)
            logger.warning(f"{model_name}: {concise_msg} - Trying next model...")

    # All models failed - return concise message
    final_error = get_concise_error_message(last_error) if last_error else "All AI models are currently unavailable."
    logger.error(f"✗ All models failed: {final_error}")
    raise Exception(final_error)

def _repair_malformed_json(json_str: str) -> str:
    """
    Experimental helper to repair common AI-generated JSON errors.
    """
    # 1. Replace double double-quotes with single (happens with over-escaping)
    repaired = json_str.replace('""', '"')
    
    # 2. Fix trailing commas in arrays/objects
    repaired = re.sub(r',\s*([\]}])', r'\1', repaired)
    
    return repaired.strip()

def _escape_control_chars_in_strings(json_str: str) -> str:
    """
    Fix raw (unescaped) control characters that appear inside JSON string values.
    AI models often emit literal newlines/tabs inside a JSON string instead of \\n/\\t,
    which makes json.loads raise 'Invalid control character'.
    Strategy: walk character-by-character; when inside a string value, escape any
    raw control character that is not already part of a valid JSON escape sequence.
    """
    result = []
    in_string = False
    escape_next = False
    CONTROL_MAP = {
        '\n': '\\n',
        '\r': '\\r',
        '\t': '\\t',
        '\b': '\\b',
        '\f': '\\f',
    }
    for ch in json_str:
        if escape_next:
            result.append(ch)
            escape_next = False
            continue
        if ch == '\\' and in_string:
            result.append(ch)
            escape_next = True
            continue
        if ch == '"':
            in_string = not in_string
            result.append(ch)
            continue
        if in_string and ch in CONTROL_MAP:
            result.append(CONTROL_MAP[ch])
            continue
        result.append(ch)
    return ''.join(result)


def parse_json_response(response_text: str) -> Any:
    """
    Parse JSON from an AI response text.

    Handles all common AI output patterns:
      • ```json ... ``` or ``` ... ``` fenced code blocks
      • Bare JSON object  { ... }
      • Bare JSON array   [ ... ]          ← was broken before (only looked for '{')
      • Backtick-quoted field names inside strings, e.g. `Amount USD`
      • Raw (unescaped) control characters inside string values
      • Trailing commas and double-quoted keys

    Returns the parsed Python object (dict or list).
    Raises ValueError if all strategies fail.
    """

    _SENTINEL = object()

    def _try(s: str) -> Any:
        """Attempt json.loads; return sentinel on failure."""
        try:
            return json.loads(s)
        except (json.JSONDecodeError, ValueError):
            return _SENTINEL

    def _try_all(s: str) -> Any:
        """Try raw → control-char-escaped → repaired → both combined."""
        for candidate in [
            s,
            _escape_control_chars_in_strings(s),
            _repair_malformed_json(s),
            _escape_control_chars_in_strings(_repair_malformed_json(s)),
        ]:
            result = _try(candidate)
            if result is not _SENTINEL:
                return result
        return _SENTINEL

    # ── Step 1: strip markdown fences ────────────────────────────────────────
    fenced = re.search(r'```(?:json)?\s*([\s\S]*?)```', response_text)
    if fenced:
        json_str = fenced.group(1).strip()
        result = _try_all(json_str)
        if result is not _SENTINEL:
            logger.debug("parse_json_response: parsed from fenced block")
            return result
        # Strip backticks inside strings (e.g. `Amount USD`) and retry
        result = _try_all(re.sub(r'`([^`]*)`', r'\1', json_str))
        if result is not _SENTINEL:
            logger.debug("parse_json_response: parsed from fenced block (backtick-stripped)")
            return result

    # ── Step 2: find the outermost JSON object { ... } ───────────────────────
    obj_start = response_text.find('{')
    obj_end   = response_text.rfind('}')
    if obj_start != -1 and obj_end != -1 and obj_end > obj_start:
        json_str = response_text[obj_start:obj_end + 1].strip()
        result = _try_all(json_str)
        if result is not _SENTINEL:
            logger.debug("parse_json_response: parsed as object")
            return result
        result = _try_all(re.sub(r'`([^`]*)`', r'\1', json_str))
        if result is not _SENTINEL:
            logger.debug("parse_json_response: parsed as object (backtick-stripped)")
            return result

    # ── Step 3: find the outermost JSON array [ ... ] ────────────────────────
    arr_start = response_text.find('[')
    arr_end   = response_text.rfind(']')
    if arr_start != -1 and arr_end != -1 and arr_end > arr_start:
        json_str = response_text[arr_start:arr_end + 1].strip()
        result = _try_all(json_str)
        if result is not _SENTINEL:
            logger.debug("parse_json_response: parsed as array")
            return result
        result = _try_all(re.sub(r'`([^`]*)`', r'\1', json_str))
        if result is not _SENTINEL:
            logger.debug("parse_json_response: parsed as array (backtick-stripped)")
            return result

    # ── Step 4: try the whole response text as-is ────────────────────────────
    result = _try_all(response_text.strip())
    if result is not _SENTINEL:
        logger.debug("parse_json_response: parsed from full response text")
        return result

    raise ValueError(
        f"Could not parse JSON from response. "
        f"Start: {response_text[:120]}..."
    )