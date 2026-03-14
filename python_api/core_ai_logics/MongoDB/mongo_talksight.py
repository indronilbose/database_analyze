import json
import os
import re
import logging
import datetime
from typing import Any, Dict, List, Set, Tuple, Optional, Union
import pandas as pd
import numpy as np
import pymongo
from dotenv import load_dotenv
import google.generativeai as genai
from bson import ObjectId
import sys
sys.path.append(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
from previous_history import get_previous_chat_history
from utils.currency import detect_currency_in_question, get_currency_instruction
from utils.gemini_utils import generate_content_with_fallback, parse_json_response

summary_token_count = 0
single_token_count = 0
allowed_token_count = 0
pipeline_token_count = 0
talkside_mongo_token_count = 0
required_token_count = 0
validation_token_count = 0
chart_token_count = 0


load_dotenv()
genai.configure(api_key=os.getenv("GOOGLE_API_KEY_GENAI"))

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


def _is_api_key_error(error_message):
    """Check if error is related to API key issues or server busy states"""
    if not error_message:
        return False
    msg = str(error_message).lower()
    api_key_markers = [
        "api key not valid", "api_key_invalid", "api key is invalid", "invalid api key",
        "quota", "rate limit", "429", "resource has been exhausted", "exceeded your current quota",
        "billing", "permission denied", "unauthorized", "forbidden", "403",
        "google.generativeai", "gemini", "generativemodel", "model not found",
        "deadline exceeded", "timeout", "timed out", "service unavailable", "unavailable",
        "internal error", "backend error", "502", "503", "504",
        "user location is not supported",
        "server is busy", "please try after some time", "all models failed",
        "all ai models", "currently unavailable", "please try again after some time"
    ]
    return any(marker in msg for marker in api_key_markers)


class QuestionValidator:
    """Validates if user question is relevant to available database schema"""

    def __init__(self):
        pass

    def validate_question_relevance(self, question, schema_info, collection_names, user_id=None, chat_id=None):
        """
        Validate if the user question is relevant to the available database schema
        Returns: dict with validation result
        """
        global validation_token_count
        try:
            schema_summary = self._prepare_schema_summary(schema_info, collection_names)
            print("Schema summary for validation:", schema_summary)
            history_context = ""
            if user_id and chat_id:
                try:
                    history_result = get_previous_chat_history(user_id, chat_id)
                    if history_result and history_result.get("status"):
                        chat_history = history_result.get("chat_history", [])
                        if chat_history:
                            history_text = ""
                            for message in chat_history[-5:]:  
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
                    pass  
            
            # question_currency = detect_currency_in_question(question)
            # currency_instruction = get_currency_instruction(question_currency)

            validation_prompt = f"""
            You are a database schema validator. Analyze if the user's question can be answered using the available database schema.
            
            USER QUESTION: "{question}"

            {history_context}

            AVAILABLE DATABASE SCHEMA:
            {schema_summary}

            VALIDATION RULES:
            1. GIBBERISH DETECTION: If the question is composed of random characters, nonsense words, or is completely unintelligible (like "dcdschjv ebdehdbhbshz"), it MUST be marked as NOT_RELEVANT with a low relevance score.
            2. Check if the question refers to fields/columns that exist in the schema.
            3. Check if the question asks for data types that are available.
            4. Check if the question is about entities/concepts present in the data.
            5. Consider synonyms and related terms (e.g., "sales" could relate to "revenue", "amount", "price").
            6. TOLERATE spelling mistakes and grammar errors ONLY if the intent is clear and relates to the data. 
            7. For date-related questions, be flexible with field name variations (e.g., "DueDate" vs "due_date").
            8. For financial questions, consider fields like "amount", "value", "price", "cost", "total", "sum".
            9. For settlement/payment questions, look for date fields and amount fields            
            {currency_instruction}
            ANALYSIS CRITERIA:
            - NOT_RELEVANT: Question is gibberish, nonsense, or asks for data/fields that don't exist in the schema.
            - PARTIALLY_RELEVANT: Question partially matches available data but might need clarification.
            - RELEVANT: Question clearly asks for information that can be answered using available fields and data.
            - Be flexible with spelling mistakes, typos, and grammatical errors in user questions
            - Focus on understanding the user's intent rather than perfect spelling/grammar

            RESPONSE FORMAT (JSON only):
            {{
                "is_relevant": true/false,
                "relevance_score": 0-100,
                "status": "RELEVANT/PARTIALLY_RELEVANT/NOT_RELEVANT",
                "matched_fields": ["field1", "field2"],
                "missing_concepts": ["concept1", "concept2"],
                "suggestion": "Helpful suggestion for user",
                "reason": "Brief explanation of validation result"
            }}

            Return ONLY the JSON response.
            """

            response = generate_content_with_fallback(validation_prompt)
            print("AI validation token count:", response.usage_metadata)
            validation_token_count = response.usage_metadata.prompt_token_count + response.usage_metadata.candidates_token_count
            print("Final token count validation:", validation_token_count)
            result_text = response.text.strip()

            # json_match = re.search(r'```json\s*(.*?)\s*```', result_text, re.DOTALL)
            # if json_match:
            #     json_str = json_match.group(1)
            # else:
            #     start_idx = result_text.find('{')
            #     end_idx = result_text.rfind('}')
            #     if start_idx != -1 and end_idx != -1:
            #         json_str = result_text[start_idx:end_idx+1]
            #     else:
            #         return self._get_fallback_validation(False, "Could not parse validation response")

            # validation_result = json.loads(json_str)
            try:
                validation_result = parse_json_response(response.text.strip())
            except ValueError:
                logger.warning("Failed to parse Gemini JSON response")
                return []  # or {"error": "..."} or your fallback

            required_fields = ['is_relevant', 'relevance_score', 'status', 'reason']
            for field in required_fields:
                if field not in validation_result:
                    return self._get_fallback_validation(False, f"Missing validation field: {field}")

            return validation_result

        except Exception as e:
            logger.error(f"Error in question validation: {e}")
            if _is_api_key_error(str(e)):
                return {"error": "Server is busy, please try after some time"}
            return self._get_fallback_validation(False, f"Validation error: {str(e)}")

    def _prepare_schema_summary(self, schema_info, collection_names):
        """Prepare a concise schema summary for validation"""
        summary = f"Collections: {', '.join(collection_names)}\n\n"

        for collection_name, collection_data in schema_info.items():
            summary += f"Collection '{collection_name}':\n"

            if 'fields' in collection_data:
                fields_info = collection_data['fields']
                for field_info in fields_info:
                    if isinstance(field_info, dict) and 'field' in field_info:
                        field_name = field_info['field']
                        field_type = field_info.get('type', 'unknown')
                        summary += f"  - {field_name}: {field_type}\n"

            if 'sample_data' in collection_data and collection_data['sample_data']:
                summary += f"\nSample Data Records:\n"
                for i, record in enumerate(collection_data['sample_data'][:2], 1):  # Limit to 2 records
                    summary += f"Record {i}: {json.dumps(record, indent=2, default=str)}\n"
            summary += "\n"
        return summary

    def _get_fallback_validation(self, is_relevant, reason):
        """Return fallback validation result"""
        return {
            "is_relevant": is_relevant,
            "relevance_score": 0 if not is_relevant else 50,
            "status": "NOT_RELEVANT" if not is_relevant else "PARTIALLY_RELEVANT",
            "matched_fields": [],
            "missing_concepts": [],
            "suggestion": "Please rephrase your question to match the available data structure.",
            "reason": reason
        }


class ChartFormatter:
    """Handles conversion of data to structured chart formats"""

    @staticmethod
    def _convert_numpy_types(obj):
        """Convert numpy types to native Python types for JSON serialization"""
        if isinstance(obj, np.integer):
            return int(obj)
        elif isinstance(obj, np.floating):
            return float(obj)
        elif isinstance(obj, np.ndarray):
            return obj.tolist()
        elif isinstance(obj, dict):
            return {k: ChartFormatter._convert_numpy_types(v) for k, v in obj.items()}
        elif isinstance(obj, list):
            return [ChartFormatter._convert_numpy_types(item) for item in obj]
        else:
            if hasattr(obj, 'item'):
                try:
                    return obj.item()
                except:
                    pass
            return obj

    @staticmethod
    def _has_null_values(chart_data):
        """Check if chart data contains null values that should exclude it from response"""
        if not isinstance(chart_data, dict):
            return False

        data_array = chart_data.get('data', [])
        if not data_array:
            return True

        for data_item in data_array:
            if isinstance(data_item, dict):
                if 'value' in data_item and data_item['value'] is None:
                    return True
                if 'data_series' in data_item:
                    for series in data_item.get('data_series', []):
                        if not series.get('values') or all(v is None for v in series.get('values', [])):
                            return True
                if 'labels' in data_item and (not data_item['labels'] or len(data_item['labels']) == 0):
                    return True
                if 'rows' in data_item and (not data_item['rows'] or len(data_item['rows']) == 0):
                    return True

        return False

    @staticmethod
    def _is_numeric_column(df: pd.DataFrame, col: str) -> bool:
        """Safely check if a column is numeric, handling complex objects"""
        try:
            return pd.api.types.is_numeric_dtype(df[col])
        except (ValueError, TypeError):
            return False

    @staticmethod
    def _infer_chart_type(df: pd.DataFrame) -> str:
        try:
            if df is None or df.empty:
                return "table"
            numeric_cols = [c for c in df.columns if ChartFormatter._is_numeric_column(df, c)]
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

    @staticmethod
    def _format_label_text(text: str) -> str:
        """
        Format label text by adding spaces between words in camelCase/PascalCase
        and handling various naming conventions dynamically.
        
        Examples:
        - "Totalapprovedamount" -> "Total Approved Amount"
        - "totalApprovedAmount" -> "Total Approved Amount"
        - "TotalApprovedAmount" -> "Total Approved Amount"
        - "total_approved_amount" -> "Total Approved Amount"
        """
        if not text or not isinstance(text, str):
            return str(text)
        text = text.replace('_', ' ').replace('-', ' ')
        formatted = re.sub(r'([a-z0-9])([A-Z])', r'\1 \2', text)
        formatted = re.sub(r'([A-Z]+)([A-Z][a-z])', r'\1 \2', formatted)

        if ' ' not in formatted and len(formatted) > 3:
            formatted = re.sub(r'(total|sum|count|avg|average|min|max|approved|pending|rejected)([a-z])', 
                             r'\1 \2', formatted, flags=re.IGNORECASE)
            if ' ' not in formatted:
                formatted = re.sub(r'(amount|count|date|time|value|price|cost|total|sum|number|qty|quantity)$', 
                                 r' \1', formatted, flags=re.IGNORECASE)

        formatted = ' '.join(word.capitalize() for word in formatted.split())
        return formatted.strip()
    
    @staticmethod
    def _ensure_string_labels(labels: List) -> List[str]:
        """Ensure labels are strings and handle numeric values properly"""
        string_labels = []
        for label in labels:
            if label is None or pd.isna(label):
                string_labels.append("Unknown")
            else:
                string_labels.append(str(label))
        return string_labels

    @staticmethod
    def _format_pie(df: pd.DataFrame, label_columns: Optional[List[str]] = None, value_columns: Optional[List[str]] = None) -> dict:
        if label_columns and all(c in df.columns for c in label_columns):
            label = label_columns[0]
        else:
            label_cols = [c for c in df.columns if not ChartFormatter._is_numeric_column(df, c)]
            label = label_cols[0] if label_cols else df.columns[0]

        if value_columns and all(c in df.columns for c in value_columns):
            value = value_columns[0]
        else:
            value_cols = [c for c in df.columns if ChartFormatter._is_numeric_column(df, c)]
            value = value_cols[0] if value_cols else df.columns[-1]

        raw_labels = df[label].tolist()
        labels = ChartFormatter._ensure_string_labels(raw_labels)
        values = df[value].tolist()

        filtered_labels = []
        filtered_values = []
        for l, v in zip(labels, values):
            if v is not None and not pd.isna(v):
                filtered_labels.append(l)
                filtered_values.append(v)

        labels = ChartFormatter._convert_numpy_types(filtered_labels)
        values = ChartFormatter._convert_numpy_types(filtered_values)

        return {
            "chart_type": "pie",
            "title": ChartFormatter._format_label_text(str(value)) + " by " + ChartFormatter._format_label_text(str(label)) if label and value else "Pie Chart",
            "data": [
                {
                    "labels": labels,
                    "data_series": [
                        {"name": ChartFormatter._format_label_text(str(value)), "values": values}
                    ]
                }
            ]
        }

    @staticmethod
    def _format_bar(df: pd.DataFrame, label_columns: Optional[List[str]] = None, value_columns: Optional[List[str]] = None) -> dict:
        non_numeric_cols = [c for c in df.columns if not ChartFormatter._is_numeric_column(df, c)]
        numeric_cols = [c for c in df.columns if ChartFormatter._is_numeric_column(df, c)]

        if len(df) == 1 and len(non_numeric_cols) == 0 and len(numeric_cols) > 0:
            labels = [ChartFormatter._format_label_text(str(col)) for col in df.columns]
            values = [float(df[col].iloc[0]) if pd.notna(df[col].iloc[0]) else 0 for col in df.columns]

            labels = ChartFormatter._convert_numpy_types(labels)
            values = ChartFormatter._convert_numpy_types(values)

            return {
                "chart_type": "bar",
                "title": "Aggregated Metrics",
                "data": [
                    {
                        "labels": labels,
                        "data_series": [
                            {"name": "Values", "values": values}
                        ]
                    }
                ]
            }

        if label_columns and all(c in df.columns for c in label_columns):
            label_col = label_columns[0]
        else:
            label_col = non_numeric_cols[0] if non_numeric_cols else df.columns[0]

        if value_columns and all(c in df.columns for c in value_columns):
            value_col = value_columns[0]
        else:
            value_col = numeric_cols[0] if numeric_cols else df.columns[-1] if len(df.columns) > 1 else df.columns[0]
        
        raw_labels = df[label_col].tolist()
        labels = ChartFormatter._ensure_string_labels(raw_labels)
        values = df[value_col].tolist()
        
        filtered_labels = []
        filtered_values = []
        for l, v in zip(labels, values):
            if v is not None and not pd.isna(v):
                filtered_labels.append(l)
                filtered_values.append(float(v) if isinstance(v, (int, float)) else v)
        
        labels = ChartFormatter._convert_numpy_types(filtered_labels)
        values = ChartFormatter._convert_numpy_types(filtered_values)
        
        return {
            "chart_type": "bar",
            "title": ChartFormatter._format_label_text(str(value_col)) + " by " + ChartFormatter._format_label_text(str(label_col)) if value_col and label_col else "Bar Chart",
            "data": [
                {
                    "labels": labels,
                    "data_series": [
                        {"name": ChartFormatter._format_label_text(str(value_col)), "values": values}
                    ]
                }
            ]
        }

    @staticmethod
    def _format_table(df: pd.DataFrame, title: Optional[str] = None) -> dict:
        columns = [ChartFormatter._format_label_text(str(c)) for c in df.columns]
        col_mapping = {str(orig): formatted for orig, formatted in zip(df.columns, columns)}
        
        rows = [
            {col_mapping[str(k)]: (v.isoformat() if isinstance(v, (datetime.date, datetime.datetime)) else v) for k, v in row.items()}
            for row in df.to_dict(orient="records")
        ]
        
        filtered_rows = []
        for row in rows:
            if not all(v is None or pd.isna(v) if not isinstance(v, str) else False for v in row.values()):
                filtered_row = {}
                for k, v in row.items():
                    if v is None or (not isinstance(v, str) and pd.isna(v)):
                        filtered_row[k] = "N/A"
                    else:
                        filtered_row[k] = v
                filtered_rows.append(filtered_row)
        
        rows = ChartFormatter._convert_numpy_types(filtered_rows)

        if title is None:
            if len(columns) > 0:
                main_cols = columns[0:3]
                if len(columns) > 3:
                    title = f"{', '.join(main_cols)} and More"
                else:
                    title = ' & '.join(main_cols)
            else:
                title = "Data Table"
        
        return {
            "chart_type": "table",
            "title": title,
            "data": [
                {
                    "columns": columns,
                    "rows": rows
                }
            ]
        }

    @staticmethod
    def _format_grouped_bar(df: pd.DataFrame, label_columns: Optional[List[str]] = None, value_columns: Optional[List[str]] = None) -> dict:
        numeric_cols = [c for c in df.columns if ChartFormatter._is_numeric_column(df, c)]
        
        if value_columns and all(c in df.columns for c in value_columns):
            value_col = value_columns[0]
        else:
            value_col = numeric_cols[0] if numeric_cols else df.columns[-1]

        if label_columns and len(label_columns) >= 2 and all(c in df.columns for c in label_columns[:2]):
            group_col, series_col = label_columns[0], label_columns[1]
        else:
            cat_cols = [c for c in df.columns if c != value_col]
            if len(cat_cols) < 2:
                return ChartFormatter._format_bar(df, label_columns=label_columns, value_columns=value_columns)
            group_col, series_col = cat_cols[0], cat_cols[1]
            
        pivot = df.pivot_table(index=group_col, columns=series_col, values=value_col, aggfunc='sum', fill_value=0)
        
        raw_labels = pivot.index.tolist()
        labels = ChartFormatter._ensure_string_labels(raw_labels)
        
        data_series = [
            {"name": ChartFormatter._format_label_text(str(col)), "values": pivot[col].tolist()} for col in pivot.columns
        ]
        
        filtered_data_series = []
        for series in data_series:
            values = series.get('values', [])
            if any(v is not None and not pd.isna(v) and v != 0 for v in values):
                filtered_values = [0 if v is None or pd.isna(v) else v for v in values]
                filtered_data_series.append({
                    "name": series['name'],
                    "values": filtered_values
                })
        
        labels = ChartFormatter._convert_numpy_types(labels)
        data_series = ChartFormatter._convert_numpy_types(filtered_data_series)
        
        return {
            "chart_type": "grouped_bar",
            "title": ChartFormatter._format_label_text(str(value_col)) + " by " + ChartFormatter._format_label_text(str(group_col)) + " grouped by " + ChartFormatter._format_label_text(str(series_col)) if value_col and group_col and series_col else "Grouped Bar Chart",
            "data": [
                {
                    "labels": labels,
                    "data_series": data_series
                }
            ]
        }

    @staticmethod
    def _format_card(df: pd.DataFrame, label_columns: Optional[List[str]] = None, value_columns: Optional[List[str]] = None) -> dict:
        if df.empty:
            return {"chart_type": "card", "data": [{"label": "Value", "value": 0}]}  
        
        if value_columns and all(c in df.columns for c in value_columns):
            col = value_columns[0]
        else:
            col = df.columns[0]
            
        val = df[col].iloc[0]
        formatted_label = ChartFormatter._format_label_text(str(col))
        
        if val is None or pd.isna(val):
            return {"chart_type": "card", "data": [{"label": formatted_label, "value": 0}]}
        
        val = ChartFormatter._convert_numpy_types(val)
        return {
            "chart_type": "card",
            "data": [
                {"label": formatted_label, "value": val}
            ]
        }

    @staticmethod
    def _format_line(df: pd.DataFrame, label_columns: Optional[List[str]] = None, value_columns: Optional[List[str]] = None) -> dict:
        """Format data for line chart with proper date handling"""
        if df.empty:
            return {"chart_type": "line", "data": [{"labels": [], "data_series": []}]}

        if label_columns and value_columns:
            if all(c in df.columns for c in label_columns + value_columns):
                if set(label_columns) == {'Year', 'Month'}:
                    df['combined_label'] = df['Year'].astype(str) + '-' + df['Month'].astype(str).str.zfill(2)
                    label_col = 'combined_label'
                else:
                    label_col = label_columns[0]
                value_col = value_columns[0]
            else:
                label_col = df.columns[0]
                value_col = df.columns[1] if len(df.columns) > 1 else df.columns[0]
        else:
            label_col = df.columns[0]
            numeric_cols = [c for c in df.columns if ChartFormatter._is_numeric_column(df, c) and c != label_col]
            value_col = numeric_cols[0] if numeric_cols else df.columns[1] if len(df.columns) > 1 else df.columns[0]

        raw_labels = df[label_col].astype(str).tolist()
        parsed_dates = []
        original_labels = []
        
        for s in raw_labels:
            try:
                dt = datetime.datetime.strptime(s.strip(), "%d-%m-%Y")
                parsed_dates.append(dt)
                original_labels.append(s)
            except:
                try:
                    dt = datetime.datetime.strptime(s.strip(), "%Y-%m-%d")
                    parsed_dates.append(dt)
                    original_labels.append(s)
                except:
                    try:
                        dt = datetime.datetime.strptime(s.strip(), "%Y-%m")
                        parsed_dates.append(dt)
                        original_labels.append(s)
                    except:
                        parsed_dates.append(s)
                        original_labels.append(s)
        temp_df = pd.DataFrame({
            "parsed_date": parsed_dates,
            "label": original_labels,
            "value": df[value_col].tolist()
        })
        temp_df = temp_df.sort_values("parsed_date")
        formatted_labels = []
        for parsed, original in zip(temp_df["parsed_date"].tolist(), temp_df["label"].tolist()):
            if isinstance(parsed, datetime.datetime):
                if parsed.day == 1 and all(isinstance(d, datetime.datetime) and d.day == 1 for d in temp_df["parsed_date"] if isinstance(d, datetime.datetime)):
                    formatted_labels.append(parsed.strftime("%b %Y"))
                else:
                    formatted_labels.append(parsed.strftime("%d-%m-%Y"))
            else:
                formatted_labels.append(str(parsed))
        
        labels = ChartFormatter._ensure_string_labels(formatted_labels)
        values = temp_df["value"].tolist()

        filtered_labels = [l for l, v in zip(labels, values) if v is not None and not pd.isna(v)]
        filtered_values = [v for v in values if v is not None and not pd.isna(v)]
        
        labels = ChartFormatter._convert_numpy_types(filtered_labels)
        values = ChartFormatter._convert_numpy_types(filtered_values)
        
        return {
            "chart_type": "line",
            "title": ChartFormatter._format_label_text(str(value_col)) + " by " + ChartFormatter._format_label_text(str(label_col)) if value_col and label_col else "Line Chart",
            "data": [{
                "labels": labels,
                "data_series": [{"name": ChartFormatter._format_label_text(str(value_col)), "values": values}]
            }]
        }

    @staticmethod
    def dataframe_to_chart_payload(df: pd.DataFrame, chart_type: Optional[str] = None, chart_meta: Optional[dict] = None) -> dict:
        """
        Main entry point to convert a DataFrame into a chart payload.
        Dispatches to the correct formatting method based on chart_type.
        """
        if df is None or df.empty:
            return {
                "chart_type": "table",
                "data": [{
                    "columns": [],
                    "rows": []
                }]
            }

        if chart_type is None:
            chart_type = ChartFormatter._infer_chart_type(df)
        if chart_meta and chart_meta.get("chart_type"):
            chart_type = chart_meta["chart_type"]
        formatters = {
            "pie": ChartFormatter._format_pie,
            "bar": ChartFormatter._format_bar,
            "line": ChartFormatter._format_line,
            "grouped_bar": ChartFormatter._format_grouped_bar,
            "card": ChartFormatter._format_card,
            "table": ChartFormatter._format_table,
        }

        formatter = formatters.get(chart_type.lower())
        if not formatter:
            logger.warning(f"Unknown chart type: {chart_type}, falling back to table")
            formatter = ChartFormatter._format_table
        
        label_cols = (chart_meta or {}).get("label_columns", [])
        value_cols = (chart_meta or {}).get("value_columns", [])

        try:
            if chart_type in ["pie", "bar", "line", "grouped_bar", "card"] and (label_cols or value_cols):
                result = formatter(df, label_columns=label_cols, value_columns=value_cols)
            else:
                result = formatter(df)
        except Exception as e:
            logger.error(f"Formatter {chart_type} failed: {e}, falling back to table")
            result = ChartFormatter._format_table(df)

        if ChartFormatter._has_null_values(result):
            logger.warning("Chart contains null values, falling back to table")
            result = ChartFormatter._format_table(df)

        return result

class MongoTalksightGenerator:
    def __init__(self, mongo_url: str, database_name: str):
        self.mongo_url = mongo_url
        self.database_name = database_name
        self.client = None
        self.db = None
        # self.model = genai.GenerativeModel('gemini-2.5-flash')
        self.validator = QuestionValidator()
 
    def connect(self):
        if self.client is None:
            self.client = pymongo.MongoClient(self.mongo_url)
            self.db = self.client[self.database_name]
        return self.db
 
    def close(self):
        if self.client is not None:
            self.client.close()
            self.client = None
            self.db = None

    def _extract_metadata_map(self, metadata: Any) -> Dict[str, List[Dict[str, Any]]]:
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
                    name = item.get('collection') or item.get('name') or item.get('table')
                    data = item.get('data') or item.get('sample') or item.get('records')
                    if name and isinstance(data, list):
                        result[str(name)] = [self._safe_json(d) for d in data if isinstance(d, dict)]
                return result
            return {}
        except Exception:
            return {}

    def schema_from_metadata(self, collection_name: str, metadata: Any, limit: int = 2) -> Dict[str, Any]:
        """Convert metadata from main.py into schema format for AI"""
        try:
            samples_map = self._extract_metadata_map(metadata)
            if collection_name not in samples_map:
                logger.warning(f"No metadata for collection {collection_name}")
                return {"error": f"No metadata for collection {collection_name}"}
            
            samples = samples_map[collection_name][:limit]
            if not samples:
                logger.warning(f"No samples found for collection {collection_name}")
                return {"error": f"No samples for collection {collection_name}"}
        except Exception as e:
            logger.error(f"Error extracting metadata for {collection_name}: {e}")
            return {"error": f"Metadata extraction failed for {collection_name}: {str(e)}"}
        
        fields_info = []
        field_types: Dict[str, str] = {}
        
        for doc in samples:
            for key, value in doc.items():
                if key != "_id" and key not in field_types:
                    field_type = type(value).__name__
                    field_types[key] = field_type
                    
                    field_info = {
                        "field": key,
                        "type": field_type,
                        "is_numeric": isinstance(value, (int, float)) and not isinstance(value, bool),
                        "is_categorical": isinstance(value, (str, bool)) or (isinstance(value, str) and len(value) < 50),
                        "is_date": False
                    }
                    
                    if isinstance(value, str):
                        if re.search(r'\d{4}-\d{2}-\d{2}', value) or re.search(r'\d{2}/\d{2}/\d{4}', value):
                            field_info["is_date"] = True
                    elif isinstance(value, datetime.datetime):
                        field_info["type"] = "datetime"
                        field_info["is_date"] = True
                    
                    fields_info.append(field_info)
        
        return {
            "collection_name": collection_name,
            "fields": fields_info,
            "sample_data": samples,
            "total_samples": len(samples)
        }

    def schemas_from_metadata(self, allowed_collections: List[str] | None, metadata: Any, limit: int = 2) -> Dict[str, Dict[str, Any]]:
        """Build schemas for all allowed collections from metadata"""
        try:
            samples_map = self._extract_metadata_map(metadata)
            schemas: Dict[str, Dict[str, Any]] = {}
            if not samples_map:
                logger.warning("No samples found in metadata")
                return {}
            names = list(samples_map.keys())
            if allowed_collections:
                allowed_set = set(allowed_collections)
                names = [n for n in names if n in allowed_set]
            for name in names:
                try:
                    schema = self.schema_from_metadata(name, samples_map, limit=limit)
                    if schema and "error" not in schema:
                        schemas[name] = schema
                    else:
                        logger.warning(f"Skipping collection {name} due to schema error: {schema}")
                except Exception as e:
                    logger.warning(f"Error building schema for collection {name}: {e}")
                    continue
            return schemas
        except Exception as e:
            logger.error(f"Error in schemas_from_metadata: {e}")
            return {}

    def _create_basic_schema_from_db(self, collection_name: str) -> Dict[str, Any]:
        """Create a basic schema by sampling documents from the database directly"""
        try:
            db = self.connect()
            collection = db[collection_name]
            
            sample_docs = list(collection.find().limit(3))
            
            if not sample_docs:
                logger.warning(f"No documents found in collection {collection_name}")
                return {"error": f"No documents in collection {collection_name}"}
            
            fields_info = []
            field_types: Dict[str, str] = {}
            
            for doc in sample_docs:
                for key, value in doc.items():
                    if key != "_id" and key not in field_types:
                        field_type = type(value).__name__
                        field_types[key] = field_type
                        
                        field_info = {
                            "field": key,
                            "type": field_type,
                            "is_numeric": isinstance(value, (int, float)) and not isinstance(value, bool),
                            "is_categorical": isinstance(value, (str, bool)) or (isinstance(value, str) and len(value) < 50),
                            "is_date": False
                        }
                        
                        if isinstance(value, str):
                            if re.search(r'\d{4}-\d{2}-\d{2}', value) or re.search(r'\d{2}/\d{2}/\d{4}', value):
                                field_info["is_date"] = True
                        elif isinstance(value, datetime.datetime):
                            field_info["type"] = "datetime"
                            field_info["is_date"] = True
                        
                        fields_info.append(field_info)
            
            clean_samples = []
            for doc in sample_docs:
                clean_doc = {}
                for k, v in doc.items():
                    if isinstance(v, ObjectId):
                        clean_doc[k] = str(v)
                    else:
                        clean_doc[k] = v
                clean_samples.append(clean_doc)
            
            logger.info(f"Created basic schema for {collection_name} with {len(fields_info)} fields")
            
            return {
                "collection_name": collection_name,
                "fields": fields_info,
                "sample_data": clean_samples,
                "total_samples": len(clean_samples)
            }
            
        except Exception as e:
            logger.error(f"Error creating basic schema for {collection_name}: {e}")
            return {"error": f"Failed to create schema: {str(e)}"}

    def identify_required_collections(self, question: str, all_schema_info: Dict[str, Any], allowed_collections: List[str]) -> Dict[str, Any]:
        """Enhanced collection identification that can detect multi-collection queries"""
        global required_token_count
        try:
            detection_prompt = f"""
            You are a multi-collection query analyzer. Analyze the user question and determine ALL collections that need to be queried to answer it completely.

            USER QUESTION: "{question}"

            AVAILABLE COLLECTIONS AND THEIR SCHEMAS:
            {json.dumps(all_schema_info, default=str, indent=2)}

            ANALYSIS RULES:
            1. Look for entities that span multiple collections (e.g., "customers" and "orders")
            2. Identify relationships between collections (customer_id in orders connecting to customers)
            3. For questions asking about relationships, multiple collections are usually needed
            4. Consider JOIN-like operations needed to answer the question
            5. Be flexible with misspelled collection names or field references

            EXAMPLES:
            - "Which customers have placed multiple orders" -> NEEDS: customers, orders (relationship query)
            - "Show customer demographics and their purchase history" -> NEEDS: customers, orders
            - "Top selling products by customer region" -> NEEDS: customers, orders, products
            - "Total revenue by product category" -> NEEDS: orders (if it has product info) OR orders + products
            - "Customer age distribution" -> NEEDS: customers (single collection)

            RESPONSE FORMAT (JSON only):
            {{
                "required_collections": ["collection1", "collection2"],
                "primary_collection": "main_collection_name",
                "analysis": "Brief explanation of why these collections are needed",
                "query_type": "single_collection" or "multi_collection"
            }}

            Return ONLY the JSON response.
            """

            response = generate_content_with_fallback(detection_prompt)
            print("AI required token count:", response.usage_metadata)
            required_token_count = response.usage_metadata.prompt_token_count + response.usage_metadata.candidates_token_count
            print("Final token count requied:", required_token_count)
            result_text = response.text.strip()
            
            # json_match = re.search(r'```json\s*(.*?)\s*```', result_text, re.DOTALL)
            # if json_match:
            #     json_str = json_match.group(1)
            # else:
            #     start_idx = result_text.find('{')
            #     end_idx = result_text.rfind('}')
            #     if start_idx != -1 and end_idx != -1:
            #         json_str = result_text[start_idx:end_idx+1]
            #     else:
            #         logger.error("Could not parse collection detection response")
            #         return self._get_fallback_collection_info(allowed_collections)
            try:
                detection_result = parse_json_response(response.text.strip())
            except ValueError:
                logger.warning("Failed to parse JSON", exc_info=True)
                return {"error": "Could not parse AI response"}
                        
            # detection_result = json.loads(json_str)
            
            required_collections = detection_result.get("required_collections", [])
            valid_collections = []
            
            for collection_name in required_collections:
                if collection_name in allowed_collections:
                    valid_collections.append(collection_name)
            
            if not valid_collections:
                valid_collections = [allowed_collections[0]] if allowed_collections else []
            
            return {
                "required_collections": valid_collections,
                "primary_collection": valid_collections[0] if valid_collections else None,
                "analysis": detection_result.get("analysis", "Auto-detected collection requirements"),
                "query_type": detection_result.get("query_type", "single_collection" if len(valid_collections) <= 1 else "multi_collection")
            }
            
        except Exception as e:
            logger.error(f"Error in collection identification: {e}")
            if _is_api_key_error(str(e)):
                return {"error": "Server is busy, please try after some time"}
            return self._get_fallback_collection_info(allowed_collections)
    
    def _get_fallback_collection_info(self, allowed_collections):
        """Fallback collection info when detection fails"""
        return {
            "required_collections": [allowed_collections[0]] if allowed_collections else [],
            "primary_collection": allowed_collections[0] if allowed_collections else None,
            "analysis": "Fallback to first available collection",
            "query_type": "single_collection"
        }

    def _detect_join_relationships(self, collections: List[str], meta_schemas: Dict[str, Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Detect potential join relationships between collections"""
        relationships = []
        
        for i, coll1 in enumerate(collections):
            for coll2 in collections[i+1:]:
                schema1 = meta_schemas.get(coll1, {})
                schema2 = meta_schemas.get(coll2, {})
                
                fields1 = {f.get("field", "").lower() for f in schema1.get("fields", [])}
                fields2 = {f.get("field", "").lower() for f in schema2.get("fields", [])}
                
                common_fields = fields1.intersection(fields2)
                join_candidates = []
                
                join_patterns = [
                    'id', 'user_id', 'customer_id', 'product_id', 'order_id',
                    'name', 'code', 'email', 'username'
                ]
                
                for field in common_fields:
                    if any(pattern in field for pattern in join_patterns):
                        join_candidates.append(field)
                
                for field1 in fields1:
                    if f"{coll2}_id" in field1 or f"{coll2}id" in field1:
                        join_candidates.append(field1)
                
                for field2 in fields2:
                    if f"{coll1}_id" in field2 or f"{coll1}id" in field2:
                        join_candidates.append(field2)
                
                if join_candidates:
                    relationships.append({
                        "left_collection": coll1,
                        "right_collection": coll2,
                        "join_fields": join_candidates
                    })
        
        return relationships

    def generate_multi_collection_pipeline(self, question: str, collections: List[str], meta_schemas: Dict[str, Dict[str, Any]], user_id=None, chat_id=None,currency_instruction: str = "") -> Dict[str, Any]:
        """Generate pipeline for multi-collection queries with proper joins"""
        global pipeline_token_count
        try:
            relationships = self._detect_join_relationships(collections, meta_schemas)
            
            collections_info = {}
            for coll in collections:
                schema = meta_schemas.get(coll, {})
                collections_info[coll] = {
                    "fields": [f.get("field", "") for f in schema.get("fields", [])],
                    "sample_data": schema.get("sample_data", [])[:2]
                }
            
            history_context = self._get_previous_history_context(user_id, chat_id)
            
            prompt = f"""
                Create a MongoDB aggregation pipeline that joins multiple collections to answer the user's question.

                QUESTION: "{question}"

                {currency_instruction}

                CURRENT DATE CONTEXT:
                - Today's date: October 30, 2025 (30-10-2025)
                - Available data date range: January 3, 2023 (03-01-2023) to March 22, 2028 (22-03-2028)
                - Date fields in database are stored as strings in DD-MM-YYYY format (e.g., "07-10-2025")
                - When user asks for relative dates (e.g., "last 6 months", "this year", "past year"):
                * Calculate from October 30, 2025 (30-10-2025) backwards
                * "last 6 months" = 30-04-2025 to 30-10-2025
                * "last 3 months" = 30-07-2025 to 30-10-2025
                * "this year" = 01-01-2025 to 30-10-2025
                * "last year" = 01-01-2024 to 31-12-2024
                * "past 12 months" = 30-10-2024 to 30-10-2025
                
                DATE FILTERING IN MONGODB:
                - ALWAYS convert string dates to Date objects first using $dateFromString with format "%d-%m-%Y"
                - For date ranges, use $dateSubtract with $$NOW for relative date calculations
                - Example date conversion and filtering for past 12 months:
                {{
                    "$addFields": {{
                        "parsedDate": {{
                            "$dateFromString": {{
                                "dateString": "$dateField",
                                "format": "%d-%m-%Y",
                                "onError": null,
                                "onNull": null
                            }}
                        }}
                    }}
                }},
                {{
                    "$match": {{
                        "$expr": {{
                            "$and": [
                                {{"$gte": ["$parsedDate", {{"$dateSubtract": {{"startDate": "$$NOW", "unit": "month", "amount": 12}}}}]}},
                                {{"$lte": ["$parsedDate", "$$NOW"]}}
                            ]
                        }}
                    }}
                }}
                - For date comparisons, ALWAYS use $dateFromString to parse DD-MM-YYYY format
                - Format string MUST be "%d-%m-%Y" (day-month-year with dashes)

                COLLECTIONS AND THEIR SCHEMAS:
                {json.dumps(collections_info, indent=2)}

                DETECTED RELATIONSHIPS:
                {json.dumps(relationships, indent=2)}

                {history_context}

                CRITICAL MONGODB SYNTAX RULES:
                1. NEVER use $date - use field names directly
                2. For date operations, use $dateToString, $year, $month, $dayOfMonth
                3. Always validate field names exist in the target collection
                4. Use proper aggregation pipeline structure
                5. For multi-collection queries, use $lookup to join collections
                6. NEVER generate queries that will return null values - use proper aggregation with $sum, $count, $avg
                7. For $addFields with conditions, use proper $cond syntax:
                {{"$cond": {{"if": {{"$gte": ["$field", value]}}, "then": result1, "else": result2}}}}
                8. For complex conditions in $addFields, wrap in $cond operator
                9. For date comparisons, use $gte, $lte, $gt, $lt operators directly on date fields
                10. Be flexible with field name variations (e.g., "DueDate" vs "due_date" vs "due date")
                11. IMPORTANT: For questions asking "Are there any..." or "What is the total...", always return results even if the answer is zero - use $group with conditional sums instead of $match filters
                12. For date parsing, use $dateFromString with proper format strings like "%d-%m-%Y" for DD-MM-YYYY format
                13. IMPORTANT: NEVER include leading or trailing spaces in JSON keys (e.g., use "$match", NOT " $match")

                INSTRUCTIONS:
                1. IMPORTANT: Be tolerant of spelling mistakes, typos, and grammatical errors in the user question - focus on understanding the intent
                2. Start with the primary collection (most relevant to the question)
                3. Use $lookup stages to join with other collections
                4. Use proper join conditions based on detected relationships
                5. Use $unwind for array fields if needed
                6. Apply $match, $group, $sort, and $project as needed
                7. Ensure the final result directly answers the user's question

                LIMIT HANDLING RULES:
                - If user asks for "overall", "total", "all", or general questions WITHOUT specifying a limit, automatically add {{"$limit": 10}} at the end to prevent chart distortion with large datasets
                - If user specifies a specific limit (e.g., "top 3", "first 10", "cheapest 5"), use that exact limit: {{"$limit": user_specified_number}}
                - For pie charts, bar charts, and other visualizations, limiting results is crucial for readability
                - Examples:
                * "overall customer orders" → add {{"$limit": 10}}
                * "total sales by customer" → add {{"$limit": 10}}
                * "top 5 customers by orders" → add {{"$limit": 5}}
                * "show me 10 highest sales" → add {{"$limit": 10}}

                MONGODB $lookup SYNTAX:
                {{
                    "$lookup": {{
                        "from": "target_collection",
                        "localField": "local_field",
                        "foreignField": "foreign_field", 
                        "as": "joined_data"
                    }}
                }}

                CORRECT $addFields SYNTAX FOR CONDITIONS:
                {{
                    "$addFields": {{
                        "ageRange": {{
                            "$cond": {{
                                "if": {{"$gte": ["$age", 18]}},
                                "then": "Adult",
                                "else": "Minor"
                            }}
                        }}
                    }}
                }}

                EXAMPLE MULTI-COLLECTION PIPELINE:
                [
                    {{"$lookup": {{"from": "orders", "localField": "customer_id", "foreignField": "customer_id", "as": "customer_orders"}}}},
                    {{"$unwind": "$customer_orders"}},
                    {{"$group": {{"_id": "$name", "total_orders": {{"$sum": 1}}}}}},
                    {{"$project": {{"customer_name": "$_id", "total_orders": 1, "_id": 0}}}},
                    {{"$sort": {{"total_orders": -1}}}},
                    {{"$limit": 10}}
                ]

                FIELD NAMING CONVENTION:
                - When creating new field names in $project or $group stages, ALWAYS use snake_case or properly spaced names
                - Examples: Use "total_approved_amount" or "Total Approved Amount" instead of "Totalapprovedamount"
                - Use "customer_count" instead of "customercount"
                - Use "average_age" instead of "averageage"
                - This ensures field names are human-readable in the final output

                Return ONLY this JSON format:
                {{
                    "query": [<aggregation pipeline stages>],
                    "primary_collection": "collection_name"
                }}
                """
            generation_config = genai.types.GenerationConfig(
                temperature=0.1,
            )
            response = generate_content_with_fallback(prompt, generation_config=generation_config)
            print("AI pipeline token count:", response.usage_metadata)
            pipeline_token_count = response.usage_metadata.prompt_token_count + response.usage_metadata.candidates_token_count
            print("Final token count pipeline:", pipeline_token_count)
            text = self._clean_code_block(response.text.strip())
            
            try:
                result = parse_json_response(response.text.strip())
            except ValueError:
                logger.warning("Failed to parse JSON", exc_info=True)
                return {"error": "Could not parse AI response"}

            if isinstance(result, dict) and "error" in result:
                return {"error": "please ask relevant question"}
            
            if not isinstance(result, dict) or "query" not in result:
                return {"error": "please ask relevant question"}
            
            if "primary_collection" not in result:
                result["primary_collection"] = collections[0]
            
            # Debug logging as requested by user
            print(f"\n[MONGODB PIPELINE] Generated for collections: {collections}")
            print(f"Pipeline: {json.dumps(result.get('query', []), indent=2)}\n")
            
            return result
            
        except Exception as e:
            logger.error(f"Failed to generate multi-collection pipeline: {str(e)}", exc_info=True)
            if _is_api_key_error(str(e)):
                return {"error": "Server is busy, please try after some time"}
            return {"error": f"Failed to fetch data: {str(e)}"}

    def generate_single_collection_pipeline(self, question: str, collection_name: str, schema_info: Dict[str, Any], user_id=None, chat_id=None,currency_instruction: str = "") -> Dict[str, Any]:
        """Generate pipeline for single collection queries with improved validation"""
        global single_token_count
        try:
            fields = [f["field"] for f in schema_info.get("fields", [])]
            sample = schema_info.get("sample_data", [])

            history_context = self._get_previous_history_context(user_id, chat_id)
            
            prompt = f"""
            You are an expert MongoDB data analyst. Create a precise aggregation pipeline for the user's question.

            COLLECTION: {collection_name}

            AVAILABLE FIELDS: {fields}

            SAMPLE DATA:
            {json.dumps(sample, indent=2)}

            USER QUESTION: {question}

            {currency_instruction}

            CURRENT DATE CONTEXT:
            - Today's date: October 30, 2025 (30-10-2025)
            - Available data date range: January 3, 2023 (03-01-2023) to March 22, 2028 (22-03-2028)
            - Date fields in database are stored as strings in DD-MM-YYYY format (e.g., "07-10-2025")

            **CRITICAL DATE HANDLING RULES - READ CAREFULLY:**

            RULE 1: NEVER use $$NOW with $dateSubtract - it causes empty results
            RULE 2: Use year/month/quarter comparisons instead of date ranges
            RULE 3: Parse dates FIRST, extract components SECOND, filter THIRD
            RULE 4: Group by time periods BEFORE strict filtering when possible

            **THREE-STEP DATE HANDLING PATTERN:**

            STEP 1 - Parse the date field (ALWAYS include onError: null):
            {{
                "$addFields": {{
                    "parsedDateField": {{
                        "$dateFromString": {{
                            "dateString": "$originalDateField",
                            "format": "%d-%m-%Y",
                            "onError": null,
                            "onNull": null
                        }}
                    }}
                }}
            }}

            STEP 2 - Extract time components for filtering:
            {{
                "$addFields": {{
                    "year": {{"$year": "$parsedDateField"}},
                    "month": {{"$month": "$parsedDateField"}},
                    "quarter": {{"$ceil": {{"$divide": [{{"$month": "$parsedDateField"}}, 3]}}}}
                }}
            }}

            STEP 3 - Filter using simple numeric comparisons:
            {{
                "$match": {{
                    "year": 2025,  # For "this year"
                    "month": {{"$lte": 10}}  # Up to October (current month)
                }}
            }}

            **RELATIVE DATE CALCULATIONS (Use these exact patterns):**

            For "this year" (2025):
            → Filter: {{"year": 2025, "month": {{"$lte": 10}}}}

            For "last year" (2024):
            → Filter: {{"year": 2024}}
            → OR: {{"$expr": {{"$eq": [{{"$year": "$parsedDate"}}, 2024]}}}}

            For "past 6 months" (May-Oct 2025):
            → Filter: {{
                "$or": [
                    {{"year": 2025, "month": {{"$gte": 5, "$lte": 10}}}},
                    {{"year": {{"$gt": 2025}}}}
                ]
            }}

            For "past 12 months" (Nov 2024 - Oct 2025):
            → Filter: {{
                "$or": [
                    {{"year": 2024, "month": {{"$gte": 11}}}},
                    {{"year": 2025, "month": {{"$lte": 10}}}}
                ]
            }}

            For "Q1, Q2, Q3 this year":
            → Filter: {{"year": 2025, "quarter": {{"$in": [1, 2, 3]}}}}

            **REMEMBER:**
            - Parse dates with onError: null
            - Extract year/month IMMEDIATELY after parsing
            - Filter using year/month numbers, NOT date ranges
            - Group BEFORE filtering when showing trends
            - Always sort by time periods: {{"$sort": {{"_id": 1}}}}

            {history_context}

            CRITICAL MONGODB SYNTAX RULES:
            1. NEVER use $date - use field names directly
            2. For date operations, use $dateToString, $year, $month, $dayOfMonth
            3. Always validate field names exist in the available fields list
            4. Use proper aggregation pipeline structure
            5. NEVER generate queries that will return null values - use proper aggregation with $sum, $count, $avg
            6. For comparison questions, ensure ALL categories are included
            7. For $addFields with conditions, use proper $cond syntax:
            {{"$cond": {{"if": {{"$gte": ["$field", value]}}, "then": result1, "else": result2}}}}
            8. NEVER use multiple conditions in one object - wrap each condition properly
            9. For age ranges or categorization, use $switch or nested $cond operators
            10. For date comparisons, use $gte, $lte, $gt, $lt operators directly on date fields
            11. Be flexible with field name variations (e.g., "DueDate" vs "due_date" vs "due date")
            12. For financial exposure calculations, use $sum to aggregate amounts
            13. IMPORTANT: For questions asking "Are there any..." or "What is the total...", always return results even if the answer is zero - use $group with conditional sums instead of $match filters
            14. For date parsing, use $dateFromString with proper format strings like "%d-%m-%Y" for DD-MM-YYYY format

            REFERENCE QUERY EXAMPLES:
            Use these patterns when encountering similar questions:

            EXAMPLE 1 - Month-over-Month (MoM) Analysis:
            Question: "Show total premium collected month-over-month"
            Pipeline:
            [  
                {{  
                    "$addFields": {{  
                        "parsedDate": {{  
                            "$dateFromString": {{  
                                "dateString": "$Admission Date",  
                                "format": "%d-%m-%Y"  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$group": {{  
                        "_id": {{  
                            "year": {{"$year": "$parsedDate"}},  
                            "month": {{"$month": "$parsedDate"}}  
                        }},  
                        "total_premium": {{"$sum": "$Claimed Amount"}},  
                        "count": {{"$sum": 1}}  
                    }}  
                }},  
                {{"$sort": {{"_id.year": 1, "_id.month": 1}} }},  
                {{  
                    "$setWindowFields": {{  
                        "sortBy": {{"_id.year": 1, "_id.month": 1}},  
                        "output": {{  
                            "previous_month_premium": {{  
                                "$shift": {{  
                                    "output": "$total_premium",  
                                    "by": -1  
                                }}  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$addFields": {{  
                        "mom_change": {{  
                            "$cond": {{  
                                "if": {{"$gt": ["$previous_month_premium", 0]}},  
                                "then": {{  
                                    "$round": [  
                                        {{  
                                            "$multiply": [  
                                                {{  
                                                    "$divide": [  
                                                        {{"$subtract": ["$total_premium", "$previous_month_premium"]}},  
                                                        "$previous_month_premium"  
                                                    ]  
                                                }},  
                                                100  
                                            ]  
                                        }},  
                                        2  
                                    ]  
                                }},  
                                "else": null  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$project": {{  
                        "_id": 0,  
                        "year": "$_id.year",  
                        "month": "$_id.month",  
                        "total_premium": 1,  
                        "previous_month_premium": 1,  
                        "mom_change": 1,  
                        "policy_count": "$count"  
                    }}  
                }}  
            ]

            EXAMPLE 2 - Year-over-Year (YoY) Analysis:
            Question: "Compare premium year-over-year"
            Pipeline:
            [  
                {{  
                    "$addFields": {{  
                        "parsedDate": {{  
                            "$dateFromString": {{  
                                "dateString": "$Admission Date",  
                                "format": "%d-%m-%Y"  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$group": {{  
                        "_id": {{  
                            "year": {{"$year": "$parsedDate"}},  
                            "month": {{"$month": "$parsedDate"}}  
                        }},  
                        "total_premium": {{"$sum": "$Claimed Amount"}},  
                        "count": {{"$sum": 1}}  
                    }}  
                }},  
                {{"$sort": {{"_id.year": 1, "_id.month": 1}} }},  
                {{  
                    "$setWindowFields": {{  
                        "partitionBy": "$_id.month",  
                        "sortBy": {{"_id.year": 1}},  
                        "output": {{  
                            "previous_year_premium": {{  
                                "$shift": {{  
                                    "output": "$total_premium",  
                                    "by": -1  
                                }}  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$addFields": {{  
                        "yoy_change": {{  
                            "$cond": {{  
                                "if": {{"$gt": ["$previous_year_premium", 0]}},  
                                "then": {{  
                                    "$round": [  
                                        {{  
                                            "$multiply": [  
                                                {{  
                                                    "$divide": [  
                                                        {{"$subtract": ["$total_premium", "$previous_year_premium"]}},  
                                                        "$previous_year_premium"  
                                                    ]  
                                                }},  
                                                100  
                                            ]  
                                        }},  
                                        2  
                                    ]  
                                }},  
                                "else": null  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$project": {{  
                        "_id": 0,  
                        "year": "$_id.year",  
                        "month": "$_id.month",  
                        "total_premium": 1,  
                        "previous_year_premium": 1,  
                        "yoy_change": 1,  
                        "policy_count": "$count"  
                    }}  
                }}  
            ]

            EXAMPLE 3 - Year-to-Date (YTD) Comparison:
            Question: "Show year-to-date premium comparison"
            Pipeline:
            [  
                {{  
                    "$addFields": {{  
                        "parsedDate": {{  
                            "$dateFromString": {{  
                                "dateString": "$Admission Date",  
                                "format": "%d-%m-%Y"  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$match": {{  
                        "parsedDate": {{  
                            "$gte": {{"$dateFromString": {{"dateString": "01-01-2024", "format": "%d-%m-%Y"}} }},  
                            "$lte": "$$NOW"  
                        }}  
                    }}  
                }},  
                {{  
                    "$group": {{  
                        "_id": {{"$year": "$parsedDate"}},  
                        "ytd_premium": {{"$sum": "$Claimed Amount"}},  
                        "policy_count": {{"$sum": 1}}  
                    }}  
                }},  
                {{"$sort": {{"_id": 1}} }},  
                {{  
                    "$project": {{  
                        "_id": 0,  
                        "year": "$_id",  
                        "ytd_premium": 1,  
                        "policy_count": 1  
                    }}  
                }}  
            ]

            EXAMPLE 4 - Renewal Trend Analysis (Past 12 Months):
            Question: "Show policy renewal trend for the past 12 months"
            Pipeline:
            [  
                {{  
                    "$addFields": {{  
                        "parsedExpiryDate": {{  
                            "$dateFromString": {{  
                                "dateString": "$Expiry Date",  
                                "format": "%d-%m-%Y"  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$match": {{  
                        "$expr": {{  
                            "$gte": [  
                                "$parsedExpiryDate",  
                                {{"$dateSubtract": {{"startDate": "$$NOW", "unit": "month", "amount": 12}} }}  
                            ]  
                        }}  
                    }}  
                }},  
                {{  
                    "$group": {{  
                        "_id": {{  
                            "year": {{"$year": "$parsedExpiryDate"}},  
                            "month": {{"$month": "$parsedExpiryDate"}}  
                        }},  
                        "total_policies": {{"$sum": 1}},  
                        "renewed": {{  
                            "$sum": {{  
                                "$cond": [  
                                    {{"$eq": ["$Resubmitted", "YES"] }},  
                                    1,  
                                    0  
                                ]  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$addFields": {{  
                        "renewal_rate": {{  
                            "$round": [  
                                {{  
                                    "$multiply": [  
                                        {{"$divide": ["$renewed", "$total_policies"] }},  
                                        100  
                                    ]  
                                }},  
                                2  
                            ]  
                        }}  
                    }}  
                }},  
                {{"$sort": {{"_id.year": 1, "_id.month": 1}} }},  
                {{  
                    "$project": {{  
                        "_id": 0,  
                        "year": "$_id.year",  
                        "month": "$_id.month",  
                        "total_policies": 1,  
                        "renewed_policies": "$renewed",  
                        "renewal_rate": 1  
                    }}  
                }}  
            ]

            EXAMPLE 5 - New Policies Issued (Last Two Years):
            Question: "How many new policies were issued each month in the last two years?"
            Pipeline:
            [  
                {{  
                    "$addFields": {{  
                        "parsedCreationDate": {{  
                            "$dateFromString": {{  
                                "dateString": "$CreationDate",  
                                "format": "%d-%m-%Y"  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$match": {{  
                        "$expr": {{  
                            "$gte": [  
                                "$parsedCreationDate",  
                                {{"$dateSubtract": {{"startDate": "$$NOW", "unit": "year", "amount": 2}} }}  
                            ]  
                        }}  
                    }}  
                }},  
                {{  
                    "$group": {{  
                        "_id": {{  
                            "year": {{"$year": "$parsedCreationDate"}},  
                            "month": {{"$month": "$parsedCreationDate"}}  
                        }},  
                        "new_policies": {{"$sum": 1}}  
                    }}  
                }},  
                {{"$sort": {{"_id.year": 1, "_id.month": 1}} }},  
                {{  
                    "$project": {{  
                        "_id": 0,  
                        "year": "$_id.year",  
                        "month": "$_id.month",  
                        "new_policies": 1  
                    }}  
                }}  
            ]

            EXAMPLE 6 - Customer Retention Rate (Year Comparison):
            Question: "What is the customer retention rate year over year?"
            Pipeline:
            [  
                {{  
                    "$addFields": {{  
                        "parsedInceptionDate": {{  
                            "$dateFromString": {{  
                                "dateString": "$Policy Inception Date",  
                                "format": "%d-%m-%Y"  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$group": {{  
                        "_id": {{  
                            "year": {{"$year": "$parsedInceptionDate"}},  
                            "patient_name": "$Patient Name"  
                        }}  
                    }}  
                }},  
                {{  
                    "$group": {{  
                        "_id": "$_id.year",  
                        "unique_customers": {{"$sum": 1}}  
                    }}  
                }},  
                {{"$sort": {{"_id": 1}} }},  
                {{  
                    "$setWindowFields": {{  
                        "sortBy": {{"_id": 1}},  
                        "output": {{  
                            "previous_year_customers": {{  
                                "$shift": {{  
                                    "output": "$unique_customers",  
                                    "by": -1  
                                }}  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$addFields": {{  
                        "retention_rate": {{  
                            "$cond": {{  
                                "if": {{"$gt": ["$previous_year_customers", 0]}},  
                                "then": {{  
                                    "$round": [  
                                        {{  
                                            "$multiply": [  
                                                {{"$divide": ["$unique_customers", "$previous_year_customers"] }},  
                                                100  
                                            ]  
                                        }},  
                                        2  
                                    ]  
                                }},  
                                "else": null  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$project": {{  
                        "_id": 0,  
                        "year": "$_id",  
                        "unique_customers": 1,  
                        "previous_year_customers": 1,  
                        "retention_rate": 1  
                    }}  
                }}  
            ]
            EXAMPLE 7 - Average Claim Settlement Time (Quarterly Trend):
            Question: "What is the average time taken to settle a claim, and how has it changed quarterly?"
            Pipeline:
            [  
                {{  
                    "$addFields": {{  
                        "admissionDate": {{  
                            "$dateFromString": {{  
                                "dateString": "$Admission Date",  
                                "format": "%d-%m-%Y",  
                                "onError": None  
                            }}  
                        }},  
                        "processedDate": {{  
                            "$dateFromString": {{  
                                "dateString": "$ProcessedDate",  
                                "format": "%d-%m-%Y",  
                                "onError": None  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$match": {{  
                        "admissionDate": {{"$ne": None}},  
                        "processedDate": {{"$ne": None}}  
                    }}  
                }},  
                {{  
                    "$addFields": {{  
                        "settlementDays": {{  
                            "$divide": [  
                                {{"$subtract": ["$processedDate", "$admissionDate"] }},  
                                86400000  
                            ]  
                        }}  
                    }}  
                }},  
                {{  
                    "$group": {{  
                        "_id": {{  
                            "year": {{"$year": "$processedDate"}},  
                            "quarter": {{  
                                "$ceil": {{  
                                    "$divide": [{{"$month": "$processedDate"}}, 3]  
                                }}  
                            }}  
                        }},  
                        "avgSettlementDays": {{"$avg": "$settlementDays"}},  
                        "claimCount": {{"$sum": 1}}  
                    }}  
                }},  
                {{"$sort": {{"_id.year": 1, "_id.quarter": 1}} }},  
                {{  
                    "$setWindowFields": {{  
                        "sortBy": {{"_id.year": 1, "_id.quarter": 1}},  
                        "output": {{  
                            "previousQuarterAvg": {{  
                                "$shift": {{  
                                    "output": "$avgSettlementDays",  
                                    "by": -1  
                                }}  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$addFields": {{  
                        "qoq_change": {{  
                            "$cond": {{  
                                "if": {{"$gt": ["$previousQuarterAvg", 0]}},  
                                "then": {{  
                                    "$round": [  
                                        {{  
                                            "$multiply": [  
                                                {{  
                                                    "$divide": [  
                                                        {{"$subtract": ["$avgSettlementDays", "$previousQuarterAvg"] }},  
                                                        "$previousQuarterAvg"  
                                                    ]  
                                                }},  
                                                100  
                                            ]  
                                        }},  
                                        2  
                                    ]  
                                }},  
                                "else": None  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$project": {{  
                        "_id": 0,  
                        "year": "$_id.year",  
                        "quarter": "$_id.quarter",  
                        "avgSettlementDays": {{"$round": ["$avgSettlementDays", 2] }},  
                        "claimCount": 1,  
                        "previousQuarterAvg": {{"$round": ["$previousQuarterAvg", 2] }},  
                        "qoq_change": 1  
                    }}  
                }}  
            ]
            EXAMPLE 8 - Claim Frequency Trend (Claims per 100 Policies):
            Question: "What is the claim frequency trend (number of claims per 100 policies) over time?"
            Pipeline:
            [  
                {{  
                    "$addFields": {{  
                        "admissionDate": {{  
                            "$dateFromString": {{  
                                "dateString": "$Admission Date",  
                                "format": "%d-%m-%Y"  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$group": {{  
                        "_id": {{  
                            "year": {{"$year": "$admissionDate"}},  
                            "month": {{"$month": "$admissionDate"}}  
                        }},  
                        "totalClaims": {{"$sum": 1}},  
                        "uniquePolicies": {{"$addToSet": "$Policy Number"}}  
                    }}  
                }},  
                {{  
                    "$addFields": {{  
                        "policyCount": {{"$size": "$uniquePolicies"}},  
                        "claimFrequency": {{  
                            "$round": [  
                                {{  
                                    "$multiply": [  
                                        {{  
                                            "$divide": [  
                                                "$totalClaims",  
                                                {{"$size": "$uniquePolicies"}}  
                                            ]  
                                        }},  
                                        100  
                                    ]  
                                }},  
                                2  
                            ]  
                        }}  
                    }}  
                }},  
                {{"$sort": {{"_id.year": 1, "_id.month": 1}} }},  
                {{  
                    "$project": {{  
                        "_id": 0,  
                        "year": "$_id.year",  
                        "month": "$_id.month",  
                        "totalClaims": 1,  
                        "policyCount": 1,  
                        "claimFrequency": 1  
                    }}  
                }}  
            ]
            EXAMPLE 9 - Claim Amount Evolution (Past 5 Years):
            Question: "How has the claim amount paid evolved over the past 5 years?"
            Pipeline:
            [  
                {{  
                    "$addFields": {{  
                        "processedDate": {{  
                            "$dateFromString": {{  
                                "dateString": "$ProcessedDate",  
                                "format": "%d-%m-%Y"  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$match": {{  
                        "$expr": {{  
                            "$gte": [  
                                "$processedDate",  
                                {{"$dateSubtract": {{"startDate": "$$  NOW", "unit": "year", "amount": 5}} }}  
                            ]  
                        }}  
                    }}  
                }},  
                {{  
                    "$group": {{  
                        "_id": {{  
                            "year": {{"$year": "$processedDate"}},  
                            "month": {{"$month": "$processedDate"}}  
                        }},  
                        "totalPaid": {{"$sum": "$Approved Amount"}},  
                        "claimCount": {{"$sum": 1}}  
                    }}  
                }},  
                {{"$sort": {{"_id.year": 1, "_id.month": 1}} }},  
                {{  
                    "$setWindowFields": {{  
                        "sortBy": {{"_id.year": 1, "_id.month": 1}},  
                        "output": {{  
                            "previousMonthPaid": {{  
                                "$shift": {{  
                                    "output": "$totalPaid",  
                                    "by": -1  
                                }}  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$addFields": {{  
                        "mom_growth": {{  
                            "$cond": {{  
                                "if": {{"$gt": ["$previousMonthPaid", 0]}},  
                                "then": {{  
                                    "$round": [  
                                        {{  
                                            "$multiply": [  
                                                {{  
                                                    "$divide": [  
                                                        {{"$subtract": ["$totalPaid", "$previousMonthPaid"] }},  
                                                        "$previousMonthPaid"  
                                                    ]  
                                                }},  
                                                100  
                                            ]  
                                        }},  
                                        2  
                                    ]  
                                }},  
                                "else": None  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$project": {{  
                        "_id": 0,  
                        "year": "$_id.year",  
                        "month": "$_id.month",  
                        "totalPaid": 1,  
                        "claimCount": 1,  
                        "mom_growth": 1  
                    }}  
                }}  
            ]
            EXAMPLE 10 - Loss Ratio Trend Over Time:
            Question: "What is the loss ratio (claims paid ÷ premium earned) trend over time?"
            Pipeline:
            [  
                {{  
                    "$addFields": {{  
                        "processedDate": {{  
                            "$dateFromString": {{  
                                "dateString": "$ProcessedDate",  
                                "format": "%d-%m-%Y"  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$group": {{  
                        "_id": {{  
                            "year": {{"$year": "$processedDate"}},  
                            "month": {{"$month": "$processedDate"}}  
                        }},  
                        "totalClaimsPaid": {{"$sum": "$Approved Amount"}},  
                        "totalPremiumEarned": {{"$sum": "$Claimed Amount"}}  
                    }}  
                }},  
                {{  
                    "$addFields": {{  
                        "lossRatio": {{  
                            "$round": [  
                                {{  
                                    "$multiply": [  
                                        {{  
                                            "$divide": [  
                                                "$totalClaimsPaid",  
                                                {{"$cond": [{{"$gt": ["$totalPremiumEarned", 0] }}, "$totalPremiumEarned", 1] }}  
                                            ]  
                                        }},  
                                        100  
                                    ]  
                                }},  
                                2  
                            ]  
                        }}  
                    }}  
                }},  
                {{"$sort": {{"_id.year": 1, "_id.month": 1}} }},  
                {{  
                    "$project": {{  
                        "_id": 0,  
                        "year": "$_id.year",  
                        "month": "$_id.month",  
                        "totalClaimsPaid": 1,  
                        "totalPremiumEarned": 1,  
                        "lossRatio": 1  
                    }}  
                }}  
            ]
            EXAMPLE 11 - Rolling 3-Month Average of Claim Amounts:
            Question: "What is the rolling 3-month average of claim amounts?"
            Pipeline:
            [  
                {{  
                    "$addFields": {{  
                        "admissionDate": {{  
                            "$dateFromString": {{  
                                "dateString": "$Admission Date",  
                                "format": "%d-%m-%Y"  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$group": {{  
                        "_id": {{  
                            "year": {{"$year": "$admissionDate"}},  
                            "month": {{"$month": "$admissionDate"}}  
                        }},  
                        "totalClaimed": {{"$sum": "$Claimed Amount"}},  
                        "claimCount": {{"$sum": 1}}  
                    }}  
                }},  
                {{"$sort": {{"_id.year": 1, "_id.month": 1}} }},  
                {{  
                    "$setWindowFields": {{  
                        "sortBy": {{"_id.year": 1, "_id.month": 1}},  
                        "output": {{  
                            "rolling3MonthAvg": {{  
                                "$avg": "$totalClaimed",  
                                "window": {{  
                                    "documents": [-2, 0]  
                                }}  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$project": {{  
                        "_id": 0,  
                        "year": "$_id.year",  
                        "month": "$_id.month",  
                        "totalClaimed": 1,  
                        "claimCount": 1,  
                        "rolling3MonthAvg": {{"$round": ["$rolling3MonthAvg", 2] }}  
                    }}  
                }}  
            ]
            EXAMPLE 12 - Claim Severity by Product Type Over Time:
            Question: "How does the claim severity (average claim cost) vary over time by product type?"
            Pipeline:
            [  
                {{  
                    "$addFields": {{  
                        "admissionDate": {{  
                            "$dateFromString": {{  
                                "dateString": "$Admission Date",  
                                "format": "%d-%m-%Y"  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$group": {{  
                        "_id": {{  
                            "year": {{"$year": "$admissionDate"}},  
                            "quarter": {{  
                                "$ceil": {{  
                                    "$divide": [{{"$month": "$admissionDate"}}, 3]  
                                }}  
                            }},  
                            "product": "$Product"  
                        }},  
                        "avgClaimCost": {{"$avg": "$Claimed Amount"}},  
                        "claimCount": {{"$sum": 1}}  
                    }}  
                }},  
                {{"$sort": {{"_id.year": 1, "_id.quarter": 1, "_id.product": 1}} }},  
                {{  
                    "$project": {{  
                        "_id": 0,  
                        "year": "$_id.year",  
                        "quarter": "$_id.quarter",  
                        "product": "$_id.product",  
                        "avgClaimCost": {{"$round": ["$avgClaimCost", 2] }},  
                        "claimCount": 1  
                    }}  
                }}  
            ]
            EXAMPLE 13 - Policy Lapse Rate Month-over-Month:
            Question: "What is the policy lapse rate (non-renewals) month-over-month?"
            Pipeline:
            [  
                {{  
                    "$addFields": {{  
                        "expiryDate": {{  
                            "$dateFromString": {{  
                                "dateString": "$Expiry Date",  
                                "format": "%d-%m-%Y"  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$group": {{  
                        "_id": {{  
                            "year": {{"$year": "$expiryDate"}},  
                            "month": {{"$month": "$expiryDate"}}  
                        }},  
                        "totalPolicies": {{"$sum": 1}},  
                        "lapsedPolicies": {{  
                            "$sum": {{  
                                "$cond": [  
                                    {{"$ne": ["$Resubmitted", "YES"] }},  
                                    1,  
                                    0  
                                ]  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$addFields": {{  
                        "lapseRate": {{  
                            "$round": [  
                                {{  
                                    "$multiply": [  
                                        {{  
                                            "$divide": [  
                                                "$lapsedPolicies",  
                                                {{"$cond": [{{"$gt": ["$totalPolicies", 0] }}, "$totalPolicies", 1] }}  
                                            ]  
                                        }},  
                                        100  
                                    ]  
                                }},  
                                2  
                            ]  
                        }}  
                    }}  
                }},  
                {{"$sort": {{"_id.year": 1, "_id.month": 1}} }},  
                {{  
                    "$setWindowFields": {{  
                        "sortBy": {{"_id.year": 1, "_id.month": 1}},  
                        "output": {{  
                            "previousMonthLapseRate": {{  
                                "$shift": {{  
                                    "output": "$lapseRate",  
                                    "by": -1  
                                }}  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$addFields": {{  
                        "mom_change": {{  
                            "$cond": {{  
                                "if": {{"$ne": ["$previousMonthLapseRate", None] }},  
                                "then": {{  
                                    "$round": [  
                                        {{"$subtract": ["$lapseRate", "$previousMonthLapseRate"] }},  
                                        2  
                                    ]  
                                }},  
                                "else": None  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$project": {{  
                        "_id": 0,  
                        "year": "$_id.year",  
                        "month": "$_id.month",  
                        "totalPolicies": 1,  
                        "lapsedPolicies": 1,  
                        "lapseRate": 1,  
                        "mom_change": 1  
                    }}  
                }}  
            ]
            EXAMPLE 14 - Cumulative Premium Growth Since FY Start:
            Question: "What is the cumulative premium growth rate since the start of the financial year?"
            Pipeline:
            [  
                {{  
                    "$addFields": {{  
                        "admissionDate": {{  
                            "$dateFromString": {{  
                                "dateString": "$Admission Date",  
                                "format": "%d-%m-%Y"  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$match": {{  
                        "$expr": {{  
                            "$gte": [  
                                "$admissionDate",  
                                {{"$dateFromString": {{"dateString": "01-01-2025", "format": "%d-%m-%Y"}} }}  
                            ]  
                        }}  
                    }}  
                }},  
                {{  
                    "$group": {{  
                        "_id": {{  
                            "year": {{"$year": "$admissionDate"}},  
                            "month": {{"$month": "$admissionDate"}}  
                        }},  
                        "monthlyPremium": {{"$sum": "$Claimed Amount"}}  
                    }}  
                }},  
                {{"$sort": {{"_id.year": 1, "_id.month": 1}} }},  
                {{  
                    "$setWindowFields": {{  
                        "sortBy": {{"_id.year": 1, "_id.month": 1}},  
                        "output": {{  
                            "cumulativePremium": {{  
                                "$sum": "$monthlyPremium",  
                                "window": {{  
                                    "documents": ["unbounded", "current"]  
                                }}  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$project": {{  
                        "_id": 0,  
                        "year": "$_id.year",  
                        "month": "$_id.month",  
                        "monthlyPremium": 1,  
                        "cumulativePremium": 1  
                    }}  
                }}  
            ]
            EXAMPLE 15 - Expense Ratio Quarter-over-Quarter:
            Question: "How does the expense ratio (expenses ÷ earned premium) change quarter-over-quarter?"
            Pipeline:
            [  
                {{  
                    "$addFields": {{  
                        "processedDate": {{  
                            "$dateFromString": {{  
                                "dateString": "$ProcessedDate",  
                                "format": "%d-%m-%Y"  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$group": {{  
                        "_id": {{  
                            "year": {{"$year": "$processedDate"}},  
                            "quarter": {{  
                                "$ceil": {{  
                                    "$divide": [{{"$month": "$processedDate"}}, 3]  
                                }}  
                            }}  
                        }},  
                        "totalExpenses": {{"$sum": "$Denied Amount"}},  
                        "earnedPremium": {{"$sum": "$Claimed Amount"}}  
                    }}  
                }},  
                {{  
                    "$addFields": {{  
                        "expenseRatio": {{  
                            "$round": [  
                                {{  
                                    "$multiply": [  
                                        {{  
                                            "$divide": [  
                                                "$totalExpenses",  
                                                {{"$cond": [{{"$gt": ["$earnedPremium", 0] }}, "$earnedPremium", 1] }}  
                                            ]  
                                        }},  
                                        100  
                                    ]  
                                }},  
                                2  
                            ]  
                        }}  
                    }}  
                }},  
                {{"$sort": {{"_id.year": 1, "_id.quarter": 1}} }},  
                {{  
                    "$setWindowFields": {{  
                        "sortBy": {{"_id.year": 1, "_id.quarter": 1}},  
                        "output": {{  
                            "previousQuarterRatio": {{  
                                "$shift": {{  
                                    "output": "$expenseRatio",  
                                    "by": -1  
                                }}  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$addFields": {{  
                        "qoq_change": {{  
                            "$cond": {{  
                                "if": {{"$ne": ["$previousQuarterRatio", None] }},  
                                "then": {{  
                                    "$round": [  
                                        {{"$subtract": ["$expenseRatio", "$previousQuarterRatio"] }},  
                                        2  
                                    ]  
                                }},  
                                "else": None  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$project": {{  
                        "_id": 0,  
                        "year": "$_id.year",  
                        "quarter": "$_id.quarter",  
                        "totalExpenses": 1,  
                        "earnedPremium": 1,  
                        "expenseRatio": 1,  
                        "qoq_change": 1  
                    }}  
                }}  
            ]
            EXAMPLE 16 - Average Customer Lifetime Over Time:
            Question: "What is the average customer lifetime in years, and how has it changed over time?"
            Pipeline:
            [  
                {{  
                    "$addFields": {{  
                        "inceptionDate": {{  
                            "$dateFromString": {{  
                                "dateString": "$Policy Inception Date",  
                                "format": "%d-%m-%Y"  
                            }}  
                        }},  
                        "expiryDate": {{  
                            "$dateFromString": {{  
                                "dateString": "$Expiry Date",  
                                "format": "%d-%m-%Y"  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$addFields": {{  
                        "lifetimeYears": {{  
                            "$divide": [  
                                {{"$subtract": ["$expiryDate", "$inceptionDate"] }},  
                                31536000000  
                            ]  
                        }}  
                    }}  
                }},  
                {{  
                    "$group": {{  
                        "_id": {{  
                            "year": {{"$year": "$inceptionDate"}}  
                        }},  
                        "avgLifetimeYears": {{"$avg": "$lifetimeYears"}},  
                        "customerCount": {{"$sum": 1}}  
                    }}  
                }},  
                {{"$sort": {{"_id.year": 1}} }},  
                {{  
                    "$setWindowFields": {{  
                        "sortBy": {{"_id.year": 1}},  
                        "output": {{  
                            "previousYearLifetime": {{  
                                "$shift": {{  
                                    "output": "$avgLifetimeYears",  
                                    "by": -1  
                                }}  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$addFields": {{  
                        "yoy_change": {{  
                            "$cond": {{  
                                "if": {{"$gt": ["$previousYearLifetime", 0]}},  
                                "then": {{  
                                    "$round": [  
                                        {{  
                                            "$multiply": [  
                                                {{  
                                                    "$divide": [  
                                                        {{"$subtract": ["$avgLifetimeYears", "$previousYearLifetime"] }},  
                                                        "$previousYearLifetime"  
                                                    ]  
                                                }},  
                                                100  
                                            ]  
                                        }},  
                                        2  
                                    ]  
                                }},  
                                "else": None  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$project": {{  
                        "_id": 0,  
                        "year": "$_id.year",  
                        "avgLifetimeYears": {{"$round": ["$avgLifetimeYears", 2] }},  
                        "customerCount": 1,  
                        "yoy_change": 1  
                    }}  
                }}  
            ]
            EXAMPLE 17 - Seasonal Patterns in Claim Volumes (Past 3 Years):
            Question: "What are the seasonal patterns in claim volumes across the past three years?"
            Pipeline:
            [  
                {{  
                    "$addFields": {{  
                        "admissionDate": {{  
                            "$dateFromString": {{  
                                "dateString": "$Admission Date",  
                                "format": "%d-%m-%Y"  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$match": {{  
                        "$expr": {{  
                            "$gte": [  
                                "$admissionDate",  
                                {{"$dateSubtract": {{"startDate": "  $$NOW", "unit": "year", "amount": 3}} }}  
                            ]  
                        }}  
                    }}  
                }},  
                {{  
                    "$group": {{  
                        "_id": {{  
                            "year": {{"$year": "$admissionDate"}},  
                            "month": {{"$month": "$admissionDate"}}  
                        }},  
                        "claimVolume": {{"$sum": 1}},  
                        "totalClaimed": {{"$sum": "$Claimed Amount"}}  
                    }}  
                }},  
                {{"$sort": {{"_id.year": 1, "_id.month": 1}} }},  
                {{  
                    "$group": {{  
                        "_id": "$_id.month",  
                        "avgClaimVolume": {{"$avg": "$claimVolume"}},  
                        "yearlyData": {{  
                            "$push": {{  
                                "year": "$_id.year",  
                                "claimVolume": "$claimVolume",  
                                "totalClaimed": "$totalClaimed"  
                            }}  
                        }}  
                    }}  
                }},  
                {{"$sort": {{"_id": 1}} }},  
                {{  
                    "$project": {{  
                        "_id": 0,  
                        "month": "$_id",  
                        "avgClaimVolume": {{"$round": ["$avgClaimVolume", 2] }},  
                        "yearlyData": 1  
                    }}  
                }}  
            ]
            EXAMPLE 18 - Quarterly New Customer Acquisitions:
            Question: "What is the quarterly trend in new customer acquisitions?"
            Pipeline:
            [  
                {{  
                    "$addFields": {{  
                        "inceptionDate": {{  
                            "$dateFromString": {{  
                                "dateString": "$Policy Inception Date",  
                                "format": "%d-%m-%Y"  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$group": {{  
                        "_id": {{  
                            "year": {{"$year": "$inceptionDate"}},  
                            "quarter": {{  
                                "$ceil": {{  
                                    "$divide": [{{"$month": "$inceptionDate"}}, 3]  
                                }}  
                            }},  
                            "customerName": "$Patient Name"  
                        }}  
                    }}  
                }},  
                {{  
                    "$group": {{  
                        "_id": {{  
                            "year": "$_id.year",  
                            "quarter": "$_id.quarter"  
                        }},  
                        "newCustomers": {{"$sum": 1}}  
                    }}  
                }},  
                {{"$sort": {{"_id.year": 1, "_id.quarter": 1}} }},  
                {{  
                    "$setWindowFields": {{  
                        "sortBy": {{"_id.year": 1, "_id.quarter": 1}},  
                        "output": {{  
                            "previousQuarterCustomers": {{  
                                "$shift": {{  
                                    "output": "$newCustomers",  
                                    "by": -1  
                                }}  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$addFields": {{  
                        "qoq_growth": {{  
                            "$cond": {{  
                                "if": {{"$gt": ["$previousQuarterCustomers", 0]}},  
                                "then": {{  
                                    "$round": [  
                                        {{  
                                            "$multiply": [  
                                                {{  
                                                    "$divide": [  
                                                        {{"$subtract": ["$newCustomers", "$previousQuarterCustomers"] }},  
                                                        "$previousQuarterCustomers"  
                                                    ]  
                                                }},  
                                                100  
                                            ]  
                                        }},  
                                        2  
                                    ]  
                                }},  
                                "else": None  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$project": {{  
                        "_id": 0,  
                        "year": "$_id.year",  
                        "quarter": "$_id.quarter",  
                        "newCustomers": 1,  
                        "qoq_growth": 1  
                    }}  
                }}  
            ]
            EXAMPLE 19 - Net Underwriting Income Quarter Comparison:
            Question: "Compare net underwriting income this quarter versus the same quarter last year"
            Pipeline:
            [  
                {{  
                    "$addFields": {{  
                        "processedDate": {{  
                            "$dateFromString": {{  
                                "dateString": "$ProcessedDate",  
                                "format": "%d-%m-%Y"  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$group": {{  
                        "_id": {{  
                            "year": {{"$year": "$processedDate"}},  
                            "quarter": {{  
                                "$ceil": {{  
                                    "$divide": [{{"$month": "$processedDate"}}, 3]  
                                }}  
                            }}  
                        }},  
                        "premiumEarned": {{"$sum": "$Claimed Amount"}},  
                        "claimsPaid": {{"$sum": "$Approved Amount"}},  
                        "expenses": {{"$sum": "$Denied Amount"}}  
                    }}  
                }},  
                {{  
                    "$addFields": {{  
                        "netUnderwritingIncome": {{  
                            "$subtract": [  
                                "$premiumEarned",  
                                {{"$add": ["$claimsPaid", "$expenses"] }}  
                            ]  
                        }}  
                    }}  
                }},  
                {{"$sort": {{"_id.year": 1, "_id.quarter": 1}} }},  
                {{  
                    "$setWindowFields": {{  
                        "partitionBy": "$_id.quarter",  
                        "sortBy": {{"_id.year": 1}},  
                        "output": {{  
                            "previousYearIncome": {{  
                                "$shift": {{  
                                    "output": "$netUnderwritingIncome",  
                                    "by": -1  
                                }}  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$addFields": {{  
                        "yoy_change": {{  
                            "$cond": {{  
                                "if": {{"$ne": ["$previousYearIncome", None] }},  
                                "then": {{  
                                    "$round": [  
                                        {{  
                                            "$multiply": [  
                                                {{  
                                                    "$divide": [  
                                                        {{"$subtract": ["$netUnderwritingIncome", "$previousYearIncome"] }},  
                                                        {{"$abs": "$previousYearIncome"}}  
                                                    ]  
                                                }},  
                                                100  
                                            ]  
                                        }},  
                                        2  
                                    ]  
                                }},  
                                "else": None  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$project": {{  
                        "_id": 0,  
                        "year": "$_id.year",  
                        "quarter": "$_id.quarter",  
                        "premiumEarned": 1,  
                        "claimsPaid": 1,  
                        "expenses": 1,  
                        "netUnderwritingIncome": 1,  
                        "previousYearIncome": 1,  
                        "yoy_change": 1  
                    }}  
                }}  
            ]
            EXAMPLE 20 - Claims Open for More Than 90 Days (Monthly):
            Question: "What percentage of claims remain open for more than 90 days each month?"
            Pipeline:
            [  
                {{  
                    "$addFields": {{  
                        "admissionDate": {{  
                            "$dateFromString": {{  
                                "dateString": "$Admission Date",  
                                "format": "%d-%m-%Y"  
                            }}  
                        }},  
                        "processedDate": {{  
                            "$dateFromString": {{  
                                "dateString": "$ProcessedDate",  
                                "format": "%d-%m-%Y",  
                                "onError": None  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$addFields": {{  
                        "daysOpen": {{  
                            "$cond": {{  
                                "if": {{"$ne": ["$processedDate", None] }},  
                                "then": {{  
                                    "$divide": [  
                                        {{"$subtract": ["$processedDate", "$admissionDate"] }},  
                                        86400000  
                                    ]  
                                }},  
                                "else": {{  
                                    "$divide": [  
                                        {{"$subtract": ["$$NOW", "$admissionDate"] }},  
                                        86400000  
                                    ]  
                                }}  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$group": {{  
                        "_id": {{  
                            "year": {{"$year": "$admissionDate"}},  
                            "month": {{"$month": "$admissionDate"}}  
                        }},  
                        "totalClaims": {{"$sum": 1}},  
                        "claimsOver90Days": {{  
                            "$sum": {{  
                                "$cond": [  
                                    {{"$gt": ["$daysOpen", 90] }},  
                                    1,  
                                    0  
                                ]  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$addFields": {{  
                        "percentageOver90Days": {{  
                            "$round": [  
                                {{  
                                    "$multiply": [  
                                        {{  
                                            "$divide": [  
                                                "$claimsOver90Days",  
                                                {{"$cond": [{{"$gt": ["$totalClaims", 0] }}, "$totalClaims", 1] }}  
                                            ]  
                                        }},  
                                        100  
                                    ]  
                                }},  
                                2  
                            ]  
                        }}  
                    }}  
                }},  
                {{"$sort": {{"_id.year": 1, "_id.month": 1}} }},  
                {{  
                    "$project": {{  
                        "_id": 0,  
                        "year": "$_id.year",  
                        "month": "$_id.month",  
                        "totalClaims": 1,  
                        "claimsOver90Days": 1,  
                        "percentageOver90Days": 1  
                    }}  
                }}  
            ]

            EXAMPLE 23 - Policy Claim Trend (Jan–Apr 2024):
            Question: "Give me the trend for Jan, Feb, March, and April 2024 for the policy claims."
            Pipeline:
            [  
                {{  
                    "$addFields": {{  
                        "parsedAdmissionDate": {{  
                            "$dateFromString": {{  
                                "dateString": "$Admission Date",  
                                "format": "%d-%m-%Y",  
                                "onError": None,  
                                "onNull": None  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$match": {{  
                        "$expr": {{  
                            "$and": [  
                                {{"$eq": [{{"$year": "$parsedAdmissionDate"}}, 2024]}},  
                                {{"$in": [{{"$month": "$parsedAdmissionDate"}}, [1, 2, 3, 4]]}}  
                            ]  
                        }}  
                    }}  
                }},  
                {{  
                    "$group": {{  
                        "_id": {{"month": {{"$month": "$parsedAdmissionDate"}}}},  
                        "totalClaims": {{"$sum": 1}},  
                        "totalClaimedAmount": {{"$sum": "$Claimed Amount"}},  
                        "totalApprovedAmount": {{"$sum": "$Approved Amount"}},  
                        "avgClaimAmount": {{"$avg": "$Claimed Amount"}}  
                    }}  
                }},  
                {{"$sort": {{"_id.month": 1}}}},  
                {{  
                    "$addFields": {{  
                        "monthName": {{  
                            "$switch": {{  
                                "branches": [  
                                    {{"case": {{"$eq": ["$_id.month", 1]}}, "then": "January"}},  
                                    {{"case": {{"$eq": ["$_id.month", 2]}}, "then": "February"}},  
                                    {{"case": {{"$eq": ["$_id.month", 3]}}, "then": "March"}},  
                                    {{"case": {{"$eq": ["$_id.month", 4]}}, "then": "April"}}  
                                ]  
                            }}  
                        }}  
                    }}  
                }},  
                {{  
                    "$project": {{  
                        "_id": 0,  
                        "month": "$_id.month",  
                        "monthName": 1,  
                        "totalClaims": 1,  
                        "totalClaimedAmount": {{"$round": ["$totalClaimedAmount", 2]}},  
                        "totalApprovedAmount": {{"$round": ["$totalApprovedAmount", 2]}},  
                        "avgClaimAmount": {{"$round": ["$avgClaimAmount", 2]}}  
                    }}  
                }}  
            ]

            KEY PATTERNS FROM EXAMPLES:
            1. **Window Functions**: Use $setWindowFields with $shift for MoM/YoY comparisons
            2. **Percentage Changes**: Calculate using formula: ((current - previous) / previous) * 100
            3. **Date Filtering**: Always parse dates first, then use $dateSubtract for relative ranges
            4. **Conditional Aggregations**: Use $cond inside $sum for counting specific conditions
            5. **Partitioning**: Use partitionBy in $setWindowFields for YoY comparisons across same months

            CORRECT SYNTAX EXAMPLES:
            - Age categorization:
            {{  
                "$addFields": {{  
                    "age_range": {{  
                        "$switch": {{  
                            "branches": [  
                                {{"case": {{"$and": [{{"$gte": ["$age", 18] }}, {{"$lt": ["$age", 30] }}] }}, "then": "18-29" }},  
                                {{"case": {{"$and": [{{"$gte": ["$age", 30] }}, {{"$lt": ["$age", 50] }}] }}, "then": "30-49" }},  
                                {{"case": {{"$gte": ["$age", 50] }}, "then": "50+" }}  
                            ],  
                            "default": "Under 18"  
                        }}  
                    }}  
                }}  
            }}

            - Simple condition:
            {{  
                "$addFields": {{  
                    "is_adult": {{  
                        "$cond": {{  
                            "if": {{"$gte": ["$age", 18] }},  
                            "then": true,  
                            "else": false  
                        }}  
                    }}  
                }}  
            }}

            TASK:
            1. Analyze the question carefully to understand what the user is asking for
            2. Check if the question matches any of the REFERENCE QUERY EXAMPLES patterns
            3. Look for comparison keywords like "vs", "comparison", "compare", "MoM", "YoY", "YTD", "trend"
            4. Identify all categories mentioned in the question
            5. Create a MongoDB aggregation pipeline that will return meaningful data
            6. Use appropriate grouping and filtering to ensure comprehensive results

            INSTRUCTIONS:
            - IMPORTANT: Be tolerant of spelling mistakes, typos, and grammatical errors in the user question - focus on understanding the intent
            - For comparison questions, make sure to include ALL categories mentioned
            - Use $match with $in operator for multiple categories: {{"field": {{"$in": ["category1", "category2", "category3"]}}}}
            - Use $match with $regex for flexible string matching: {{"field": {{"$regex": "pattern", "$options": "i"}}}}
            - Use $group to aggregate data by categories with proper aggregation functions
            - For name searches, use $match with $regex for partial matching
            - For "all details" requests, return [{{"$limit": 200}}]
            - For specific user/record information requests (like "give me all information of user X" or "show details of ID Y"), return all fields without grouping to display complete record information in table format
            - **COMPREHENSIVE INFORMATION REQUESTS**: If user asks for "all contracts", "all NMC contracts", "show all records", "list all items", etc., return all relevant records without aggregation: [{{"$match": {{"relevant_field": {{"$regex": "search_term", "$options": "i"}}}}}}, {{"$limit": 100}}]
            - For questions asking to "show all X" or "list all Y", prioritize returning complete record information rather than aggregated summaries
            - **DATE-RELATED QUERIES**: For questions about dates (like "late settlements", "overdue", "beyond due date"), use $addFields with $cond to create boolean flags, then $match to filter
            - **FINANCIAL CALCULATIONS**: For questions about financial exposure, totals, or amounts, use $sum to aggregate monetary values
            - Use only the available field names: {fields}
            - Be flexible with matching - consider partial names, similar words, etc.
            - Ensure the pipeline returns meaningful category labels, not just numbers
            - ALWAYS use aggregation functions like $sum, $count, $avg to avoid null values
            - IMPORTANT: NEVER include leading or trailing spaces in JSON keys (e.g., use "$match", NOT " $match")

            LIMIT HANDLING RULES:
            - If user asks for "overall", "total", "all", or general questions WITHOUT specifying a limit, automatically add {{"$limit": 10}} at the end to prevent chart distortion with large datasets
            - If user specifies a specific limit (e.g., "top 3", "first 10", "cheapest 5"), use that exact limit: {{"$limit": user_specified_number}}
            - For pie charts, bar charts, and other visualizations, limiting results is crucial for readability
            - Examples:
            * "overall tariff rates" → add {{"$limit": 10}}
            * "total sales by region" → add {{"$limit": 10}}
            * "top 3 cheapest rates" → add {{"$limit": 3}}
            * "give me 10 highest values" → add {{"$limit": 10}}

            FIELD NAMING CONVENTION:
            - When creating new field names in $project or $group stages, ALWAYS use snake_case or properly spaced names
            - Examples: Use "total_approved_amount" or "Total Approved Amount" instead of "Totalapprovedamount"
            - Use "customer_count" instead of "customercount"
            - Use "average_age" instead of "averageage"
            - This ensures field names are human-readable in the final output

            Return ONLY this JSON format:
            {{  
                "query": [<aggregation pipeline stages>],  
                "primary_collection": "{collection_name}"  
            }}

            If the question cannot be answered with this data, return:
            {{  
                "error": "please ask relevant question"  
            }}
            """

            generation_config = genai.types.GenerationConfig(
                temperature=0.1,  
            )
            response = generate_content_with_fallback(prompt, generation_config=generation_config)
            print("AI single token count:", response.usage_metadata)
            single_token_count = response.usage_metadata.prompt_token_count + response.usage_metadata.candidates_token_count
            print("Final token count single:", single_token_count)
            text = self._clean_code_block(response.text.strip())

            try:
                result = parse_json_response(response.text.strip())
            except ValueError:
                logger.warning("Failed to parse JSON", exc_info=True)
                return {"error": "Could not parse AI response"}
            
            if isinstance(result, dict) and "error" in result:
                return {"error": "please ask relevant question"}
            
            if not isinstance(result, dict) or "query" not in result:
                return {"error": "please ask relevant question"}
            
            if "primary_collection" not in result:
                result["primary_collection"] = collection_name
            
            # Debug logging as requested by user
            print(f"\n[MONGODB PIPELINE] Generated for collection: {collection_name}")
            print(f"Pipeline: {json.dumps(result.get('query', []), indent=2)}\n")

            return result
            
        except Exception as e:
            logger.error(f"Single-pipeline generation failed: {str(e)}", exc_info=True)
            if _is_api_key_error(str(e)):
                return {"error": "Server is busy, please try after some time"}
            return {"error": f"Failed to fetch data: {str(e)}"}

    def _mentions_allowed_metadata(self, question: str, allowed: List[str] | None, schemas: Dict[str, Dict[str, Any]], user_id=None, chat_id=None) -> bool:
        """More lenient validation - focus on basic data availability"""
        global allowed_token_count
        try:
            if not question or not schemas:
                return False
           
            data_context = self._build_dynamic_data_context(schemas)
            
            if not data_context or data_context.get("total_fields", 0) == 0:
                return False
           
            
            # Removed short-circuit logic that assumed any question is valid if fields exist.
            # We now proceed to AI-based validation for strict relevance checks.
            
            history_context = ""
            if user_id and chat_id:
                try:
                    history_result = get_previous_chat_history(user_id, chat_id)
                    if history_result and history_result.get("status"):
                        chat_history = history_result.get("chat_history", [])
                        if chat_history:
                            history_text = ""
                            for message in chat_history[-5:]:  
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
                    pass  
            
            prompt = f"""
            Quick validation: Can this question be answered with the available data?

            QUESTION: "{question}"
            
            {history_context}
            
            AVAILABLE FIELDS: {[field for collection in data_context.get('collections', {}).values() for field in collection.get('fields', [])]}

            VALIDATION GUIDELINES:
            - Be flexible with field name variations (e.g., "DueDate" vs "due_date" vs "due date")
            - For date-related questions, look for any date fields
            - For financial questions, look for amount/value/price fields
            - For settlement questions, consider date and amount fields
            - Focus on understanding the intent, not exact field name matches

            Answer only: YES or NO
            """
           
            try:
                response = generate_content_with_fallback(prompt)
                print("AI allowed token count:", response.usage_metadata)
                allowed_token_count = response.usage_metadata.prompt_token_count + response.usage_metadata.candidates_token_count
                print("Final token count allowed:", allowed_token_count)
                result = response.text.strip().upper()
                
                logger.info(f"AI validation for '{question}': {result}")
                return "YES" in result
                    
            except Exception as e:
                logger.warning(f"AI validation failed: {e}, defaulting to True")
                if _is_api_key_error(str(e)):
                    raise ValueError("Server is busy, please try after some time")
                return True  
                
        except Exception as e:
            logger.error(f"Validation error: {e}, defaulting to True")
            if _is_api_key_error(str(e)):
                raise ValueError("Server is busy, please try after some time")
            return True  
    
    def _build_dynamic_data_context(self, schemas: Dict[str, Dict[str, Any]]) -> Dict:
        """Build comprehensive data context from schemas"""
        context = {
            "collections": {},
            "total_fields": 0,
            "field_types": set(),
            "sample_values": [],
            "data_patterns": {}
        }
        
        for collection_name, schema in schemas.items():
            if not isinstance(schema, dict) or 'fields' not in schema:
                continue
                
            fields = []
            field_info = {}
            
            for field in schema.get('fields', []):
                if isinstance(field, dict) and 'field' in field:
                    field_name = field['field']
                    field_type = field.get('type', 'unknown')
                    fields.append(field_name)
                    field_info[field_name] = field_type
                    context["field_types"].add(field_type)
            
            sample_data = schema.get('sample_data', [])
            collection_samples = []
            
            for sample in sample_data[:3]:
                if isinstance(sample, dict):
                    collection_samples.append(sample)
                    for key, value in sample.items():
                        if value is not None:
                            context["sample_values"].append({
                                "field": key,
                                "value": str(value),
                                "type": type(value).__name__
                            })
            
            context["collections"][collection_name] = {
                "fields": fields,
                "field_types": field_info,
                "sample_records": collection_samples,
                "record_count": len(sample_data)
            }
            context["total_fields"] += len(fields)
        
        return context
    
    def _verify_with_intent_analysis(self, question: str, data_context: Dict, user_id=None, chat_id=None) -> bool:
        """Verify using pure intent analysis"""
        try:
            history_context = ""
            if user_id and chat_id:
                try:
                    history_result = get_previous_chat_history(user_id, chat_id)
                    if history_result and history_result.get("status"):
                        chat_history = history_result.get("chat_history", [])
                        if chat_history:
                            history_text = ""
                            for message in chat_history[-5:]:  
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
                    pass  
            
            prompt = f"""
            Extract the core information need from this question, then determine if the database can fulfill it.

            QUESTION: "{question}"
            
            {history_context}
            
            AVAILABLE DATA: {json.dumps(data_context, indent=2)}

            Step 1: What information is the user seeking? (be specific)
            Step 2: Can this database provide that information based on available collections, fields, and sample data?

            Respond with your analysis and conclude with: RESULT: YES or RESULT: NO
            """
            
            generation_config = genai.types.GenerationConfig(
                temperature=0.1,
            )
            response = generate_content_with_fallback(prompt, generation_config=generation_config)
            result_text = response.text.strip()
            
            logger.info(f"Intent analysis: {result_text}")
            
            if "RESULT: YES" in result_text.upper():
                return True
            elif "RESULT: NO" in result_text.upper():
                return False
            else:
                return "YES" in result_text.split("RESULT:")[-1].upper() if "RESULT:" in result_text.upper() else False
                
        except Exception as e:
            logger.error(f"Intent analysis failed: {e}")
            if _is_api_key_error(str(e)):
                raise ValueError("Server is busy, please try after some time")
            return self._emergency_validation(question, user_id, chat_id)
    
    def _emergency_validation(self, question: str, user_id=None, chat_id=None) -> bool:
        """Emergency validation when AI fails - pure structural analysis"""
        try:
            history_context = ""
            if user_id and chat_id:
                try:
                    history_result = get_previous_chat_history(user_id, chat_id)
                    if history_result and history_result.get("status"):
                        chat_history = history_result.get("chat_history", [])
                        if chat_history:
                            history_text = ""
                            for message in chat_history[-5:]:  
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
                    pass  
            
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
            result = response.text.strip().upper()
            
            return "A" in result
            
        except Exception as e:
            if _is_api_key_error(str(e)):
                raise ValueError("Server is busy, please try after some time")
            return self._has_question_structure(question)
    
    def _has_question_structure(self, question: str) -> bool:
        """Analyze if text has question/request structure using pure AI"""
        try:
            prompt = f"""
            Analyze this text and determine if it has the linguistic structure of a question or request for information.
            Text: "{question.strip()}"
            Consider grammar, syntax, and communicative intent without relying on specific words or punctuation.
            Answer only: YES or NO
            """
            
            response = generate_content_with_fallback(prompt)
            return "YES" in response.text.upper()
            
        except Exception as e:
            if _is_api_key_error(str(e)):
                raise ValueError("Server is busy, please try after some time")
            try:
                fallback_prompt = f"""
                Is this text asking for something or requesting information?
                
                "{question.strip()}"
                
                YES or NO only:
                """
                fallback_response = generate_content_with_fallback(fallback_prompt)
                return "YES" in fallback_response.text.upper()
            except Exception as fallback_e:
                if _is_api_key_error(str(fallback_e)):
                    raise ValueError("Server is busy, please try after some time")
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

            history_text = ""
            for message in chat_history[-5:]:  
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
        text = re.sub(r'```(json)?', '', text, flags=re.IGNORECASE)
        text = text.replace('```', '').strip()
        return text

    def _convert_objectids(self, data):
        """Convert ObjectIds to strings for JSON serialization"""
        if isinstance(data, list):
            return [self._convert_objectids(item) for item in data]
        elif isinstance(data, dict):
            return {k: self._convert_objectids(v) for k, v in data.items()}
        elif isinstance(data, ObjectId):
            return str(data)
        else:
            return data

    def _flatten_nested_dataframe(self, df: pd.DataFrame) -> pd.DataFrame:
        """Flatten DataFrame columns that contain lists of dictionaries"""
        try:
            if df.empty:
                return df

            for col in df.columns:
                if df[col].dtype == 'object':
                    first_val = df[col].iloc[0] if len(df) > 0 else None
                    
                    if isinstance(first_val, list) and first_val and isinstance(first_val[0], dict):
                        logger.info(f"Flattening nested column: {col}")
                        nested_data = df[col].iloc[0]
                        nested_df = pd.DataFrame(nested_data)
                        scalar_cols = {c: df[c].iloc[0] for c in df.columns if c != col and df[c].dtype != 'object'}

                        if scalar_cols:
                            for key, value in scalar_cols.items():
                                nested_df[key] = value
                        return nested_df
            return df
            
        except Exception as e:
            logger.warning(f"Could not flatten nested DataFrame: {e}")
            return df
    
    def _clean_mongodb_keys(self, obj):
        """Recursively strip whitespace from keys in a dictionary or list of dictionaries"""
        if isinstance(obj, dict):
            new_dict = {}
            for k, v in obj.items():
                new_key = k.strip() if isinstance(k, str) else k
                new_dict[new_key] = self._clean_mongodb_keys(v)
            return new_dict
        elif isinstance(obj, list):
            return [self._clean_mongodb_keys(item) for item in obj]
        else:
            return obj

    def run_pipeline(self, collection_name: str, pipeline: List[Dict[str, Any]]) -> pd.DataFrame:
        """Execute MongoDB aggregation query and return DataFrame"""
        try:
            db = self.connect()
            # Sanitize pipeline keys (remove leading/trailing spaces in operators)
            pipeline = self._clean_mongodb_keys(pipeline)
            data = list(db[collection_name].aggregate(pipeline))
            
            if not data:
                logger.warning(f"No data returned from pipeline on collection: {collection_name}")
                return pd.DataFrame()
            
            safe = [self._safe_json(doc) for doc in data]
            safe = self._convert_objectids(safe)
            df = pd.DataFrame(safe)
            
            df = self._flatten_nested_dataframe(df)
            
            print("\n" + "="*80)
            print("DATAFRAME RESULT:")
            print("="*80)
            if not df.empty:
                print(f"Shape: {df.shape}")
                print(f"Columns: {list(df.columns)}")
                print("\nData:")
                print(df.to_string(index=False, max_rows=20))
            else:
                print("No data returned from query")
            print("="*80 + "\n")
            
            return df
            
        except Exception as e:
            logger.error(f"Error executing pipeline on {collection_name}: {e}")
            return pd.DataFrame()

    def _format_column(self, name):
        """Format column names for better display"""
        try:
            parts = re.split(r'[_\s]+', str(name))
            return ' '.join(part.capitalize() for part in parts if part)
        except Exception:
            return str(name)

    def get_gemini_summary(self, question: str, df: pd.DataFrame, user_id=None, chat_id=None,currency_instruction: str = "") -> str | None:
        """Generate AI summary based on question and data in the same language as the question"""
        global summary_token_count
        try:
            if df.empty:
                return "No data found for the given query."
                
            df_preview = df.head(10).to_json(orient="records")
            history_context = self._get_previous_history_context(user_id, chat_id)
            
            prompt = f"""
            You are a multilingual data analyst. Analyze the user's question and provide a summary in the SAME LANGUAGE as the question.
            USER QUESTION: "{question}"
            DATA RESULTS: {df_preview}
            {history_context}
            {currency_instruction}

            LANGUAGE DETECTION AND RESPONSE RULES:
            1. If the question is in MARATHI (contains words like: मुले, आहेत, किती, कोण, काय, मध्ये, या, तो, ती, etc.), respond in MARATHI
            2. If the question is in HINDI (contains words like: बच्चे, हैं, कितने, कौन, क्या, में, यह, वह, etc.), respond in HINDI  
            3. If the question is in ENGLISH, respond in ENGLISH
            4. If mixed languages, use the DOMINANT language in the question

            MARATHI RESPONSE FORMAT EXAMPLES:
            - "या डेटासेटमध्ये एकूण [संख्या] मुले आहेत"
            - "लिंगानुसार विभागणी: [तपशील]"
            - "मुख्य निष्कर्ष: [माहिती]"

            HINDI RESPONSE FORMAT EXAMPLES:
            - "इस डेटासेट में कुल [संख्या] बच्चे हैं"
            - "लिंग के अनुसार वितरण: [विवरण]"
            - "मुख्य निष्कर्ष: [जानकारी]"

            ENGLISH RESPONSE FORMAT EXAMPLES:
            - "This dataset contains a total of [number] students"
            - "Gender distribution: [details]"
            - "Key findings: [information]"

            INSTRUCTIONS:
            - Detect the language of the user's question first
            - Provide a concise summary (100-150 words) in the SAME language
            - Include key statistics, patterns, and insights
            - Use natural, conversational tone in the detected language
            - For mobile numbers, use appropriate terms: "मोबाईल नंबर" (Marathi), "मोबाइल नंबर" (Hindi), "mobile numbers" (English)
            - For counts, use: "एकूण" (Marathi), "कुल" (Hindi), "total" (English)
            - based on the data , accrording to the question like this phrases do not use like "as per the data" or "according to the data"
            
            IMPORTANT:
            1. Never use technical jargon or code snippets
            2. Focus on the data insights relevant to the question
            3. Ensure the summary is easy to understand for a general audience
            4. Dont use symbols like [] / * |() \n - just plain text

            Generate the summary now:
            """
            response = generate_content_with_fallback(prompt)
            print("AI summary token count:", response.usage_metadata)
            summary_token_count = response.usage_metadata.prompt_token_count + response.usage_metadata.candidates_token_count
            print("Final token count summary", summary_token_count)
            return response.text.strip()
        except Exception as e:
            logger.error(f"Error generating summary: {e}")
            if _is_api_key_error(str(e)):
                return "Server is busy, please try after some time"
            return None

    def get_chart_instructions(self, question: str, df: pd.DataFrame,currency_instruction: str = "") -> Dict[str, Any] | None:
        """Get AI-generated chart configuration based on question and data"""
        global chart_token_count
        try:
            df_preview = df.head(5).to_json(orient="records")
            available_columns = list(df.columns)
            numeric_cols = [c for c in df.columns if ChartFormatter._is_numeric_column(df, c)]
            categorical_cols = [c for c in df.columns if not ChartFormatter._is_numeric_column(df, c)]
            datetime_cols = [c for c in df.columns if pd.api.types.is_datetime64_any_dtype(df[c])]
           
            if len(df) == 1 and all(ChartFormatter._is_numeric_column(df, c) for c in df.columns):
                logger.info(f"Single-row aggregated data detected: {df.to_dict()}")
                return {
                    "chart_type": "card",
                    "reasoning": "Single row with numeric columns, suitable for card chart with column names as labels",
                    "label_columns": list(df.columns),
                    "value_columns": list(df.columns)
                }
           
            prompt = f"""
            Analyze the user's question and data to determine the best visualization approach.

            QUESTION: {question}
            {currency_instruction}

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

            CHART OPTIONS: table, pie, line, grouped_bar, card

            **EXPLICIT CHART TYPE REQUESTS (HIGHEST PRIORITY):**
            - If user explicitly mentions "pie chart", "in pie chart", "as pie chart" → MUST use PIE chart
            - If user explicitly mentions "bar chart", "in bar chart", "as bar chart" → MUST use BAR chart
            - If user explicitly mentions "line chart", "in line chart", "as line chart" → MUST use LINE chart
            - If user explicitly mentions "table", "in table", "as table" → MUST use TABLE
            - ALWAYS respect explicit chart type requests from users, regardless of data structure
            - if in answer single value is there use card chart, OR for the KPI's questions use card chart

            **IMPORTANT TABLE DETECTION RULES:**
            - If user asks for "all", "show me all", "give me all", "list all", "display all", "fetch all", "complete", "detailed", "full information" about records/contracts/entities, MUST use TABLE
            - If user requests "detailed information", "full details", "complete records", "all fields" about entities, use TABLE
            - If user wants to see raw data or unaggregated records, use TABLE
            - If user wants to see comprehensive information about specific items (e.g., "all NMC contracts", "show all users", "list all products"), use TABLE
            - If user asks for detailed record information rather than aggregated statistics, use TABLE
            - If the data contains multiple descriptive columns that provide comprehensive information about entities, prefer TABLE over charts
            - If user asks questions like "show me all X", "give me all Y information", "list all Z details", use TABLE
            - If user asks for contracts/records "for" specific locations, routes, or criteria (e.g., "contracts for Shanghai to Rotterdam"), MUST use TABLE
            - If user wants to see individual records rather than summaries or counts, MUST use TABLE
            - If question contains patterns like "all [entity] for [location/criteria]", "show me all [entity] for [condition]", MUST use TABLE
            - For questions asking about specific entities with filtering criteria, prioritize TABLE to show complete record details
             
             
            **COMPARISON DETECTION RULES (HIGH PRIORITY):**
            - If user asks for "comparison", "compare", "vs", "versus", "difference between" → use GROUPED_BAR chart
            - If user asks to compare multiple numeric columns (e.g., "tariff 20 40 comparison", "rate comparison") → use GROUPED_BAR chart
            CHART TYPES & COLUMN RULES:
            1. PIE: Needs 1 label_column (categorical) and 1 value_column (numeric).
            2. BAR: Needs 1 label_column (categorical) and 1 value_column (numeric).
            3. LINE: Needs 1 label_column (date/time) and 1 value_column (numeric).
            4. GROUPED_BAR: Needs 2 label_columns (1st for X-axis grouping, 2nd for legend/series) and 1 value_column (numeric).
            5. CARD: Needs 1 value_column (a single metric).
            6. TABLE: Use when multiple columns are needed to show detail.

            **COLUMN SELECTION CRITERIA:**
            - `label_columns`: Should be categorical or date fields that the metric is broken down by.
            - `value_columns`: Should be the numeric metrics (sums, averages, counts).
            - For GROUPED_BAR, ensure `label_columns` contains exactly two fields representing the two levels of grouping.
            - If user's question implies grouping (e.g., "by region and year"), prioritize GROUPED_BAR.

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
            try:
                chart_meta = parse_json_response(response.text.strip())
            except ValueError as e:
                logger.warning("Failed to parse chart instructions", exc_info=True)
                return None

            logger.info(f"Chart meta from AI: {chart_meta}")

            # Optional light validation
            if not isinstance(chart_meta, dict) or "chart_type" not in chart_meta:
                logger.warning("Invalid chart meta format")
                return None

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
            if _is_api_key_error(str(e)):
                return {"error": "Server is busy, please try after some time"}
            return None

    def _score_collection_relevance(self, question: str, collection_name: str, schema: Dict[str, Any]) -> int:
        """Score how relevant a collection is for answering the question"""
        try:
            if not question:
                return 5  
           
            fields = [f.get("field", "") for f in schema.get("fields", [])]
            sample_data = schema.get("sample_data", [])
           
            if fields:
                base_score = 3 
            else:
                return 1
           
            text = str(question).lower()
            score = base_score
            cname = str(collection_name).lower()
            
            if cname in text or cname.replace('_', ' ') in text:
                score += 3
            
            field_matches = 0
            for f in fields:
                fl = str(f).lower()
                if not fl:
                    continue
                if fl in text or fl.replace('_', ' ') in text or fl.rstrip('s') in text or (fl + 's') in text:
                    field_matches += 1
            
            score += min(field_matches, 4)  
            
            for sample in sample_data[:2]:
                if isinstance(sample, dict):
                    for key, value in sample.items():
                        if value and str(value).lower() in text:
                            score += 1
                            break
            
            logger.info(f"Collection '{collection_name}' scored {score} for question '{question}'")
            return min(score, 10)  
            
        except Exception as e:
            logger.warning(f"Error scoring collection {collection_name}: {e}")
            return 3  

    def process_question(self, question: str, collection_name: str, schema_info: Dict[str, Any], allowed_collections: List[str] | None = None, metadata: Any = None, user_id: str = None, chat_id: str = None,currency: Optional[str] = None) -> Dict[str, Any]:
        """Process user question and return chart data with summary - matches MSSQL workflow"""
        try:
            logger.info(f"Processing question: {question} for collection: {collection_name}")
            # logger.info(f"Schema info: {schema_info}")
            logger.info(f"Allowed collections: {allowed_collections}")

            # Currency logic — compute once here
            question_currency = detect_currency_in_question(question)
            effective_currency = question_currency or currency
            currency_instruction = get_currency_instruction(effective_currency)

            logger.info(f"DB currency: {currency}")
            logger.info(f"Question currency: {question_currency}")
            logger.info(f"Effective currency: {effective_currency}")
            logger.info(f"Currency instruction: {currency_instruction}")

            # Optional logging
            if currency_instruction:
                logger.info(f"[CURRENCY] Using {effective_currency} for user {user_id}, chat {chat_id}")
            else:
                logger.debug("[CURRENCY] No conversion")

            meta_schemas = self.schemas_from_metadata(allowed_collections, metadata, limit=2) if metadata is not None else None
            
            if isinstance(schema_info, dict) and "error" in schema_info:
                logger.warning(f"Schema info contains error: {schema_info['error']}, but proceeding with metadata")
            
            if meta_schemas is not None:
                if len(meta_schemas) == 0:
                    logger.warning("Metadata has been deleted or empty, trying to use provided schema_info")
                    logger.info("Attempting to create schema from database connection")
                    try:
                        basic_schema = self._create_basic_schema_from_db(collection_name)
                        if basic_schema and "error" not in basic_schema:
                            meta_schemas = {collection_name: basic_schema}
                            logger.info(f"Created basic schema for {collection_name}")
                        else:
                            logger.error("Failed to create basic schema from database")
                            return {"error": "No valid data schema available"}
                    except Exception as e:
                        logger.error(f"Error creating basic schema: {e}")
                        return {"error": "No valid data schema available"}
               
                logger.info(f"[Mongo Talksight] allowed={allowed_collections} meta_keys={list(meta_schemas.keys())}")
                if allowed_collections:
                    validation_result = self._mentions_allowed_metadata(question, allowed_collections, meta_schemas, user_id, chat_id)
                    if validation_result is False:
                        logger.warning(f"Question validation failed (not relevant): {question}")
                        return {"error": "please ask relevant question"}

                collection_scores = []
                for name, sch in meta_schemas.items():
                    if sch and "error" not in sch:
                        score = self._score_collection_relevance(question, name, sch)
                        if score > 0:
                            collection_scores.append((name, sch, score))
               
                if not collection_scores:
                    logger.warning("No relevant collection found after scoring, using all available collections")
                    collection_scores = [(name, sch, 1) for name, sch in meta_schemas.items() if sch and "error" not in sch]
                    if not collection_scores:
                        logger.error("No valid collections available")
                        return {"error": "please ask relevant question"}

                collection_scores.sort(key=lambda x: x[2], reverse=True)
                selected_collections = [name for name, _, _ in collection_scores[:3]]
                selected_schemas = {name: sch for name, sch, _ in collection_scores[:3]}
                logger.info(f"Selected collections: {selected_collections}")
            else:
                logger.info("No metadata provided, attempting to create basic schema from database")
                try:
                    basic_schema = self._create_basic_schema_from_db(collection_name)
                    if basic_schema and "error" not in basic_schema:
                        selected_collections = [collection_name]
                        selected_schemas = {collection_name: basic_schema}
                        logger.info(f"Created basic schema for {collection_name}")
                    else:
                        logger.error("Failed to create basic schema from database")
                        return {"error": "No valid data schema available"}
                except Exception as e:
                    logger.error(f"Error creating basic schema: {e}")
                    return {"error": "No valid data schema available"}

            try:
                if len(selected_collections) == 1:
                    target_collection = selected_collections[0]
                    effective_schema = selected_schemas[target_collection]
                    pipeline_result = self.generate_single_collection_pipeline(question, target_collection, effective_schema, user_id, chat_id,currency_instruction=currency_instruction)
                else:
                    pipeline_result = self.generate_multi_collection_pipeline(question, selected_collections, selected_schemas, user_id, chat_id,currency_instruction=currency_instruction)
                
                if "error" in pipeline_result:
                    error_msg = pipeline_result["error"]
                    logger.warning(f"Pipeline generation failed: {error_msg}")
                    if "relevant question" in error_msg.lower():
                        return {"error": "please ask relevant question"}
                    elif "Server is busy" in error_msg or "server is busy" in error_msg.lower():
                        return {"error": "Server is busy, please try after some time"}
                    else:
                        return {"error": error_msg}
                
                pipeline = pipeline_result.get("query", [])
                target_collection = pipeline_result.get("primary_collection", selected_collections[0])
                
                logger.info(f"Generated pipeline: {pipeline}")
                df = self.run_pipeline(target_collection, pipeline)
                
                logger.info(f"Pipeline result (first 5 rows): {df.head().to_dict() if not df.empty else 'No data returned'}")

                if df.empty:
                    logger.warning(f"No data returned for pipeline: {pipeline}")
                    return {"error": "No data found for the given criteria"}
            except Exception as e:
                if "relevant question" in str(e).lower():
                    return {"error": "please ask relevant question"}
                else:
                    return {"error": f"Pipeline execution failed: {str(e)}"}

            try:
                if "_id" in df.columns:
                    if question is None or "id" not in str(question).lower():
                        df = df.drop(columns=["_id"])  
            except Exception as drop_error:
                logger.warning(f"Could not drop _id column: {drop_error}")
                pass

            df.columns = [self._format_column(c) for c in df.columns]

            full_data_keywords = [
                "all data", "all details", "complete information", "full information", 
                "show all", "list all", "all contracts", "all records", "all information", 
                "show me all", "give me all", "display all", "get all", "fetch all",
                "all nmc contracts", "all contracts for", "show me all contracts", 
                "give me all contracts", "list all contracts", "display all contracts",
                "all users", "all products", "all orders", "all customers", "all items",
                "show me all users", "show me all products", "show me all orders",
                "give me all users", "give me all products", "give me all orders",
                "list all users", "list all products", "list all orders",
                "contracts for", "records for", "information for", "details for",
                "comprehensive", "detailed view", "full view", "complete view",
                "all entries", "all rows", "all documents", "show entries", "list entries"
            ]
            is_full_data_request = any(k in question.lower() for k in full_data_keywords)

            chart_meta = None
            if not is_full_data_request:
                chart_meta = self.get_chart_instructions(question, df,currency_instruction=currency_instruction)
                if chart_meta and chart_meta.get("error") == "Server is busy, please try after some time":
                    return {"error": "Server is busy, please try after some time"}
                if chart_meta and chart_meta.get("chart_type") == "table":
                    is_full_data_request = True

            desired_chart_type = None
            if is_full_data_request:
                desired_chart_type = "table"
            elif chart_meta and chart_meta.get("chart_type"):
                desired_chart_type = chart_meta["chart_type"]

            chart_payload = ChartFormatter.dataframe_to_chart_payload(df, desired_chart_type, chart_meta=chart_meta)

            summary = self.get_gemini_summary(question, df, user_id, chat_id,currency_instruction=currency_instruction)
            if summary:
                if summary == "Server is busy, please try after some time":
                    return {"error": "Server is busy, please try after some time"}
                chart_payload["summary"] = summary
            chart_payload["question"] = question
            
            global talkside_mongo_token_count
            talkside_mongo_token_count = summary_token_count + allowed_token_count + required_token_count + single_token_count + pipeline_token_count + validation_token_count+ chart_token_count
            print("Talkside final token:", talkside_mongo_token_count)

            logger.info(f"Generated chart payload: {chart_payload}")
            return chart_payload

        except ValueError as e:
            if "truth value" in str(e).lower() and "ambiguous" in str(e).lower():
                logger.error(f"Ambiguous truth value error (array comparison issue): {e}")
                return {"error": "Data processing error. Please try rephrasing your question."}
            else:
                logger.error(f"ValueError processing question: {e}")
                if _is_api_key_error(str(e)):
                    return {"error": "Server is busy, please try after some time"}
                return {"error": f"Processing failed: {str(e)}"}
        except Exception as e:
            logger.error(f"Error processing question: {e}")
            if _is_api_key_error(str(e)):
                return {"error": "Server is busy, please try after some time"}
            return {"error": f"Processing failed: {str(e)}"}

    def __del__(self):
        self.close()


def get_talkside_mongo_token_count():
    """Get the current token count for MongoDB talksight operations"""
    global talkside_mongo_token_count
    return talkside_mongo_token_count