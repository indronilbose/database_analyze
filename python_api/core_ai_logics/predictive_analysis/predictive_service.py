import json
import logging
import os
import re
from datetime import datetime
import pandas as pd
import google.generativeai as genai
import pymongo
import pymysql
import psycopg2
import psycopg2.extras
import pyodbc
from dotenv import load_dotenv
from utils.gemini_utils import generate_content_with_fallback, parse_json_response

load_dotenv()
genai.configure(api_key=os.getenv("GOOGLE_API_KEY_GENAI"))

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# User-facing messages — change once here, applies everywhere
# ---------------------------------------------------------------------------
MSG_IRRELEVANT  = "Please ask a relevant question based on the data."
MSG_NO_DATA     = "I found no matching records for this query. Try a broader question or a different time period."
MSG_SERVER_BUSY = "Server is busy, please try again after some time."
MSG_GREETING    = "Hello! Please ask a question related to the available data and I will analyse it for you."


def _is_server_busy_error(error_message):
    """Return True if the error is a transient AI / server-busy issue."""
    if not error_message:
        return False
    msg = str(error_message).lower()
    busy_markers = [
        "server is busy", "please try again after some time", "all models failed",
        "all ai models", "currently unavailable", "quota", "rate limit", "429",
        "resource has been exhausted", "exceeded your current quota",
        "service unavailable", "unavailable", "deadline exceeded", "timeout",
        "timed out", "internal error", "backend error", "502", "503", "504",
        "permission denied", "unauthorized", "forbidden", "403",
        "api key not valid", "api_key_invalid", "invalid api key",
        "google.generativeai", "gemini", "model not found",
    ]
    return any(marker in msg for marker in busy_markers)


# ---------------------------------------------------------------------------
# Question Validator
# ---------------------------------------------------------------------------

class QuestionValidator:
    """
    Validates whether the user's question is relevant to the available
    database schema BEFORE running any expensive DB queries.
    """

    # Questions scoring below this threshold are always rejected
    RELEVANCE_THRESHOLD = 0.20

    @staticmethod
    def _safe_col_label(col) -> str:
        """
        Convert a column descriptor to 'name (type)' safely.

        Handles multiple schema formats to avoid KeyError when keys are
        'name', 'field', 'col_name', etc. instead of the expected 'column_name'.
        """
        if not isinstance(col, dict):
            return str(col)

        col_name = (
            col.get("column_name")
            or col.get("name")
            or col.get("col_name")
            or col.get("field")
            or col.get("Field")
            or col.get("COLUMN_NAME")
            or next(iter(col.values()), "unknown")
        )
        col_type = (
            col.get("data_type")
            or col.get("type")
            or col.get("dtype")
            or col.get("DATA_TYPE")
            or col.get("dataType")
            or "unknown"
        )
        return f"{col_name} ({col_type})"

    @staticmethod
    def _infer_type(value) -> str:
        """Return a human-readable type label for a sample field value."""
        if isinstance(value, bool):
            return "boolean"
        if isinstance(value, int):
            return "integer"
        if isinstance(value, float):
            return "float"
        if isinstance(value, dict):
            return "object"
        if isinstance(value, list):
            return "array"
        if isinstance(value, str):
            if re.match(r'^\d{2}-\d{2}-\d{4}$', value):
                return "date (DD-MM-YYYY)"
            if re.match(r'^\d{4}-\d{2}-\d{2}', value):
                return "date (ISO)"
            return "string"
        return type(value).__name__

    def _flatten_doc_fields(self, doc: dict, prefix: str = "") -> list:
        """
        Recursively flatten a MongoDB document into (field_path, type) tuples.
        Skips internal Mongo fields like _id / $oid.
        """
        fields = []
        for k, v in doc.items():
            if k.startswith("$") or k == "_id":
                continue
            full_key = k if not prefix else f"{prefix}.{k}"
            if isinstance(v, dict):
                fields.extend(self._flatten_doc_fields(v, full_key))
            else:
                fields.append((full_key, self._infer_type(v)))
        return fields

    def _build_schema_summary(self, schema_info: dict, table_names: list) -> str:
        """
        Build a concise schema string for the validation prompt.

        Handles three metadata formats automatically:
          A) List of column-descriptor dicts  [{column_name: ..., data_type: ...}, ...]
          B) Plain type-map dict              {col_name: "string", ...}
          C) Raw MongoDB sample document      {field: actual_value, ...}  <- your format
        """
        summary = ""
        for table, cols in schema_info.items():
            if table not in table_names:
                continue

            if isinstance(cols, list) and len(cols) > 0:
                first = cols[0]
                if isinstance(first, dict):
                    has_schema_keys = any(
                        k in first for k in ("column_name", "name", "col_name", "field", "data_type", "type")
                    )
                    if has_schema_keys:
                        # Format A: list of column descriptors
                        cols_str = ", ".join(self._safe_col_label(c) for c in cols[:30])
                    else:
                        # Format C wrapped in a list — use first item as sample doc
                        fields = self._flatten_doc_fields(first)
                        cols_str = ", ".join(f"{n} ({t})" for n, t in fields[:40])
                else:
                    cols_str = ", ".join(str(c) for c in cols[:30])

            elif isinstance(cols, dict):
                values = list(cols.values())
                # Format B: all values are short type-name strings
                if values and all(isinstance(v, str) and len(v) < 30 for v in values[:5]):
                    cols_str = ", ".join(f"{k} ({v})" for k, v in list(cols.items())[:30])
                else:
                    # Format C: raw MongoDB sample document
                    fields = self._flatten_doc_fields(cols)
                    cols_str = ", ".join(f"{n} ({t})" for n, t in fields[:40])
            else:
                cols_str = str(cols)

            summary += f"- Collection: {table}\n  Fields: {cols_str}\n"
        return summary

    def validate(self, question: str, schema_info: dict, table_names: list) -> dict:
        """
        Ask the AI whether the question is answerable from the schema.

        Always returns a dict with at least:
            is_relevant (bool)

        May also contain:
            is_greeting      (bool)
            suggestion       (str)
            missing_concepts (list)
            relevance_score  (float)
            reason           (str)
            error / error_type — only on server_busy
        """
        try:
            schema_summary = self._build_schema_summary(schema_info, table_names)

            if not schema_summary:
                logger.warning("[VALIDATOR] No schema summary could be built — rejecting.")
                return {"is_relevant": False, "reason": "No schema available for validation."}

            prompt = f"""
You are a Data Relevancy Validator for a PREDICTIVE ANALYTICS system that uses HISTORICAL data.

USER QUESTION: "{question}"

AVAILABLE DATABASE SCHEMA:
{schema_summary}

CRITICAL UNDERSTANDING — PREDICTIVE QUESTIONS ARE VALID:
This system answers FUTURE and PREDICTIVE questions (forecasts, trends, predictions, risk analysis)
by analysing HISTORICAL records in the database. A question asking about the FUTURE is VALID
as long as the historical data contains the fields needed to model or trend the answer.

EXAMPLES OF VALID predictive questions for insurance/claims data:
- "How many claims will be processed next month?" → valid (uses ProcessedDate, Status history)
- "Which department will have the highest future claim cost?" → valid (uses Department Section, Claimed Amount)
- "Which policies are at risk of non-renewal?" → valid (uses Policy ID, Expiry Date, Claimed Amount)
- "What is the predicted claim volume for Q3?" → valid (uses date fields + claim counts)
- "Which provider has the highest claim approval rate?" → valid (uses Provider Name, Status, Approved Amount)

MARK is_relevant: true IF:
1. The question asks about trends, forecasts, predictions, or future values AND the schema has
   the historical fields needed to compute or estimate that answer.
2. The question directly references fields or concepts present in the schema.
3. The concept is a reasonable inference from the schema
   (e.g. "claims" maps to Claimed Amount / Status, "renewal risk" maps to Expiry Date + claims).

MARK is_relevant: false ONLY IF:
1. The question is about a topic with absolutely NO connection to any field in the schema
   (e.g. stock prices, celebrity news, weather, sports scores, "what is today's news").
2. The question is gibberish or random characters.
3. The question asks about a named entity or dataset that is clearly external
   (e.g. "what is the GDP of France", "who won the World Cup").
4. The question asks for general knowledge, news, facts, current events, internet searches, or anything not present in the historical database.

GREETINGS (hi, hello, hey, good morning):
- Mark is_relevant: true, is_greeting: true
- Suggest a relevant question the user could ask about this data.

relevance_score rules:
- 0.8–1.0: question directly maps to schema fields
- 0.5–0.8: question is a reasonable predictive inference from schema fields
- 0.2–0.5: question is loosely related but answerable with available data
- 0.0–0.2: question has no connection to the schema → is_relevant: false

Respond ONLY with a valid JSON object — no markdown, no extra text:
{{
    "is_relevant": <boolean>,
    "is_greeting": <boolean>,
    "relevance_score": <float 0.0–1.0>,
    "matched_fields": [<schema field names that relate to the question>],
    "missing_concepts": [<concepts asked for that are NOT in the schema>],
    "suggestion": "<one actionable sentence suggesting what the user could ask>",
    "reason": "<MANDATORY: one sentence explaining why the question is relevant or why it was rejected>"
}}
"""
            response = generate_content_with_fallback(prompt)
            raw_text = response.text.strip() if response else ""
            logger.debug(f"[VALIDATOR] Raw AI response: {raw_text}")
            
            result = parse_json_response(raw_text)

            if not result or not isinstance(result, dict):
                logger.warning(f"[VALIDATOR] AI returned non-dict or unparseable result: {type(result)}")
                return {
                    "is_relevant": False, 
                    "reason": "Validation response could not be parsed into structured format.",
                    "error_type": "parsing_error"
                }

            # Ensure reason is ALWAYS present
            if not result.get("reason"):
                if result.get("is_relevant"):
                    result["reason"] = "Question appears relevant to the available schema."
                else:
                    result["reason"] = "Question is not directly related to the available data fields."

            # Enforce score threshold even if AI marked is_relevant: true
            score = result.get("relevance_score")
            if isinstance(score, (int, float)) and score < self.RELEVANCE_THRESHOLD:
                if result.get("is_relevant"):
                    logger.info(f"[VALIDATOR] Overriding is_relevant to False due to low score: {score}")
                    result["is_relevant"] = False
                    result["reason"] = f"Relevance score {score:.2f} is below threshold {self.RELEVANCE_THRESHOLD}."

            logger.info(
                f"[VALIDATOR] relevant={result.get('is_relevant')}  "
                f"score={result.get('relevance_score')}  "
                f"reason={result.get('reason')}"
            )
            return result

        except Exception as e:
            logger.error(f"[VALIDATOR] Exception: {e}")
            if _is_server_busy_error(str(e)):
                return {"is_relevant": False, "error": MSG_SERVER_BUSY, "error_type": "server_busy"}
            return {"is_relevant": False, "reason": "Unexpected error during validation."}


# ---------------------------------------------------------------------------
# MongoDB helpers
# ---------------------------------------------------------------------------

def _clean_mongodb_keys(obj):
    """Recursively strip whitespace from keys in a dictionary or list of dictionaries."""
    if isinstance(obj, dict):
        new_dict = {}
        for k, v in obj.items():
            new_key = k.strip() if isinstance(k, str) else k
            new_dict[new_key] = _clean_mongodb_keys(v)
        return new_dict
    elif isinstance(obj, list):
        return [_clean_mongodb_keys(item) for item in obj]
    else:
        return obj


def _fix_ai_json_formatting(json_str):
    """Clean common AI-generated JSON formatting errors."""
    if not isinstance(json_str, str):
        return json_str
    cleaned = json_str.replace('""', '"')
    cleaned = re.sub(r',\s*([\]}])', r'\1', cleaned)
    return cleaned.strip()


def _convert_to_datetime_objects(obj, key=None):
    """
    Recursively convert ISO 8601 date strings to datetime objects.
    Also flattens {"$toDate": "iso_string"} to a real datetime.
    """
    if isinstance(obj, dict):
        if len(obj) == 1 and "$toDate" in obj and isinstance(obj["$toDate"], str):
            converted = _convert_to_datetime_objects(obj["$toDate"])
            if isinstance(converted, datetime):
                return converted
            return obj
        return {k: _convert_to_datetime_objects(v, k) for k, v in obj.items()}
    elif isinstance(obj, list):
        return [_convert_to_datetime_objects(item) for item in obj]
    elif isinstance(obj, str):
        if key == "dateString":  # never convert raw strings inside $dateFromString
            return obj
        iso_pattern = r'^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}|.*Z|)'
        if re.match(iso_pattern, obj):
            try:
                clean_str = obj.replace('Z', '+00:00') if obj.endswith('Z') else obj
                if "T" not in clean_str:
                    clean_str += "T00:00:00+00:00"
                return datetime.fromisoformat(clean_str)
            except Exception:
                try:
                    return datetime.strptime(obj.split('T')[0], '%Y-%m-%d')
                except Exception:
                    return obj
        elif re.match(r'^\d{4}-\d{2}-\d{2}$', obj):
            try:
                return datetime.fromisoformat(obj)
            except Exception:
                return obj
    return obj


# ---------------------------------------------------------------------------
# Query executor
# ---------------------------------------------------------------------------

def execute_local_query(db_type, credentials, query):
    """Execute a DB query and return a list of rows, or {"error": "..."} on failure."""
    try:
        if db_type == "mongodb":
            client = pymongo.MongoClient(credentials["mongo_url"])
            db = client[credentials["database_name"]]

            if isinstance(query, str):
                cleaned_query = _fix_ai_json_formatting(query)
                if cleaned_query.startswith("db."):
                    match = re.search(r'\((.*)\)', cleaned_query, re.DOTALL)
                    if match:
                        inner_part = match.group(1).strip()
                        try:
                            parsed_inner = json.loads(inner_part)
                            if isinstance(parsed_inner, list):
                                coll_match = re.match(r'db\.([^\.]+)', cleaned_query)
                                if coll_match:
                                    return list(db[coll_match.group(1)].aggregate(parsed_inner))
                        except Exception:
                            pass
                try:
                    query_obj = json.loads(cleaned_query)
                except Exception as json_err:
                    return {"error": f"Invalid MongoDB query JSON: {json_err}. Snippet: {cleaned_query[:100]}..."}
            else:
                query_obj = query

            if isinstance(query_obj, dict):
                query_obj  = _clean_mongodb_keys(query_obj)
                coll_name  = query_obj.get("collection")
                pipeline   = query_obj.get("pipeline")
                find_query = query_obj.get("find")
                limit      = query_obj.get("limit", 5000)

                if pipeline:
                    pipeline = _convert_to_datetime_objects(pipeline)
                if find_query:
                    find_query = _convert_to_datetime_objects(find_query)

                if coll_name:
                    if pipeline is not None:
                        return list(db[coll_name].aggregate(pipeline))
                    elif find_query is not None:
                        return list(db[coll_name].find(find_query).limit(limit))

            return {"error": "Invalid or ambiguous MongoDB query. Provide 'collection' and 'pipeline' or 'find'."}

        elif db_type == "postgresql":
            conn = psycopg2.connect(
                host=credentials["host"],
                database=credentials["database_name"],
                user=credentials["username"],
                password=credentials["password"],
                port=credentials.get("port", 5432)
            )
            cursor = conn.cursor(cursor_factory=psycopg2.extras.DictCursor)
            cursor.execute(query)
            rows = [dict(row) for row in cursor.fetchall()]
            conn.close()
            return rows

        elif db_type == "mysql":
            conn = pymysql.connect(
                host=credentials["host"],
                user=credentials["username"],
                password=credentials["password"],
                database=credentials["database_name"]
            )
            cursor = conn.cursor(pymysql.cursors.DictCursor)
            cursor.execute(query)
            rows = cursor.fetchall()
            conn.close()
            return rows

        elif db_type == "mssql":
            conn = pyodbc.connect(
                f"DRIVER={{ODBC Driver 17 for SQL Server}};"
                f"SERVER={credentials['host']};"
                f"DATABASE={credentials['database_name']};"
                f"UID={credentials['username']};"
                f"PWD={credentials['password']}"
            )
            cursor = conn.cursor()
            cursor.execute(query)
            columns = [column[0] for column in cursor.description]
            rows    = [dict(zip(columns, row)) for row in cursor.fetchall()]
            conn.close()
            return rows

        return {"error": f"Unsupported DB type: {db_type}"}

    except Exception as e:
        return {"error": str(e)}


# ---------------------------------------------------------------------------
# Main entry point
# ---------------------------------------------------------------------------

def get_predictive_analysis(db_type, metadata, tables, question, credentials, user_id, chat_id, currency=None):
    """
    Main entry point for predictive analysis.

    Steps
    -----
    1. Build schema context from metadata.
    2. Validate question relevance — reject irrelevant questions with a clear message.
    3. AI generates a DB retrieval query.
    4. Execute query; retry once on zero-result date-filter mismatch.
    5. AI analyses retrieved data and returns a markdown answer.
    """
    try:
        # ── Step 1: Build schema context ─────────────────────────────────────
        schemas_info = {table: metadata[table] for table in tables if table in metadata}

        # ── Step 2: Validate question relevance ──────────────────────────────
        logger.info(f"[VALIDATION] Checking question: '{question}'")
        validator  = QuestionValidator()
        validation = validator.validate(question, schemas_info, tables)

        # Server / API error during validation — surface it immediately
        if validation.get("error_type") == "server_busy":
            return {"status": False, "error": MSG_SERVER_BUSY, "error_type": "server_busy"}

        # Greeting — acknowledge and guide the user
        if validation.get("is_greeting"):
            suggestion   = validation.get("suggestion", "")
            greeting_msg = f"{MSG_GREETING} {suggestion}".strip() if suggestion else MSG_GREETING
            return {"status": True, "response_text": greeting_msg, "summary": greeting_msg}

        # Irrelevant question — return a clear, helpful message
        if not validation.get("is_relevant", True):
            suggestion       = validation.get("suggestion", "")
            missing_concepts = validation.get("missing_concepts", [])
            reason           = validation.get("reason", "")

            # Start with the AI-provided reason if possible, otherwise use boilerplate
            if reason:
                # Add [VALIDATION] prefix so controllers.py knows this is a specific reason to pass through
                user_msg = f"[VALIDATION] Rejected — {reason}"
            else:
                user_msg = MSG_IRRELEVANT

            if suggestion:
                user_msg += f" {suggestion}"
            elif missing_concepts:
                user_msg += f" These concepts are not available in the database: {', '.join(missing_concepts[:5])}."

            logger.info(f"[VALIDATION] Rejected — {reason}")
            return {"status": False, "error": user_msg, "error_type": "relevance_failed"}

        logger.info(f"[VALIDATION] Accepted — score={validation.get('relevance_score')}")

        # ── Step 3: Build retrieval prompt ───────────────────────────────────
        current_date = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

        def build_retrieval_prompt(attempt_note=""):
            today_iso = datetime.now().strftime("%Y-%m-%dT%H:%M:%S")
            return f"""
        You are a data retrieval expert. Generate a query to retrieve data for answering the user's PREDICTIVE or ANALYTICAL question.

        CURRENT DATE/TIME: {current_date}
        USER QUESTION: "{question}"
        DATABASE TYPE: {db_type}
        AVAILABLE SCHEMAS: {json.dumps(schemas_info, default=str)}
        {attempt_note}

        GOAL: Retrieve data for trend analysis, predictions, or complex comparisons.

        - JSON FORMATTING: The "query" value must be a valid JSON OBJECT (not a string).
          * NO JavaScript/Shell code (no "new Date()", no "ISODate()").
          * NO arithmetic expressions (no 24*60*60*1000). Use static numbers only.
          * NO double double-quotes. Use single double-quotes ("$field").

        - HISTORY: Retrieve at least 2-3 years of historical data where available.
        - RELAXED FILTERS: Do NOT add strict $match filters (e.g., "delayPercentage > 0.5") unless the user specifically asked for a threshold. 
          It is better to retrieve more data and let the analyzer step find the delays than to return 0 results due to a strict filter.

        - FIELD NAMES: Use EXACT field names from the schema (watch for typos in sample data).

        - MongoDB OPERATORS — CRITICAL: 
          * $cond: Must have EXACTLY 3 arguments in a list: [if-condition, then-value, else-value]. 
            Example: {{"$cond": [{{"$eq": ["$Status", "Done"]}}, 1, 0]}}
          * $dateFromString: ALWAYS specify "format" (e.g. "%d-%m-%Y") when parsing string dates.
          * $quarter: DO NOT use the `$quarter` operator in MongoDB. Group by month or year instead, or compute it mathematically if strictly grouped. `$quarter` is often unrecognized in older MongoDB versions.

        - DATE FIELDS — CRITICAL RULE (this is the most common source of 0-result bugs):
          Inspect the sample_values in the schema to determine the storage format BEFORE writing any filter.

          CASE A — Dates stored as DD-MM-YYYY strings (e.g. sample_value: "25-11-2023"):
            * NEVER filter with a raw ISO string or datetime in $match — MongoDB compares
              a Date object against a string and silently returns 0 results every time.
            * For $match date-range filtering you MUST use $expr + $dateFromString:
              {{
                "$match": {{
                  "$expr": {{
                    "$and": [
                      {{"$gte": [{{"$dateFromString": {{"dateString": "$FieldName", "format": "%d-%m-%Y"}}}},
                                {{"$toDate": "2023-01-01T00:00:00"}}]}},
                      {{"$lte": [{{"$dateFromString": {{"dateString": "$FieldName", "format": "%d-%m-%Y"}}}},
                                {{"$toDate": "{today_iso}"}}]}}
                    ]
                  }}
                }}
              }}
            * For $addFields/$group/$project use: {{"$dateFromString": {{"dateString": "$FieldName", "format": "%d-%m-%Y"}}}}
            * DO NOT use $toDate directly on a DD-MM-YYYY string — it will error.

          CASE B — Dates stored as ISO strings or native Date objects:
            * Direct $match comparison is fine: {{"CreationDate": {{"$gte": "2023-01-01T00:00:00"}}}}

        - MongoDB FORMAT: {{ "collection": "coll_name", "pipeline": [...] }}
        - LIMIT: Max 5000 rows.

        Return ONLY a JSON object with no markdown:
        {{
            "query": {{}},
            "reasoning": "brief explanation"
        }}
        """

        # ── Step 4: Generate and execute query (with one retry on zero results) ──
        response   = generate_content_with_fallback(build_retrieval_prompt())
        raw_text   = response.text.strip() if response else ""
        query_data = parse_json_response(raw_text)

        if not query_data or not isinstance(query_data, dict):
            logger.error(f"[AI RETRIEVAL] Failed to parse query JSON. Raw: {raw_text}")
            return {"status": False, "error": "Failed to parse retrieval query.", "error_type": "parsing_error"}

        query      = query_data.get("query")
        reasoning  = query_data.get("reasoning", "No reasoning provided")

        print(f"\n[AI RETRIEVAL] Reasoning: {reasoning}")
        print(f"[AI RETRIEVAL] Query: {query}\n")

        if not query:
            return {"status": False, "error": "Failed to generate retrieval query.", "error_type": "query_generation_error"}

        data_result = execute_local_query(db_type, credentials, query)

        if isinstance(data_result, dict) and "error" in data_result:
            print(f"[DB ERROR] {data_result['error']}")
            return {"status": False, "error": f"Query execution failed: {data_result['error']}", "error_type": "db_error"}

        data_count = len(data_result) if isinstance(data_result, list) else 0
        print(f"[DB SUCCESS] Retrieved {data_count} records.")

        # Retry on zero results — likely a date-filter type mismatch
        if data_count == 0:
            print("[RETRY] 0 records — possible date-filter type mismatch. Retrying with corrected guidance.")
            retry_note = (
                "IMPORTANT RETRY NOTE: Your previous query returned 0 results. This is likely due to:\n"
                "1. A strict $match filter (like delayPercentage > 0.5 or Status != 'Processed') that excluded all data.\n"
                "2. A date comparison mismatch (comparing a Date object against a string date).\n\n"
                "FIXES for this attempt:\n"
                "- REMOVE strict $match filters. Just group and project the data. The analyzer can filter in the next step.\n"
                "- Ensure string dates are parsed with $dateFromString and the CORRECT format (see sample data).\n"
                "- If in doubt, just retrieve all records from the collection without any $match stage."
            )
            response2   = generate_content_with_fallback(build_retrieval_prompt(attempt_note=retry_note))
            raw_text2   = response2.text.strip() if response2 else ""
            query_data2 = parse_json_response(raw_text2)

            if not query_data2 or not isinstance(query_data2, dict):
                logger.error(f"[RETRY] Failed to parse retry query JSON. Raw: {raw_text2}")
                return {"status": False, "error": "Failed to parse retry query.", "error_type": "parsing_error"}

            query2 = query_data2.get("query")
            print(f"[RETRY QUERY] {query2}\n")

            if query2:
                data_result2 = execute_local_query(db_type, credentials, query2)
                if isinstance(data_result2, list) and len(data_result2) > 0:
                    data_result = data_result2
                    data_count  = len(data_result)
                    print(f"[RETRY SUCCESS] Retrieved {data_count} records on second attempt.")
                elif isinstance(data_result2, dict) and "error" in data_result2:
                    print(f"[RETRY DB ERROR] {data_result2['error']}")
                else:
                    print("[RETRY] Still 0 records — returning no-data message.")
                    return {"status": False, "error": MSG_NO_DATA, "error_type": "no_data_found"}

        if data_count > 0:
            print(f"[DATA SAMPLE] {data_result[0]}\n")

        # ── Step 5: Final Predictive Analysis ────────────────────────────────
        analysis_prompt = f"""
        You are an expert Data Scientist. Analyze the following data to answer the user's question.
        
        USER QUESTION: "{question}"
        DATA (JSON): {json.dumps(data_result, default=str)}
        CURRENCY: {currency or "USD"}
        
        TASK:
        Provide a CONCISE and professionally formatted markdown answer.
        - **Direct Answer**: Start with a direct answer or prediction in bold.
        - **Key Insights**: Use bullet points for supporting findings.
        - **Formatting**: Use **bold** for important figures, dates, or names.
        - **Length**: Keep the entire response brief.
        
        Return ONLY the markdown answer text. Do NOT wrap it in JSON. Do NOT add any preamble.
        """

        final_response = generate_content_with_fallback(analysis_prompt)
        analysis_text  = final_response.text.strip()

        return {
            "status": True,
            "response_text": analysis_text,
            "summary": analysis_text,
        }

    except Exception as e:
        print(f"[SYSTEM ERROR] {str(e)}")
        if _is_server_busy_error(str(e)):
            return {"status": False, "error": MSG_SERVER_BUSY, "error_type": "server_busy"}
        return {"status": False, "error": str(e), "error_type": "execution_error"}