import logging
import json
import re
import random
from typing import List, Dict, Any, Set, Optional, Tuple

from utils.gemini_utils import generate_content_with_fallback, parse_json_response

logger = logging.getLogger(__name__)

# Configuration
DEFAULT_LIMIT = 4
MIN_QUESTION_LENGTH = 10
MAX_QUESTION_LENGTH = 500


def safe_json_load(data, default=None):
    """Safely load JSON data"""
    if data is None:
        return default or {}
    if isinstance(data, (dict, list)):
        return data
    if isinstance(data, str):
        try:
            return json.loads(data)
        except:
            return default or {}
    return default or {}


# ── Bigram-based gibberish detector ─────────────────────────────────────────
# Real English words have predictable adjacent-letter pairs.  Keyboard mash
# like "wertyuexcvbn fghjkdfbn" does not.  We score every word by the
# fraction of its bigrams that appear in common English bigrams; if the
# majority of words score below 0.3 the whole input is gibberish.

_COMMON_BIGRAMS = {
    'th','he','in','er','an','re','on','at','en','nd',
    'ti','es','or','te','of','ed','is','it','al','ar',
    'st','to','nt','ng','se','ha','as','ou','io','le',
    've','co','me','de','hi','ri','ro','ic','ne','ea',
    'ra','ce','li','ch','ll','be','ma','si','om','ur',
    'ca','el','ta','la','ns','ge','ec','ol','il',
    'no','pe','nc','ot','op','un','am','ig','us',
    'pl','tr','sp','bl','cl','fl','gr','pr','sc','sk',
    'sl','sm','sn','sw','qu','cr','dr','fr','gl','sh',
}
_GIBBERISH_THRESHOLD = 0.3


def _bigram_score(word: str) -> float:
    """Return 0-1: fraction of the word's bigrams that are common English pairs."""
    w = word.lower()
    if len(w) < 2:
        return 1.0  # single chars – don't penalise
    bigrams = [w[i:i + 2] for i in range(len(w) - 1)]
    return sum(1 for b in bigrams if b in _COMMON_BIGRAMS) / len(bigrams)


def _looks_like_gibberish(question: str) -> bool:
    """
    True when the majority of meaningful words (≥3 chars, alpha-only) are
    gibberish.  Skips single-char / numeric tokens.
    """
    words = re.findall(r'[a-zA-Z]+', question)
    scored = [(w, _bigram_score(w)) for w in words if len(w) >= 3]
    if not scored:
        return False  # nothing to judge – let other checks handle it
    bad = sum(1 for _, s in scored if s < _GIBBERISH_THRESHOLD)
    return bad > len(scored) / 2


def is_junk_question(question: str) -> bool:
    if not question or not isinstance(question, str):
        return True
    q = question.strip().lower()
    if len(q) < 3:
        return True
    junk_patterns = [
        r'^(hi|hello|hey|hii+|helo+)[\s!?.]*$',
        r'^good\s+(morning|afternoon|evening|night)[\s!?.]*$',
        r'^(what|how)[\'s\s]+(is\s+)?(the\s+)?(weather|time|date|today|temperature)',
        r'(weather|temperature)\s+(today|now|currently)',
        r'^(ok|okay|yes|no|yep|nope|sure|fine|thanks|thank\s+you)[\s!?.]*$',
        r'^(test|testing|asdf|qwerty|123+|aaa+|zzz+)[\s!?.]*$',
        r'^(show\s+me\s+something|anything|whatever|idk|i\s+don\'?t\s+know)[\s!?.]*$',
    ]
    for pattern in junk_patterns:
        if re.search(pattern, q):
            logger.info(f"[JUNK DETECTION] Matched pattern '{pattern}': {question}")
            return True
    if re.match(r'^[\W_]+$', q):
        return True
    # Generic nonsense / keyboard-mash detector (catches anything the
    # hardcoded patterns above miss, e.g. "wertyuexcvbn fghjkdfbn")
    if _looks_like_gibberish(question):
        logger.info(f"[JUNK DETECTION] Bigram gibberish detector triggered: {question}")
        return True
    return False


# ── Numeric-string detector (handles '36,278.00', '1,234', '0.5' etc.) ──────
_NUMERIC_STR_RE = re.compile(r'^-?\d{1,3}(,\d{3})*(\.\d+)?$')

def _is_numeric_string(value: str) -> bool:
    """Return True for strings like '36,278.00' that are really numbers."""
    return bool(_NUMERIC_STR_RE.match(value.strip()))


def _flatten_dict(d: dict, prefix: str = "", max_depth: int = 2) -> dict:
    """
    Flatten a nested dict up to max_depth levels using dot-notation keys.
    Keys are stripped of whitespace at every level.
    e.g. {'invoice': {'status': 'Canceled'}} → {'invoice.status': 'Canceled'}
    """
    out = {}
    for raw_key, value in d.items():
        key = raw_key.strip()                          # strip spaces from key
        full_key = f"{prefix}.{key}" if prefix else key
        if isinstance(value, dict) and max_depth > 0:
            out.update(_flatten_dict(value, full_key, max_depth - 1))
        else:
            out[full_key] = value
    return out


def extract_schema_analysis(metadata: dict, db_type: str) -> Dict[str, Any]:
    """
    Extract comprehensive schema analysis for generating questions.
    • Analyses ALL tables/collections (no early break).
    • Flattens nested dicts so MongoDB sub-documents are visible.
    • Strips whitespace from every key name.
    • Detects numeric strings like '36,278.00'.
    • Collects 2-3 raw (flattened) sample rows per table for the prompt.
    """
    analysis = {
        'tables': [],
        'numeric_columns': [],
        'categorical_columns': {},   # {column: [values]}  — sets until final conversion
        'text_columns': [],
        'sample_values': {},
        'has_data': False,
        'raw_samples': {}            # NEW: {table_name: [flat_row, ...]} for prompt
    }

    # Expanded categorical keyword set — covers abbreviations like 'stat', 'typ'
    categorical_keywords = [
        'status', 'stat',
        'type', 'typ',
        'category', 'categor',
        'state',
        'payment', 'pay',
        'method',
        'pipeline',
        'stage',
        'phase',
        'priority', 'prio',
        'level',
        'currency', 'crcy', 'curr',
        'source',
        'kind',
        'mode',
        'class',
    ]

    try:
        for table_name, fields in metadata.items():
            if not fields or not isinstance(fields, list) or len(fields) == 0:
                continue

            clean_table = table_name.strip()
            analysis['tables'].append(clean_table)
            analysis['has_data'] = True

            # Keep up to 3 flattened samples for the prompt
            raw_sample_rows = []

            samples_to_check = fields[:min(5, len(fields))]

            for sample in samples_to_check:
                if not isinstance(sample, dict):
                    continue

                # Flatten nested dicts (2 levels deep) and strip keys
                flat = _flatten_dict(sample, max_depth=2)

                # Store a clean copy for raw_samples (max 3 per table)
                if len(raw_sample_rows) < 3:
                    # Remove _id / internal fields for readability
                    clean_row = {
                        k: v for k, v in flat.items()
                        if not k.startswith('_') and k.split('.')[-1].lower() not in ('id', 'pk', 'sk')
                    }
                    raw_sample_rows.append(clean_row)

                for col_name, col_value in flat.items():
                    # Skip system / internal fields
                    leaf = col_name.split('.')[-1].lower()
                    if col_name.startswith('_') or leaf in ('id', 'pk', 'sk'):
                        continue

                    # ── Numeric: int / float ──
                    if isinstance(col_value, (int, float)):
                        if col_name not in analysis['numeric_columns']:
                            analysis['numeric_columns'].append(col_name)
                            analysis['sample_values'][col_name] = col_value

                    elif isinstance(col_value, str):
                        stripped_val = col_value.strip()
                        if not stripped_val:
                            continue

                        # ── Numeric string ('36,278.00') ──
                        if _is_numeric_string(stripped_val):
                            if col_name not in analysis['numeric_columns']:
                                analysis['numeric_columns'].append(col_name)
                                # Store the cleaned numeric value for context
                                try:
                                    analysis['sample_values'][col_name] = float(stripped_val.replace(',', ''))
                                except ValueError:
                                    analysis['sample_values'][col_name] = stripped_val
                            continue   # don't also add as text/categorical

                        # ── Categorical: leaf key matches known patterns ──
                        is_categorical = any(pattern in leaf for pattern in categorical_keywords)

                        if is_categorical:
                            if col_name not in analysis['categorical_columns']:
                                analysis['categorical_columns'][col_name] = set()
                            analysis['categorical_columns'][col_name].add(stripped_val)
                        else:
                            if col_name not in analysis['text_columns']:
                                analysis['text_columns'].append(col_name)

            # Store raw samples for this table
            if raw_sample_rows:
                analysis['raw_samples'][clean_table] = raw_sample_rows

        # Convert categorical sets → lists ONCE after all tables
        for col in analysis['categorical_columns']:
            if isinstance(analysis['categorical_columns'][col], set):
                analysis['categorical_columns'][col] = list(analysis['categorical_columns'][col])

    except Exception as e:
        logger.error(f"[SCHEMA ANALYSIS] Error: {e}")

    return analysis


# ─────────────────────────────────────────────────────────────────────────────
# Keyword-match scorer — used by _pick_best_db and as tiebreaker
# ─────────────────────────────────────────────────────────────────────────────
def score_metadata_against_question(question: str, metadata: dict) -> int:
    """
    Count how many question keywords appear in the table/collection names
    and top-level column names across the whole metadata dict.
    Used as a fallback when RAG scores are all equal.
    """
    if not question or not metadata:
        return 0

    # Tokenise question into meaningful words (≥ 3 chars, no punctuation)
    q_tokens = set(re.sub(r'[^a-z0-9\s]', '', question.lower()).split())
    q_tokens = {t for t in q_tokens if len(t) >= 3}
    if not q_tokens:
        return 0

    score = 0
    for table_name, fields in metadata.items():
        # Score against table/collection name tokens
        tbl_tokens = set(re.sub(r'[^a-z0-9\s]', '', table_name.lower().replace('_', ' ')).split())
        score += len(q_tokens & tbl_tokens)

        # Score against column names in first sample
        if isinstance(fields, list) and fields and isinstance(fields[0], dict):
            flat = _flatten_dict(fields[0], max_depth=2)
            for col_name in flat:
                col_tokens = set(re.sub(r'[^a-z0-9\s]', '', col_name.lower().replace('_', ' ').replace('.', ' ')).split())
                score += len(q_tokens & col_tokens)

            # Also score against actual string VALUES in first sample (catches 'insurance', 'Direct', etc.)
            for col_value in flat.values():
                if isinstance(col_value, str) and col_value.strip():
                    val_tokens = set(re.sub(r'[^a-z0-9\s]', '', col_value.lower().replace('_', ' ')).split())
                    val_tokens = {t for t in val_tokens if len(t) >= 3}
                    score += len(q_tokens & val_tokens)

    return score


def _build_sample_block(analysis: Dict, max_tables: int = 3) -> str:
    """
    Build a readable SAMPLE DATA block from raw_samples for inclusion in the prompt.
    Shows the AI exactly what real rows look like so it can't hallucinate.
    """
    block = ""
    shown = 0
    for table_name, rows in analysis.get('raw_samples', {}).items():
        if shown >= max_tables:
            break
        block += f"\n--- Sample rows from '{table_name}' ---\n"
        for i, row in enumerate(rows[:2]):   # max 2 rows per table
            # Truncate long values
            display = {k: (str(v)[:60] if isinstance(v, str) else v) for k, v in row.items()}
            block += f"  Row {i+1}: {json.dumps(display, default=str)}\n"
        shown += 1
    return block


def create_dashboard_specific_prompt(db_name: str, db_type: str, schema_analysis: Dict, limit: int, previous_questions: List[str] = None) -> str:
    """
    Prompt for DASHBOARD questions.
    Includes actual sample data rows so AI stays grounded to real columns/values.
    """
    tables = schema_analysis['tables']
    numeric_cols = schema_analysis['numeric_columns']
    categorical_cols = schema_analysis['categorical_columns']

    if not tables or not schema_analysis['has_data']:
        return None

    table_name = tables[0]

    variation_hint = random.randint(1, 9999)
    prompt = f"""[Variation #{variation_hint}] Generate {limit} professional DASHBOARD ANALYTICS and KPI questions for {db_name} ({db_type} database).

DATABASE SCHEMA:
"""
    if len(tables) == 1:
        prompt += f"Table/Collection: {table_name}\n"
    else:
        prompt += f"Tables/Collections: {', '.join(tables)}\n"
        prompt += f"Primary table: {table_name}\n"

    if numeric_cols:
        prompt += f"\nNumeric Columns (for aggregations): {', '.join(numeric_cols[:10])}\n"

    if categorical_cols:
        prompt += f"\nCategorical Columns (for grouping):\n"
        for col, values in list(categorical_cols.items())[:6]:
            values_str = ', '.join([f"'{v}'" for v in values[:4]])
            prompt += f"  • {col}: {values_str}\n"

    # ── ACTUAL SAMPLE DATA — prevents hallucination ──
    sample_block = _build_sample_block(schema_analysis)
    if sample_block:
        prompt += f"\nACTUAL SAMPLE DATA (use ONLY columns and values visible here):{sample_block}\n"

    if previous_questions:
        prompt += f"\nIMPORTANT: DO NOT repeat any of these previously generated questions:\n"
        for i, q in enumerate(previous_questions):
            prompt += f"  - \"{q}\"\n"

    prompt += f"""
TASK: Generate EXACTLY {limit} dashboard visualization questions.

PROFESSIONAL DASHBOARD TERMINOLOGY:
Use realistic Business Intelligence (BI) and AI-analytics language:
✓ Performance Dashboard & KPIs (Key Performance Indicators)
✓ Data Insights & Data Visualization
✓ Strategic Metrics & Operational Trends
✓ Executive Overview & Summary
✓ Benchmarking & Comparative Analysis
✓ Distribution & Proportional Insights

DASHBOARD QUESTION REQUIREMENTS:
✓ Must suggest a VISUALIZATION type (bar chart, pie chart, grouped bar, line chart, scorecard, area chart etc.)
✓ Use "Premium BI" phrasing (e.g., "Build a Performance Dashboard for...", "Show Strategic Insights on...", "Benchmark the total...")
✓ Must use ONLY columns that appear in the schema and sample data above
✓ Must use ONLY values that actually appear in the sample data
{ "✓ Must be DIFFERENT from the previous questions listed above" if previous_questions else "" }

GOOD PATTERNS (Strategic thinking):
"""
    if numeric_cols and categorical_cols:
        fn = numeric_cols[0]
        fc = list(categorical_cols.keys())[0]
        prompt += f'  "Generate a Performance Dashboard showing total {fn} broken down by {fc}"\n'
        if len(categorical_cols) > 1:
            sc = list(categorical_cols.keys())[1]
            prompt += f'  "Build a KPI board for {fn} by {fc} with Strategic Data Insights for {sc}"\n'
    elif numeric_cols:
        prompt += f'  "Create an Executive Overview for {numeric_cols[0]} trends and operational distribution"\n'

    prompt += f"""
BAD PATTERNS — DO NOT DO THESE:
✗ Simple phrasing like "Create a bar chart for X" (Add professional context!)
✗ Inventing column names not shown above
✗ Using date calculations ("last 7 days", "this month")

CRITICAL: You MUST only reference columns and values from the schema and sample data above.
          Make the questions feel like they belong on a premium Business Intelligence dashboard.
          DO NOT return objects or dictionaries. Include the visualization type directly in the question string.

OUTPUT: Return EXACTLY {limit} questions as a FLAT JSON array of strings.
["Performance Dashboard for Item 1 (Visualized as a Bar Chart)", "Strategic Insights on Item 2"]
No markdown. No explanations. Just the JSON array of strings.

Generate {limit} premium dashboard questions now:"""

    return prompt


def create_talksight_specific_prompt(db_name: str, db_type: str, schema_analysis: Dict, limit: int, previous_questions: List[str] = None) -> str:
    """
    Prompt for TALKSIGHT questions.
    Includes actual sample data rows so AI stays grounded.
    """
    tables = schema_analysis['tables']
    numeric_cols = schema_analysis['numeric_columns']
    categorical_cols = schema_analysis['categorical_columns']

    if not tables or not schema_analysis['has_data']:
        return None

    table_name = tables[0]

    variation_hint = random.randint(1, 9999)
    prompt = f"""[Variation #{variation_hint}] Generate {limit} TALKSIGHT data query questions for {db_name} ({db_type} database).

DATABASE SCHEMA:
Table/Collection: {table_name}
"""
    if numeric_cols:
        prompt += f"Numeric Columns: {', '.join(numeric_cols[:8])}\n"
    if categorical_cols:
        prompt += f"Categorical Columns:\n"
        for col, values in list(categorical_cols.items())[:4]:
            values_str = ', '.join([f"'{v}'" for v in values[:3]])
            prompt += f"  • {col}: {values_str}\n"

    # ── ACTUAL SAMPLE DATA ──
    sample_block = _build_sample_block(schema_analysis)
    if sample_block:
        prompt += f"\nACTUAL SAMPLE DATA (use ONLY columns and values visible here):{sample_block}\n"

    if previous_questions:
        prompt += f"\nIMPORTANT: DO NOT repeat any of these previously generated questions:\n"
        for i, q in enumerate(previous_questions):
            prompt += f"  - \"{q}\"\n"

    prompt += f"""
TASK: Generate EXACTLY {limit} professional data investigation questions.

PROFESSIONAL INVESTIGATIVE LANGUAGE:
Use realistic data exploration phrasing:
✓ Summarize total...
✓ Drill down into...
✓ Find the top performing...
✓ What are the key findings for...
✓ Identify the distribution of...
✓ Compare the average...

TALKSIGHT QUESTION REQUIREMENTS:
✓ Direct, investigative questions about the data
✓ Must use ONLY actual columns from the schema and sample data above
✓ Must use ONLY values that appear in the sample data
✓ Both simple and complex aggregations are fine
{ "✓ Must be DIFFERENT from the previous questions listed above" if previous_questions else "" }

GOOD PATTERNS:
"""
    if numeric_cols and categorical_cols:
        fn = numeric_cols[0]
        fc = list(categorical_cols.keys())[0]
        prompt += f'  "Summarize the total {fn} for each {fc}"\n'
        if len(categorical_cols) > 1:
            sc = list(categorical_cols.keys())[1]
            prompt += f'  "Drill down into {fn} trends by {fc} and identify the top {sc}"\n'
    elif numeric_cols:
        prompt += f'  "What is the average {numeric_cols[0]} and its overall distribution"\n'

    prompt += f"""
BAD PATTERNS — DO NOT DO THESE:
✗ Inventing column names not shown above
✗ Using date calculations ("last 7 days", "this month")

CRITICAL: You MUST only reference columns and values from the schema and sample data above.
          If a concept is not in the data, do NOT mention it.
          DO NOT return objects or dictionaries.

OUTPUT: Return EXACTLY {limit} questions as a FLAT JSON array of strings.
["Summarize the data for Item 1", "Drill down for Item 2"]
No markdown. No explanations. Just the JSON array of strings.

Generate {limit} premium TalkSight questions now:"""

    return prompt


def validate_question_lenient(question: str, schema_analysis: Dict, is_dashboard: bool = False) -> Tuple[bool, str]:
    """
    Lenient validation.
    • is_dashboard=True skips the "complex grouping" rejection.
    • Missing '?' is auto-appended, never rejected.
    """
    if not question or not isinstance(question, str):
        return False, "empty"

    q = question.strip()
    q_lower = q.lower()

    # Auto-append '?' if missing
    if not q.endswith('?'):
        q = q + '?'
        q_lower = q.lower()

    if len(q) < MIN_QUESTION_LENGTH or len(q) > MAX_QUESTION_LENGTH:
        return False, "length"

    # Date calculations — always rejected
    date_patterns = ['last 7 days', 'last month', 'last week', 'past week',
                     'this month', 'this week', 'previous month', 'recent days']
    if any(p in q_lower for p in date_patterns):
        return False, "date calculation"

    # Complex grouping — only for talksight
    if not is_dashboard:
        if re.search(r'(grouped?\s+by|by)\s+\w+\s+and\s+\w+', q_lower):
            return False, "complex grouping"

    # Must reference at least one real schema element
    all_terms = (
        schema_analysis['numeric_columns']
        + list(schema_analysis['categorical_columns'].keys())
        + schema_analysis['tables']
    )
    # Also accept partial matches on the leaf part of dotted names
    all_leaf_terms = [t.split('.')[-1] for t in all_terms]
    combined_terms = all_terms + all_leaf_terms

    has_reference = any(
        term.lower().replace('_', ' ') in q_lower.replace('_', ' ')
        for term in combined_terms if len(term.strip()) > 2
    )

    if not has_reference:
        return False, "no schema reference"

    return True, ""



def _classify_failure_mode(failed_question: str, error_context: str) -> str:
    """
    Classify why the question failed so the prompt can be tailored.
    Returns: 'gibberish' | 'out_of_domain' | 'partial_match'
    """
    if _looks_like_gibberish(failed_question):
        return 'gibberish'

    irrelevant_markers = [
        'not relevant', 'out of domain', 'out of scope', 'not related',
        'no relevant', 'cannot answer', 'outside the scope',
        'please ask relevant', 'unrelated',
    ]
    err_lower = error_context.lower()
    q_lower = failed_question.lower()
    if any(m in err_lower for m in irrelevant_markers):
        return 'out_of_domain'

    data_concepts = [
        'total', 'sum', 'average', 'avg', 'count', 'max', 'min', 'list',
        'show', 'get', 'find', 'how many', 'what is', 'which', 'top',
        'distribution', 'breakdown', 'compare', 'trend',
    ]
    if not any(c in q_lower for c in data_concepts):
        return 'out_of_domain'

    return 'partial_match'


def _extract_intent_keywords(failed_question: str) -> List[str]:
    """
    Pull meaningful words from the failed question that hint at what the
    user was looking for (excluding stopwords and punctuation).
    """
    stopwords = {
        'what', 'is', 'are', 'the', 'a', 'an', 'for', 'of', 'by', 'in',
        'to', 'and', 'or', 'how', 'many', 'show', 'me', 'get', 'list',
        'give', 'find', 'all', 'with', 'from', 'on', 'at', 'do', 'have',
        'has', 'about', 'which', 'was', 'were', 'there', 'tell', 'can',
        'please', 'any', 'some', 'my', 'our', 'that', 'this', 'those',
        'these', 'not',
    }
    words = re.findall(r'[a-zA-Z]+', failed_question.lower())
    return [w for w in words if w not in stopwords and len(w) >= 3]


def create_error_recovery_prompt(
    db_name: str,
    db_type: str,
    schema_analysis: Dict,
    failed_question: str,
    error_context: str,
    limit: int,
    is_dashboard: bool,
) -> str:
    """
    Build a smart prompt for generating ALTERNATIVE questions after a failure.

    Three failure modes handled distinctly:
      1. GIBBERISH  - random characters / keyboard mash -> schema-based suggestions.
      2. OUT-OF-DOMAIN - question unrelated to the database -> schema-based suggestions.
      3. PARTIAL_MATCH - right domain but wrong value/filter -> topically-close
         suggestions (e.g. claims for India -> claims for other countries).
    """
    tables = schema_analysis['tables']
    numeric_cols = schema_analysis['numeric_columns']
    categorical_cols = schema_analysis['categorical_columns']
    text_cols = schema_analysis.get('text_columns', [])

    if not tables or not schema_analysis['has_data']:
        return ""

    failure_mode = _classify_failure_mode(failed_question, error_context)
    intent_keywords = _extract_intent_keywords(failed_question)
    
    is_dashboard = (is_dashboard == True)
    question_type = "professional DASHBOARD ANALYTICS and KPI" if is_dashboard else "TALKSIGHT data investigation"
    
    chart_note = (
        "Each question should suggest a visualization type (bar chart, pie chart, line chart, KPI scorecard, etc.).\n"
        "Use professional phrasing like 'Performance Dashboard for...', 'Data Insights on...', or 'Strategic Overview of...'.\n"
        if is_dashboard else ""
    )

    # ── Schema block (always included) ──────────────────────────────────────
    schema_block = ""
    if len(tables) == 1:
        schema_block += "Table/Collection: " + tables[0] + "\n"
    else:
        schema_block += "Tables/Collections: " + ", ".join(tables) + "\n"

    if numeric_cols:
        schema_block += "Numeric Columns: " + ", ".join(numeric_cols[:12]) + "\n"

    if categorical_cols:
        schema_block += "Categorical Columns:\n"
        for col, values in list(categorical_cols.items())[:8]:
            values_str = ", ".join(["'" + str(v) + "'" for v in values[:6]])
            schema_block += "  \u2022 " + col + ": " + values_str + "\n"

    if text_cols:
        schema_block += "Text/Label Columns: " + ", ".join(text_cols[:6]) + "\n"

    sample_block = _build_sample_block(schema_analysis)
    if sample_block:
        schema_block += "\nSAMPLE DATA (use ONLY values visible here):" + sample_block + "\n"

    # ── Mode-specific section ────────────────────────────────────────────────
    if failure_mode == 'gibberish':
        mode_instruction = (
            "The user typed random/gibberish characters. They clearly typed something by mistake.\n\n"
            "YOUR JOB: Ignore the gibberish entirely and generate " + str(limit) + " useful " + question_type + " questions\n"
            "based purely on what IS in the database schema above. Cover the most interesting and\n"
            "commonly-asked things a user might want to know about this data."
        )
        intent_hint = ""

    elif failure_mode == 'out_of_domain':
        mode_instruction = (
            "The user asked about something completely unrelated to this database.\n\n"
            "YOUR JOB: Redirect them to what IS possible. Generate " + str(limit) + " useful " + question_type + " questions\n"
            "based purely on what IS in the database schema above. Make the questions feel natural and helpful."
        )
        intent_hint = ""

    else:  # partial_match
        matched_cols = []
        for kw in intent_keywords:
            for col in numeric_cols + list(categorical_cols.keys()) + text_cols:
                if kw in col.lower().replace('_', ' ').replace('.', ' '):
                    if col not in matched_cols:
                        matched_cols.append(col)
                    break

        if matched_cols:
            intent_emphasis = (
                "The user was interested in '" + (intent_keywords[0] if intent_keywords else "the data") +
                "' - specifically columns like: " + ", ".join(matched_cols[:4])
            )
        else:
            intent_emphasis = (
                "The user was asking about: " + (", ".join(intent_keywords[:5]) if intent_keywords else "general data")
            )

        available_values_hint = ""
        for col, values in categorical_cols.items():
            available_values_hint += "  Available " + col + " values: " + ", ".join([str(v) for v in values[:8]]) + "\n"

        mode_instruction = (
            "The user's question was in the right domain but referenced a value or filter that doesn't exist in the database.\n\n"
            + intent_emphasis + "\n\n"
            "The question failed because the specific value/filter they used is not in the data.\n"
            "YOUR JOB: Generate " + str(limit) + " TOPICALLY-RELATED " + question_type + " questions that:\n"
            "  - Stay focused on the SAME concept the user was asking about\n"
            "    (e.g. if they asked 'claims for India', ask about claims for other countries, total claims, avg claims)\n"
            "  - Use ONLY values that actually exist in the schema above\n"
            "  - Cover different angles of the same topic (totals, averages, breakdowns by category)\n\n"
            "Available real filter values to use:\n" + available_values_hint
        )
        intent_hint = (
            "\nKEY: The user wanted to know about '" + " ".join(intent_keywords[:4]) +
            "'. Keep the alternative questions thematically close to this intent."
        )

    # ── Good example patterns (Strategic/Professional) ──────────────────────
    examples = ""
    if numeric_cols and categorical_cols:
        fn = numeric_cols[0]
        fc = list(categorical_cols.keys())[0]
        fc_vals = categorical_cols[fc]
        if is_dashboard:
            examples += f'  "Generate a Performance Dashboard showing total {fn} broken down by {fc}"\n'
            if len(categorical_cols) > 1:
                sc = list(categorical_cols.keys())[1]
                examples += f'  "Build a KPI board for {fn} by {fc} with Strategic Data Insights for {sc}"\n'
            if fc_vals:
                examples += f'  "Show an Executive Overview for {fn} where {fc} is \'{fc_vals[0]}\'"\n'
        else:
            examples += f'  "Summarize the total {fn} for each {fc}"\n'
            examples += f'  "What are the key {fn} findings and its overall average"\n'
            if fc_vals:
                examples += f'  "Drill down into {fn} where {fc} is \'{fc_vals[0]}\'"\n'
    elif numeric_cols:
        fn = numeric_cols[0]
        if is_dashboard:
            examples += f'  "Generate a Performance Dashboard for {fn} trends and distribution"\n'
        else:
            examples += f'  "Find the average {fn} and identify key anomalies"\n'
    elif tables:
        examples += f'  "Show a high-level summary of records from {tables[0]}"\n'

    parts = [
        'You are helping a user recover from a failed database query.',
        '',
        'FAILED QUESTION: "' + failed_question + '"',
        'FAILURE REASON: ' + error_context,
        '',
        'DATABASE: ' + db_name + ' (' + db_type + ')',
        '',
        'DATABASE SCHEMA:',
        schema_block,
        mode_instruction,
        intent_hint,
        '',
        'RULES:',
        ' \u2713 Generate EXACTLY ' + str(limit) + ' questions - no more, no less',
        ' \u2713 Use ONLY columns and values visible in the schema/sample data above',
        ' \u2713 Each question must be executable and return real results',
        ' ' + chart_note,
        ' \u2717 Do NOT invent column names or filter values',
        " \u2717 Do NOT use date ranges like 'last 7 days' or 'this month'",
        ' \u2717 Do NOT repeat the failed question',
        '',
        'GOOD PATTERNS TO USE:',
        examples,
        'OUTPUT: Return EXACTLY ' + str(limit) + ' questions as a JSON array. No markdown, no explanation.',
        '["Item 1", "Item 2", "Item 3"]',
        '',
        'Generate ' + str(limit) + ' alternative questions now:',
    ]
    prompt = "\n".join(parts)

    return prompt



# ============================================================================
# ROBUST JSON PARSER
# ============================================================================

def _robust_parse_question_list(text: str, context: str = "") -> Optional[List]:
    """
    Parse a JSON array of question strings from an AI response.

    Delegates to parse_json_response (which handles fences, objects, arrays,
    backticks, control chars) first, then falls back to line-extraction.

    Returns a list on success, or None if all strategies fail.
    """
    tag = f"[PARSE{' ' + context if context else ''}]"

    # ── Strategy 1: use the central parse_json_response utility ─────────────
    # It now handles: fences, objects, arrays, backtick column names,
    # control chars, trailing commas — so this covers ~99% of cases.
    try:
        result = parse_json_response(text)
        if isinstance(result, list):
            logger.debug(f"{tag} Strategy 1 (parse_json_response → list) succeeded — {len(result)} items")
            if result and isinstance(result[0], dict):
                extracted = []
                for item in result:
                    if "question" in item:
                        extracted.append(str(item["question"]))
                    elif item:
                        extracted.append(str(list(item.values())[0]))
                return extracted
            return result
        if isinstance(result, dict):
            for key in ("questions", "suggestions", "data", "results"):
                if isinstance(result.get(key), list):
                    logger.debug(f"{tag} Strategy 1 (parse_json_response → dict['{key}']) succeeded")
                    return result[key]
        logger.debug(f"{tag} Strategy 1 returned non-list type={type(result).__name__}, trying fallbacks")
    except Exception as e:
        logger.debug(f"{tag} Strategy 1 (parse_json_response) failed: {e}")

    # ── Strategy 2: line-by-line extraction ─────────────────────────────────
    # Last resort: pull quoted strings ending with '?' from each line.
    line_questions = []
    for line in text.splitlines():
        m = re.search(r'"([^"]+\?)"', line)
        if m:
            line_questions.append(m.group(1))
    if line_questions:
        logger.debug(f"{tag} Strategy 2 (line extraction) found {len(line_questions)} questions")
        return line_questions

    logger.error(f"{tag} All strategies failed. Text snippet: {text[:200]}")
    return None


# ============================================================================
# MAIN FUNCTIONS
# ============================================================================

def generate_proactive_suggestions_by_db(pk_ids: List[int], category: str, limit: int = DEFAULT_LIMIT) -> List[Dict]:
    """
    Generate high-quality questions for a list of databases.
    Delegates to generate_proactive_suggestions_one_db for each pk_id.
    Kept for backward-compatibility with any callers passing a list.
    """
    result = []
    for pk_id in pk_ids:
        item = generate_proactive_suggestions_one_db(pk_id, category, limit)
        if item:
            result.append(item)
    logger.info(f"[PROACTIVE-BATCH] === COMPLETE: {len(result)}/{len(pk_ids)} databases processed ===")
    return result


def generate_proactive_suggestions_one_db(pk_id: int, category: str, limit: int = DEFAULT_LIMIT) -> Dict:
    """
    Generate high-quality questions for a single database.
    This is the modern entry point used by controllers.

    Now fetches existing questions for the category and passes them to the AI
    to ensure we get fresh, diverse questions during regeneration.
    """
    is_dashboard = (category == "dashboard")
    try:
        from core.db import get_cxo_dev_connection
        logger.info(f"[PROACTIVE-SINGLE] === Processing pk_id={pk_id}, category={category}, limit={limit} ===")

        conn = get_cxo_dev_connection()
        cursor = conn.cursor()
        cursor.execute("""
            SELECT database_name, db_type, metadata, ai_suggestion_question 
            FROM register_users 
            WHERE id = %s
        """, (pk_id,))
        row = cursor.fetchone()
        cursor.close()
        conn.close()

        if not row:
            logger.warning(f"[PROACTIVE-SINGLE] No database found for pk_id={pk_id}")
            return {}

        db_name, db_type, metadata_raw, ai_suggestion_raw = row
        logger.info(f"[PROACTIVE-SINGLE] Database: {db_name} ({db_type})")

        metadata = safe_json_load(metadata_raw, {})
        if not metadata:
            logger.error(f"[PROACTIVE-SINGLE] Empty metadata for {db_name} (pk_id={pk_id})")
            return {}

        # Fetch existing questions to avoid duplicates
        existing_full_json = safe_json_load(ai_suggestion_raw, {})
        if "suggested_questions" in existing_full_json:
            existing_questions_data = existing_full_json["suggested_questions"].get(category, [])
        else:
            existing_questions_data = existing_full_json.get(category, [])
        
        previous_questions = [q.get("question") for q in existing_questions_data if isinstance(q, dict) and q.get("question")]
        if previous_questions:
            logger.info(f"[PROACTIVE-SINGLE] Found {len(previous_questions)} previous questions to avoid for {category}")

        schema_analysis = extract_schema_analysis(metadata, db_type)

        if not schema_analysis['has_data']:
            logger.error(f"[PROACTIVE-SINGLE] No usable data in schema for {db_name}")
            return {}

        if is_dashboard:
            prompt = create_dashboard_specific_prompt(db_name, db_type, schema_analysis, limit, previous_questions=previous_questions)
        else:
            prompt = create_talksight_specific_prompt(db_name, db_type, schema_analysis, limit, previous_questions=previous_questions)

        if not prompt:
            logger.error(f"[PROACTIVE-SINGLE] Could not create prompt for {db_name}")
            return {}

        logger.info(f"[PROACTIVE-SINGLE] Schema summary — tables={schema_analysis['tables']}, "
                    f"numeric_cols={schema_analysis['numeric_columns'][:8]}, "
                    f"cat_cols={list(schema_analysis['categorical_columns'].keys())[:6]}, "
                    f"raw_sample_tables={list(schema_analysis['raw_samples'].keys())}")
        logger.info(f"[PROACTIVE-SINGLE] Prompt length: {len(prompt)} chars")
        logger.debug(f"[PROACTIVE-SINGLE] Full prompt:\n{prompt}")

        # ── Call AI ──────────────────────────────────────────────────────────
        try:
            logger.info(f"[PROACTIVE-SINGLE] Calling AI for pk_id={pk_id}, category={category} ...")
            response = generate_content_with_fallback(prompt)
            response_text = response.text.strip()
            logger.info(f"[PROACTIVE-SINGLE] Raw AI response ({len(response_text)} chars): {response_text[:300]}")
        except Exception as e:
            logger.error(f"[PROACTIVE-SINGLE] AI call failed for pk_id={pk_id} ({db_name}): {e}", exc_info=True)
            return {}

        # ── Robust JSON parsing — handles backticks, fenced blocks, wrapped dicts ──
        questions = _robust_parse_question_list(response_text, context=f"pk_id={pk_id} category={category}")
        if questions is None:
            logger.error(f"[PROACTIVE-SINGLE] Could not parse AI response for {db_name}. "
                         f"Full response: {response_text}")
            return {}

        logger.info(f"[PROACTIVE-SINGLE] Parsed {len(questions)} raw questions from AI response")

        # ── Validate each question ────────────────────────────────────────────
        valid_questions = []
        rejected = []
        for idx, q in enumerate(questions):
            if not isinstance(q, str):
                logger.warning(f"[PROACTIVE-SINGLE] Q{idx+1} skipped — not a string: {type(q).__name__}")
                continue
            q_clean = q.strip()
            if not q_clean.endswith('?'):
                q_clean += '?'

            is_valid, reason = validate_question_lenient(q_clean, schema_analysis, is_dashboard=is_dashboard)
            if is_valid:
                valid_questions.append(q_clean)
                logger.info(f"[PROACTIVE-SINGLE]  ✓ Q{idx+1} VALID: {q_clean}")
            else:
                rejected.append((q_clean, reason))
                logger.warning(f"[PROACTIVE-SINGLE]  ✗ Q{idx+1} REJECTED ({reason}): {q_clean}")

        logger.info(f"[PROACTIVE-SINGLE] Validation result: {len(valid_questions)} valid, "
                    f"{len(rejected)} rejected out of {len(questions)} parsed")

        if not valid_questions:
            logger.error(f"[PROACTIVE-SINGLE] All questions rejected for {db_name} (pk_id={pk_id}). "
                         f"Rejections: {rejected}")
            return {}

        final_questions = valid_questions[:limit]
        logger.info(f"[PROACTIVE-SINGLE] ✓ SUCCESS for {db_name} (pk_id={pk_id}, category={category}): "
                    f"{len(final_questions)} questions → {final_questions}")

        # --- Update DB ai_suggestion_question column ---
        try:
            update_conn = get_cxo_dev_connection()
            update_cursor = update_conn.cursor()
            update_cursor.execute("SELECT ai_suggestion_question FROM register_users WHERE id = %s", (pk_id,))
            existing_row = update_cursor.fetchone()
            existing_raw_json = existing_row[0] if existing_row and existing_row[0] else {}
            
            existing_json = safe_json_load(existing_raw_json, {})
            
            # Preserve the wrapping "suggested_questions" if it exists, otherwise use plain dict
            has_wrapper = "suggested_questions" in existing_json
            if has_wrapper:
                inner_json = existing_json["suggested_questions"]
            else:
                inner_json = existing_json

            # Replace category with new questions
            inner_json[category] = [{"question": q} for q in final_questions]
            
            save_json = {"suggested_questions": inner_json} if has_wrapper else inner_json
            
            update_cursor.execute(
                "UPDATE register_users SET ai_suggestion_question = %s WHERE id = %s",
                (json.dumps(save_json), pk_id)
            )
            update_conn.commit()
            update_cursor.close()
            update_conn.close()
            logger.info(f"[PROACTIVE-SINGLE] Successfully saved suggested questions to DB for pk_id={pk_id}")
        except Exception as db_err:
            logger.error(f"[PROACTIVE-SINGLE] Failed to save to DB for pk_id={pk_id}: {db_err}")
        # -----------------------------------------------

        return {
            "db_connection_id": f"db_{pk_id}",
            "db_name": db_name,
            "db_type": db_type,
            category: [{"question": q} for q in final_questions]
        }

    except Exception as e:
        logger.error(f"[PROACTIVE-SINGLE] Critical failure for pk_id={pk_id}: {e}", exc_info=True)

    return {}


def generate_error_suggestions(question: str, error_context: str, metadata: dict,
                               db_type: str = "unknown", limit: int = 3,
                               is_dashboard: bool = False) -> List[str]:
    """
    Generate alternative questions when a query fails.
    """
    try:
        logger.info(f"[ERROR SUGGESTIONS] Question: '{question}', Error: '{error_context}'")

        if not metadata:
            logger.error("[ERROR SUGGESTIONS] Empty metadata")
            return []

        schema_analysis = extract_schema_analysis(metadata, db_type)

        if not schema_analysis['has_data']:
            logger.error("[ERROR SUGGESTIONS] No usable schema data")
            return []

        db_name = "database"

        # Use a dedicated error-recovery prompt so the AI knows what failed
        # and deliberately generates DIFFERENT, simpler questions.
        prompt = create_error_recovery_prompt(
            db_name, db_type, schema_analysis,
            failed_question=question,
            error_context=error_context,
            limit=limit,
            is_dashboard=is_dashboard,
        )

        if not prompt:
            return []

        # Use dedicated fallback utility
        try:
            logger.info(f"[ERROR-RECOVERY] Calling AI — failed_q='{question[:60]}', error='{error_context[:80]}'")
            response = generate_content_with_fallback(prompt)
            response_text = response.text.strip()
            logger.info(f"[ERROR-RECOVERY] Raw AI response ({len(response_text)} chars): {response_text[:300]}")

            suggestions = _robust_parse_question_list(response_text, context="error-recovery")
            if suggestions is None:
                logger.error(f"[ERROR-RECOVERY] Could not parse AI response. Full: {response_text}")
                return []
        except Exception as e:
            logger.error(f"[ERROR-RECOVERY] AI call failed: {e}", exc_info=True)
            return []

        valid_suggestions = []
        for idx, s in enumerate(suggestions):
            if isinstance(s, str):
                s_clean = s.strip()
                if not s_clean.endswith('?'):
                    s_clean = s_clean + '?'
                is_valid, reason = validate_question_lenient(s_clean, schema_analysis, is_dashboard=is_dashboard)
                if is_valid:
                    valid_suggestions.append(s_clean)
                    logger.info(f"[ERROR-RECOVERY]  ✓ S{idx+1} VALID: {s_clean}")
                else:
                    logger.warning(f"[ERROR-RECOVERY]  ✗ S{idx+1} REJECTED ({reason}): {s_clean}")

        logger.info(f"[ERROR SUGGESTIONS] Generated {len(valid_suggestions)} valid suggestions")
        return valid_suggestions[:limit]

    except Exception as e:
        logger.error(f"[ERROR SUGGESTIONS] Failed: {e}")
        return []


def generate_error_suggestions_by_db(pk_ids: List[int], category: str,
                                     question: str, error_context: str) -> List[Dict]:
    """
    Generate error suggestions per database (multi-pk batch).
    Delegates to generate_error_suggestions_one_db for each pk_id.
    Kept for backward-compatibility.
    """
    result = []
    for pk_id in pk_ids:
        item = generate_error_suggestions_one_db(pk_id, category, question, error_context)
        if item:
            result.append(item)
    return result


def generate_error_suggestions_one_db(pk_id: int, category: str,
                                      question: str, error_context: str,
                                      limit: int = 3) -> Dict:
    """
    Generate alternative questions when a query fails for a single database.
    This is the primary entry point used by talksight/dashboard error handlers.

    Returns a dict like:
      {
        "db_connection_id": "db_<pk_id>",
        "db_name": "...",
        "db_type": "...",
        "suggested_questions": {
            "<category>": [{"question": "..."}, ...]
        }
      }
    or an empty dict {} on failure.
    """
    is_dashboard = (category == "dashboard")

    try:
        from core.db import get_cxo_dev_connection
    except ImportError:
        logger.error("[ERROR-SINGLE] Cannot import get_cxo_dev_connection")
        return {}

    try:
        logger.info(f"[ERROR-SINGLE] pk_id={pk_id}, category={category}, question='{question[:60]}'")

        conn = get_cxo_dev_connection()
        cursor = conn.cursor()
        cursor.execute("""
            SELECT database_name, db_type, metadata
            FROM register_users
            WHERE id = %s
        """, (pk_id,))
        row = cursor.fetchone()
        cursor.close()
        conn.close()

        if not row:
            logger.warning(f"[ERROR-SINGLE] No database found for pk_id={pk_id}")
            return {}

        db_name, db_type, metadata_raw = row
        metadata = safe_json_load(metadata_raw, {})

        if not metadata:
            logger.error(f"[ERROR-SINGLE] Empty metadata for pk_id={pk_id}")
            return {}

        suggestions = generate_error_suggestions(
            question, error_context, metadata, db_type,
            limit=limit, is_dashboard=is_dashboard
        )

        if suggestions:
            logger.info(f"[ERROR-SINGLE] ✓ {len(suggestions)} suggestions for {db_name}")
            return {
                "db_connection_id": f"db_{pk_id}",
                "db_name": db_name,
                "db_type": db_type,
                category: [{"question": q} for q in suggestions]
            }
        else:
            logger.warning(f"[ERROR-SINGLE] No valid suggestions for {db_name}")

    except Exception as e:
        logger.error(f"[ERROR-SINGLE] Exception for pk_id={pk_id}: {e}", exc_info=True)

    return {}