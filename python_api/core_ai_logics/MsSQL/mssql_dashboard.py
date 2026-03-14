import pyodbc
import json
import pandas as pd
import google.generativeai as genai
import os
from dotenv import load_dotenv
import re
import logging
import datetime
import numpy as np
from decimal import Decimal
from utils.gemini_utils import generate_content_with_fallback, parse_json_response
from typing import List, Dict, Any

load_dotenv()
genai.configure(api_key=os.getenv("GOOGLE_API_KEY_GENAI"))

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

query_token_count = 0
table_token_count = 0
validate_token_count = 0
final_talksight_token_count = 0

class QuestionValidator:
    """Validates if user question is relevant to available database schema"""
    
    def __init__(self, model=None):
        self.model = model
    
    def validate_question_relevance(self, question, schema_info, table_names):
        global validate_token_count
        try:
            schema_summary = self._prepare_schema_summary(schema_info, table_names)
            
            validation_prompt = f"""
You are a database schema validator. Analyze if the user's question can be answered using the available MSSQL database schema.

USER QUESTION: "{question}"

AVAILABLE DATABASE SCHEMA:
{schema_summary}

VALIDATION RULES:
1. Check if the question refers to columns that exist in the schema
2. Check if the question asks for data types that are available
3. Check if the question is about entities/concepts present in the data
4. Consider synonyms and related terms (e.g., "sales" could relate to "revenue", "amount", "price")

ANALYSIS CRITERIA:
- RELEVANT: Question can be answered using available columns and data
- PARTIALLY_RELEVANT: Question partially matches available data but might need clarification
- NOT_RELEVANT: Question asks for data/columns that don't exist in the schema

RESPONSE FORMAT (JSON only):
{{
    "is_relevant": true/false,
    "relevance_score": 0-100,
    "status": "RELEVANT/PARTIALLY_RELEVANT/NOT_RELEVANT",
    "matched_fields": ["column1", "column2"],
    "missing_concepts": ["concept1", "concept2"],
    "suggestion": "Helpful suggestion for user",
    "reason": "Brief explanation of validation result"
}}
"""
            response = generate_content_with_fallback(validation_prompt)
            print("AI validate token count:", response.usage_metadata)
            validate_token_count = response.usage_metadata.prompt_token_count + response.usage_metadata.candidates_token_count
            print("Final token count validate:", validate_token_count)
            
            result_text = response.text.strip()
            
            try:
                validation_result = parse_json_response(result_text)
            except ValueError:
                return self._get_error_response(False, "Could not parse validation response")
            
            required_fields = ['is_relevant', 'relevance_score', 'status', 'reason']
            for field in required_fields:
                if field not in validation_result:
                    return self._get_error_response(False, f"Missing validation field: {field}")
            
            return validation_result
            
        except Exception as e:
            logger.exception(f"Error in question validation for question='{question}'")
            return self._get_error_response(False, f"Validation error: {str(e)}")
    
    def _prepare_schema_summary(self, schema_info, table_names):
        summary = f"Tables: {', '.join(table_names)}\n\n"
        
        for table_name, table_data in schema_info.items():
            summary += f"Table '{table_name}':\n"
            
            if 'columns' in table_data:
                columns_info = table_data['columns']
                summary += "Columns:\n"
                for column_name, column_info in columns_info.items():
                    column_type = column_info.get('type', 'unknown')
                    sample_values = column_info.get('sample_values', [])
                    sample_str = f" (samples: {sample_values[:2]})" if sample_values else ""
                    summary += f"  - {column_name}: {column_type}{sample_str}\n"
            
            if 'sample_records' in table_data:
                summary += f"Sample record structure: {list(table_data['sample_records'][0].keys()) if table_data['sample_records'] else []}\n"
            
            summary += "\n"
        
        return summary
    
    def _get_error_response(self, is_relevant, reason):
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
        if isinstance(obj, np.integer):
            return int(obj)
        elif isinstance(obj, np.floating):
            return float(obj)
        elif isinstance(obj, Decimal):
            return int(round(float(obj)))
        elif isinstance(obj, np.ndarray):
            return obj.tolist()
        elif isinstance(obj, dict):
            return {k: ChartFormatter._convert_numpy_types(v) for k, v in obj.items()}
        elif isinstance(obj, list):
            return [ChartFormatter._convert_numpy_types(item) for item in obj]
        else:
            return obj

    @staticmethod
    def _has_null_values(chart_data):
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
                if 'labels' in data_item and not data_item['labels']:
                    return True
                if 'rows' in data_item and not data_item['rows']:
                    return True
                if 'nodes' in data_item and not data_item['nodes']:
                    return True
                if 'matrix' in data_item and not data_item['matrix']:
                    return True
                if 'points' in data_item:
                    points = data_item.get('points', [])
                    if not points or all(p.get('x') is None or p.get('y') is None or p.get('size') is None for p in points):
                        return True
                        
        return False

    @staticmethod
    def _infer_chart_type(df: pd.DataFrame) -> str:
        try:
            if df is None or df.empty:
                return "table"
            
            numeric_cols = [c for c in df.columns if pd.api.types.is_numeric_dtype(df[c])]
            cat_cols = [c for c in df.columns if c not in numeric_cols]
            
            if len(df.columns) == 1 and len(numeric_cols) == 1 and len(df) == 1:
                return "card"
            
            if len(df.columns) >= 2 and len(numeric_cols) >= 1:
                first_col = df.columns[0]
                if (pd.api.types.is_datetime64_any_dtype(df[first_col]) or 
                    str(first_col).lower().endswith(("date", "time", "sequence", "number", "id")) or
                    str(first_col).lower().startswith(("row_", "seq_"))):
                    return "line"
            
            if len(df.columns) >= 3 and len(numeric_cols) >= 3:
                return "bubble"
            
            if len(df.columns) == 3 and len(numeric_cols) == 1 and len(cat_cols) == 2:
                return "heatmap"
            
            if 'parent' in df.columns or any('parent' in str(col).lower() for col in df.columns):
                return "treemap"
            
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
                        {"name": "Count", "values": values}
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
                        {"name": "Count", "values": values}
                    ]
                }
            ]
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
        label_col = df.columns[0]
        try:
            labels = df[label_col].astype(str).tolist()
        except Exception:
            labels = df[label_col].tolist()
        numeric_cols = [c for c in df.columns if pd.api.types.is_numeric_dtype(df[c]) and c != label_col]
        value_col = numeric_cols[0] if numeric_cols else df.columns[1]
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
        size_col = numeric_cols[2] if len(numeric_cols) > 2 else numeric_cols[0]  # Use x_col as fallback for size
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
        if df is None or df.empty:
            return {"chart_type": "table", "data": [{"columns": [], "rows": []}]}
            
        chart_type = (desired_chart_type or ChartFormatter._infer_chart_type(df)).lower()
        
        if chart_type == "pie":
            return ChartFormatter._format_pie(df)
        if chart_type == "bar":
            return ChartFormatter._format_bar(df)
        if chart_type == "heatmap":
            return ChartFormatter._format_heatmap(df)
        if chart_type == "treemap":
            return ChartFormatter._format_treemap(df)
        if chart_type in ("map", "map_chart"):
            return ChartFormatter._format_map(df)
        if chart_type in ("grouped", "grouped_bar", "stacked", "stacked_bar"):
            return ChartFormatter._format_grouped_bar(df)
        if chart_type == "card":
            return ChartFormatter._format_card(df)
        if chart_type == "line":
            return ChartFormatter._format_line(df)
        if chart_type == "bubble":
            return ChartFormatter._format_bubble(df)
        return ChartFormatter._format_table(df)

class MSSQLDashboardService:
    """Service class for generating MSSQL dashboards using pre-extracted metadata"""
    
    def __init__(self, host, username, password, database_name, driver="ODBC Driver 17 for SQL Server"):
        self.host = host
        self.username = username
        self.password = password
        self.database_name = database_name
        self.driver = driver
        self.conn = None
        self.cursor = None
        self.validator = QuestionValidator(None)
    
    def connect(self):
        try:
            connection_string = (
                f"DRIVER={{{self.driver}}};"
                f"SERVER={self.host};"
                f"DATABASE={self.database_name};"
                f"UID={self.username};"
                f"PWD={self.password};"
                "Trusted_Connection=no;"
            )
            self.conn = pyodbc.connect(connection_string)
            self.cursor = self.conn.cursor()
            return True
        except Exception as e:
            logger.error(f"Error connecting to MSSQL: {e}")
            return False
    
    def close(self):
        if self.cursor:
            self.cursor.close()
        if self.conn:
            self.conn.close()
    
    def schema_from_metadata(self, table_name, metadata):
        try:
            if not metadata or table_name not in metadata:
                logger.error(f"Table {table_name} not found in metadata: {metadata}")
                return {}
            
            table_metadata = metadata[table_name]
            
            if isinstance(table_metadata, list):
                sample_records = table_metadata[:2]
                columns_info = self._analyze_columns_from_samples(sample_records)
                return {
                    table_name: {
                        "columns": columns_info,
                        "sample_records": sample_records,
                        "total_rows": "unknown"
                    }
                }
            
            if isinstance(table_metadata, dict):
                columns_info = table_metadata.get("columns", {})
                sample_records = table_metadata.get("sample_records", [])[:2]
                
                if not columns_info and sample_records:
                    columns_info = self._analyze_columns_from_samples(sample_records)
                
                return {
                    table_name: {
                        "columns": columns_info,
                        "sample_records": sample_records,
                        "total_rows": table_metadata.get("total_rows", "unknown")
                    }
                }
            
            logger.error(f"Invalid metadata format for {table_name}: {type(table_metadata)}")
            return {}
        
        except Exception as e:
            logger.error(f"Error processing metadata for {table_name}: {e}")
            return {}
    
    def _analyze_columns_from_samples(self, sample_records):
        columns_info = {}
        
        for record in sample_records:
            if not isinstance(record, dict):
                continue
                
            for column_name, column_value in record.items():
                if column_name not in columns_info:
                    columns_info[column_name] = {
                        "type": "unknown",
                        "sample_values": [],
                        "is_numeric": False,
                        "is_categorical": False,
                        "is_date": False
                    }
                
                column_info = columns_info[column_name]
                
                if len(column_info["sample_values"]) < 2:
                    column_info["sample_values"].append(column_value)
                
                if isinstance(column_value, (int, float)) and not isinstance(column_value, bool):
                    column_info["type"] = "numeric"
                    column_info["is_numeric"] = True
                elif isinstance(column_value, str):
                    column_info["type"] = "string"
                    if re.search(r'\d{4}-\d{2}-\d{2}', column_value) or re.search(r'\d{2}/\d{2}/\d{4}', column_value):
                        column_info["is_date"] = True
                    elif len(column_value) < 50:
                        column_info["is_categorical"] = True
                elif isinstance(column_value, bool):
                    column_info["type"] = "boolean"
                    column_info["is_categorical"] = True
                elif isinstance(column_value, datetime.datetime):
                    column_info["type"] = "datetime"
                    column_info["is_date"] = True
        
        return columns_info
    
    def generate_dashboard_queries(self, question, tables, schemas_info):
        global query_token_count
        if isinstance(tables, str):
            tables = [tables]
            table_name = tables[0]
        else:
            table_name = tables[0] if tables else "unknown"
        
        schemas_json = json.dumps(schemas_info, default=str, indent=2)
        
        prompt = f"""
            You are an expert data analyst. Create a dashboard plan for a MSSQL database based on user request and schema analysis.

            AVAILABLE TABLES AND SCHEMAS:
            {schemas_json}

            USER REQUEST: {question}

            TASK: Generate EXACTLY 10 MSSQL queries for unique charts providing deep insights.

            CRITICAL REQUIREMENTS:
            1. Use ONLY columns that exist in the schemas
            2. Create 2 metric cards
            3. Create 8 visualizations: pie, bar, line, table, grouped_bar, heatmap, treemap, bubble
            4. For location requests, use appropriate location columns
            5. For time analysis, use date/time columns
            6. For metrics, use numeric columns or derive numeric metrics (e.g., COUNT, AVG, SUM)
            7. For dimensions, use categorical columns
            8. Each query MUST return valid, non-empty results
            9. Use MSSQL T-SQL syntax with square brackets
            10. Use TOP instead of LIMIT
            11. Use JOINs with appropriate keys for multi-table queries
            12. For bubble chart, derive numeric columns if necessary (e.g., COUNT for x, AVG for y, SUM for size)

            SPECIAL CHART REPLACEMENT RULES:
            12. If line chart is not possible (no time/sequence data), replace this chart with bar chart
            13. When heatmap data is available (2 categorical fields + 1 numeric field), return chart type "heatmap"
            14. MANDATORY: Minimum 7 charts and maximum 10 charts are required - never return less than 7 or more than 10 charts

            ALL AVAILABLE CHART TYPES:
            - card: Summary metrics
            - pie: Distribution analysis
            - bar: Vertical categorical analysis
            - line: Trend analysis
            - table: Detailed tabular view
            - grouped_bar: Multi-dimensional comparison
            - heatmap: Matrix visualization with two categorical dimensions and one numeric value
            - treemap: Hierarchical visualization
            - bubble: Scatter plot with varying bubble sizes (requires 2 numeric columns for x and y, 1 numeric for size, optional categorical for labels)

            JOIN INSTRUCTIONS:
            - Use INNER JOIN for related data, LEFT JOIN to preserve primary table data
            - Join on common field names
            - Qualify all column names with table prefixes
            
            LIMIT HANDLING RULES:
            - If the user asks for "overall", "total", "all", or general questions WITHOUT specifying a limit, add LIMIT 20 to the end of the query to avoid oversized result sets
            - If the user specifies an exact number (e.g., "top 3", "first 10", "cheapest 5"), use that number as the LIMIT
            - For pie, bar, and other categorical visualizations, using LIMIT improves readability; default to LIMIT 20 when unspecified
            - Examples:
              * "overall sales by region" → add LIMIT 20
              * "total customers by category" → add LIMIT 20
              * "top 5 products by revenue" → add LIMIT 5
              * "show me 15 highest sales" → add LIMIT 15

            CHART TYPE REQUIREMENTS:
            - card: 1 numeric column for aggregation
            - pie: 1 categorical + 1 numeric
            - bar: 1 categorical + 1 numeric
            - line: Temporal/sequential + numeric
            - table: Multiple columns
            - grouped_bar: 2 categorical + 1 numeric
            - heatmap: 2 categorical + 1 numeric
            - treemap: 1 or 2 categorical (name, optional parent) + 1 numeric
            - bubble: 2 numeric (x, y) + 1 numeric (size) + optional categorical (label)

            CORRECT QUERY EXAMPLES:
            - Card: {{"query": "SELECT COUNT(*) AS total FROM [dbo].[{table_name}];" if '.' not in table_name else "SELECT COUNT(*) AS total FROM [" + table_name.replace('.', '].[') + "];"}}
            - Pie: {{"query": "SELECT TOP 10 category_column AS category, COUNT(*) AS count FROM [" + table_name.replace('.', '].[') + "] GROUP BY category_column ORDER BY count DESC;" if '.' in table_name else "SELECT TOP 10 category_column AS category, COUNT(*) AS count FROM [" + table_name + "] GROUP BY category_column ORDER BY count DESC;"}}
            - Bar: {{"query": "SELECT TOP 10 category_column AS category, COUNT(*) AS count FROM [" + table_name.replace('.', '].[') + "] GROUP BY category_column ORDER BY count DESC;" if '.' in table_name else "SELECT TOP 10 category_column AS category, COUNT(*) AS count FROM [" + table_name + "] GROUP BY category_column ORDER BY count DESC;"}}
            - Line: {{"query": "SELECT TOP 12 DATEPART(MONTH, date_column) AS month_num, COUNT(*) AS count FROM [" + table_name.replace('.', '].[') + "] GROUP BY DATEPART(MONTH, date_column) ORDER BY month_num;" if '.' in table_name else "SELECT TOP 12 DATEPART(MONTH, date_column) AS month_num, COUNT(*) AS count FROM [" + table_name + "] GROUP BY DATEPART(MONTH, date_column) ORDER BY month_num;"}}
            - Table: {{"query": "SELECT TOP 10 category_column AS category, COUNT(*) AS count, AVG(CAST(numeric_column AS FLOAT)) AS avg_value FROM [" + table_name.replace('.', '].[') + "] GROUP BY category_column ORDER BY count DESC;" if '.' in table_name else "SELECT TOP 10 category_column AS category, COUNT(*) AS count, AVG(CAST(numeric_column AS FLOAT)) AS avg_value FROM [" + table_name + "] GROUP BY category_column ORDER BY count DESC;"}}
            - Grouped bar: {{"query": "SELECT TOP 10 category1, category2, COUNT(*) AS count FROM [" + table_name.replace('.', '].[') + "] GROUP BY category1, category2 ORDER BY count DESC;" if '.' in table_name else "SELECT TOP 10 category1, category2, COUNT(*) AS count FROM [" + table_name + "] GROUP BY category1, category2 ORDER BY count DESC;"}}
            - Heatmap: {{"query": "SELECT TOP 100 category1 AS x_axis, category2 AS y_axis, COUNT(*) AS value FROM [" + table_name.replace('.', '].[') + "] GROUP BY category1, category2 ORDER BY value DESC;" if '.' in table_name else "SELECT TOP 100 category1 AS x_axis, category2 AS y_axis, COUNT(*) AS value FROM [" + table_name + "] GROUP BY category1, category2 ORDER BY value DESC;"}}
            - Treemap: {{"query": "SELECT TOP 10 category_column AS name, COUNT(*) AS value, NULL AS parent FROM [" + table_name.replace('.', '].[') + "] GROUP BY category_column ORDER BY value DESC;" if '.' in table_name else "SELECT TOP 10 category_column AS name, COUNT(*) AS value, NULL AS parent FROM [" + table_name + "] GROUP BY category_column ORDER BY value DESC;"}}
            - Bubble: {{"query": "SELECT TOP 10 COUNT(*) AS x, AVG(CAST(numeric_column AS FLOAT)) AS y, SUM(CAST(numeric_column AS FLOAT)) AS size, category_column AS label FROM [" + table_name.replace('.', '].[') + "] GROUP BY category_column ORDER BY SUM(numeric_column) DESC;" if '.' in table_name else "SELECT TOP 10 COUNT(*) AS x, AVG(CAST(numeric_column AS FLOAT)) AS y, SUM(CAST(numeric_column AS FLOAT)) AS size, category_column AS label FROM [" + table_name + "] GROUP BY category_column ORDER BY SUM(numeric_column) DESC;"}}

            Return ONLY a JSON array with 7-10 objects (minimum 7, maximum 10):
            [
            {{
                "type": "card|pie|bar|line|table|grouped_bar|heatmap|treemap|bubble",
                "title": "Chart title",
                "query": "MSSQL T-SQL query string",
                "description": "What this shows"
            }}
            ]

            MANDATORY CHART DISTRIBUTION:
            - 2 cards
            - 1 pie
            - 1 bar
            - 1 line
            - 1 table
            - 1 grouped_bar
            - 1 heatmap
            - 1 treemap
            - 1 bubble
            """
        try:
            response = generate_content_with_fallback(prompt)
            print("AI query token count:", response.usage_metadata)
            dashboard_mssql_token_count = response.usage_metadata.prompt_token_count + response.usage_metadata.candidates_token_count
            print("Final token count query:", dashboard_mssql_token_count)
            
            text = response.text.strip()
            
            try:
                queries = parse_json_response(text)
            except ValueError:
                logger.error("Could not extract JSON from AI response")
                return None
            logger.info(f"Generated queries for question '{question}' on table '{table_name}': {json.dumps(queries, indent=2)}")
            if len(queries) == 10:
                return queries
            else:
                logger.warning(f"AI returned {len(queries)} queries instead of 10")
                if not any(q["type"] == "bubble" for q in queries):
                    quoted_table = f"[{table_name.replace('.', '].[')}]" if '.' in table_name else f"[{table_name}]"
                    bubble_query = {
                        "type": "bubble",
                        "title": "Application Metrics by Course",
                        "query": f"""
                            SELECT TOP 10
                                COUNT(*) AS x,
                                AVG(CAST(Alloted_Amount AS FLOAT)) AS y,
                                SUM(CAST(Alloted_Amount AS FLOAT)) AS size,
                                Course AS label
                            FROM {quoted_table}
                            GROUP BY Course
                            ORDER BY SUM(Alloted_Amount) DESC;
                        """,
                        "description": "Shows application count vs average allotted amount with total amount as size by course"
                    }
                    queries.append(bubble_query)
                    if len(queries) > 10:
                        queries = queries[:10]
                return queries[:10]
            
        except Exception as e:
            logger.error(f"Error generating queries: {e}")
            default_queries = [
                {
                    "type": "card",
                    "title": "Total Applications",
                    "query": f"SELECT COUNT(*) AS total FROM [{table_name}];",
                    "description": "Total number of applications"
                },
                {
                    "type": "card",
                    "title": "Total Amount Alloted",
                    "query": f"SELECT SUM(CAST(Alloted_Amount AS FLOAT)) AS total FROM [{table_name}];",
                    "description": "Total amount allotted across all applications"
                },
                {
                    "type": "pie",
                    "title": "Course Distribution",
                    "query": f"SELECT TOP 10 Course AS category, COUNT(*) AS count FROM [{table_name}] GROUP BY Course ORDER BY count DESC;",
                    "description": "Distribution of applications by course"
                },
                {
                    "type": "bar",
                    "title": "Gender Distribution",
                    "query": f"SELECT TOP 10 Gender AS category, COUNT(*) AS count FROM [{table_name}] GROUP BY Gender ORDER BY count DESC;",
                    "description": "Distribution of applications by gender"
                },
                {
                    "type": "line",
                    "title": "Applications Over Time",
                    "query": f"SELECT TOP 12 Fiscal_Year AS year, COUNT(*) AS count FROM [{table_name}] GROUP BY Fiscal_Year ORDER BY year;",
                    "description": "Trend of applications over time"
                },
                {
                    "type": "table",
                    "title": "Detailed Application Information",
                    "query": f"SELECT TOP 10 Applicant_Name, Course, Gender, District_Name, Alloted_Amount FROM [{table_name}] ORDER BY Alloted_Amount DESC;",
                    "description": "Detailed view of application data"
                },
                {
                    "type": "grouped_bar",
                    "title": "Caste and Gender Distribution",
                    "query": f"SELECT TOP 10 Caste, Gender, COUNT(*) AS count FROM [{table_name}] GROUP BY Caste, Gender ORDER BY count DESC;",
                    "description": "Comparison of applications by caste and gender"
                },
                {
                    "type": "heatmap",
                    "title": "Course and District Distribution",
                    "query": f"SELECT TOP 100 Course AS x_axis, District_Name AS y_axis, COUNT(*) AS value FROM [{table_name}] GROUP BY Course, District_Name ORDER BY value DESC;",
                    "description": "Heatmap of applications by course and district"
                },
                {
                    "type": "treemap",
                    "title": "Institute Application Hierarchy",
                    "query": f"SELECT TOP 10 Institute_Name AS name, COUNT(*) AS value, NULL AS parent FROM [{table_name}] GROUP BY Institute_Name ORDER BY value DESC;",
                    "description": "Hierarchical view of applications by institute"
                },
                {
                    "type": "bubble",
                    "title": "Application Metrics by Course",
                    "query": f"""
                        SELECT TOP 10
                            COUNT(*) AS x,
                            AVG(CAST(Alloted_Amount AS FLOAT)) AS y,
                            SUM(CAST(Alloted_Amount AS FLOAT)) AS size,
                            Course AS label
                        FROM [{table_name}]
                        GROUP BY Course
                        ORDER BY SUM(Alloted_Amount) DESC;
                    """,
                    "description": "Bubble chart of application count vs average amount with total amount as size"
                }
            ]
            return default_queries
    
    def execute_mssql_query(self, query):
        try:
            if not self.conn or not self.cursor:
                if not self.connect():
                    return []
            
            self.cursor.execute(query)
            columns = [column[0] for column in self.cursor.description]
            rows = self.cursor.fetchall()
            
            result = [dict(zip(columns, row)) for row in rows]
            return result if result else []
            
        except Exception as e:
            logger.error(f"Error executing query: {query}\nError: {e}")
            return []
    
    def _score_table_relevance(self, question: str, table_name: str, schema: dict) -> int:
        try:
            if not question:
                return 0
            text = str(question).lower()
            score = 0
            
            tname = str(table_name).lower()
            if tname in text or tname.replace('_', ' ') in text:
                score += 5
            
            columns = schema.get('columns', {})
            for col_name in columns.keys():
                col_lower = str(col_name).lower()
                if col_lower in text or col_lower.replace('_', ' ') in text:
                    score += 1
            
            sample_records = schema.get('sample_records', [])
            for sample in sample_records:
                if isinstance(sample, dict):
                    for value in sample.values():
                        if isinstance(value, str) and len(value) > 2:
                            val_lower = str(value).lower()
                            if val_lower in text:
                                score += 2
                            words = val_lower.split()
                            for word in words:
                                if len(word) > 2 and word in text:
                                    score += 1
            
            return max(score, 1)
        except Exception:
            return 1

    def identify_required_tables(self, question, all_schema_info, allowed_tables):
        global table_token_count
        try:
            detection_prompt = f"""
            You are a smart table analyzer. Analyze the user question and determine ONLY the specific tables that are directly relevant to answer the question.

            USER QUESTION: "{question}"

            AVAILABLE TABLES AND THEIR SCHEMAS:
            {json.dumps(all_schema_info, default=str, indent=2)}

            IMPORTANT RULES:
            1. BE SELECTIVE - Only include tables that are directly mentioned or clearly needed
            2. If question mentions specific table names, prioritize those tables
            3. If question asks about relationships between entities, include only the related tables
            4. DO NOT include all available tables - be precise and focused
            5. Look for keywords in the question that match table names or column names
            6. Consider data relationships but don't over-include tables

            RESPONSE FORMAT (JSON only):
            {{
                "required_tables": ["table1", "table2"],
                "primary_table": "main_table_name",
                "analysis": "Brief explanation of why ONLY these specific tables are needed",
                "query_type": "single_table" or "multi_table",
                "confidence": "high/medium/low"
            }}
            """
            response = generate_content_with_fallback(detection_prompt)
            print("AI allowed token count:", response.usage_metadata)
            table_token_count = response.usage_metadata.prompt_token_count + response.usage_metadata.candidates_token_count
            print("Final token count allowed:", table_token_count)
            
            result_text = response.text.strip()
            
            try:
                detection_result = parse_json_response(result_text)
            except ValueError:
                logger.error("Could not parse table detection response")
                return self._get_fallback_table_info(allowed_tables)
            
            required_tables = detection_result.get("required_tables", [])
            valid_tables = []
            
            for table_name in required_tables:
                if table_name in allowed_tables:
                    valid_tables.append(table_name)
                else:
                    for allowed_table in allowed_tables:
                        if table_name.lower() in allowed_table.lower() or allowed_table.lower() in table_name.lower():
                            valid_tables.append(allowed_table)
                            break
            
            if not valid_tables:
                logger.warning(f"AI detected tables {required_tables} but none exist in allowed tables {allowed_tables}")
                return self._score_based_table_selection(question, allowed_tables, all_schema_info)
            
            valid_tables = list(dict.fromkeys(valid_tables))
            
            logger.info(f"AI identified {len(valid_tables)} relevant tables for question '{question}': {valid_tables}")
            
            return {
                "required_tables": valid_tables,
                "primary_table": valid_tables[0] if valid_tables else None,
                "analysis": detection_result.get("analysis", "AI-detected table requirements"),
                "query_type": detection_result.get("query_type", "single_table" if len(valid_tables) <= 1 else "multi_table"),
                "confidence": detection_result.get("confidence", "medium")
            }
            
        except Exception as e:
            logger.error(f"Error in AI table identification: {e}")
            return self._score_based_table_selection(question, allowed_tables, all_schema_info)
    
    def _score_based_table_selection(self, question, allowed_tables, all_schema_info):
        try:
            table_scores = []
            for table_name in allowed_tables:
                if table_name in all_schema_info:
                    score = self._score_table_relevance(question, table_name, all_schema_info[table_name])
                    table_scores.append((table_name, score))
            
            if not table_scores:
                return self._get_fallback_table_info(allowed_tables)
            
            table_scores.sort(key=lambda x: x[1], reverse=True)
            
            selected_tables = []
            score_threshold = 3
            
            for table_name, score in table_scores:
                if score >= score_threshold and len(selected_tables) < 3:
                    selected_tables.append(table_name)
            
            if not selected_tables and table_scores:
                selected_tables = [table_scores[0][0]]
            
            logger.info(f"Score-based selection found {len(selected_tables)} relevant tables: {selected_tables}")
            
            return {
                "required_tables": selected_tables,
                "primary_table": selected_tables[0] if selected_tables else None,
                "analysis": f"Score-based selection identified {len(selected_tables)} relevant tables",
                "query_type": "single_table" if len(selected_tables) <= 1 else "multi_table",
                "confidence": "medium"
            }
            
        except Exception as e:
            logger.error(f"Error in score-based table selection: {e}")
            return self._get_fallback_table_info(allowed_tables)
    
    def _get_fallback_table_info(self, allowed_tables):
        return {
            "required_tables": [allowed_tables[0]] if allowed_tables else [],
            "primary_table": allowed_tables[0] if allowed_tables else None,
            "analysis": "Fallback to first available table",
            "query_type": "single_table",
            "confidence": "low"
        }

    def detect_target_tables(self, question, allowed_tables, all_schema_info):
        table_info = self.identify_required_tables(question, all_schema_info, allowed_tables)
        
        required_tables = table_info["required_tables"]
        if not required_tables:
            return None, None
        
        selected_schemas = {}
        for table_name in required_tables:
            if table_name in all_schema_info:
                selected_schemas[table_name] = all_schema_info[table_name]
        
        return required_tables, selected_schemas
    
    def fix_unqualified_columns(self, sql_query: str, tables: List[str], schemas: Dict[str, Dict[str, Any]]) -> str:
        try:
            if not sql_query or not tables or not schemas:
                return sql_query
            
            all_columns = {}
            for table_name in tables:
                if table_name in schemas:
                    columns = schemas[table_name].get('columns', {})
                    for col_name in columns.keys():
                        if col_name not in all_columns:
                            all_columns[col_name] = []
                        all_columns[col_name].append(table_name)
            
            ambiguous_columns = {col: tables_list for col, tables_list in all_columns.items() if len(tables_list) > 1}
            
            if not ambiguous_columns:
                return sql_query
            
            fixed_query = sql_query
            for col_name, table_list in ambiguous_columns.items():
                primary_table = table_list[0]
                
                patterns = [
                    rf'\b{re.escape(col_name)}\b(?!\s*\()',
                    rf'SELECT\s+{re.escape(col_name)}\b',
                    rf'GROUP\s+BY\s+{re.escape(col_name)}\b',
                    rf'ORDER\s+BY\s+{re.escape(col_name)}\b',
                    rf'WHERE\s+.*?{re.escape(col_name)}\b'
                ]
                
                for pattern in patterns:
                    if re.search(pattern, fixed_query, re.IGNORECASE):
                        qualified_pattern = rf'\[\w+\]\.\[{re.escape(col_name)}\]|\w+\.{re.escape(col_name)}'
                        if not re.search(qualified_pattern, fixed_query, re.IGNORECASE):
                            replacement = f'[{primary_table}].[{col_name}]'
                            fixed_query = re.sub(pattern, lambda m: m.group().replace(col_name, replacement), fixed_query, flags=re.IGNORECASE)
            
            return fixed_query
            
        except Exception as e:
            logger.error(f"Error fixing unqualified columns: {e}")
            return sql_query

    def _has_valid_data(self, chart_data):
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
                if 'regions' in data_item:
                    regions = data_item['regions']
                    if regions and len(regions) > 0:
                        for region in regions[:3]:
                            if isinstance(region, dict) and 'name' in region and 'value' in region:
                                if region['value'] is not None:
                                    return True
                if 'points' in data_item:
                    points = data_item.get('points', [])
                    if points and len(points) > 0:
                        for point in points[:3]:
                            if isinstance(point, dict) and all(k in point for k in ['x', 'y', 'size']):
                                if all(point[k] is not None for k in ['x', 'y', 'size']):
                                    return True
        
        return False
    
    def process_question(self, question, table_name, schema_info, allowed_tables=None, metadata=None, currency=None):
        try:
            all_schema_info = {}
            if metadata and allowed_tables:
                for tbl_name in allowed_tables:
                    tbl_schema = self.schema_from_metadata(tbl_name, metadata)
                    all_schema_info.update(tbl_schema)
            
            logger.info(f"Validating question relevance: '{question}'")
            validation_result = self.validator.validate_question_relevance(
                question, all_schema_info, allowed_tables or [table_name]
            )
            
            logger.info(f"Validation result: {validation_result}")
            
            if not validation_result.get('is_relevant', False):
                return {
                    "status": False,
                    "error": "Question not relevant to available data",
                    "error_type": "question_validation_failed",
                    "question": question,
                    "validation_details": {},
                    "pk_id": None,
                    "chat_id": None
                }
            
            logger.info(f"Identifying required tables for question: '{question}'")
            table_info = self.identify_required_tables(question, all_schema_info, allowed_tables or [table_name])
            
            logger.info(f"Table analysis result: {table_info}")
            
            required_tables = table_info["required_tables"]
            primary_table = table_info["primary_table"]
            confidence = table_info.get("confidence", "medium")
            
            if not required_tables or not primary_table:
                return {
                    "status": False,
                    "error": "Could not identify suitable tables for the question",
                    "question": question,
                    "available_tables": allowed_tables or [table_name]
                }
            
            logger.info(f"Selected {len(required_tables)} tables with {confidence} confidence: {required_tables}")
            
            table_name = primary_table
            tables_to_use = required_tables
            
            schema_info = {}
            for tbl_name in required_tables:
                if tbl_name in all_schema_info:
                    schema_info[tbl_name] = all_schema_info[tbl_name]
                else:
                    logger.warning(f"Schema not found for selected table: {tbl_name}")
            
            logger.info(f"Generating dashboard queries for selected tables: {tables_to_use}")
            dashboard_queries = self.generate_dashboard_queries(question, tables_to_use, schema_info)
            
            if not dashboard_queries or len(dashboard_queries) < 11:
                logger.warning(f"Generated only {len(dashboard_queries)} queries, expected 11")
                if not any(q["type"] == "bubble" for q in dashboard_queries):
                    bubble_query = {
                        "type": "bubble",
                        "title": "Application Metrics by Course",
                        "query": f"""
                            SELECT TOP 10
                                COUNT(*) AS x,
                                AVG(CAST(Alloted_Amount AS FLOAT)) AS y,
                                SUM(CAST(Alloted_Amount AS FLOAT)) AS size,
                                Course AS label
                            FROM [{table_name}]
                            GROUP BY Course
                            ORDER BY SUM(Alloted_Amount) DESC;
                        """,
                        "description": "Bubble chart of application count vs average amount with total amount as size"
                    }
                    dashboard_queries.append(bubble_query)
                    if len(dashboard_queries) > 11:
                        dashboard_queries = dashboard_queries[:11]            
            charts = []
            
            if len(tables_to_use) > 1:
                for query_info in dashboard_queries:
                    if 'query' in query_info:
                        query_info['query'] = self.fix_unqualified_columns(
                            query_info['query'], tables_to_use, schema_info
                        )
            
            for query_info in dashboard_queries:
                try:
                    query_result = self.execute_mssql_query(query_info["query"])
                    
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
            
            if len(charts) < 11:
                logger.warning(f"Generated only {len(charts)} valid charts, expected 11")
                if not any(c["chart_type"] == "bubble" for c in charts):
                    bubble_query = {
                        "type": "bubble",
                        "title": "Application Metrics by Course",
                        "query": f"""
                            SELECT TOP 10
                                COUNT(*) AS x,
                                AVG(CAST(Alloted_Amount AS FLOAT)) AS y,
                                SUM(CAST(Alloted_Amount AS FLOAT)) AS size,
                                Course AS label
                            FROM [{table_name}]
                            GROUP BY Course
                            ORDER BY SUM(Alloted_Amount) DESC;
                        """,
                        "description": "Bubble chart of application count vs average amount with total amount as size"
                    }
                    query_result = self.execute_mssql_query(bubble_query["query"])
                    if query_result:
                        df = pd.DataFrame(query_result)
                        chart_data = ChartFormatter.dataframe_to_chart_payload(df, "bubble")
                        chart_data["title"] = bubble_query["title"]
                        if self._has_valid_data(chart_data):
                            charts.append(chart_data)
            
            if len(charts) == 0:
                return {
                    "status": False,
                    "error": "No valid charts generated from the data",
                    "question": question,
                    "table": table_name
                }
                
            global final_talksight_token_count
            final_talksight_token_count = query_token_count + table_token_count + validate_token_count 
            print("Talkside final token:", final_talksight_token_count)
                            
            return {
                "status": True,
                "question": question,
                "table": table_name,
                "charts": charts,
                "total_charts": len(charts),
                "tables_used": required_tables,
                "table_selection_confidence": confidence,
                "available_tables": allowed_tables,
                "validation_passed": True,
                "validation_score": validation_result.get('relevance_score', 100),
                "table_analysis": table_info["analysis"]
            }

            
        except Exception as e:
            logger.error(f"Error processing question: {e}")
            return {
                "status": False,
                "error": str(e),
                "question": question,
                "table": table_name
            }

def get_dashboard_mssql_token_count():
    """Getter for MSSQL dashboard token count for external modules (API)."""
    global final_talksight_token_count
    return final_talksight_token_count