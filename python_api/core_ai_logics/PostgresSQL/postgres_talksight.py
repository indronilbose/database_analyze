import json
import os
import re
import logging
import datetime
from typing import Any, Dict, List, Optional
import psycopg2
import psycopg2.extras
import pandas as pd
import numpy as np
from decimal import Decimal
from dotenv import load_dotenv
import google.generativeai as genai
import sys
sys.path.append(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
from previous_history import get_previous_chat_history
from utils.gemini_utils import generate_content_with_fallback, parse_json_response

load_dotenv()
genai.configure(api_key=os.getenv("GOOGLE_API_KEY_GENAI"))

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)
chart_token_count = 0
summary_token_count = 0
query_token_count = 0
table_score_token_count = 0
allowed_token_count = 0
analysis_token_count = 0
emergency_token_count = 0
structure_token_count = 0
postgres_total_token_count = 0


class PostgresTalksightGenerator:
    def __init__(self, connection_params: Dict[str, Any]):
        """
        Initialize PostgreSQL Talksight Generator
        
        Args:
            connection_params: Dictionary with keys: host, database, user, password, port (optional)
        """
        self.connection_params = connection_params
        self.connection = None

 
        
    def connect(self):
        """Establish connection to PostgreSQL database"""
        if self.connection is None or self.connection.closed:
            try:
                self.connection = psycopg2.connect(
                    host=self.connection_params.get('host'),
                    user=self.connection_params.get('user'),
                    password=self.connection_params.get('password'),
                    database=self.connection_params.get('database'),
                    port=self.connection_params.get('port', 5432)
                )
                self.connection.autocommit = True
            except Exception as e:
                logger.error(f"Failed to connect to PostgreSQL: {e}")
                raise
        return self.connection

    def close(self):
        """Close PostgreSQL connection"""
        if self.connection and not self.connection.closed:
            try:
                self.connection.close()
            except:
                pass
            self.connection = None

    def reset_connection(self):
        """Reset connection for error recovery"""
        try:
            if self.connection and not self.connection.closed:
                try:
                    self.connection.rollback()
                except Exception:
                    pass
            self.connection = None
            self.connect()
        except Exception as e:
            logger.error(f"Failed to reconnect to PostgreSQL: {e}")
            raise

    def _extract_metadata_map(self, metadata: Any) -> Dict[str, List[Dict[str, Any]]]:
        """Extract metadata map from various metadata formats"""
        try:
            if not metadata:
                return {}
            if isinstance(metadata, str):
                try:
                    metadata = json.loads(metadata)
                except Exception:
                    return {}
            result: Dict[str, List[Dict[str, Any]]] = {}
            if isinstance(metadata, dict):
                for k, v in metadata.items():
                    if isinstance(v, list):
                        result[str(k)] = [self._safe_json(d) for d in v if isinstance(d, dict)]
                return result
            if isinstance(metadata, list):
                for item in metadata:
                    if not isinstance(item, dict):
                        continue
                    name = item.get('table') or item.get('name') or item.get('collection')
                    data = item.get('data') or item.get('sample') or item.get('records')
                    if name and isinstance(data, list):
                        result[str(name)] = [self._safe_json(d) for d in data if isinstance(d, dict)]
                return result
            return {}
        except Exception:
            return {}

    def schema_from_metadata(self, table_name: str, metadata: Any, limit: int = 2) -> Dict[str, Any]:
        """Generate schema information from metadata for a specific table"""
        samples_map = self._extract_metadata_map(metadata)
        if table_name not in samples_map:
            return {"error": f"No metadata for table {table_name}"}
        samples = samples_map[table_name][:limit]
        field_types: Dict[str, str] = {}
        for doc in samples:
            for key, value in doc.items():
                if key not in field_types:
                    field_types[key] = type(value).__name__
        return {
            "table_name": table_name,
            "fields": [{"column_name": k, "data_type": v} for k, v in field_types.items()],
            "sample_data": samples,
            "total_rows": len(samples)
        }

    def schemas_from_metadata(self, allowed_tables: List[str] | None, metadata: Any, limit: int = 2) -> Dict[str, Dict[str, Any]]:
        """Generate schemas for multiple tables from metadata"""
        samples_map = self._extract_metadata_map(metadata)
        schemas: Dict[str, Dict[str, Any]] = {}
        if not samples_map:
            return {}
        names = list(samples_map.keys())
        if allowed_tables:
            allowed_set = set(allowed_tables)
            names = [n for n in names if n in allowed_set]
        for name in names:
            schemas[name] = self.schema_from_metadata(name, samples_map, limit=limit)
        return schemas

    def _mentions_allowed_metadata(self, question: str, allowed: List[str] | None, schemas: Dict[str, Dict[str, Any]], user_id=None, chat_id=None) -> bool:
        """Completely dynamic validation - align with postgresql logic using AI-driven checks"""
        global allowed_token_count
        try:
            if not question or not schemas:
                return False

            data_context = self._build_dynamic_data_context(schemas)
            if not data_context or data_context.get("total_fields", 0) == 0:
                return False

            # Get previous history context
            history_context = ""
            if user_id and chat_id:
                try:
                    history_result = get_previous_chat_history(user_id, chat_id)
                    if history_result and history_result.get("status"):
                        chat_history = history_result.get("chat_history", [])
                        if chat_history:
                            history_text = ""
                            for message in chat_history[-5:]:  # Get last 5 messages
                                if message.get("question"):
                                    history_text += f"Previous Question: {message['question']}\n"
                                if message.get("answer") and isinstance(message["answer"], dict):
                                    answer_summary = message["answer"].get("summary", "No summary available")
                                    history_text += f"Previous Answer: {answer_summary}\n"
                                history_text += "---\n"
                            
                            history_context = f"""
            ---PREVIOUS HISTORY---
            Based on the history, user can also ask follow-up questions, so do your process effectively.
            User previously asked about:
            {history_text}
            Consider the previous conversations below before answering
            """
                except Exception as e:
                    pass  # Continue without history if fetch fails
            
            prompt = f"""
            Analyze whether this user question can be answered using the provided database.

            USER QUESTION: "{question}"

            {history_context}

            DATABASE CONTENTS:
            {json.dumps(data_context, indent=2)}

            Task: Determine if the question seeks information that exists or could be derived from this database.

            Consider:
            1. What specific information is the user requesting?
            2. Does the database contain relevant data to answer this?
            3. Could the available fields and data types provide the requested information?
            4. Do any sample values relate to what the user is asking about?

            Respond with only one word: "YES" or "NO"
            """

            try:
                response = generate_content_with_fallback(prompt)
                print("AI allowed token count:", response.usage_metadata)
                allowed_token_count = response.usage_metadata.prompt_token_count + response.usage_metadata.candidates_token_count
                print("Final token count allowed:", allowed_token_count)
                
                result = response.text.strip().upper()
                logger.info(f"Dynamic AI validation for '{question}': {result}")
                if "YES" in result:
                    return True
                else:
                    return self._verify_with_intent_analysis(question, data_context, user_id, chat_id)
            except Exception as e:
                logger.warning(f"Primary AI validation failed: {e}")
                return self._verify_with_intent_analysis(question, data_context, user_id, chat_id)

        except Exception as e:
            logger.error(f"Dynamic validation error: {e}")
            return self._emergency_validation(question, user_id, chat_id)


 
    def _build_dynamic_data_context(self, schemas: Dict[str, Dict[str, Any]]) -> Dict:
        """Build comprehensive data context from schemas (ported from MSSQL logic)"""
        context = {
            "tables": {},
            "total_fields": 0,
            "field_types": [],
            "sample_values": [],
            "data_patterns": {}
        }

        for table_name, schema in schemas.items():
            if not isinstance(schema, dict) or 'fields' not in schema:
                continue

            fields = []
            field_info = {}

            for field in schema.get('fields', []):
                if isinstance(field, dict) and 'column_name' in field:
                    field_name = field['column_name']
                    field_type = field.get('data_type', 'unknown')
                    fields.append(field_name)
                    field_info[field_name] = field_type
                    context["field_types"].append(field_type)

            sample_data = schema.get('sample_data', [])
            table_samples = []

            for sample in sample_data[:3]:
                if isinstance(sample, dict):
                    table_samples.append(sample)
                    for key, value in sample.items():
                        if value is not None:
                            context["sample_values"].append({
                                "field": key,
                                "value": str(value),
                                "type": type(value).__name__
                            })

            context["tables"][table_name] = {
                "fields": fields,
                "field_types": field_info,
                "sample_records": table_samples,
                "record_count": len(sample_data)
            }
            context["total_fields"] += len(fields)

        return context
     

    def _verify_with_intent_analysis(self, question: str, data_context: Dict, user_id=None, chat_id=None) -> bool:
        """Verify using pure intent analysis"""
        global analysis_token_count
        try:
            # Get previous history context
            history_context = ""
            if user_id and chat_id:
                try:
                    history_result = get_previous_chat_history(user_id, chat_id)
                    if history_result and history_result.get("status"):
                        chat_history = history_result.get("chat_history", [])
                        if chat_history:
                            history_text = ""
                            for message in chat_history[-5:]:  # Get last 5 messages
                                if message.get("question"):
                                    history_text += f"Previous Question: {message['question']}\n"
                                if message.get("answer") and isinstance(message["answer"], dict):
                                    answer_summary = message["answer"].get("summary", "No summary available")
                                    history_text += f"Previous Answer: {answer_summary}\n"
                                history_text += "---\n"
                            
                            history_context = f"""
            ---PREVIOUS HISTORY---
            Based on the history, user can also ask follow-up questions, so do your process effectively.
            User previously asked about:
            {history_text}
            Consider the previous conversations below before answering
            """
                except Exception as e:
                    pass  # Continue without history if fetch fails
            
            prompt = f"""
            Extract the core information need from this question, then determine if the database can fulfill it.

            QUESTION: "{question}"
            
            {history_context}
            
            AVAILABLE DATA: {json.dumps(data_context, indent=2)}

            Step 1: What information is the user seeking? (be specific)
            Step 2: Can this database provide that information based on available tables, fields, and sample data?

            Respond with your analysis and conclude with: RESULT: YES or RESULT: NO
            """
            
            response = generate_content_with_fallback(prompt)
            print("AI analysis token count:", response.usage_metadata)
            analysis_token_count = response.usage_metadata.prompt_token_count + response.usage_metadata.candidates_token_count
            print("Final token count analysis:", analysis_token_count)

            result_text = response.text.strip()
            logger.info(f"Intent analysis: {result_text}")
            
            if "RESULT: YES" in result_text.upper():
                return True
            elif "RESULT: NO" in result_text.upper():
                return False
            else:
                return "YES" in result_text.split("RESULT:")[-1].upper() if "RESULT:" in result_text.upper() else "YES" in result_text.upper()
                
        except Exception as e:
            logger.error(f"Intent analysis failed: {e}")
            return self._emergency_validation(question, data_context, user_id, chat_id)

    def _emergency_validation(self, question: str, user_id=None, chat_id=None) -> bool:
        """Emergency validation when AI fails - pure structural analysis"""
        global emergency_token_count
        try:
            # Get previous history context
            history_context = ""
            if user_id and chat_id:
                try:
                    history_result = get_previous_chat_history(user_id, chat_id)
                    if history_result and history_result.get("status"):
                        chat_history = history_result.get("chat_history", [])
                        if chat_history:
                            history_text = ""
                            for message in chat_history[-5:]:  # Get last 5 messages
                                if message.get("question"):
                                    history_text += f"Previous Question: {message['question']}\n"
                                if message.get("answer") and isinstance(message["answer"], dict):
                                    answer_summary = message["answer"].get("summary", "No summary available")
                                    history_text += f"Previous Answer: {answer_summary}\n"
                                history_text += "---\n"
                            
                            history_context = f"""
            ---PREVIOUS HISTORY---
            Based on the history, user can also ask follow-up questions, so do your process effectively.
            User previously asked about:
            {history_text}
            Consider the previous conversations below before answering
            """
                except Exception as e:
                    pass  # Continue without history if fetch fails
            
            prompt = f"""
            Analyze this text to determine if it's asking for information or data:            
            Text: "{question}"            
            
            {history_context}
            
            Does this text appear to be:
            A) Requesting information, data, or asking a question about content
            B) Asking for something completely unrelated to information retrieval            
            Answer only: A or B
            """            
            response = generate_content_with_fallback(prompt)
            print("AI emergency validation token count:", response.usage_metadata)
            emergency_token_count = response.usage_metadata.prompt_token_count + response.usage_metadata.candidates_token_count
            print("Final token count validation:", emergency_token_count)
            result = response.text.strip().upper()            
            return "A" in result
            
        except Exception:
            return self._has_question_structure(question)

    def _has_question_structure(self, question: str) -> bool:
        """Analyze if text has question/request structure using pure AI"""
        global structure_token_count
        try:
            prompt = f"""
            Analyze this text and determine if it has the linguistic structure of a question or request for information.            
            Text: "{question.strip()}"            
            Consider grammar, syntax, and communicative intent without relying on specific words or punctuation.            
            Answer only: YES or NO
            """            
            response = generate_content_with_fallback(prompt)
            print("AI structure token count:", response.usage_metadata)
            structure_token_count = response.usage_metadata.prompt_token_count + response.usage_metadata.candidates_token_count
            print("Final token count structure:", structure_token_count)

            result_text = response.text.strip()
            return "YES" in result_text.upper()
        
        except Exception:
            try:
                fallback_prompt = f"""
                Is this text asking for something or requesting information?                
                "{question.strip()}"                
                YES or NO only:
                """
                response = generate_content_with_fallback(fallback_prompt)
                structure_token_count = (
                    response.usage_metadata.prompt_token_count
                    + response.usage_metadata.candidates_token_count
                )
                logger.info(f"AI structure token count: {structure_token_count}")
                return "YES" in response.text.upper()
            except Exception:
                return True
    def _safe_json(self, doc: Dict[str, Any]) -> Dict[str, Any]:
        """Convert document to JSON-safe format"""
        try:
            return json.loads(json.dumps(doc, default=str))
        except Exception:
            return {k: str(v) for k, v in doc.items()}

    def _get_previous_history_context(self, user_id: str, chat_id: str) -> str:
        """Fetch previous chat history and format it for AI prompts"""
        try:
            if not user_id or not chat_id:
                return ""
            
            history_result = get_previous_chat_history(user_id, chat_id)
            
            if not history_result or not history_result.get("status"):
                return ""
            
            chat_history = history_result.get("chat_history", [])
            if not chat_history:
                return ""
            
            # Format previous history for AI context
            history_text = ""
            for message in chat_history[-5:]:  # Get last 5 messages
                if message.get("question"):
                    history_text += f"Previous Question: {message['question']}\n"
                if message.get("answer") and isinstance(message["answer"], dict):
                    answer_summary = message["answer"].get("summary", "No summary available")
                    history_text += f"Previous Answer: {answer_summary}\n"
                history_text += "---\n"
            
            return f"""
---PREVIOUS HISTORY---
Based on the history, user can also ask follow-up questions, so do your process effectively.
User previously asked about:
{history_text}
Consider the previous conversations below before answering
"""
        except Exception as e:
            logger.warning(f"Failed to fetch previous history: {e}")
            return ""

    def _clean_code_block(self, text: str) -> str:
        """Clean code block markers from text"""
        text = re.sub(r'```(sql)?', '', text, flags=re.IGNORECASE)
        text = text.replace('```', '').strip()
        return text

    def _convert_numpy_types(self, obj):
        """Convert numpy types and Decimal to native Python types for JSON serialization"""
        if isinstance(obj, np.integer):
            return int(obj)
        elif isinstance(obj, np.floating):
            return float(obj)
        elif isinstance(obj, np.ndarray):
            return obj.tolist()
        elif isinstance(obj, Decimal):
            return float(obj)
        elif isinstance(obj, dict):
            return {k: self._convert_numpy_types(v) for k, v in obj.items()}
        elif isinstance(obj, list):
            return [self._convert_numpy_types(item) for item in obj]
        else:
            return obj

    def _infer_chart_type(self, df: pd.DataFrame) -> str:
        """Infer the most appropriate chart type based on DataFrame structure"""
        try:
            if df is None or df.empty:
                return "table"
            numeric_cols = [c for c in df.columns if pd.api.types.is_numeric_dtype(df[c])]
            if len(df) == 1 and len(numeric_cols) == len(df.columns):
                return "bar"
            if len(df.columns) == 1 and len(numeric_cols) == 1 and len(df) == 1:
                return "card"
            if len(df.columns) >= 2:
                first_col = df.columns[0]
                if pd.api.types.is_datetime64_any_dtype(df[first_col]) or str(first_col).lower().endswith(("date", "time")):
                    if len(numeric_cols) >= 1:
                        return "line"
            if len(df.columns) >= 3 and len(numeric_cols) >= 1:
                return "grouped_bar"
            if len(df.columns) >= 2 and len(numeric_cols) >= 1:
                return "bar"
            return "table"
        except Exception:
            return "table"

    def _format_pie(self, df: pd.DataFrame) -> dict:
        """Format DataFrame as pie chart data"""
        label_cols = [c for c in df.columns if not pd.api.types.is_numeric_dtype(df[c])]
        value_cols = [c for c in df.columns if pd.api.types.is_numeric_dtype(df[c])]
        label = label_cols[0] if label_cols else df.columns[0]
        value = value_cols[0] if value_cols else df.columns[-1]
        labels = df[label].astype(str).tolist()
        values = df[value].tolist()
        labels = self._convert_numpy_types(labels)
        values = self._convert_numpy_types(values)
        return {
            "chart_type": "pie",
            "data": [
                {
                    "labels": labels,
                    "data_series": [
                        {"name": str(value), "values": values}
                    ]
                }
            ],
            "summary": f"Summary of {value} by {label}."
        }

    def _format_bar(self, df: pd.DataFrame, chart_meta: Dict[str, Any] | None = None) -> dict:
        """Format DataFrame as bar chart data, handling all cases like MSSQL version"""
        if df.empty:
            logger.info("Empty DataFrame in _format_bar")
            return {
                "chart_type": "bar",
                "data": [{"labels": [], "data_series": []}],
                "summary": "No data available."
            }
        
        logger.info(f"DataFrame in _format_bar: {df.to_dict()}")
        
        if len(df) == 1 and all(pd.api.types.is_numeric_dtype(df[c]) for c in df.columns):
            column_names = list(df.columns)
            row_values = list(df.iloc[0].values)
            labels = []
            for col_name in column_names:
                label = str(col_name)
                if label.lower().startswith('total_'):
                    label = label[6:]  
                label = label.replace('_', ' ').title().replace(' Applications', '').strip()
                labels.append(label)
            labels = self._convert_numpy_types(labels)
            values = self._convert_numpy_types(row_values)
            logger.info(f"Single-row case - Labels: {labels}, Values: {values}")
            return {
                "chart_type": "bar",
                "data": [
                    {
                        "labels": labels,
                        "data_series": [
                            {"name": "Values", "values": values}
                        ]
                    }
                ],
                "summary": f"Summary showing counts: {dict(zip(labels, values))}"
            }
        
        if chart_meta and chart_meta.get("label_columns") and chart_meta.get("value_columns"):
            label_col = chart_meta["label_columns"][0] if chart_meta["label_columns"][0] in df.columns else None
            value_col = chart_meta["value_columns"][0] if chart_meta["value_columns"][0] in df.columns else None
            if label_col and value_col:
                try:
                    labels = df[label_col].astype(str).tolist()
                    values = df[value_col].tolist()
                    labels = self._convert_numpy_types(labels)
                    values = self._convert_numpy_types(values)
                    logger.info(f"Chart meta case - Label col: {label_col}, Value col: {value_col}, Labels: {labels}, Values: {values}")
                    return {
                        "chart_type": "bar",
                        "data": [
                            {
                                "labels": labels,
                                "data_series": [
                                    {"name": str(value_col), "values": values}
                                ]
                            }
                        ],
                        "summary": f"Summary of {value_col} by {label_col}."
                    }
                except Exception as e:
                    logger.warning(f"Failed to use chart_meta columns: {e}")
        
        label_cols = [c for c in df.columns if not pd.api.types.is_numeric_dtype(df[c])]
        value_cols = [c for c in df.columns if pd.api.types.is_numeric_dtype(df[c])]
        label_col = label_cols[0] if label_cols else df.columns[0]
        value_col = value_cols[0] if value_cols else df.columns[-1]
        labels = df[label_col].astype(str).tolist()
        values = df[value_col].tolist()
        labels = self._convert_numpy_types(labels)
        values = self._convert_numpy_types(values)
        logger.info(f"Default case - Label col: {label_col}, Value col: {value_col}, Labels: {labels}, Values: {values}")
        return {
            "chart_type": "bar",
            "data": [
                {
                    "labels": labels,
                    "data_series": [
                        {"name": str(value_col), "values": values}
                    ]
                }
            ],
            "summary": f"Summary of {value_col} by {label_col}."
        }

    def _format_table(self, df: pd.DataFrame) -> dict:
        """Format DataFrame as table data"""
        columns = [str(c) for c in df.columns]
        rows = [
            {str(k): (v.isoformat() if isinstance(v, (datetime.date, datetime.datetime)) else v) for k, v in row.items()}
            for row in df.to_dict(orient="records")
        ]
        rows = self._convert_numpy_types(rows)
        return {
            "chart_type": "table",
            "data": [
                {
                    "columns": columns,
                    "rows": rows
                }
            ],
            "summary": "Table showing all columns from the dataframe."
        }

    def _format_grouped_bar(self, df: pd.DataFrame) -> dict:
        """Format DataFrame as grouped bar chart data"""
        numeric_cols = [c for c in df.columns if pd.api.types.is_numeric_dtype(df[c])]
        value_col = numeric_cols[0] if numeric_cols else df.columns[-1]
        cat_cols = [c for c in df.columns if c != value_col]
        if len(cat_cols) < 2:
            return self._format_bar(df)
        group_col, series_col = cat_cols[0], cat_cols[1]
        pivot = df.pivot_table(index=group_col, columns=series_col, values=value_col, aggfunc='sum', fill_value=0)
        labels = pivot.index.astype(str).tolist()
        data_series = [
            {"name": str(col), "values": pivot[col].tolist()} for col in pivot.columns
        ]
        labels = self._convert_numpy_types(labels)
        data_series = self._convert_numpy_types(data_series)
        return {
            "chart_type": "grouped_bar",
            "data": [
                {
                    "labels": labels,
                    "data_series": data_series
                }
            ],
            "summary": f"{value_col} by {group_col} and {series_col}."
        }

    def _format_card(self, df: pd.DataFrame) -> dict:
        """Format DataFrame as card data"""
        if df.empty:
            return {"chart_type": "card", "data": [], "summary": "No data."}
        col = df.columns[0]
        val = df.iloc[0, 0]
        val = self._convert_numpy_types(val)
        return {
            "chart_type": "card",
            "data": [
                {"label": str(col), "value": val}
            ],
            "summary": f"Value from {col} column."
        }

    def _format_line(self, df: pd.DataFrame) -> dict:
        """Format DataFrame as line chart data"""
        label_col = df.columns[0]
        try:
            labels = df[label_col].astype(str).tolist()
        except Exception:
            labels = df[label_col].tolist()
        numeric_cols = [c for c in df.columns if pd.api.types.is_numeric_dtype(df[c]) and c != label_col]
        value_col = numeric_cols[0] if numeric_cols else df.columns[1]
        values = df[value_col].tolist()
        labels = self._convert_numpy_types(labels)
        values = self._convert_numpy_types(values)
        return {
            "chart_type": "line",
            "data": [
                {
                    "labels": labels,
                    "data_series": [
                        {"name": str(value_col), "values": values}
                    ]
                }
            ],
            "summary": f"{value_col} over {label_col}."
        }

    def dataframe_to_chart_payload(self, df: pd.DataFrame, desired_chart_type: str | None, chart_meta: Dict[str, Any] | None = None) -> dict:
        """Convert DataFrame to chart payload based on chart type"""
        if df is None:
            df = pd.DataFrame()
        
        logger.info(f"DataFrame in dataframe_to_chart_payload: {df.to_dict()}")
        logger.info(f"Desired chart type: {desired_chart_type}, Chart meta: {chart_meta}")
        
        chart_type = (desired_chart_type or self._infer_chart_type(df)).lower()
        if chart_type == "pie":
            return self._format_pie(df)
        if chart_type == "bar":
            return self._format_bar(df, chart_meta)
        if chart_type in ("grouped", "grouped_bar", "stacked", "stacked_bar"):
            return self._format_grouped_bar(df)
        if chart_type == "card":
            return self._format_card(df)
        if chart_type == "line":
            return self._format_line(df)
        return self._format_table(df)

    def generate_sql_query(self, question: str, tables: List[str], schemas: Dict[str, Any], user_id=None, chat_id=None) -> str:
        """Generate SQL query based on user question and table schemas"""
        global query_token_count
        try:
            table_info = {}
            for table_name in tables:
                fields = [f["column_name"] for f in schemas.get(table_name, {}).get("fields", [])]
                actual_columns = self._get_actual_column_names(table_name)
                if actual_columns:
                    fields = actual_columns
                sample_data = schemas.get(table_name, {}).get("sample_data", [])[:3]
                column_types = self._get_column_data_types(table_name)
                table_info[table_name] = {
                    "fields": fields,
                    "sample_data": sample_data,
                    "column_types": column_types
                }

            # Get previous history context
            history_context = self._get_previous_history_context(user_id, chat_id)
            
            prompt = f'''
            Analyze the user's question and create an appropriate PostgreSQL query.
            AVAILABLE TABLES AND FIELDS:
            {json.dumps({t: info["fields"] for t, info in table_info.items()}, indent=2)}
            COLUMN DATA TYPES:
            {json.dumps({t: info["column_types"] for t, info in table_info.items()}, indent=2)}
            SAMPLE DATA:
            {json.dumps({t: info["sample_data"] for t, info in table_info.items()}, indent=2)}
            USER QUESTION: {question}
            
            {history_context}

            TASK:
            1. Analyze if the question can be answered with the available data
            2. If yes, create a PostgreSQL query, using JOINs if multiple tables are needed
            3. If no, return an error

            CRITICAL DATA TYPE HANDLING:
            - ALWAYS check the COLUMN DATA TYPES above before using aggregate functions (AVG, SUM, COUNT, etc.)
            - For numeric operations on text columns, use explicit type casting: CAST(column AS NUMERIC) or column::NUMERIC
            - Common type casts: ::INTEGER, ::NUMERIC, ::FLOAT, ::DATE, ::TIMESTAMP
            - If a column contains numbers as text, cast it before using AVG/SUM: AVG(CAST("column" AS NUMERIC))
            - For text columns that look like numbers, always cast them before mathematical operations
            - Use the data_type information provided to determine if casting is needed
            - If data_type is 'text' or 'character varying', cast to NUMERIC before using AVG/SUM/COUNT

            INSTRUCTIONS:
            - Identify if multiple tables are needed based on the question
            - Use JOINs (INNER JOIN, LEFT JOIN, etc.) appropriately to combine tables
            - For name searches, use ILIKE with % for partial matching
            - For "all details" requests, use SELECT * with LIMIT
            - Use only the available field names
            - Be flexible with matching - consider partial names, similar words, etc.
            - Use PostgreSQL syntax with double quotes for table and column names (e.g., "table"."column")
            - Assume relationships between tables based on common field names if not specified
            - Column names are case-sensitive
            - ALWAYS cast text columns to appropriate numeric types before using aggregate functions
            
            LIMIT HANDLING RULES:
            - If the user asks for "overall", "total", "all", or general results WITHOUT specifying a limit, automatically add LIMIT 10 at the end to avoid returning excessively large result sets
            - If the user specifies a particular count (e.g., "top 3", "first 10", "cheapest 5"), use that exact LIMIT value
            - For visualizations such as pie or bar charts, limiting results improves readability; default to LIMIT 10 when not specified
            - Examples:
              * "overall customer orders" → add LIMIT 10
              * "total sales by customer" → add LIMIT 10
              * "top 5 customers by orders" → add LIMIT 5
              * "show me 10 highest sales" → add LIMIT 10
            Return ONLY the SQL query if the question can be answered, or "ERROR: Question is not related to data" if not.
            '''

            response = generate_content_with_fallback(prompt)
            print("AI query token count:", response.usage_metadata)
            query_token_count = response.usage_metadata.prompt_token_count + response.usage_metadata.candidates_token_count
            print("Final token count query:", query_token_count)

            sql_text = response.text.strip()
            if sql_text.startswith('ERROR:'):
                raise Exception(sql_text)                
            if sql_text.startswith('```'):
                sql_text = re.sub(r'^```[a-zA-Z]*', '', sql_text).strip()
                sql_text = re.sub(r'```$', '', sql_text).strip()
            sql_query = sql_text.split(';')[0].strip() or sql_text.strip()
            if not sql_query:
                raise Exception("No valid SQL query generated.")
            
            sql_query = self.fix_unqualified_columns(sql_query, tables, schemas)
            logger.info(f"Generated SQL: {sql_query}")
            return sql_query
        except Exception as e:
            logger.error(f"SQL generation failed: {e}")
            raise Exception(f"Failed to generate SQL query: {str(e)}")

    def fix_unqualified_columns(self, sql_query, tables, schemas):
        """Fix unqualified column names ONLY for tables present in FROM/JOIN"""
        try:
            # Extract tables used in SQL
            used_tables = re.findall(r'FROM\s+"?(\w+)"?|JOIN\s+"?(\w+)"?', sql_query, re.IGNORECASE)
            used_tables = [t for pair in used_tables for t in pair if t]

            for table_name in used_tables:
                schema = schemas.get(table_name)
                if not schema:
                    continue

                fields = [field['column_name'] for field in schema.get('fields', [])]

                for field in fields:
                    pattern = rf'(?<![".])\b{re.escape(field)}\b(?![".])'
                    replacement = f'"{table_name}"."{field}"'
                    sql_query = re.sub(pattern, replacement, sql_query, flags=re.IGNORECASE)

            return sql_query
        except Exception as e:
            logger.warning(f"Failed to fix columns: {e}")
            return sql_query


    def _get_actual_column_names(self, table_name: str) -> List[str]:
        """Get actual column names from PostgreSQL to handle case sensitivity"""
        try:
            conn = self.connect()
            with conn.cursor(cursor_factory=psycopg2.extras.DictCursor) as cursor:
                cursor.execute("""
                    SELECT column_name
                    FROM information_schema.columns
                    WHERE table_name = %s
                    ORDER BY ordinal_position
                """, (table_name,))
                columns = [row['column_name'] for row in cursor.fetchall()]
            logger.info(f"Actual column names for {table_name}: {columns}")
            return columns
        except Exception as e:
            logger.error(f"Failed to get column names for {table_name}: {e}")
            return []

    def _get_column_data_types(self, table_name: str) -> Dict[str, str]:
        """Get column data types from PostgreSQL for better query generation"""
        try:
            conn = self.connect()
            with conn.cursor(cursor_factory=psycopg2.extras.DictCursor) as cursor:
                cursor.execute("""
                    SELECT column_name, data_type, is_nullable
                    FROM information_schema.columns
                    WHERE table_name = %s
                    ORDER BY ordinal_position
                """, (table_name,))
                columns_info = {}
                for row in cursor.fetchall():
                    columns_info[row['column_name']] = {
                        'data_type': row['data_type'],
                        'is_nullable': row['is_nullable']
                    }
            logger.info(f"Column data types for {table_name}: {columns_info}")
            return columns_info
        except Exception as e:
            logger.error(f"Failed to get column data types for {table_name}: {e}")
            return {}

    def run_sql_query(self, sql_query: str) -> pd.DataFrame:
        """Execute SQL query and return results as DataFrame"""
        try:
            if not sql_query or not sql_query.strip() or not sql_query.strip().upper().startswith('SELECT'):
                raise Exception("Cannot execute empty or invalid query")
            self.reset_connection()
            logger.info(f"Executing SQL: {sql_query}")
            conn = self.connect()
            with conn.cursor(cursor_factory=psycopg2.extras.DictCursor) as cursor:
                cursor.execute(sql_query)
                result = cursor.fetchall()
                if result:
                    column_names = [desc[0] for desc in cursor.description]
                    df = pd.DataFrame(result, columns=column_names)
                else:
                    df = pd.DataFrame()
            if df.empty:
                logger.warning("Query returned no data")
                raise Exception("No data found for the given query")
            return df
        except Exception as e:
            logger.error(f"SQL execution failed: {e}")
            raise Exception(f"Data not available: {str(e)}")

    def _format_column(self, column):
        """Format column names to be more readable"""
        try:
            column = str(column).lower()
            column = re.sub(r'[^a-z0-9\s]', ' ', column)
            column = re.sub(r'\s+', '_', column.strip())
            return column
        except Exception:
            return str(column)

    def get_chart_instructions(self, question: str, df: pd.DataFrame) -> Dict[str, Any] | None:
        """Get AI-generated chart configuration based on question and data"""
        global chart_token_count
        try:
            df_preview = df.head(5).to_json(orient="records")
            available_columns = list(df.columns)
            numeric_cols = [c for c in df.columns if pd.api.types.is_numeric_dtype(df[c])]
            categorical_cols = [c for c in df.columns if not pd.api.types.is_numeric_dtype(df[c])]
            datetime_cols = [c for c in df.columns if pd.api.types.is_datetime64_any_dtype(df[c])]
            
            if len(df) == 1 and all(pd.api.types.is_numeric_dtype(df[c]) for c in df.columns):
                logger.info(f"Single-row aggregated data detected: {df.to_dict()}")
                return {
                    "chart_type": "bar",
                    "reasoning": "Single row with numeric columns, suitable for bar chart with column names as labels",
                    "label_columns": list(df.columns),
                    "value_columns": list(df.columns)
                }
            
            prompt = f"""
            Analyze the user's question and data to determine the best visualization approach.

            QUESTION: {question}

            DATA INFO:
            - Columns: {available_columns}
            - Numeric: {numeric_cols}
            - Text/Categorical: {categorical_cols}
            - DateTime: {datetime_cols}
            - Sample: {df_preview}

            TASK:
            Determine the most appropriate chart type and column usage based on:
            1. What the user is asking for
            2. The nature of the data
            3. The best way to present the information
            4. For the single value use card or table chart never use bar or pie chart 
            CHART OPTIONS: table, bar, pie, line, grouped_bar, card

            SPECIAL CASE:
            - If the data has a single row with numeric columns (e.g., aggregated counts or sums), use a bar chart with column names as labels and their values as the data series.
            Return ONLY this JSON:
            {{
            "chart_type": "chosen_type",
            "reasoning": "why this type was chosen",
            "label_columns": ["column1", "column2"],
            "value_columns": ["numeric_column"]
            }}
            """
            
            response = generate_content_with_fallback(prompt)
            print("AI chart token count:", response.usage_metadata)
            chart_token_count = response.usage_metadata.prompt_token_count + response.usage_metadata.candidates_token_count
            print("Final token count chart:", chart_token_count)


            result = response.text.strip()
            json_match = re.search(r'\{[\s\S]*?\}', result)
            if not json_match:
                logger.warning("No valid JSON found in chart instructions response")
                return None
            
            chart_meta = json.loads(self._clean_code_block(json_match.group()))
            logger.info(f"Chart meta from AI: {chart_meta}")
            
            suggested = chart_meta.get("label_columns", []) + chart_meta.get("value_columns", [])
            if any(col not in available_columns for col in suggested):
                logger.warning(f"Invalid columns in chart meta: {suggested}. Falling back to defaults.")
                if numeric_cols:
                    chart_meta["value_columns"] = [numeric_cols[0]]
                if categorical_cols:
                    chart_meta["label_columns"] = [categorical_cols[0]]
                else:
                    chart_meta["label_columns"] = [available_columns[0]]
                    
            return chart_meta
        except Exception as e:
            logger.error(f"Chart instructions failed: {e}")
            return None

    def get_gemini_summary(self, question: str, df: pd.DataFrame, user_id=None, chat_id=None) -> str | None:
        """Generate AI summary based on question and data"""
        global summary_token_count
        try:
            df_preview = df.head(10).to_json(orient="records")
            history_context = self._get_previous_history_context(user_id, chat_id)
            
            prompt = f"""
            Write a concise summary based on the user's question and data.
            QUESTION: {question}
            DATA: {df_preview}
            
            {history_context}
            Provide a brief summary (100-150 words) highlighting:
            - Key information found
            - Important details
            - Any notable patterns or insights
            - Dont use symbols like [] / * |() \n - just plain text 
            Keep it relevant to what the user asked for.
            """
            response = generate_content_with_fallback(prompt)
            print("AI summary token count:", response.usage_metadata)
            summary_token_count = response.usage_metadata.prompt_token_count + response.usage_metadata.candidates_token_count
            print("Final token count summary:", summary_token_count)
            
            summary = response.text.strip()
            return summary
        except Exception:
            return None

    def _score_table_relevance(self, question: str, table_name: str, schema: Dict[str, Any]) -> int:
        """Score how relevant a table is for answering the question"""
        global table_score_token_count
        try:
            if not question:
                return 0
            
            fields = [f.get("column_name", "") for f in schema.get("fields", [])]
            sample_data = schema.get("sample_data", [])
            
            prompt = f"""
            Score how relevant this table is for answering the user's question, considering potential relationships with other tables.

            QUESTION: "{question}"
            TABLE: "{table_name}"
            FIELDS: {fields}
            SAMPLE DATA: {json.dumps(sample_data[:2], indent=2)}

            INSTRUCTIONS:
            - Consider field names, sample data, and potential foreign key relationships (e.g., common field names like 'id', 'user_id')
            - Look for question terms that suggest joins (e.g., "related to", "from both", "combined")
            - Score from 0-10:
            - 0-2: Not relevant
            - 3-5: Somewhat relevant
            - 6-8: Very relevant
            - 9-10: Perfect match
            Return ONLY the number (0-10).
            """
            
            try:
                response = self.model.generate_content(prompt)
                print("AI validation token count:", response.usage_metadata)
                table_score_token_count = response.usage_metadata.prompt_token_count + response.usage_metadata.candidates_token_count
                print("Final token count validation:", table_score_token_count)

                score_text = response.text.strip()
                numbers = re.findall(r'\d+', score_text)
                if numbers:
                    return min(10, max(0, int(numbers[0])))
            except Exception:
                pass
            
            text = str(question).lower()
            score = 0
            tname = str(table_name).lower()
            if tname in text or tname.replace('_', ' ') in text:
                score += 5
            for f in fields:
                fl = str(f).lower()
                if not fl:
                    continue
                if fl in text or fl.replace('_', ' ') in text or fl.rstrip('s') in text or (fl + 's') in text:
                    score += 1
            return score
        except Exception:
            return 0

    def process_question(self, question: str, table_name: str = None, schema_info: Dict[str, Any] = None, allowed_tables: List[str] | None = None, metadata: Any = None, user_id: str = None, chat_id: str = None, currency: Optional[str] = None) -> Dict[str, Any]:
        """Process user question and return chart data with summary"""
        global talkside_final_token_count, final_talksight_token_count
        global allowed_token_count, analysis_token_count, emergency_token_count, structure_token_count
        global query_token_count, chart_token_count, summary_token_count, table_score_token_count
        global postgres_total_token_count
        try:
            meta_schemas = self.schemas_from_metadata(allowed_tables, metadata, limit=2) if metadata is not None else None
            if meta_schemas is not None:
                if len(meta_schemas) == 0:
                    if not table_name or not schema_info:
                        return {"error": "Question is not related to data"}
                    meta_schemas = None
                logger.info(f"[PostgreSQL Talksight] allowed={allowed_tables} meta_keys={list(meta_schemas.keys())}")
                if allowed_tables and not self._mentions_allowed_metadata(question, allowed_tables, meta_schemas, user_id, chat_id):
                    logger.error(f"Question does not mention allowed tables: {allowed_tables}")
                    return {"error": "Question is not related to data"}

                table_scores = []
                for name, sch in meta_schemas.items():
                    if sch and "error" not in sch:
                        score = self._score_table_relevance(question, name, sch)
                        if score > 0:
                            table_scores.append((name, sch, score))
                
                if not table_scores:
                    logger.error("No relevant table found after scoring")
                    return {"error": "Question is not related to data"}

                table_scores.sort(key=lambda x: x[2], reverse=True)
                selected_tables = [name for name, _, _ in table_scores[:3]]
                selected_schemas = {name: sch for name, sch, _ in table_scores[:3]}
                logger.info(f"Selected tables: {selected_tables}")
            else:
                if not table_name or not schema_info:
                    return {"error": "Question is not related to data"}
                selected_tables = [table_name]
                selected_schemas = {table_name: schema_info}

            try:
                sql_query = self.generate_sql_query(question, selected_tables, selected_schemas, user_id, chat_id)
                df = self.run_sql_query(sql_query)
                logger.info(f"Query result (first 5 rows): {df.head().to_dict() if not df.empty else 'No data returned'}")
                if df.empty:
                    logger.warning(f"No data returned for query: {sql_query}")
                    return {"error": "No data found for the given criteria"}
            except Exception as e:
                if "Question is not related to data" in str(e):
                    return {"error": "Question is not related to data"}
                else:
                    return {"error": f"Query generation failed: {str(e)}"}

            try:
                df.columns = [self._format_column(c) for c in df.columns]
            except Exception:
                pass

            full_data_keywords = ["all data", "all details", "complete information", "full information"]
            is_full_data_request = any(k in question.lower() for k in full_data_keywords)
            
            chart_meta = None
            if not is_full_data_request:
                chart_meta = self.get_chart_instructions(question, df)
                logger.info(f"Chart meta: {chart_meta}")
            
            desired_chart_type = None
            if chart_meta and chart_meta.get("chart_type"):
                desired_chart_type = chart_meta["chart_type"]            
            chart_payload = self.dataframe_to_chart_payload(df, desired_chart_type, chart_meta)
            
            summary = self.get_gemini_summary(question, df, user_id, chat_id)
            if summary:
                chart_payload["summary"] = summary
            
            chart_payload["question"] = question

            postgres_total_token_count = (
                (summary_token_count or 0)
                + (allowed_token_count or 0)
                + (emergency_token_count or 0)
                + (structure_token_count or 0)
                + (analysis_token_count or 0)
                + (query_token_count or 0)
                + (chart_token_count or 0)
                + (table_score_token_count or 0)
            )
            logger.info(f"final_talksight_postgres_token_count: {postgres_total_token_count}")
            
            chart_payload["token_count"] = postgres_total_token_count

            logger.info(f"Generated chart payload: {chart_payload}")
            return chart_payload
            
        except Exception as e:
            logger.error(f"Error processing question: {e}")
            return {"error": f"Processing failed: {str(e)}"}

    def __del__(self):
        """Cleanup when object is destroyed"""
        self.close()

def get_talksight_postgres_token_count():
    """Get the last computed total token count for PostgreSQL talksight operations"""
    global postgres_total_token_count
    return postgres_total_token_count
     

