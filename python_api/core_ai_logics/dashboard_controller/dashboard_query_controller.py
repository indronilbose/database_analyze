import logging
from flask import Flask, request, jsonify
from flask_cors import CORS
import pymongo
import pymysql
import psycopg2
import psycopg2.extras
import pyodbc

from decimal import Decimal
import os
import mysql.connector
import pandas as pd
import logging
# Setup logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)
from core_ai_logics.MongoDB.mongo_dashboard import DashboardService
from core_ai_logics.MsSQL.mssql_dashboard import MSSQLDashboardService
from core_ai_logics.MySQL.mysql_dashboard import MySQLDashboardService
from core_ai_logics.PostgresSQL.postgres_dashboard import PostgreSQLDashboardService


def ai_postgres_dashboard(metadata, tables, question, credentials, pk_id, chat_id,currency=None):
    """AI generates postgres dashboard using PostgreSQLDashboardService"""
    try:
        required_credentials = ["host", "username", "password", "database_name"]
        missing_credentials = [key for key in required_credentials if not credentials.get(key)]
        if missing_credentials:
            return {
                "status": False,
                "error": f"Missing postgres credentials: {', '.join(missing_credentials)}",
                "pk_id": pk_id,
                "chat_id": chat_id,
                "question": question
            }
 
        postgres_service = PostgreSQLDashboardService(
            host=credentials["host"],
            username=credentials["username"],
            password=credentials["password"],
            database_name=credentials["database_name"],
            port=credentials.get("port", 5432)
        )
 
        table_name = tables[0] if tables else None
        if not table_name:
            return {
                "status": False,
                "error": "No tables provided",
                "pk_id": pk_id,
                "chat_id": chat_id,
                "question": question
            }
 
        schema_info = postgres_service.schema_from_metadata(table_name, metadata)
 
        if not schema_info:
            return {
                "status": False,
                "error": "Failed to process metadata",
                "pk_id": pk_id,
                "chat_id": chat_id,
                "question": question
            }
 
        result = postgres_service.process_question(
            question=question,
            table_name=table_name,
            schema_info=schema_info,
            allowed_tables=tables,
            metadata=metadata,
            currency=currency
        )
 
        postgres_service.close()
 
        if not result.get("status", True):
            if result.get("error_type") == "question_validation_failed":
                return {
                    "status": False,
                    "error": result.get("error", "Question not relevant to available data"),
                    "error_type": "question_validation_failed",
                    "question": question,
                    "validation_details": result.get("validation_details", {}),
                    "pk_id": pk_id,
                    "chat_id": chat_id
                }
            return {
                "status": False,
                "error": result.get("error", "Dashboard generation failed"),
                "error_type": result.get("error_type"),
                "pk_id": pk_id,
                "chat_id": chat_id,
                "question": question
            }
 
        return result
 
    except Exception as e:
        logger.exception("Error in ai_postgres_dashboard")
        return {
            "status": False,
            "error": str(e),
            "pk_id": pk_id,
            "chat_id": chat_id,
            "question": question
        }
 
def ai_mysql_dashboard(metadata, tables, question, credentials, pk_id, chat_id,currency=None):
    """AI generates MySQL dashboard using MySQLDashboardService"""
    try:
        required_credentials = ["host", "username", "password", "database_name"]
        missing_credentials = [key for key in required_credentials if not credentials.get(key)]
        if missing_credentials:
            return {
                "status": False,
                "error": f"Missing MySQL credentials: {', '.join(missing_credentials)}",
                "pk_id": pk_id,
                "chat_id": chat_id,
                "question": question
            }
 
        mysql_service = MySQLDashboardService(
            host=credentials["host"],
            username=credentials["username"],
            password=credentials["password"],
            database_name=credentials["database_name"]
        )
 
        table_name = tables[0] if tables else None
        if not table_name:
            return {
                "status": False,
                "error": "No tables provided",
                "pk_id": pk_id,
                "chat_id": chat_id,
                "question": question
            }
 
        schema_info = mysql_service.schema_from_metadata(table_name, metadata)
 
        if not schema_info:
            return {
                "status": False,
                "error": "Failed to process metadata",
                "pk_id": pk_id,
                "chat_id": chat_id,
                "question": question
            }
 
        result = mysql_service.process_question(
            question=question,
            table_name=table_name,
            schema_info=schema_info,
            allowed_tables=tables,
            metadata=metadata,
            currency=currency
        )
 
        mysql_service.close()
 
        if not result.get("status", True):
            if result.get("error_type") == "question_validation_failed":
                return {
                    "status": False,
                    "error": result.get("error", "Question not relevant to available data"),
                    "error_type": "question_validation_failed",
                    "question": question,
                    "validation_details": result.get("validation_details", {}),
                    "pk_id": pk_id,
                    "chat_id": chat_id
                }
            return {
                "status": False,
                "error": result.get("error", "Dashboard generation failed"),
                "error_type": result.get("error_type"),
                "pk_id": pk_id,
                "chat_id": chat_id,
                "question": question
            }
 
        return result
 
    except Exception as e:
        logger.error(f"Error in ai_mysql_dashboard: {e}")
        return {
            "status": False,
            "error": str(e),
            "pk_id": pk_id,
            "chat_id": chat_id,
            "question": question
        }
 
def ai_mssql_dashboard(metadata, tables, question, credentials, pk_id, chat_id,currency=None):
    """AI generates MSSQL dashboard using MSSQLDashboardService with normalization"""
    try:
        required_credentials = ["host", "username", "password", "database_name"]
        missing_credentials = [key for key in required_credentials if not credentials.get(key)]
        if missing_credentials:
            return {
                "status": False,
                "error": f"Missing MSSQL credentials: {', '.join(missing_credentials)}",
                "pk_id": pk_id,
                "chat_id": chat_id,
                "question": question,
                "table_used": "unknown",
                "dashboard_data": {"charts": []}
            }
 
        driver = credentials.get("driver", "ODBC Driver 17 for SQL Server")
 
        host = credentials["host"]
        port = credentials.get("port")
        server = f"{host},{port}" if port else host

        mssql_service = MSSQLDashboardService(
            host=server,
            username=credentials["username"],
            password=credentials["password"],
            database_name=credentials["database_name"],
            driver=driver
        )
 
        table_name = tables[0] if tables else None
        if not table_name:
            return {
                "status": False,
                "error": "No tables provided",
                "pk_id": pk_id,
                "chat_id": chat_id,
                "question": question,
                "table_used": "unknown",
                "dashboard_data": {"charts": []}
            }
 
        schema_info = mssql_service.schema_from_metadata(table_name, metadata)
 
        if not schema_info:
            return {
                "status": False,
                "error": "Failed to process metadata",
                "pk_id": pk_id,
                "chat_id": chat_id,
                "question": question,
                "table_used": "unknown",
                "dashboard_data": {"charts": []}
            }
 
        result = mssql_service.process_question(
            question=question,
            table_name=table_name,
            schema_info=schema_info,
            allowed_tables=tables,
            metadata=metadata,
            currency=currency
        )
 
        mssql_service.close()
 
        result["chat_id"] = chat_id
        result["pk_id"] = pk_id
        result["question"] = question
 
        return normalize_dashboard_response(result)
 
    except Exception as e:
        logger.error(f"Error in ai_mssql_dashboard: {e}")
        return {
            "status": False,
            "error": str(e),
            "pk_id": pk_id,
            "chat_id": chat_id,
            "question": question,
            "table_used": "unknown",
            "dashboard_data": {"charts": []}
        }
 
 
 
def ai_mongo_dashboard(metadata, tables, question, credentials, pk_id, chat_id,currency=None):
    """AI generates MongoDB dashboard using DashboardService"""
    try:
        mongo_generator = DashboardService(
            mongo_url=credentials["mongo_url"],
            database_name=credentials["database_name"]
        )
       
        collection_name = tables[0] if tables else "default_collection"
       
        schema_info = mongo_generator.schema_from_metadata(collection_name, metadata)
       
        if not schema_info:
            return {"error": "Failed to process metadata", "status": False, "pk_id": pk_id, "chat_id": chat_id, "question": question}
       
        result = mongo_generator.process_question(
            question=question,
            collection_name=collection_name,
            schema_info=schema_info,
            allowed_collections=tables,
            metadata=metadata,
            currency=currency
        )
       
        mongo_generator.close()

        if not result.get("status", True):
            # Propagate error_type so the dashboard controller can detect
            # irrelevant questions and generate suggested alternatives
            if result.get("error_type") == "question_validation_failed" or \
               "relevant question" in str(result.get("error", "")).lower():
                return {
                    "status": False,
                    "error": result.get("error", "please ask relevant question"),
                    "error_type": "question_validation_failed",
                    "question": question,
                    "validation_details": result.get("validation_details", {}),
                    "pk_id": pk_id,
                    "chat_id": chat_id
                }
            return {
                "status": False,
                "error": result.get("error", "Dashboard generation failed"),
                "error_type": result.get("error_type"),
                "pk_id": pk_id,
                "chat_id": chat_id,
                "question": question
            }

        return result
       
    except Exception as e:
        return {"error": str(e), "status": False, "pk_id": pk_id, "chat_id": chat_id, "question": question}




 
def normalize_dashboard_response(response_data):
    """
    Normalize dashboard response structure to use table_used consistently
    """
    try:
        if not isinstance(response_data, dict):
            return response_data
        normalized_response = {}       
        normalized_response["status"] = response_data.get("status", True)
        normalized_response["chat_id"] = response_data.get("chat_id", "")
        normalized_response["pk_id"] = response_data.get("pk_id", "")
        normalized_response["question"] = response_data.get("question", "")
       
        if "table_used" in response_data:
            normalized_response["table_used"] = response_data["table_used"]
        elif "collection_used" in response_data:
            normalized_response["table_used"] = response_data["collection_used"]
        elif "table" in response_data:
            normalized_response["table_used"] = response_data["table"]
        else:
            normalized_response["table_used"] = "unknown"
       
        if "dashboard_data" in response_data:
            normalized_response["dashboard_data"] = response_data["dashboard_data"]
        elif "charts" in response_data:
            normalized_response["dashboard_data"] = {
                "charts": response_data["charts"]
            }
        else:
            normalized_response["dashboard_data"] = {
                "charts": []
            }
       
        if not response_data.get("status", True):
            if "error" in response_data:
                normalized_response["error"] = response_data["error"]
            if "error_type" in response_data:
                normalized_response["error_type"] = response_data["error_type"]
            if "validation_details" in response_data:
                normalized_response["validation_details"] = response_data["validation_details"]
       
        return normalized_response
       
    except Exception as e:
        logger.error(f"Error normalizing response: {e}")
        return response_data
   
def execute_postgres_dashboard(credentials, query):
    try:
        conn = psycopg2.connect(
            host=credentials["host"],
            database=credentials["database_name"],
            user=credentials["username"],
            password=credentials["password"],
            port=credentials.get("port", 5432)
        )
        cursor = conn.cursor()
        cursor.execute(query)
        rows = cursor.fetchall()
        columns = [desc[0] for desc in cursor.description]
        conn.close()
        return [dict(zip(columns, r)) for r in rows]
    except Exception as e:
        return {"error": str(e)}
 
def execute_mysql_dashboard(credentials, query=None):
    try:
        conn = pymysql.connect(
            host=credentials["host"],
            user=credentials["username"],
            password=credentials["password"],
            database=credentials["database_name"]
        )
        cursor = conn.cursor()
        if query:
            cursor.execute(query)
            rows = cursor.fetchall()
            columns = [desc[0] for desc in cursor.description]
            conn.close()
            return [dict(zip(columns, r)) for r in rows]
        else:
            cursor.execute("SHOW TABLES")
            tables = [row[0] for row in cursor.fetchall()]
            conn.close()
            return {"tables": tables}
    except Exception as e:
        return {"error": str(e)}
 
def execute_mssql_dashboard(credentials, query):
    try:
        host = credentials['host']
        port = credentials.get('port')
        server = f"{host},{port}" if port else host
        conn = pyodbc.connect(
            f"DRIVER={{ODBC Driver 17 for SQL Server}};"
            f"SERVER={server};"
            f"DATABASE={credentials['database_name']};"
            f"UID={credentials['username']};"
            f"PWD={credentials['password']}"
        )
        cursor = conn.cursor()
        cursor.execute(query)
        rows = cursor.fetchall()
        columns = [desc[0] for desc in cursor.description]
        conn.close()
        return [dict(zip(columns, r)) for r in rows]
    except Exception as e:
        return {"error": str(e)}
 
def execute_mongo_dashboard(credentials, query=None):
    try:
        client = pymongo.MongoClient(credentials["mongo_url"])
        db = client[credentials["database_name"]]
        return {name: db[name].find_one() for name in db.list_collection_names()}
    except Exception as e:
        return {"error": str(e)}
 
