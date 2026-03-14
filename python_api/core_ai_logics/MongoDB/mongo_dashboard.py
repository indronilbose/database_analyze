import pymongo
import json
import pandas as pd
import google.generativeai as genai
import os
from dotenv import load_dotenv
import re
import logging
import datetime
import numpy as np
from typing import Optional
from bson import ObjectId
from utils.currency import detect_currency_in_question, get_currency_instruction
from utils.gemini_utils import generate_content_with_fallback, parse_json_response

dashboard_token_count = 0
dashboard_mongo_token_count = 0
validation_token_count = 0

load_dotenv()
genai.configure(api_key=os.getenv("GOOGLE_API_KEY_GENAI"))

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)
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
    
    def validate_question_relevance(self, question, schema_info, collection_names):
        """
        Validate if the user question is relevant to the available database schema
        Returns: dict with validation result
        """
        global validation_token_count
        try:
            schema_summary = self._prepare_schema_summary(schema_info, collection_names)
            
            validation_prompt = f"""
            You are a database schema validator. Analyze if the user's question can be answered using the available database schema.
            
            USER QUESTION: "{question}"

            AVAILABLE DATABASE SCHEMA:
            {schema_summary}

            VALIDATION RULES:
            1. GIBBERISH DETECTION: If the question is composed of random characters, nonsense words, or is completely unintelligible (like "dcdschjv ebdehdbhbshz"), it MUST be marked as NOT_RELEVANT with a low relevance score.
            2. Check if the question refers to fields/columns that exist in the schema.
            3. Check if the question asks for data types that are available.
            4. Check if the question is about entities/concepts present in the data.
            5. Consider synonyms and related terms (e.g., "sales" could relate to "revenue", "amount", "price").
            6. TOLERATE spelling mistakes and grammar errors ONLY if the intent is clear and relates to the data. 

            ANALYSIS CRITERIA:
            - NOT_RELEVANT: Question is gibberish, nonsense, or asks for data/fields that don't exist in the schema.
            - PARTIALLY_RELEVANT: Question partially matches available data but might need clarification.
            - RELEVANT: Question clearly asks for information that can be answered using available fields and data.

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
            
            try:
                validation_result = parse_json_response(result_text)  
            except ValueError:
                logger.warning("Failed to parse JSON response from validation")
                return {"error": "Failed to parse validation response"}
            
            required_fields = ['is_relevant', 'relevance_score', 'status', 'reason']
            for field in required_fields:
                if field not in validation_result:
                    return self._get_fallback_validation(False, f"Missing validation field: {field}")
            
            return validation_result
            
        except Exception as e:
            logger.error(f"Error in question validation: {e}")
            if _is_api_key_error(str(e)):
                return {"error": "Server is busy, please try after some time"}
            # Unknown exception — still a server/infra problem, not a relevance verdict.
            return {"error": f"Validation service error: {str(e)}"}
    
    def _prepare_schema_summary(self, schema_info, collection_names):
        """Prepare a concise schema summary for validation"""
        summary = f"Collections: {', '.join(collection_names)}\n\n"
        
        for collection_name, collection_data in schema_info.items():
            summary += f"Collection '{collection_name}':\n"
            
            if 'fields' in collection_data:
                fields_info = collection_data['fields']
                summary += "Fields:\n"
                for field_name, field_info in fields_info.items():
                    field_type = field_info.get('type', 'unknown')
                    sample_values = field_info.get('sample_values', [])
                    sample_str = f" (samples: {sample_values[:2]})" if sample_values else ""
                    summary += f"  - {field_name}: {field_type}{sample_str}\n"
            
            if 'sample_documents' in collection_data:
                summary += f"Sample record structure: {list(collection_data['sample_documents'][0].keys())}\n"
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

def _convert_numpy_types(obj):
    """Convert numpy types to native Python types for JSON serialization"""
    if isinstance(obj, np.integer):
        return int(obj)
    elif isinstance(obj, np.floating):
        return float(obj)
    elif isinstance(obj, np.ndarray):
        return obj.tolist()
    elif isinstance(obj, dict):
        return {k: _convert_numpy_types(v) for k, v in obj.items()}
    elif isinstance(obj, list):
        return [_convert_numpy_types(item) for item in obj]
    else:
        return obj
    
def _format_bar(df: pd.DataFrame) -> dict:
    label_cols = [c for c in df.columns if not pd.api.types.is_numeric_dtype(df[c])]
    value_cols = [c for c in df.columns if pd.api.types.is_numeric_dtype(df[c])]
    label = label_cols[0] if label_cols else df.columns[0]
    value = value_cols[0] if value_cols else df.columns[-1]
    labels = df[label].tolist()
    values = df[value].tolist()
    labels = _convert_numpy_types(labels)
    values = _convert_numpy_types(values)
    return {
        "chart_type": "bar",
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
            return obj

    @staticmethod
    def _infer_chart_type(df: pd.DataFrame) -> str:
        try:
            if df is None or df.empty:
                return "table"
            numeric_cols = [c for c in df.columns if pd.api.types.is_numeric_dtype(df[c])]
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
    def _format_pie(df: pd.DataFrame) -> dict:
        label_cols = [c for c in df.columns if not pd.api.types.is_numeric_dtype(df[c])]
        value_cols = [c for c in df.columns if pd.api.types.is_numeric_dtype(df[c])]
        label = label_cols[0] if label_cols else df.columns[0]
        value = value_cols[0] if value_cols else df.columns[-1]
        labels = df[label].astype(str).tolist()
        values = df[value].tolist()
        labels = ChartFormatter._convert_numpy_types(labels)
        values = ChartFormatter._convert_numpy_types(values)
        return {
            "chart_type": "pie",
            "data": [
                {
                    "labels": labels,
                    "data_series": [
                        {"name": value, "values": values}
                    ]
                }
            ]
        }

    @staticmethod
    def _format_bar(df: pd.DataFrame) -> dict:
        label_cols = [c for c in df.columns if not pd.api.types.is_numeric_dtype(df[c])]
        value_cols = [c for c in df.columns if pd.api.types.is_numeric_dtype(df[c])]
        label = label_cols[0] if label_cols else df.columns[0]
        value = value_cols[0] if value_cols else df.columns[-1]
        labels = df[label].tolist()
        values = df[value].tolist()
        labels = ChartFormatter._convert_numpy_types(labels)
        values = ChartFormatter._convert_numpy_types(values)
        return {
            "chart_type": "bar",
            "data": [
                {
                    "labels": labels,
                    "data_series": [
                        {"name": value, "values": values}
                    ]
                }
            ]
        }

    @staticmethod
    def _format_table(df: pd.DataFrame) -> dict:
        columns = [str(c) for c in df.columns]
        rows = [
            {str(k): (v.isoformat() if isinstance(v, (datetime.date, datetime.datetime)) else v) for k, v in row.items()}
            for row in df.to_dict(orient="records")
        ]
        rows = ChartFormatter._convert_numpy_types(rows)
        return {
            "chart_type": "table",
            "data": [
                {
                    "columns": columns,
                    "rows": rows
                }
            ]
        }

    @staticmethod
    def _format_grouped_bar(df: pd.DataFrame) -> dict:
        numeric_cols = [c for c in df.columns if pd.api.types.is_numeric_dtype(df[c])]
        value_col = numeric_cols[0] if numeric_cols else df.columns[-1]
        cat_cols = [c for c in df.columns if c != value_col]
        if len(cat_cols) < 2:
            return ChartFormatter._format_bar(df)
        group_col, series_col = cat_cols[0], cat_cols[1]
        pivot = df.pivot_table(index=group_col, columns=series_col, values=value_col, aggfunc='sum', fill_value=0)
        labels = pivot.index.astype(str).tolist()
        data_series = [
            {"name": str(col), "values": pivot[col].tolist()} for col in pivot.columns
        ]
        labels = ChartFormatter._convert_numpy_types(labels)
        data_series = ChartFormatter._convert_numpy_types(data_series)
        return {
            "chart_type": "grouped_bar",
            "data": [
                {
                    "labels": labels,
                    "data_series": data_series
                }
            ]
        }

    @staticmethod
    def _format_card(df: pd.DataFrame) -> dict:
        if df.empty:
            return {"chart_type": "card", "data": [{"label": "Value", "value": 0}]}
        col = df.columns[0]
        val = df.iloc[0, 0]
        val = ChartFormatter._convert_numpy_types(val)
        return {
            "chart_type": "card",
            "data": [
                {"label": str(col), "value": val}
            ]
        }

    @staticmethod
    def _format_line(df: pd.DataFrame) -> dict:
        date_cols = []
        for col in df.columns:
            if (pd.api.types.is_datetime64_any_dtype(df[col]) or 
                str(col).lower().endswith(("date", "time", "month", "year", "day")) or
                df[col].dtype == 'object' and df[col].astype(str).str.contains(r'\d{4}-\d{2}-\d{2}|\d{2}/\d{2}/\d{4}').any()):
                date_cols.append(col)
        
        numeric_cols = [c for c in df.columns if pd.api.types.is_numeric_dtype(df[c])]
        
        if date_cols:
            label_col = date_cols[0]  
            value_cols = [c for c in numeric_cols if c != label_col]
            value_col = value_cols[0] if value_cols else df.columns[1]
        else:
            label_col = df.columns[0]
            value_col = numeric_cols[0] if numeric_cols else df.columns[1]
        
        try:
            labels = df[label_col].astype(str).tolist()
        except Exception:
            labels = df[label_col].tolist()
        
        values = df[value_col].tolist()
        
        labels = ChartFormatter._convert_numpy_types(labels)
        values = ChartFormatter._convert_numpy_types(values)
        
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

    @staticmethod
    def _format_heatmap(df: pd.DataFrame) -> dict:
        if df.empty:
            return {"chart_type": "heatmap", "data": [{"matrix": [], "x_labels": [], "y_labels": []}]}
        
        cat_cols = [c for c in df.columns if not pd.api.types.is_numeric_dtype(df[c])]
        value_cols = [c for c in df.columns if pd.api.types.is_numeric_dtype(df[c])]
        
        if len(cat_cols) < 2 or not value_cols:
            return {"chart_type": "heatmap", "data": [{"matrix": [], "x_labels": [], "y_labels": []}]}
        
        x_col, y_col = cat_cols[0], cat_cols[1]
        value_col = value_cols[0]
        
        pivot = df.pivot_table(index=y_col, columns=x_col, values=value_col, aggfunc='sum', fill_value=0)
        
        x_labels = pivot.columns.astype(str).tolist()
        y_labels = pivot.index.astype(str).tolist()
        
        matrix = pivot.values.tolist()
        
        x_labels = ChartFormatter._convert_numpy_types(x_labels)
        y_labels = ChartFormatter._convert_numpy_types(y_labels)
        matrix = ChartFormatter._convert_numpy_types(matrix)
        
        return {
            "chart_type": "heatmap",
            "data": [
                {
                    "x_labels": x_labels,
                    "y_labels": y_labels,
                    "matrix": matrix
                }
            ]
        }

    @staticmethod
    def _format_treemap(df: pd.DataFrame) -> dict:
        if df.empty:
            return {"chart_type": "treemap", "data": [{"nodes": []}]}
        
        value_cols = [c for c in df.columns if pd.api.types.is_numeric_dtype(df[c])]
        cat_cols = [c for c in df.columns if not pd.api.types.is_numeric_dtype(df[c])]
        
        name_col = cat_cols[0] if cat_cols else df.columns[0]
        value_col = value_cols[0] if value_cols else df.columns[-1]
        parent_col = None
        for col in cat_cols:
            if 'parent' in str(col).lower():
                parent_col = col
                break
        
        nodes = []
        for _, row in df.iterrows():
            node = {
                "name": str(row[name_col]),
                "value": ChartFormatter._convert_numpy_types(row[value_col])
            }
            if parent_col:
                node["parent"] = str(row[parent_col]) if pd.notnull(row[parent_col]) else None
            nodes.append(node)
        
        return {
            "chart_type": "treemap",
            "data": [
                {
                    "nodes": nodes
                }
            ]
        }

    @staticmethod
    def _format_map(df: pd.DataFrame) -> dict:
        if df.empty:
            return {"chart_type": "map", "data": [{"regions": []}]}
        
        location_cols = []
        value_cols = []
        
        geography_keywords = ['state', 'country', 'region', 'district', 'city', 'province', 'location', 'area', 'zone']
        
        for col in df.columns:
            col_lower = str(col).lower()
            if any(keyword in col_lower for keyword in geography_keywords):
                location_cols.append(col)
            elif pd.api.types.is_numeric_dtype(df[col]):
                value_cols.append(col)
        
        if not location_cols:
            non_numeric_cols = [c for c in df.columns if not pd.api.types.is_numeric_dtype(df[c])]
            if non_numeric_cols:
                location_cols = [non_numeric_cols[0]]
        
        if not value_cols:
            numeric_cols = [c for c in df.columns if pd.api.types.is_numeric_dtype(df[c])]
            if numeric_cols:
                value_cols = [numeric_cols[0]]
        
        if not location_cols:
            return {"chart_type": "map", "data": [{"regions": []}]}
        
        location_col = location_cols[0]
        value_col = value_cols[0] if value_cols else None
        
        regions = []
        for _, row in df.iterrows():
            region_data = {
                "name": str(row[location_col]),
                "code": str(row[location_col]).upper()[:3],
                "value": ChartFormatter._convert_numpy_types(row[value_col]) if value_col else 1
            }
            regions.append(region_data)
        
        return {
            "chart_type": "map",
            "data": [
                {
                    "regions": regions
                }
            ]
        }

    @staticmethod
    def _format_bubble(df: pd.DataFrame) -> dict:
        if df.empty:
            return {"chart_type": "bubble", "data": [{"points": []}]}
        
        numeric_cols = [c for c in df.columns if pd.api.types.is_numeric_dtype(df[c])]
        cat_cols = [c for c in df.columns if not pd.api.types.is_numeric_dtype(df[c])]
        
        if len(numeric_cols) < 2:
            return {"chart_type": "bubble", "data": [{"points": []}]}
        
        x_col = numeric_cols[0]
        y_col = numeric_cols[1]
        size_col = numeric_cols[2] if len(numeric_cols) > 2 else numeric_cols[0]  
        label_col = cat_cols[0] if cat_cols else None
        
        points = []
        for _, row in df.iterrows():
            point = {
                "x": ChartFormatter._convert_numpy_types(row[x_col]),
                "y": ChartFormatter._convert_numpy_types(row[y_col]),
                "size": ChartFormatter._convert_numpy_types(row[size_col]),
            }
            if label_col:
                point["label"] = str(row[label_col])
            points.append(point)
        
        return {
            "chart_type": "bubble",
            "data": [
                {
                    "points": points
                }
            ]
        }

    @staticmethod
    def dataframe_to_chart_payload(df: pd.DataFrame, desired_chart_type: str = None) -> dict:
        """Convert DataFrame to structured chart format"""
        if df is None or df.empty:
            return {"chart_type": "table", "data": [{"columns": [], "rows": []}]}
            
        chart_type = (desired_chart_type or ChartFormatter._infer_chart_type(df)).lower()
        if chart_type == "pie":
            return ChartFormatter._format_pie(df)
        if chart_type in ("bar", "vertical_bar"):
            payload = ChartFormatter._format_bar(df)
            payload["chart_type"] = chart_type
            return payload
        if chart_type == "heatmap":
            return ChartFormatter._format_heatmap(df)
        if chart_type == "treemap":
            return ChartFormatter._format_treemap(df)
        if chart_type in ("grouped", "grouped_bar", "stacked", "stacked_bar"):
            return ChartFormatter._format_grouped_bar(df)
        if chart_type == "card":
            return ChartFormatter._format_card(df)
        if chart_type == "line":
            return ChartFormatter._format_line(df)
        if chart_type == "bubble":
            return ChartFormatter._format_bubble(df)
        return ChartFormatter._format_table(df)

class DashboardService:
    """Service class for generating MongoDB dashboards using pre-extracted metadata"""
    
    def __init__(self, mongo_url, database_name):
        self.mongo_url = mongo_url
        self.database_name = database_name
        # self.model = genai.GenerativeModel('gemini-2.5-flash')
        self.client = None
        self.validator = QuestionValidator()
        self.predefined_dashboards = self._load_predefined_dashboards()
        
    def _load_predefined_dashboards(self):
        """Load predefined dashboards from JSON file"""
        try:
            dashboard_path = os.path.join(os.path.dirname(__file__), 'sample_dashboard.json')
            with open(dashboard_path, 'r', encoding='utf-8') as f:
                data = json.load(f)
                return data.get('questions', [])
        except Exception as e:
            logger.error(f"Error loading predefined dashboards: {e}")
            return []
            
    def _find_matching_dashboard(self, question):
        """Find a matching predefined dashboard using exact word-to-word match (case-sensitive)"""
        if not self.predefined_dashboards:
            return None
        
        for dashboard in self.predefined_dashboards:
            dashboard_question = dashboard.get('question', '')
            if question == dashboard_question:
                logger.info(f"[PREDEFINED DASHBOARD] Exact match found: {dashboard['question']}")
                return dashboard
        
        return None
    
    
    def connect(self):
        """Connect to MongoDB"""
        try:
            self.client = pymongo.MongoClient(self.mongo_url)
            return True
        except Exception as e:
            logger.error(f"Error connecting to MongoDB: {e}")
            return False
    
    def close(self):
        """Close MongoDB connection"""
        if self.client:
            self.client.close()
    
    def schema_from_metadata(self, collection_name, metadata):
        """Convert metadata from main.py into schema format for AI"""
        if collection_name not in metadata:
            return {}
        
        collection_metadata = metadata[collection_name]
        
        if isinstance(collection_metadata, list):
            sample_docs = collection_metadata
            fields_info = self._analyze_fields_from_samples(sample_docs)
            
            return {
                collection_name: {
                    "fields": fields_info,
                    "sample_documents": sample_docs[:5],
                    "total_documents": "unknown"
                }
            }
        
        return {collection_name: collection_metadata}
    
    def _analyze_fields_from_samples(self, sample_docs):
        """Analyze field types from sample documents"""
        fields_info = {}
        
        for doc in sample_docs:
            if not isinstance(doc, dict):
                continue
                
            for field_name, field_value in doc.items():
                if field_name not in fields_info:
                    fields_info[field_name] = {
                        "type": "unknown",
                        "sample_values": [],
                        "is_numeric": False,
                        "is_categorical": False,
                        "is_date": False
                    }
                
                field_info = fields_info[field_name]
                
                if len(field_info["sample_values"]) < 3:
                    field_info["sample_values"].append(field_value)
                
                if isinstance(field_value, (int, float)) and not isinstance(field_value, bool):
                    field_info["type"] = "numeric"
                    field_info["is_numeric"] = True
                elif isinstance(field_value, str):
                    field_info["type"] = "string"
                    if re.search(r'\d{4}-\d{2}-\d{2}', field_value) or re.search(r'\d{2}/\d{2}/\d{4}', field_value):
                        field_info["is_date"] = True
                    elif len(field_value) < 50:
                        field_info["is_categorical"] = True
                elif isinstance(field_value, bool):
                    field_info["type"] = "boolean"
                    field_info["is_categorical"] = True
                elif isinstance(field_value, datetime.datetime):
                    field_info["type"] = "datetime"
                    field_info["is_date"] = True
        
        return fields_info
    
    def generate_dashboard_queries(self, question, collection_name, schema_info,currency_instruction: str = ""):
        """Generate 11 dashboard queries using AI"""
        global dashboard_token_count
        global dashboard_mongo_token_count
        prompt = f"""
        You are an expert data analyst. Create a dashboard plan for any database based on user request and schema analysis.

        SCHEMA ANALYSIS:
        {json.dumps(schema_info, default=str, indent=2)}

        OTHER COLLECTIONS AND RELATIONSHIPS (if any):
        {json.dumps((schema_info or {}).get('all_collections', {}), default=str, indent=2)}

        USER REQUEST: {question}

        {currency_instruction}

        TASK: Based on the user's request, generate exactly 9 professional MongoDB queries for a High-Performance Dashboard.
        Each query should return data for a unique and meaningful chart that provides Strategic Metrics and Data Insights.
        These charts should collectively provide deep Business Intelligence (BI) from the data, not just surface-level metrics.
        **MANDATORY**: You MUST create all 9 chart types listed below - no exceptions except line chart can be replaced with bar chart.

        **CRITICAL UI CONSTRAINT**: Create MAXIMUM CHART DIVERSITY - use each chart type only ONCE (except 2 cards allowed). 
        NO REPETITION of chart types for professional UI appearance. Example: 1 pie + 1 bar + 1 line + 1 table + 1 grouped_bar + 1 heatmap + 2 cards = 8 unique charts.

        CRITICAL REQUIREMENTS:
        1. Use ONLY fields that exist in the schema above
        2. Create 2 metric cards (summary statistics) - MANDATORY
        3. Create ALL 7 visualizations: pie, bubble, heatmap, treemap, line/bar, grouped_bar, table - ALL MANDATORY
        4. For location requests, use appropriate location fields (but do NOT create map charts)
        5. For time analysis, use date/time fields
        6. For metrics, use numeric fields
        7. For dimensions, use categorical fields
        8. **BUBBLE CHART PRIORITY**: Always try to create 1 bubble chart for multi-dimensional analysis using available numeric fields (x, y, size)
        9. **HEATMAP PRIORITY**: Always try to create 1 heatmap for correlation analysis using any 2 categorical fields with numeric values
        10. **LINE CHART PRIORITY**: Always try to create 1 line chart using any orderable field (date, time, month, year, sequence, category names, etc.) with numeric values to show trends
        11. MANDATORY: Each query MUST return valid, non-empty results. Avoid queries that might return no data.
        12. MANDATORY: Use proper field names and ensure they exist in the provided schema.
        13. AVAILABLE CHART TYPES: card, pie, bar, line, table, grouped_bar, heatmap, treemap, bubble (NO MAP CHARTS)
        14. **ALL CHARTS ARE MANDATORY** - You MUST create all 9 chart types. Only line chart can be replaced with bar chart if no orderable data exists. All other charts (pie, bubble, heatmap, treemap, grouped_bar, table) are MANDATORY and cannot be skipped.
        15. **CHART DIVERSITY RULE**: Use MAXIMUM 1 chart of each type (except cards which can be 2). NO REPETITION of chart types for better UI variety
        16. **CHART TYPE LIMITS**: 
            - Cards: Maximum 2 (for key metrics)
            - All other chart types (pie, bar, line, table, grouped_bar, heatmap, treemap, bubble): Maximum 1 each

        MANDATORY CHART REQUIREMENTS:
         **ALL 9 CHART TYPES ARE MANDATORY** - Every dashboard MUST contain exactly these charts:
        1.  Cards (2) - Key metrics
        2.  Pie chart - Simple distributions  
        3.  Bubble chart - Multi-dimensional analysis
        4.  Heatmap - Correlation patterns
        5.  Treemap - Hierarchical data
        6.  Line chart - Trends (ONLY exception: can be replaced with Bar chart if no orderable data)
        7.  Bar chart - Category comparison
        8.  Grouped bar - Multi-dimensional categories
        9.  Table - Detailed analysis

        SPECIAL CHART REPLACEMENT RULES:
        17. **BUBBLE CHART PRIORITY RULE**: Always try to create 1 bubble chart using any available numeric fields for multi-dimensional analysis. Bubble charts provide excellent insights.
        18. **HEATMAP PRIORITY RULE**: Always try to create 1 heatmap using any 2 categorical fields for correlation analysis. Heatmaps reveal important patterns and relationships.
        19. **TREEMAP PRIORITY RULE**: When both treemap and line chart are possible, ALWAYS choose treemap over line chart because treemap provides better visualization
        20. **LINE CHART REPLACEMENT ONLY**: If line chart is not possible (no orderable fields like time, date, month, year, sequence, or categories), replace with bar chart ONLY. Do not use bar chart for any other replacements.
        21. When heatmap data is available (2 categorical fields + 1 numeric field), return chart type "heatmap"
        22. MANDATORY: Exactly 9 charts are required - 2 cards + 7 visualizations (pie, bubble, heatmap, treemap, line/bar, grouped_bar, table)
        23. **CHART SELECTION PRIORITY ORDER** (use each type only once):
            - 2 Cards (mandatory for key metrics)
            - 1 Pie chart (for simple category distribution)
            - 1 Bubble chart (for multi-dimensional analysis with numeric data - HIGH PRIORITY)
            - 1 Heatmap (for correlation analysis between categorical dimensions - HIGH PRIORITY)
            - 1 Treemap (for hierarchical/categorical data - HIGHER PRIORITY than line chart)
            - 1 Line chart (for trends over any orderable field: time, date, month, year, sequence, or categories) → **If not possible, replace with Bar chart**
            - 1 Bar chart (for category comparison OR as replacement for line chart when no orderable data)
            - 1 Grouped_bar chart (for multi-dimensional categorical data)
            - 1 Table (for detailed data analysis)
        24. Never pass single numeric field for pie/bar/line/grouped_bar/heatmap/treemap/bubble - always combine with categorical fields for meaningful insights
        25. Single numeric field queries are only allowed for cards (summary metrics)


        CHART TYPE REQUIREMENTS:

        - card: Needs 1 numeric field for aggregation (total, average, count)
        - pie: Needs 1 categorical field (label) + 1 numeric field (value)
        - bar: Needs 1 categorical field (label) + 1 numeric field (value)
        - line: Needs 1 categorical field (can be time, date, sequence, or any orderable field like month, year, category) + 1 numeric field (value)
        - table: Needs meaningful aggregated data for analysis (multiple metrics per row)
        - grouped_bar: Needs 2 categorical fields (groups) + 1 numeric field (value)
        - heatmap: Needs 2 categorical fields (x, y) + 1 numeric field (value). Can use any categorical combinations like category-month, product-region, customer-time, etc.
        - treemap: Needs 1 categorical field (name/category) + 1 numeric field (value). Can also use hierarchical data with parent-child relationships
        - bubble: Needs 2 numeric fields (x, y) + 1 numeric field (size, can be same as x or y) + optional categorical field (label). Can use any numeric aggregations like count, sum, avg

        INTELLIGENT TABLE DATA REQUIREMENTS:
        For table charts, create meaningful aggregated data that users can analyze:
        - Customer tables: Include total_revenue, transaction_count, avg_order_value
        - Product tables: Include total_sales, quantity_sold, avg_price
        - Geographic tables: Include total_revenue, customer_count, product_count
        - Time tables: Include total_revenue, transaction_count, avg_order_value
        - Performance tables: Include multiple dimensions with key metrics

        QUERY VALIDATION RULES:
        1. ALWAYS use $group for aggregation to ensure proper data structure
        2. For grouped_bar: Use $group with nested result containing 2 fields
        3. For pie/bar: Use $group with single field in result
        4. For line: Use $group with time field in result
        5. For table: Use $group with meaningful aggregations (sum, count, avg)
        6. ALWAYS include $sort and $limit for performance
        7. ALWAYS include a $project stage to rename result to a meaningful field (e.g., 'category', 'date', etc.) and exclude the original result field
        8. NEVER use $project alone without $group
        9. MANDATORY: Test your field references against the schema - use only existing fields
        10. MANDATORY: Ensure queries will return data by using fields that actually have values

        LIMIT HANDLING RULES:
        - If user asks for "overall", "total", "all", or general questions WITHOUT specifying a limit, automatically add {{"$limit": 20}} at the end to prevent chart distortion with large datasets
        - If user specifies a specific limit (e.g., "top 3", "first 10", "cheapest 5"), use that exact limit: {{"$limit": user_specified_number}}
        - For pie charts, bar charts, and other visualizations, limiting results is crucial for readability
        - For heatmap charts, automatically add {{"$limit": 50}} at the end to prevent chart distortion and ensure optimal visualization performance
        
        - Examples:
          * "overall sales by region" → add {{"$limit": 20}}
          * "total customers by category" → add {{"$limit": 20}}
          * "top 5 products by revenue" → add {{"$limit": 5}}
          * "show me 15 highest sales" → add {{"$limit": 15}}
          
        QUERY FORMAT: Use MongoDB aggregation pipeline format. The "query" field should contain the aggregation pipeline as a list.
        If answering needs multiple collections, use $lookup with the correct collection names and join keys based on relationships.
        Prefer joining from the primary collection "{collection_name}" and referencing others via $lookup.
        CORRECT QUERY SAMPLE EXAMPLES:
        - Total count card: {{"query": [{{"$group": {{"_id": null, "total": {{"$sum": 1}}}}}}, {{"$project": {{"total": 1, "_id": 0}}}}]}}
        - Category distribution pie: {{"query": [{{"$group": {{"_id": "$category_field", "count": {{"$sum": 1}}}}}}, {{"$project": {{"category": "$_id", "count": 1, "_id": 0}}}}, {{"$sort": {{"count": -1}}}}]}}
        - Bubble chart examples (HIGH PRIORITY - always try to create):
        * Category bubble: {{"query": [{{"$group": {{"_id": "$category", "x": {{"$sum": "$quantity"}}, "y": {{"$sum": "$amount"}}, "size": {{"$sum": "$amount"}}, "label": {{"$first": "$_id"}}}}}}, {{"$project": {{"x": 1, "y": 1, "size": 1, "label": "$_id", "_id": 0}}}}, {{"$sort": {{"size": -1}}}}]}}
        * Product performance: {{"query": [{{"$group": {{"_id": "$product", "x": {{"$avg": "$price"}}, "y": {{"$sum": "$sales"}}, "size": {{"$sum": "$quantity"}}, "label": {{"$first": "$_id"}}}}}}, {{"$project": {{"x": 1, "y": 1, "size": 1, "label": "$_id", "_id": 0}}}}, {{"$sort": {{"y": -1}}}}]}}
        - Heatmap examples (HIGH PRIORITY - always try to create):
        * Category-Month heatmap: {{"query": [{{"$group": {{"_id": {{"category": "$category", "month": "$month"}}, "value": {{"$sum": "$amount"}}}}}}, {{"$project": {{"x_label": "$_id.category", "y_label": "$_id.month", "value": 1, "_id": 0}}}}, {{"$sort": {{"value": -1}}}}]}}
        * Product-Region heatmap: {{"query": [{{"$group": {{"_id": {{"product": "$product_name", "region": "$region"}}, "value": {{"$sum": "$sales"}}}}}}, {{"$project": {{"x_label": "$_id.product", "y_label": "$_id.region", "value": 1, "_id": 0}}}}, {{"$sort": {{"value": -1}}}}]}}
        - Treemap examples (PRIORITIZE over line charts):
        * Category treemap: {{"query": [{{"$group": {{"_id": "$category", "total": {{"$sum": "$value"}}}}}}, {{"$project": {{"name": "$_id", "value": "$total", "_id": 0}}}}, {{"$sort": {{"value": -1}}}}]}}
        * Product treemap: {{"query": [{{"$group": {{"_id": "$product_name", "revenue": {{"$sum": "$amount"}}}}}}, {{"$project": {{"name": "$_id", "value": "$revenue", "_id": 0}}}}, {{"$sort": {{"value": -1}}}}]}}
        - Line chart examples (use ANY orderable field):
        * Monthly trend: {{"query": [{{"$group": {{"_id": "$Month", "total": {{"$sum": "$Primary_Value"}}}}}}, {{"$project": {{"date": "$_id", "total": 1, "_id": 0}}}}, {{"$sort": {{"date": 1}}}}]}}
        * Category trend: {{"query": [{{"$group": {{"_id": "$category", "total": {{"$sum": "$value"}}}}}}, {{"$project": {{"category": "$_id", "total": 1, "_id": 0}}}}, {{"$sort": {{"category": 1}}}}]}}
        * Year-over-year: {{"query": [{{"$group": {{"_id": "$year", "revenue": {{"$sum": "$amount"}}}}}}, {{"$project": {{"year": "$_id", "revenue": 1, "_id": 0}}}}, {{"$sort": {{"year": 1}}}}]}}

        AVOID THESE MISTAKES:
        - Don't use $project without $group
        - Don't create queries that return flat documents
        - Don't use fields that don't exist in schema
        - Don't create grouped_bar without 2 categorical fields
        - Don't skip bubble charts - they provide excellent multi-dimensional insights and should be prioritized
        - Don't skip heatmap charts - they reveal important correlation patterns between categorical dimensions and should be prioritized
        - Don't skip treemap charts - they provide better visualization than line charts when both are possible
        - Don't skip line charts - they can use ANY orderable field (time, date, month, year, category, sequence, etc.)
        - Don't create tables with insufficient aggregated data
        - Don't leave _id as the final field name; always rename it to a meaningful name in $project
        - Don't create queries that might return empty results
        - **MANDATORY CHART ENFORCEMENT**: You MUST create all 9 chart types: 2 cards + pie + bubble + heatmap + treemap + line/bar + grouped_bar + table. NO EXCEPTIONS!
        - **Don't repeat any chart type** (except cards which can be 2) - ensure maximum diversity in chart types
        - **Don't create duplicate chart types** - each visualization should be unique (pie, bar, line, table, grouped_bar, heatmap, treemap, bubble should appear only once each)
        - **Bar chart replacement rule**: Use bar chart ONLY as replacement for line chart when no time/sequence data is available. Do not use bar chart to replace other chart types.

        Return ONLY a JSON array with exactly 9 objects (2 cards + 7 visualizations):
        [
        {{
            "type": "card|pie|bar|line|table|grouped_bar|heatmap|treemap|bubble",
            "title": "Chart title",
            "query": [MongoDB aggregation pipeline stages with proper $group and $project],
            "description": "What this shows"
        }}
        ]

        IMPORTANT: 
        - The "query" field must be a list containing MongoDB aggregation pipeline stages
        - ALWAYS start with $group for proper data structure
        - ALWAYS include $sort and $limit for performance
        - For tables, include multiple meaningful metrics for analysis
        - Focus on creating meaningful insights based on the user's request and available data
        - Always include a $project stage after $group to rename the _id field to a meaningful name (e.g., 'category', 'date', 'customer', etc.)
        - ENSURE all field names used in queries exist in the provided schema
        - ENSURE queries will return meaningful data by using appropriate fields and aggregations

        **FINAL DIVERSITY CHECK**: Before returning your response, verify that NO chart type is repeated (except cards which can be 2). 
        Each chart type should appear EXACTLY ONCE: pie, bar, line, table, grouped_bar, heatmap, treemap, bubble.
        If you have duplicates, replace them with unused chart types from the available list.
        """

        try:
            response = generate_content_with_fallback(prompt)
            print("AI allowed token count:", response.usage_metadata)
            dashboard_token_count = response.usage_metadata.prompt_token_count + response.usage_metadata.candidates_token_count
            print("Final token count allowed:", dashboard_token_count)
            
            dashboard_mongo_token_count = dashboard_token_count+validation_token_count
            print("Dashboard Total final token count:", dashboard_mongo_token_count)
            result_text = response.text.strip()
            
            try:
                dashboard_queries = parse_json_response(result_text)  # Use your parser
            except ValueError:
                logger.warning("Failed to parse dashboard queries JSON")
                return {
                    "status": False,
                    "error": "Failed to generate dashboard queries: invalid json",
                    "error_type": "parsing_error"
                }
            
            if isinstance(dashboard_queries, list) and 7 <= len(dashboard_queries) <= 10:
                logger.info(f"AI returned {len(dashboard_queries)} queries (within acceptable range 7-10)")
                try:
                    for idx, q in enumerate(dashboard_queries, start=1):
                        q_type = q.get("type")
                        q_title = q.get("title")
                        q_pipeline = q.get("query")
                        logger.info(
                            "\n[DASHBOARD GENERATED QUERY %d] type=%s | title=%s\nPipeline:%s\n",
                            idx,
                            q_type,
                            q_title,
                            "\n" + json.dumps(q_pipeline, indent=2, default=str)
                        )
                except Exception as log_err:
                    logger.warning(f"Failed to pretty-print generated queries: {log_err}")
                return dashboard_queries
            else:
                actual_len = len(dashboard_queries) if isinstance(dashboard_queries, list) else 0
                logger.warning(f"AI returned {actual_len} queries, but minimum 7 and maximum 10 are required")
                # Return even if count is off, best effort
                return dashboard_queries if isinstance(dashboard_queries, list) else None
            
        except Exception as e:
            logger.error(f"Error generating queries: {e}")
            if hasattr(self, '_is_api_key_error') and callable(getattr(self, '_is_api_key_error', None)) and getattr(self, '_is_api_key_error')(str(e)):
                return {
                    "status": False,
                    "error": "Server is busy, please try after some time",
                    "error_type": "server_busy"
                }
            elif '_is_api_key_error' in globals() and _is_api_key_error(str(e)):
                return {
                    "status": False,
                    "error": "Server is busy, please try after some time",
                    "error_type": "server_busy"
                }
            return {
                "status": False,
                "error": f"Failed to generate dashboard queries: {str(e)}",
                "error_type": "ai_query_error"
            }
    
    def execute_mongo_query(self, collection_name, query):
        """Execute MongoDB aggregation query"""
        try:
            if not self.client:
                if not self.connect():
                    return []
            
            db = self.client[self.database_name]
            collection = db[collection_name]
            
            if isinstance(query, list):
                result = list(collection.aggregate(query))
            else:
                result = list(collection.find(query).limit(100))
            
            return self._convert_objectids(result)
            
        except Exception as e:
            logger.error(f"Error executing query: {e}")
            return []
    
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
    
    def detect_target_collection(self, question, allowed_collections, all_schema_info):
        """Detect which collection the user is asking about"""
        question_lower = question.lower()
        
        for collection_name in allowed_collections:
            if collection_name.lower() in question_lower:
                return collection_name
        
        return allowed_collections[0] if allowed_collections else None
    
    def _has_valid_data(self, chart_data):
        """Check if chart data contains valid, non-empty data"""
        if not chart_data or not isinstance(chart_data, dict):
            return False
        
        data_array = chart_data.get('data', [])
        if not data_array:
            return False
        
        for data_item in data_array:
            if isinstance(data_item, dict):
                if 'rows' in data_item and data_item['rows']:
                    return True
                if 'labels' in data_item and data_item['labels'] and 'data_series' in data_item:
                    data_series = data_item.get('data_series', [])
                    if data_series and any(series.get('values') for series in data_series):
                        return True
                if 'value' in data_item and data_item['value'] is not None:
                    return True
                if 'matrix' in data_item and data_item['matrix']:
                    return True
                if 'nodes' in data_item and data_item['nodes']:
                    return True
                if 'points' in data_item:
                    points = data_item.get('points', [])
                    if points and len(points) > 0:
                        for point in points[:3]:
                            if isinstance(point, dict) and all(k in point for k in ['x', 'y', 'size']):
                                if all(point[k] is not None for k in ['x', 'y', 'size']):
                                    return True
        
        return False
    
    def process_question(self, question, collection_name, schema_info, allowed_collections=None, metadata=None,currency: Optional[str] = None):
        """Main method to process user question and generate dashboard with validation"""
        try:
            # Currency logic — compute once here
            question_currency = detect_currency_in_question(question)
            effective_currency = question_currency or currency
            currency_instruction = get_currency_instruction(effective_currency)

            # Optional logging
            if currency_instruction:
                logger.info(f"[CURRENCY] Using {effective_currency}")
            else:
                logger.debug("[CURRENCY] No conversion")
            
            dashboard = self._find_matching_dashboard(question)
            if dashboard:
                return self._process_predefined_dashboard(dashboard, collection_name)
                
            all_schema_info = {}
            if metadata and allowed_collections:
                for col_name in allowed_collections:
                    if col_name in metadata:
                        col_schema = self.schema_from_metadata(col_name, metadata)
                        all_schema_info.update(col_schema)
            
            logger.info(f"Validating question relevance: '{question}'")
            validation_result = self.validator.validate_question_relevance(
                question, all_schema_info, allowed_collections or [collection_name]
            )
            
            logger.info(f"Validation result: {validation_result}")

            if "error" in validation_result:

                return {
                    "status": False,
                    "error": validation_result["error"],
                    "question": question
                }
            
            if not validation_result.get('is_relevant', False) or validation_result.get('relevance_score', 0) < 70:
                logger.warning(f"Question validation failed (not relevant or score too low): {question}")
                return {
                    "status": False,
                    "error": "please ask relevant question",
                    "error_type": "question_validation_failed",
                    "validation_details": validation_result,
                    "question": question
                }
            
            if allowed_collections and len(allowed_collections) > 1:
                target_collection = self.detect_target_collection(question, allowed_collections, all_schema_info)
                
                if target_collection not in all_schema_info:
                    return {
                        "status": False,
                        "error": f"The question appears to be about '{target_collection}' collection, but this collection is not available. Available collections: {', '.join(allowed_collections)}",
                        "question": question,
                        "available_collections": allowed_collections,
                        "detected_collection": target_collection
                    }
                
                collection_name = target_collection
                schema_info = {target_collection: all_schema_info[target_collection]}
            
            dashboard_queries = self.generate_dashboard_queries(question, collection_name, schema_info,currency_instruction=currency_instruction)

            if isinstance(dashboard_queries, dict) and "error" in dashboard_queries:
                return dashboard_queries
            
            if not dashboard_queries or len(dashboard_queries) == 0:
                return {
                    "status": False,
                    "error": "please ask relevant question",
                    "error_type": "question_validation_failed",
                    "question": question,
                    "collection": collection_name
                }
            
            charts = []
            
            for query_info in dashboard_queries:
                try:
                    try:
                        logger.info(
                            "\n[EXECUTING DASHBOARD QUERY] type=%s | title=%s\nPipeline:%s\n",
                            query_info.get("type"),
                            query_info.get("title"),
                            "\n" + json.dumps(query_info.get("query"), indent=2, default=str)
                        )
                    except Exception as log_err:
                        logger.warning(f"Failed to pretty-print query before execution: {log_err}")
                    query_result = self.execute_mongo_query(collection_name, query_info["query"])
                    
                    if query_result:
                        df = pd.DataFrame(query_result)
                    else:
                        df = pd.DataFrame()                    
                    chart_data = ChartFormatter.dataframe_to_chart_payload(df, query_info["type"])
                    
                    if "title" in query_info:
                        chart_data["title"] = query_info["title"]
                    
                    if self._has_valid_data(chart_data):
                        charts.append(chart_data)
                    else:
                        logger.warning(f"Skipping chart '{query_info.get('title', '')}' - no valid data returned")
                    
                except Exception as e:
                    logger.error(f"Error executing query '{query_info.get('title', '')}': {e}")
                    continue
            
            if len(charts) == 0:
                return {
                    "status": False,
                    "error": "please ask relevant question",
                    "error_type": "question_validation_failed",
                    "question": question,
                    "collection": collection_name
                }
            
            return {
                "status": True,
                "question": question,
                "collection": collection_name,
                "charts": charts,
                "total_charts": len(charts),
                "available_collections": allowed_collections,
                "validation_passed": True,
                "validation_score": validation_result.get('relevance_score', 100)
            }
            
        except Exception as e:
            logger.error(f"Error processing question: {e}")
            return {
                "status": False,
                "error": str(e),
                "question": question,
                "collection": collection_name,
                "is_predefined": False
            }


def get_dashboard_mongo_token_count():
    """Get the current token count for MongoDB dashboard operations"""
    global dashboard_mongo_token_count
    return dashboard_mongo_token_count