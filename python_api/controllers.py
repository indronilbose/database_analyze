from flask import jsonify
import pymongo
import pymysql
import psycopg2
import psycopg2.extras
import pyodbc
import json
import traceback
from decimal import Decimal
import datetime
from dotenv import load_dotenv
import os
import pandas as pd
import logging
import urllib.parse
import re
from difflib import SequenceMatcher

# Setup logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

load_dotenv()

from core.db import get_cxo_dev_connection, decimal_default
from utils.json_utils import safe_json_load
from pymongo import MongoClient
from datetime import datetime

from core_ai_logics.talksight_controllers.ai_query import get_ai_generated_query, execute_query
from core_ai_logics.dashboard_controller.ai_query_dashboard import get_ai_generated_query_dashboard, execute_query_dashboard
from core_ai_logics.MongoDB.mongo_talksight import get_talkside_mongo_token_count
from core_ai_logics.MongoDB.mongo_dashboard import get_dashboard_mongo_token_count
from core_ai_logics.MySQL.mysql_talksight import get_talkside_mysql_token_count
from core_ai_logics.MySQL.mysql_dashboard import get_dashboard_mysql_token_count
from core_ai_logics.PostgresSQL.postgres_talksight import get_talksight_postgres_token_count
from core_ai_logics.MsSQL.mssql_talk import get_talkside_mssql_token_count
from core_ai_logics.PostgresSQL.postgres_dashboard import get_dashboard_postgres_token_count
from core_ai_logics.MsSQL.mssql_dashboard import get_dashboard_mssql_token_count
from core_ai_logics.predictive_analysis.predictive_service import get_predictive_analysis
from utils.currency import normalize_currency
from core_ai_logics.suggested_questions import (
    generate_proactive_suggestions_one_db,
    generate_error_suggestions_one_db,
)

MONGO_URL = os.getenv("MONGO_URL")
MONGO_DATABASE = os.getenv("MONGO_DATABASE", "chat_database")

if not MONGO_URL:
    raise ValueError("MONGO_URL environment variable is required but not set")

print(f"Using MongoDB URL: {MONGO_URL}")
print(f"Using MongoDB Database: {MONGO_DATABASE}")

mongo_client = MongoClient(MONGO_URL)
mongo_db = mongo_client[MONGO_DATABASE]
sessions_collection = mongo_db["chat_sessions"]
messages_collection = mongo_db["chat_messages"]

# ---------------------------------------------------------------------------
# User-facing error messages — single source of truth
# ---------------------------------------------------------------------------
IRRELEVANT_QUESTION_MSG   = "Please ask a relevant question or choose from the suggested questions."
PREDICTIVE_IRRELEVANT_MSG = "Please ask a relevant question based on the data."
PREDICTIVE_NO_DATA_MSG    = "I found no matching records for this query. Try a broader question or a different time period."
SERVER_BUSY_MSG           = "Our AI service is currently busy. Please try again in a moment."
DB_CONNECTION_MSG         = "Unable to connect to the database. Please check your connection settings."
DB_QUERY_MSG              = "There was an issue querying the database. Please try again."
NO_RECORD_MSG             = "No matching configuration record was found. Please verify your setup."
MISSING_FIELD_MSG         = "A required field is missing from the request."
UNSUPPORTED_DB_MSG        = "This database type is not supported for the requested operation."
SCHEMA_BUILD_MSG          = "Failed to read the database schema. Please re-register your data source."
AUTH_MSG                  = "Authentication failed. Please re-check your database credentials."
AI_QUERY_MSG              = "The AI could not generate a valid query for your question. Please rephrase and try again."
GENERIC_MSG               = "An unexpected error occurred. Please try again."

# Internal logger for error debugging — always logs the RAW error before sanitizing
_err_logger = logging.getLogger("controllers.errors")


def sanitize_error_message(error_message, error_type: str = "", context: str = "") -> str:
    """
    Convert a raw backend error into a clear, context-specific user-facing message.

    Always logs the REAL raw error to the console first so developers can debug
    the true cause without being misled by the sanitized user message.

    Priority order:
      1. Structured error_type  (fastest — set by the service layer)
      2. Keyword scan of the raw error text
      3. Generic fallback
    """
    raw = str(error_message) if error_message else ""
    msg = raw.lower()

    # ── 0. Specific Override Marker ──────────────────────────────────────────
    # If the service layer explicitly marks an error as a user-facing validation
    # reason using our internal marker, pass it through regardless of error_type.
    # We look for "[validation] rejected" and catch various separators (—, -, :).
    marker_match = re.search(r'\[validation\] rejected\s*[:\-\u2014]\s*(.*)', msg, re.IGNORECASE)
    if marker_match:
        reason = marker_match.group(1).strip()
        if reason:
            _err_logger.error(f"[{context}] → Passing through validation reason: {reason[:100]}...")
            # Return either the extracted reason or the original raw if stripping failed
            return raw[marker_match.start(1):].strip() if marker_match.group(1) else raw.strip()
        
    if "[validation] rejected" in msg:
        _err_logger.error(f"[{context}] → Passing through raw validation marker")
        return raw.strip()

    # ── Always log the real error for debugging ──────────────────────────────
    ctx = f"[{context}] " if context else ""
    _err_logger.error(
        f"{ctx}RAW error_type={error_type!r}  RAW message={raw!r}"
    )

    try:
        # ── 1. Structured error_type fast-path ───────────────────────────────
        # The service layer sets error_type precisely — trust it over text scanning.
        _type_map = {
            "relevance_failed":       IRRELEVANT_QUESTION_MSG,
            "question_validation_failed": IRRELEVANT_QUESTION_MSG,
            "no_data_found":          IRRELEVANT_QUESTION_MSG,
            "server_busy":            SERVER_BUSY_MSG,
            "db_connection_error":    DB_CONNECTION_MSG,
            "db_execution_error":     DB_QUERY_MSG,
            "db_error":               DB_QUERY_MSG,
            "query_generation_error": AI_QUERY_MSG,
            "schema_error":           SCHEMA_BUILD_MSG,
            "auth_error":             AUTH_MSG,
            "missing_field":          MISSING_FIELD_MSG,
            "unsupported_db":         UNSUPPORTED_DB_MSG,
            "execution_error":        GENERIC_MSG,
        }
        if error_type and error_type in _type_map:
            user_msg = _type_map[error_type]
            if "predictive_analysis" in context:
                if error_type in ["relevance_failed", "question_validation_failed"]:
                    user_msg = PREDICTIVE_IRRELEVANT_MSG
                elif error_type == "no_data_found":
                    user_msg = PREDICTIVE_NO_DATA_MSG
            
            _err_logger.error(f"{ctx}→ Mapped via error_type  user_msg={user_msg!r}")
            return user_msg

        if not raw:
            return GENERIC_MSG

        # ── 2. Keyword scan (fallback when error_type is not set) ────────────
        # NOTE: order matters — more specific checks come first.
        # Each group logs which category matched so you can trace misclassifications.

        # Irrelevant question / no data
        if any(m in msg for m in [
            "please ask relevant", "ask relevant question", "relevance_failed",
            "question not relevant", "not relevant to available data",
            "outside the scope of the data", "no data found", "no data returned",
            "no matching records", "no_data_found",
        ]):
            _err_logger.error(f"{ctx}→ Classified as: IRRELEVANT_QUESTION")
            return PREDICTIVE_IRRELEVANT_MSG if "predictive_analysis" in context else IRRELEVANT_QUESTION_MSG

        # Auth / permission — check BEFORE busy so "forbidden" doesn't bleed into busy
        if any(m in msg for m in [
            "permission denied", "unauthorized", "forbidden", "403",
            "bad auth", "auth failed", "authentication failed",
        ]):
            _err_logger.error(f"{ctx}→ Classified as: AUTH_ERROR")
            return AUTH_MSG

        # AI / model busy or quota — check BEFORE connection so "service unavailable"
        # from Gemini doesn't get misread as a DB connection error
        if any(m in msg for m in [
            "api key not valid", "api_key_invalid", "api key is invalid", "invalid api key",
            "quota", "rate limit", "429", "resource has been exhausted", "exceeded your current quota",
            "billing", "google.generativeai", "gemini", "generativemodel", "model not found",
            "deadline exceeded", "all ai models", "server is busy",
            "please try again after some time", "all ai models are currently unavailable",
            "service unavailable", "currently unavailable",
        ]):
            _err_logger.error(f"{ctx}→ Classified as: SERVER_BUSY")
            return SERVER_BUSY_MSG

        # DB connection / network — only true DB-level connection keywords here
        # REMOVED "unavailable" and "service unavailable" — those belong to AI busy above
        if any(m in msg for m in [
            "serverselectiontimeouterror", "connection refused", "could not connect",
            "failed to connect", "invalid connection string", "socket error",
            "unknown host", "no such host", "nodename nor servname provided",
            "ssl handshake failed", "mongodb+srv", "mongodb://", "invalid uri",
            "pymongo.errors", "topologydescription", "timed out while connecting",
            "timeout connecting to", "connection timed out",
        ]):
            _err_logger.error(f"{ctx}→ Classified as: DB_CONNECTION_ERROR")
            return DB_CONNECTION_MSG

        # DB query execution error
        if any(m in msg for m in [
            "query execution failed", "execution failed", "invalid query",
            "invalid mongodb query", "bson", "operationfailure",
            "aggregation error", "syntax error", "invalid operator",
        ]):
            _err_logger.error(f"{ctx}→ Classified as: DB_QUERY_ERROR")
            return DB_QUERY_MSG

        # Schema / metadata errors
        if any(m in msg for m in [
            "failed to create schema", "error creating basic schema",
            "failed to create schema from database",
        ]):
            _err_logger.error(f"{ctx}→ Classified as: SCHEMA_ERROR")
            return SCHEMA_BUILD_MSG

        # AI query generation failed
        if any(m in msg for m in [
            "failed to generate", "could not generate", "no query generated",
            "invalid json", "json parse",
        ]):
            _err_logger.error(f"{ctx}→ Classified as: AI_QUERY_ERROR")
            return AI_QUERY_MSG

        # Timeout / transient server errors
        if any(m in msg for m in [
            "timeout", "timed out", "internal error", "backend error",
            "502", "503", "504", "user location is not supported",
        ]):
            _err_logger.error(f"{ctx}→ Classified as: SERVER_BUSY (timeout/transient)")
            return SERVER_BUSY_MSG

        # Missing field / validation
        if any(m in msg for m in [
            "is missing", "is required", "must be provided", "not found in record",
            "no matching record", "not found",
        ]):
            _err_logger.error(f"{ctx}→ Classified as: MISSING_FIELD")
            return MISSING_FIELD_MSG

        # Unsupported DB type
        if any(m in msg for m in [
            "unsupported db", "unsupported database", "db type not supported",
        ]):
            _err_logger.error(f"{ctx}→ Classified as: UNSUPPORTED_DB")
            return UNSUPPORTED_DB_MSG

        # ── 3. Generic fallback — log clearly so dev knows nothing matched ───
        _err_logger.error(f"{ctx}→ Classified as: GENERIC (no keyword matched)")
        return GENERIC_MSG

    except Exception as ex:
        _err_logger.error(f"{ctx}sanitize_error_message itself raised: {ex!r}")
        return GENERIC_MSG

def convert_for_mongo(obj):
    """Recursively convert Decimal -> float and datetime -> isoformat for MongoDB"""
    if isinstance(obj, Decimal):
        return float(obj)
    elif isinstance(obj, datetime):
        return obj.isoformat()
    elif isinstance(obj, dict):
        return {k: convert_for_mongo(v) for k, v in obj.items()}
    elif isinstance(obj, list):
        return [convert_for_mongo(i) for i in obj]
    return obj

def restore_decimals(obj):
    """Recursively restore floats to Decimals where appropriate"""
    if isinstance(obj, float):
        return Decimal(str(obj))
    elif isinstance(obj, dict):
        return {k: restore_decimals(v) for k, v in obj.items()}
    elif isinstance(obj, list):
        return [restore_decimals(i) for i in obj]
    return obj

def build_mongo_url(host, database_name, username=None, password=None, port=None):
    """Build MongoDB connection URL from individual components (credentials are URL-encoded)."""
    if not host or not database_name:
        raise ValueError("Host and database_name are required for MongoDB connection")

    host = str(host).strip()
    database_name = str(database_name).strip()

    is_atlas = '.mongodb.net' in host.lower()

    def _enc(val):
        return urllib.parse.quote_plus(str(val))

    if is_atlas:
        if username and password and str(username).strip() and str(password).strip():
            mongo_url = f"mongodb+srv://{_enc(username)}:{_enc(password)}@{host}/{database_name}"
        else:
            mongo_url = f"mongodb+srv://{host}/{database_name}"
    else:
        if port is None or port == "":
            port = 27017
        else:
            try:
                port = int(port)
            except (ValueError, TypeError):
                port = 27017

        if username and password and str(username).strip() and str(password).strip():
            mongo_url = f"mongodb://{_enc(username)}:{_enc(password)}@{host}:{port}/{database_name}"
        else:
            mongo_url = f"mongodb://{host}:{port}/{database_name}"

    return mongo_url

def save_chat_message(chat_id, question, answer, token_count=None):
    """Save Q&A messages in a separate collection with optional token count"""
    message_entry = {
        "chat_id": chat_id,
        "question": question,
        "answer": convert_for_mongo(answer),
        "timestamp": datetime.utcnow()
    }
    if token_count is not None:
        message_entry["token_count"] = token_count
    messages_collection.insert_one(message_entry)

def save_chat_session(org_id, user_id, chat_id, chat_type, first_question=None):
    """Ensure chat session exists in Mongo with chat_title as the first question"""
    update_data = {
        "$setOnInsert": {
            "organization_id": org_id,
            "chat_id": chat_id,
            "chat_type": chat_type,
            "user_id": user_id,
            "created_at": datetime.utcnow()
        }
    }
    if first_question:
        update_data["$setOnInsert"]["chat_title"] = first_question
    sessions_collection.update_one(
        {"organization_id": org_id, "chat_id": chat_id},
        update_data,
        upsert=True
    )

def test_connection_controller(data):
    db_type = data.get('db_type')
    user_id = data.get('user_id')
    name = data.get('name')

    logger.info(f"START: test_connection_controller | db_type={db_type}, user_id={user_id}")

    if not db_type:
        logger.error("test_connectionfailed: db_type is missing")
        error_response = {'status': False, 'user_id': user_id, 'error': sanitize_error_message('db_type is missing')}
        if name is not None:
            error_response['name'] = name
        return jsonify(error_response), 400
    if not user_id:
        logger.error("test_connection failed: user_id is missing")
        error_response = {'status': False, 'user_id': user_id, 'error': sanitize_error_message('user_id is missing')}
        if name is not None:
            error_response['name'] = name
        return jsonify(error_response), 400

    db_type = db_type.lower()
    status = False
    tables = []
    error = None

    # Helper to trim data
    def trim_val(key):
        val = data.get(key)
        return str(val).strip() if val is not None else None

    host = trim_val('host_name') or trim_val('host')
    db_name = trim_val('database_name')
    username = trim_val('username')
    password = trim_val('password')
    port = trim_val('port')

    # Mask password for logging
    masked_password = "********" if password else "None"
    logger.info(f"Connection Parameters: host={host}, db={db_name}, username={username}, port={port}, password={masked_password}")

    try:
        if db_type == 'mongodb':
            logger.info(f"Attempting MongoDB connection: host={host}, db={db_name}")
            if not host or not db_name:
                raise ValueError('Missing host_name or database_name')
            
            mongo_url = build_mongo_url(host, db_name, username, password, port)
            client = pymongo.MongoClient(mongo_url, serverSelectionTimeoutMS=5000)
            
            # Strict validation: Check if database exists
            try:
                # The ping command checks if the server is reachable
                client.admin.command('ping')
                logger.info("MongoDB server reachable (ping successful)")
                
                # list_database_names() requires specific permissions. 
                # If it fails due to permissions, we fallback to just checking collections.
                try:
                    db_names = client.list_database_names()
                    logger.info(f"Available databases: {db_names}")
                    if db_name not in db_names:
                        logger.warning(f"Database '{db_name}' not found in available databases list")
                        raise ValueError(f"Database '{db_name}' does not exist on the server")
                    logger.info(f"Database '{db_name}' verified to exist")
                except pymongo.errors.OperationFailure as op_err:
                    logger.warning(f"Could not list databases due to permissions: {op_err}. Proceeding with collection check.")
                
                db = client[db_name]
                tables = db.list_collection_names()
                logger.info(f"Successfully fetched {len(tables)} collections from MongoDB")
                status = True
            finally:
                client.close()

        elif db_type in ['mysql', 'mariadb']:
            logger.info(f"Attempting MySQL/MariaDB connection: host={host}, db={db_name}")
            if not all([host, db_name, username, password]):
                raise ValueError('Missing host_name, database_name, username, or password')

            conn = pymysql.connect(
                host=host, 
                user=username, 
                password=password, 
                database=db_name, 
                connect_timeout=5, 
                port=int(port) if port else 3306
            )
            try:
                logger.info("MySQL connection established")
                cursor = conn.cursor()
                cursor.execute("SHOW FULL TABLES WHERE Table_type='BASE TABLE'")
                tables = [row[0] for row in cursor.fetchall()]
                logger.info(f"Successfully fetched {len(tables)} tables from MySQL")
                status = True
            finally:
                conn.close()

        elif db_type == 'postgres':
            logger.info(f"Attempting Postgres connection: host={host}, db={db_name}")
            if not all([host, db_name, username, password]):
                raise ValueError('Missing host_name, database_name, username, or password')

            conn = psycopg2.connect(
                host=host, 
                dbname=db_name, 
                user=username, 
                password=password, 
                connect_timeout=5, 
                port=int(port) if port else 5432
            )
            try:
                logger.info("Postgres connection established")
                cursor = conn.cursor()
                cursor.execute("""
                    SELECT table_name 
                    FROM information_schema.tables 
                    WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
                """)
                tables = [row[0] for row in cursor.fetchall()]
                logger.info(f"Successfully fetched {len(tables)} tables from Postgres")
                status = True
            finally:
                conn.close()

        elif db_type == 'mssql':
            server = f"{host},{port}" if port else host
            logger.info(f"Attempting MSSQL connection: server={server}, db={db_name}")
            if not all([host, db_name, username, password]):
                raise ValueError('Missing host_name, database_name, username, or password')

            conn = pyodbc.connect(
                f'DRIVER={{ODBC Driver 17 for SQL Server}};SERVER={server};DATABASE={db_name};UID={username};PWD={password}', 
                timeout=5
            )
            try:
                logger.info("MSSQL connection established")
                cursor = conn.cursor()
                cursor.execute("SELECT SCHEMA_NAME(schema_id) + '.' + name FROM sys.tables WHERE type='U'")
                tables = [row[0] for row in cursor.fetchall()]
                logger.info(f"Successfully fetched {len(tables)} tables from MSSQL")
                status = True
            finally:
                conn.close()
        
        else:
            logger.error(f"Unsupported db_type: {db_type}")
            raise ValueError(f"Unsupported database type: {db_type}")

    except Exception as e:
        error = str(e)
        logger.error(f"Connection test failed for {db_type}: {error}")
        logger.debug(traceback.format_exc())

    response = {
        'status': status,
        'user_id': user_id,
        'tables_names': tables
    }
    
    if name is not None:
        response['name'] = name
    if error:
        response['error'] = sanitize_error_message(error, context=f"test_connection_{db_type}")

    logger.info(f"END: test_connection_controller | status={status}")
    return jsonify(response), 200 if status else 400

def register_controller(data):
    user_id = data.get('user_id')
    db_type = data.get('db_type')
    object_tables = data.get('object')
    db_name = data.get('database_name')
    name = data.get('name')
    print(f"DEBUG: register_controller started for user_id={user_id}, db_type={db_type}, db_name={db_name}, tables={object_tables}")
    currency_raw = data.get("currency")         
    currency = normalize_currency(currency_raw)

    if not user_id:
        error_response = {'status': False, 'user_id': user_id, 'error': sanitize_error_message('user_id is missing')}
        if name is not None:
            error_response['name'] = name
        return jsonify(error_response), 400
    if not db_type:
        error_response = {'status': False, 'user_id': user_id, 'error': sanitize_error_message('db_type is missing')}
        if name is not None:
            error_response['name'] = name
        return jsonify(error_response), 400
    if not db_name:
        error_response = {'status': False, 'user_id': user_id, 'error': sanitize_error_message('database_name is missing')}
        if name is not None:
            error_response['name'] = name
        return jsonify(error_response), 400
    if not object_tables or not isinstance(object_tables, list):
        error_response = {'status': False, 'user_id': user_id, 'error': sanitize_error_message('object must be a non-empty list of table names')}
        if name is not None:
            error_response['name'] = name
        return jsonify(error_response), 400

    db_type = db_type.lower()
    status = False
    error = None
    metadata = {}
    inserted_id = None

    print(f"DEBUG: register_controller started for user_id={user_id}, db_type={db_type}, db_name={db_name}")
    try:
        conn = get_cxo_dev_connection()
        cursor = conn.cursor()
        cursor.execute(
            """
            SELECT id FROM register_users
            WHERE user_id = %s AND db_type = %s AND database_name = %s
            """,
            (user_id, db_type, db_name)
        )
        duplicate = cursor.fetchone()
        if duplicate:
            cursor.close()
            conn.close()
            error_response = {
                'status': False,
                'user_id': user_id,
                'db_type': db_type,
                'database_name': db_name,
                'error': sanitize_error_message(f"Database '{db_name}' is already registered for this user and db_type")
            }
            if name is not None:
                error_response['name'] = name
            return jsonify(error_response), 400

        cursor.execute("SELECT ai_organization_id FROM users WHERE id = %s", (user_id,))
        org_row = cursor.fetchone()
        organization_id = org_row[0] if org_row else None
        cursor.close()
        conn.close()

        if db_type == 'mongodb':
            host = data.get('host_name') or data.get('host')
            username = data.get('username')
            password = data.get('password')
            port = data.get('port')
            
            if not host:
                raise ValueError('Missing host_name for MongoDB')
            
            mongo_url = build_mongo_url(host, db_name, username, password, port)
            client = pymongo.MongoClient(mongo_url)
            db = client[db_name]
            for collection in object_tables:
                cursor = db[collection].find().limit(2)
                cleaned_docs = []
                for doc in cursor:
                    # Remove or replace binary fields before json
                    clean_doc = {k: v for k, v in doc.items() if not isinstance(v, (bytes, bytearray, memoryview))}
                    cleaned_docs.append(clean_doc)
                metadata[collection] = cleaned_docs
            client.close()

        elif db_type in ['mysql', 'postgres', 'mssql', 'mariadb']:
            host = data.get('host_name')
            user = data.get('username')
            pwd = data.get('password')
            port = data.get('port')
            if not all([host, db_name, user, pwd]):
                raise ValueError('Missing host_name, database_name, username, or password')

            conn_src = None
            if db_type.lower() in ["mysql", "mariadb"]:
                conn_src = pymysql.connect(
                    host=host, user=user, password=pwd,
                    database=db_name, cursorclass=pymysql.cursors.DictCursor,
                    port=int(port) if port else 3306
                )
                cursor_src = conn_src.cursor()
            elif db_type == 'postgres':
                conn_src = psycopg2.connect(host=host, dbname=db_name, user=user, password=pwd, port=int(port) if port else 5432)
                cursor_src = conn_src.cursor(cursor_factory=psycopg2.extras.DictCursor)
            elif db_type == 'mssql':
                driver = '{ODBC Driver 17 for SQL Server}'
                server = f"{host},{port}" if port else host
                conn_str = f'DRIVER={driver};SERVER={server};DATABASE={db_name};UID={user};PWD={pwd}'
                conn_src = pyodbc.connect(conn_str)
                cursor_src = conn_src.cursor()

            for table in object_tables:
                if db_type == 'mssql':
                    if '.' in table:
                        schema, tbl = table.split('.', 1)
                        query = f"SELECT TOP 2 * FROM [{schema}].[{tbl}]"
                    else:
                        query = f"SELECT TOP 2 * FROM [{table}]"
                elif db_type == 'postgres':
                    query = f'SELECT * FROM "{table}" LIMIT 2'
                else:
                    query = f"SELECT * FROM `{table}` LIMIT 2"
                cursor_src.execute(query)
                rows = cursor_src.fetchall()

                if db_type == 'mssql':
                    columns = [column[0] for column in cursor_src.description]
                    metadata[table] = [dict(zip(columns, row)) for row in rows]
                else:
                    metadata[table] = [dict(row) for row in rows]

            conn_src.close()

        conn = get_cxo_dev_connection()
        cursor = conn.cursor()
        insert_query = """
            INSERT INTO register_users (
                user_id, organization_id, db_type, mongo_url, host, database_name,
                username, password, port, tables, metadata, name,
                currency, predefined_questions
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            RETURNING id
        """
        cursor.execute(insert_query, (
            user_id,
            organization_id,
            db_type,
            mongo_url if db_type == 'mongodb' else None,
            (data.get('host_name') or data.get('host')) if db_type == 'mongodb' else data.get('host_name'),
            db_name,
            data.get('username') if db_type in ['mysql', 'postgres', 'mssql', 'mariadb', 'mongodb'] else None,
            data.get('password') if db_type in ['mysql', 'postgres', 'mssql', 'mariadb', 'mongodb'] else None,
            data.get('port') if db_type in ['mysql', 'postgres', 'mssql', 'mariadb', 'mongodb'] else None,
            json.dumps(object_tables),
            json.dumps(metadata, default=decimal_default),
            name,
            currency,
            json.dumps(data.get("predefined_questions", {}))
        ))
        conn.commit()
        inserted_id = cursor.fetchone()[0]
        cursor.close()
        conn.close()
        status = True

        # --- Generate suggested questions for the newly registered DB (background-style, non-blocking) ---
        # Fire-and-forget: generate for both talksight and dashboard so they're ready for the first use.
        try:
            logger.info(f"[REGISTER] Generating initial suggested questions for pk_id={inserted_id}")
            generate_proactive_suggestions_one_db(inserted_id, "talksight")
            generate_proactive_suggestions_one_db(inserted_id, "dashboard")
            logger.info(f"[REGISTER] Initial suggested questions generated for pk_id={inserted_id}")
        except Exception as sq_err:
            # Do NOT fail registration if suggestion generation fails
            logger.warning(f"[REGISTER] Could not pre-generate suggested questions for pk_id={inserted_id}: {sq_err}")

    except Exception as e:
        error = str(e)
        print(f"DEBUG: Register error for user_id={user_id}: {error}")
        logger.exception(f"Registration failed for user_id={user_id}")

    response = {'status': status, 'user_id': user_id}
    if name is not None:
        response['name'] = name
    if error:
        response['error'] = sanitize_error_message(error)
    else:
        response['id'] = inserted_id
    return jsonify(response), 200 if status else 400

def talksight_controller(data):
    pk_id = data.get("pk_id")
    pk_ids = data.get("pk_ids", [])
    chat_id = data.get("chat_id")
    question = data.get("question")
    
    # Handle pk_id if pk_ids provided
    if not pk_id and pk_ids:
        pk_id = pk_ids[0]
    elif pk_id and not pk_ids:
        pk_ids = [pk_id]

    print(f"DEBUG: talksight_controller started for pk_id={pk_id}, pk_ids={pk_ids}, chat_id={chat_id}, question='{question}'")

    try:
        if not pk_id:
             return jsonify({"status": False, "error": "Missing pk_id"}), 400

        conn = get_cxo_dev_connection()
        cursor = conn.cursor(cursor_factory=psycopg2.extras.DictCursor)
        cursor.execute("""
            SELECT *
            FROM register_users
            WHERE id = %s
            ORDER BY id DESC LIMIT 1
        """, (pk_id,))
        user_record = cursor.fetchone()
        cursor.close()
        conn.close()

        if not user_record:
            return jsonify({
                "status": False,
                "error": sanitize_error_message("No matching record found"),
                "pk_id": pk_id,
                "chat_id": chat_id
            }), 404

        # --- SUGGESTED QUESTIONS LOGIC (single DB) ---
        ai_suggestion_raw = user_record.get("ai_suggestion_question")
        ai_suggestion_json = safe_json_load(ai_suggestion_raw, {}) if ai_suggestion_raw else {}
        # migration for old data
        if "suggested_questions" in ai_suggestion_json:
             ai_suggestion_json = ai_suggestion_json["suggested_questions"]

        suggested_questions_by_db = ai_suggestion_json.get("talksight", [])
        
        talksight_suggestions = {}
        if suggested_questions_by_db:
             talksight_suggestions[f"db_{pk_id}"] = {
                 "db_connection_id": f"db_{pk_id}",
                 "db_name": user_record.get("database_name"),
                 "db_type": user_record.get("db_type"),
             }
             talksight_suggestions[f"db_{pk_id}"].update(ai_suggestion_json)

        # Get predefined questions for the current database
        predefined_questions_mapping = {}
        predefined_questions_by_db = []
        try:
            conn = get_cxo_dev_connection()
            cursor = conn.cursor(cursor_factory=psycopg2.extras.DictCursor)
            cursor.execute("SELECT id, predefined_questions FROM register_users WHERE id = %s", (pk_id,))
            row = cursor.fetchone()
            if row:
                pre_data = safe_json_load(row.get("predefined_questions"), {})
                predefined_questions_by_db = pre_data.get("talksight", [])
                predefined_questions_mapping[f"db_{pk_id}"] = predefined_questions_by_db
            cursor.close()
            conn.close()
        except Exception:
            pass
        # ---------------------------------

        currency = user_record.get("currency")
        if currency:
            currency = currency.strip().upper()
            logger.info(f"Currency from DB: {currency}")
        else:
            logger.info("No currency set in DB")

        db_type = user_record["db_type"]
        db_name = user_record["database_name"]
        user_id = user_record["user_id"]
        organization_id = user_record.get("organization_id")
        metadata = safe_json_load(user_record["metadata"], {})
        tables = safe_json_load(user_record["tables"], [])

        save_chat_session(organization_id, user_id, chat_id, "talksight", question)

        if db_type.lower() == "mongodb":
            mongo_url = user_record.get("mongo_url")
            if not mongo_url:
                return jsonify({
                    "status": False,
                    "error": sanitize_error_message("MongoDB URL not found in database record"),
                    "chat_id": chat_id,
                    "user_id": user_id
                }), 400
            try:
                _client = pymongo.MongoClient(mongo_url, serverSelectionTimeoutMS=2000)
                _client.admin.command('ping')
                _client.close()
            except Exception as _e:
                response_payload = {
                    "status": False,
                    "chat_id": chat_id,
                    "user_id": user_id,
                    "error": sanitize_error_message(str(_e))
                }
                save_chat_message(chat_id, question, response_payload, get_talkside_mongo_token_count())
                return jsonify(response_payload), 400
            
            credentials = {
                "mongo_url": mongo_url,
                "database_name": user_record["database_name"]
            }
            execution_result = execute_query(
                db_type,
                credentials,
                get_ai_generated_query(db_type, metadata, tables, question, credentials, user_id, chat_id,currency=currency)
            )

            if "error" in execution_result and "query" in execution_result:
                error_message = execution_result.get("error", "MongoDB execution failed")
                sanitized_error = sanitize_error_message(error_message)

                if "Server is busy" in sanitized_error:
                    response_payload = {
                        "status": False,
                        "chat_id": chat_id,
                        "user_id": user_id,
                        "error": sanitized_error
                    }
                    save_chat_message(chat_id, question, response_payload, get_talkside_mongo_token_count())
                    return jsonify(response_payload), 400

                error_suggested_questions = []
                if sanitized_error == IRRELEVANT_QUESTION_MSG:
                    error_suggestion = generate_error_suggestions_one_db(pk_id, "talksight", question, error_message)
                    error_suggested_questions = error_suggestion.get("talksight", []) if error_suggestion else []

                response_payload = {
                    "status": False,
                    "chat_id": chat_id,
                    "user_id": user_id,
                    "error": sanitized_error,
                    "suggested_questions_by_db": error_suggested_questions,
                    "predefined_questions_by_db": predefined_questions_by_db
                }
                save_chat_message(chat_id, question, response_payload, get_talkside_mongo_token_count())
                return jsonify(response_payload), 400
            
            elif "chart_type" in execution_result:
                response_payload = {
                    "status": True,
                    "chat_id": chat_id,
                    "user_id": user_id,
                    **execution_result
                }
                save_chat_message(chat_id, question, response_payload, get_talkside_mongo_token_count())
                return jsonify(response_payload), 200
            
            else:
                response_payload = {
                    "status": True,
                    "chat_id": chat_id,
                    "user_id": user_id,
                    **execution_result
                }
                save_chat_message(chat_id, question, response_payload, get_talkside_mongo_token_count())
                return jsonify(response_payload), 200

        elif db_type.lower() in ["mysql", 'mariadb']:
            credentials = {
                "host": user_record["host"],
                "database_name": user_record["database_name"],
                "username": user_record["username"],
                "password": user_record["password"]
            }
            generated_query = get_ai_generated_query(db_type, metadata, tables, question, credentials, user_id, chat_id,currency=currency)
            execution_result = execute_query(db_type, credentials, generated_query)

            if "error" in execution_result and "query" in execution_result:
                error_message = execution_result.get("error", "MySQL execution failed")
                sanitized_error = sanitize_error_message(error_message)

                if "Server is busy" in sanitized_error:
                    response_payload = {
                        "status": False,
                        "chat_id": chat_id,
                        "user_id": user_id,
                        "error": sanitized_error
                    }
                    save_chat_message(chat_id, question, response_payload, get_talkside_mysql_token_count())
                    return jsonify(response_payload), 400

                error_suggested_questions = []
                if sanitized_error == IRRELEVANT_QUESTION_MSG:
                    error_suggestion = generate_error_suggestions_one_db(pk_id, "talksight", question, error_message)
                    error_suggested_questions = error_suggestion.get("talksight", []) if error_suggestion else []

                response_payload = {
                    "status": False,
                    "chat_id": chat_id,
                    "user_id": user_id,
                    "error": sanitized_error,
                    "suggested_questions_by_db": error_suggested_questions,
                    "predefined_questions_by_db": predefined_questions_by_db
                }
                save_chat_message(chat_id, question, response_payload, get_talkside_mysql_token_count())
                return jsonify(response_payload), 400
            
            elif "chart_type" in execution_result:
                response_payload = {
                    "status": True,
                    "chat_id": chat_id,
                    "user_id": user_id,
                    **execution_result
                }
                save_chat_message(chat_id, question, response_payload, get_talkside_mysql_token_count())
                return jsonify(response_payload), 200
            
            else:
                response_payload = {
                    "status": True,
                    "chat_id": chat_id,
                    "user_id": user_id,
                    **execution_result
                }
                save_chat_message(chat_id, question, response_payload, get_talkside_mysql_token_count())
                return jsonify(response_payload), 200

        elif db_type.lower() == "postgres":
            credentials = {
                "host": user_record["host"],
                "database_name": user_record["database_name"],
                "username": user_record["username"],
                "password": user_record["password"],
                "port": user_record.get("port") 
            }
            execution_result = execute_query(
                db_type,
                credentials,
                get_ai_generated_query(db_type, metadata, tables, question, credentials, user_id, chat_id,currency=currency)
            )

            if "error" in execution_result and "query" in execution_result:
                error_message = execution_result.get("error", "PostgreSQL execution failed")
                sanitized_error = sanitize_error_message(error_message)

                if "Server is busy" in sanitized_error:
                    response_payload = {
                        "status": False,
                        "chat_id": chat_id,
                        "user_id": user_id,
                        "error": sanitized_error
                    }
                    save_chat_message(chat_id, question, response_payload, get_talksight_postgres_token_count())
                    return jsonify(response_payload), 400

                error_suggested_questions = []
                if sanitized_error == IRRELEVANT_QUESTION_MSG:
                    error_suggestion = generate_error_suggestions_one_db(pk_id, "talksight", question, error_message)
                    error_suggested_questions = error_suggestion.get("talksight", []) if error_suggestion else []

                response_payload = {
                    "status": False,
                    "chat_id": chat_id,
                    "user_id": user_id,
                    "error": sanitized_error,
                    "suggested_questions_by_db": error_suggested_questions,
                    "predefined_questions_by_db": predefined_questions_by_db
                }
                save_chat_message(chat_id, question, response_payload, get_talksight_postgres_token_count())
                return jsonify(response_payload), 400
            
            elif "chart_type" in execution_result:
                response_payload = {
                    "status": True,
                    "chat_id": chat_id,
                    "user_id": user_id,
                    **execution_result
                }
                save_chat_message(chat_id, question, response_payload, get_talksight_postgres_token_count())
                return jsonify(response_payload), 200
            
            else:
                response_payload = {
                    "status": True,
                    "chat_id": chat_id,
                    "user_id": user_id,
                    **execution_result
                }
                save_chat_message(chat_id, question, response_payload, get_talksight_postgres_token_count())
                return jsonify(response_payload), 200

        elif db_type.lower() == "mssql":
            credentials = {
                "host": user_record["host"],
                "database_name": user_record["database_name"],
                "username": user_record["username"],
                "password": user_record["password"],
                "port": user_record["port"]
            }
            execution_result = execute_query(
                db_type,
                credentials,
                get_ai_generated_query(db_type, metadata, tables, question, credentials, user_id, chat_id,currency=currency)
            )

            if "error" in execution_result and "query" in execution_result:
                error_message = execution_result.get("error", "MSSQL execution failed")
                sanitized_error = sanitize_error_message(error_message)

                if "Server is busy" in sanitized_error:
                    response_payload = {
                        "status": False,
                        "chat_id": chat_id,
                        "user_id": user_id,
                        "error": sanitized_error
                    }
                    save_chat_message(chat_id, question, response_payload, get_talkside_mssql_token_count())
                    return jsonify(response_payload), 400

                error_suggested_questions = []
                if sanitized_error == IRRELEVANT_QUESTION_MSG:
                    error_suggestion = generate_error_suggestions_one_db(pk_id, "talksight", question, error_message)
                    error_suggested_questions = error_suggestion.get("talksight", []) if error_suggestion else []

                response_payload = {
                    "status": False,
                    "chat_id": chat_id,
                    "user_id": user_id,
                    "error": sanitized_error,
                    "suggested_questions_by_db": error_suggested_questions,
                    "predefined_questions_by_db": predefined_questions_by_db
                }
                save_chat_message(chat_id, question, response_payload, get_talkside_mssql_token_count())
                return jsonify(response_payload), 400
            
            elif "chart_type" in execution_result:
                response_payload = {
                    "status": True,
                    "chat_id": chat_id,
                    "user_id": user_id,
                    **execution_result
                }
                save_chat_message(chat_id, question, response_payload, get_talkside_mssql_token_count())
                return jsonify(response_payload), 200
            
            else:
                response_payload = {
                    "status": True,
                    "chat_id": chat_id,
                    "user_id": user_id,
                    **execution_result
                }
                save_chat_message(chat_id, question, response_payload, get_talkside_mssql_token_count())
                return jsonify(response_payload), 200


        else:
            return jsonify({"status": False, "error": sanitize_error_message(f"Unsupported db_type: {db_type}"), "chat_id": chat_id}), 400

    except Exception as e:
        print(f"DEBUG: talksight_controller error for user_id={user_id}: {str(e)}")
        logger.exception(f"talksight_controller error for user_id={user_id}")
        return jsonify({"status": False, "error": sanitize_error_message(str(e)), "chat_id": chat_id}), 500

def dashboard_controller(data):
    chat_id = data.get("chat_id")
    question = data.get("question")
    pk_id = data.get("pk_id")
    pk_ids = data.get("pk_ids", [])

    # Handle pk_id / pk_ids interchangeably
    if not pk_id and pk_ids:
        pk_id = pk_ids[0]
    elif pk_id and not pk_ids:
        pk_ids = [pk_id]

    print(f"DEBUG: dashboard_controller started for pk_id={pk_id}, pk_ids={pk_ids}, chat_id={chat_id}, question='{question}'")

    try:
        if not pk_id:
            return jsonify({"status": False, "error": "Missing pk_id"}), 400

        conn = get_cxo_dev_connection()
        cursor = conn.cursor(cursor_factory=psycopg2.extras.DictCursor)
        cursor.execute("""
            SELECT *
            FROM register_users
            WHERE id = %s
            ORDER BY id DESC LIMIT 1
        """, (pk_id,))
        user_record = cursor.fetchone()
        cursor.close()
        conn.close()

        if not user_record:
            return jsonify({
                "status": False,
                "error": sanitize_error_message("No matching record found"),
                "pk_id": pk_id,
                "chat_id": chat_id,
                "question": question
            }), 404

        # --- SUGGESTED QUESTIONS LOGIC (single DB) ---
        ai_suggestion_raw = user_record.get("ai_suggestion_question")
        ai_suggestion_json = safe_json_load(ai_suggestion_raw, {}) if ai_suggestion_raw else {}
        # migration for old data
        if "suggested_questions" in ai_suggestion_json:
             ai_suggestion_json = ai_suggestion_json["suggested_questions"]

        suggested_questions_by_db = ai_suggestion_json.get("dashboard", [])
        
        dashboard_suggestions = {}
        if suggested_questions_by_db:
             dashboard_suggestions[f"db_{pk_id}"] = {
                 "db_connection_id": f"db_{pk_id}",
                 "db_name": user_record.get("database_name"),
                 "db_type": user_record.get("db_type"),
             }
             dashboard_suggestions[f"db_{pk_id}"].update(ai_suggestion_json)

        # Get predefined questions for the current database
        predefined_questions_mapping = {}
        predefined_questions_by_db = []
        try:
            conn2 = get_cxo_dev_connection()
            cursor2 = conn2.cursor(cursor_factory=psycopg2.extras.DictCursor)
            cursor2.execute("SELECT id, predefined_questions FROM register_users WHERE id = %s", (pk_id,))
            row2 = cursor2.fetchone()
            if row2:
                pre_data = safe_json_load(row2.get("predefined_questions"), {})
                predefined_questions_by_db = pre_data.get("dashboard", [])
                predefined_questions_mapping[f"db_{pk_id}"] = predefined_questions_by_db
            cursor2.close()
            conn2.close()
        except Exception:
            pass

        # Backward compatibility: questions for the primary (current) DB
        # (already set above)
        # ---------------------------------

        currency = user_record.get("currency")
        if currency:
            currency = currency.strip().upper()
            logger.info(f"Currency from DB for pk_id {pk_id}: {currency}")
        else:
            logger.info(f"No currency set for pk_id {pk_id}")

        db_type = user_record.get("db_type")
        if not db_type:
            return jsonify({
                "status": False,
                "error": sanitize_error_message("Database type not found in record"),
                "pk_id": pk_id,
                "chat_id": chat_id,
                "question": question
            }), 400

        metadata = safe_json_load(user_record["metadata"], {})
        tables = safe_json_load(user_record["tables"], [])
        user_id = user_record["user_id"]
        org_id = user_record.get("organization_id")
        save_chat_session(org_id, user_id, chat_id, "dashboard", question)

        credentials = {"database_name": user_record.get("database_name")}
        if db_type.lower() == "mongodb":
            mongo_url = user_record.get("mongo_url")
            if not mongo_url:
                response_payload = {
                    "status": False,
                    "error": sanitize_error_message("MongoDB URL not found in database record"),
                    "pk_id": pk_id,
                    "chat_id": chat_id,
                    "question": question
                }
                save_chat_message(chat_id, question, response_payload, get_dashboard_mongo_token_count())
                return jsonify(response_payload), 400
            try:
                _client = pymongo.MongoClient(mongo_url, serverSelectionTimeoutMS=2000)
                _client.admin.command('ping')
                _client.close()
                logger.info(f"[DASHBOARD] MongoDB reachable for pk_id={pk_id}")
            except Exception as _e:
                response_payload = {
                    "status": False,
                    "error": "Failed to fetch data. Please try again.",
                    "pk_id": pk_id,
                    "chat_id": chat_id,
                    "question": question
                }
                save_chat_message(chat_id, question, response_payload, get_dashboard_mongo_token_count())
                return jsonify(response_payload), 400
            credentials["mongo_url"] = mongo_url
        else:
            credentials.update({
                "host": user_record.get("host"),
                "username": user_record.get("username"),
                "password": user_record.get("password")
            })
            if user_record.get("port"):
                credentials["port"] = user_record.get("port")
            if db_type.lower() == "mssql" and user_record.get("driver"):
                credentials["driver"] = user_record.get("driver")

        if db_type.lower() in ["mongodb", "mysql", "postgres", "mssql", 'mariadb']:
            if db_type.lower() == "mongodb":
                try:
                    sample_path = os.path.join(os.path.dirname(__file__), 'core_ai_logics', 'MongoDB', 'sample_dashboard.json')
                    if not os.path.exists(sample_path):
                        sample_path = r".\\sample_dashboard.json"
                    predefined_used = False
                    if os.path.exists(sample_path):
                        with open(sample_path, 'r', encoding='utf-8') as f:
                            sample_data = json.load(f)
                        questions_list = sample_data.get('questions', [])
                        q_in = (question or '').strip()
                        q_in_lower = q_in.lower()
                        matched = None
                        best_ratio = 0.0
                        for item in questions_list:
                            q_text = str(item.get('question', '')).strip()
                            q_text_lower = q_text.lower()
                            partial = (q_text_lower in q_in_lower) or (q_in_lower in q_text_lower)
                            ratio = SequenceMatcher(None, q_in_lower, q_text_lower).ratio()
                            if partial or ratio >= 0.98:
                                if ratio > best_ratio:
                                    matched = item
                                    best_ratio = ratio
                        if matched:
                            print(f"[PREDEFINED DASHBOARD] Match found (ratio={best_ratio:.2f}): {matched.get('question')}")
                            collection_name = data.get('collection') or data.get('table')
                            if not collection_name:
                                collection_name = (tables[0] if isinstance(tables, list) and tables else None)
                            if not collection_name:
                                print("[PREDEFINED DASHBOARD] No collection/table provided or registered; skipping predefined.")
                            else:
                                charts = []
                                try:
                                    client = pymongo.MongoClient(mongo_url)
                                    db = client[credentials.get('database_name')]
                                    coll = db[collection_name]
                                    for ans in matched.get('answer', []):
                                        chart_type = ans.get('type')
                                        title = ans.get('title')
                                        pipeline = ans.get('pipeline')
                                        if isinstance(pipeline, dict):
                                            pipeline = [pipeline]
                                        if not isinstance(pipeline, list):
                                            continue
                                        try:
                                            print(f"[PREDEFINED DASHBOARD] Executing pipeline for '{title}' on collection '{collection_name}'")
                                            result = list(coll.aggregate(pipeline))
                                            if result:
                                                df = pd.DataFrame(result)
                                            else:
                                                df = pd.DataFrame()
                                            
                                            from core_ai_logics.MongoDB.mongo_dashboard import ChartFormatter
                                            chart_data = ChartFormatter.dataframe_to_chart_payload(df, chart_type)
                                            chart_data["title"] = title
                                            charts.append(chart_data)
                                        except Exception as exec_err:
                                            print(f"[PREDEFINED DASHBOARD] Pipeline failed for '{title}': {exec_err}")
                                            continue
                                finally:
                                    try:
                                        client.close()
                                    except Exception:
                                        pass
                                if charts:
                                    response_data = {
                                        "status": True,
                                        "chat_id": chat_id,
                                        "pk_id": pk_id,
                                        "question": question,
                                        "dashboard_data": {"charts": charts},
                                        "table_used": collection_name
                                    }
                                    save_chat_message(chat_id, question, response_data, get_dashboard_mongo_token_count())
                                    return jsonify(response_data), 200
                                else:
                                    print("[PREDEFINED DASHBOARD] Matched question but no charts produced; falling back to AI.")
                        else:
                            print("[PREDEFINED DASHBOARD] No predefined dashboard match found. Using AI query generation.")
                    else:
                        print("[PREDEFINED DASHBOARD] sample_dashboard.txt not found. Using AI query generation.")
                except Exception as predef_err:
                    print(f"[PREDEFINED DASHBOARD] Error reading/executing predefined dashboards: {predef_err}. Using AI query generation.")

            dashboard_result = get_ai_generated_query_dashboard(
                db_type, metadata, tables, question, credentials, pk_id, chat_id,currency=currency
            )

            if not dashboard_result.get("status", True):
                error_message = dashboard_result.get("error", "Dashboard generation failed")
                error_type = dashboard_result.get("error_type")
                sanitized_error = sanitize_error_message(error_message, error_type=error_type)

                # Generate suggestions if it's a relevance/validation failure
                if error_type == "question_validation_failed" or sanitized_error == IRRELEVANT_QUESTION_MSG:
                    error_suggestion = generate_error_suggestions_one_db(
                        pk_id, "dashboard", question, error_message
                    )
                    error_suggested_questions = (
                        error_suggestion.get("dashboard", [])
                        if error_suggestion else []
                    )
                    response_payload = {
                        "status": False,
                        "error": sanitized_error,
                        "error_type": error_type or "question_validation_failed",
                        "question": question,
                        "validation_details": dashboard_result.get("validation_details", {}),
                        "pk_id": pk_id,
                        "chat_id": chat_id,
                        "suggested_questions_by_db": error_suggested_questions,
                        "predefined_questions_by_db": predefined_questions_by_db
                    }
                    save_chat_message(chat_id, question, response_payload, get_dashboard_mongo_token_count() if db_type.lower() == "mongodb" else 
                                     (get_dashboard_mysql_token_count() if db_type.lower() in ["mysql", "mariadb"] else
                                      (get_dashboard_postgres_token_count() if db_type.lower() == "postgres" else
                                       (get_dashboard_mssql_token_count() if db_type.lower() == "mssql" else None))))
                    return jsonify(response_payload), 400

                # Other errors remain the same
                response_payload = {
                    "status": False,
                    "error": sanitized_error,
                    "pk_id": pk_id,
                    "chat_id": chat_id,
                    "question": question
                }
                save_chat_message(chat_id, question, response_payload, get_dashboard_mongo_token_count() if db_type.lower() == "mongodb" else 
                                 (get_dashboard_mysql_token_count() if db_type.lower() in ["mysql", "mariadb"] else
                                  (get_dashboard_postgres_token_count() if db_type.lower() == "postgres" else
                                   (get_dashboard_mssql_token_count() if db_type.lower() == "mssql" else None))))
                return jsonify(response_payload), 500

            if dashboard_result.get("status"):
                response_data = {
                    "status": True,
                    "chat_id": chat_id,
                    "pk_id": pk_id,
                    "question": question,
                }
                if "dashboard_data" in dashboard_result:
                    response_data["dashboard_data"] = dashboard_result["dashboard_data"]
                else:
                    response_data["dashboard_data"] = {"charts": dashboard_result.get("charts", [])}
                response_data["table_used"] = dashboard_result.get(
                    "table_used", dashboard_result.get("table", dashboard_result.get("collection", "unknown"))
                )
                save_chat_message(chat_id, question, response_data, get_dashboard_mongo_token_count() if db_type.lower() == "mongodb" else
                                 (get_dashboard_mysql_token_count() if db_type.lower() in ["mysql", "mariadb"] else
                                  (get_dashboard_postgres_token_count() if db_type.lower() == "postgres" else
                                   (get_dashboard_mssql_token_count() if db_type.lower() == "mssql" else None))))
                return jsonify(response_data), 200
            else:
                response_payload = {
                    "status": False,
                    "error": sanitize_error_message(dashboard_result.get("error", "Dashboard generation failed")),
                    "pk_id": pk_id,
                    "chat_id": chat_id,
                    "question": question
                }
                save_chat_message(chat_id, question, response_payload, get_dashboard_mongo_token_count() if db_type.lower() == "mongodb" else
                                 (get_dashboard_mysql_token_count() if db_type.lower() in ["mysql", "mariadb"] else
                                  (get_dashboard_postgres_token_count() if db_type.lower() == "postgres" else
                                   (get_dashboard_mssql_token_count() if db_type.lower() == "mssql" else None))))
                return jsonify(response_payload), 500
        else:
            response_payload = {
                "status": False,
                "error": sanitize_error_message("Dashboard generation supported only for MongoDB, MySQL, Postgres, and MSSQL currently"),
                "pk_id": pk_id,
                "chat_id": chat_id,
                "question": question
            }
            save_chat_message(chat_id, question, response_payload, get_dashboard_mongo_token_count() if db_type.lower() == "mongodb" else
                             (get_dashboard_mysql_token_count() if db_type.lower() in ["mysql", "mariadb"] else
                              (get_dashboard_postgres_token_count() if db_type.lower() == "postgres" else
                               (get_dashboard_mssql_token_count() if db_type.lower() == "mssql" else None))))
            return jsonify(response_payload), 400

    except Exception as e:
        print(f"DEBUG: dashboard_controller error for pk_id {pk_id}: {str(e)}")
        logger.exception(f"dashboard_controller error for pk_id {pk_id}")
        response_payload = {
            "status": False,
            "error": sanitize_error_message(f"Internal server error: {str(e)}"),
            "pk_id": pk_id,
            "chat_id": chat_id,
            "question": question
        }
        save_chat_message(chat_id, question, response_payload, get_dashboard_mongo_token_count() if db_type.lower() == "mongodb" else
                         (get_dashboard_mysql_token_count() if db_type.lower() in ["mysql", "mariadb"] else
                          (get_dashboard_postgres_token_count() if db_type.lower() == "postgres" else
                           (get_dashboard_mssql_token_count() if db_type.lower() == "mssql" else None))))
        return jsonify(response_payload), 500

def get_database_list_controller(data):
    user_id = data.get('user_id')
    db_type = data.get('db_type', '')
    db_type = db_type.lower()
    print(f"DEBUG: get_database_list_controller started for user_id={user_id}, db_type={db_type}")
    response = {
        'status': False,
        'user_id': user_id,
        'db_type': db_type,
        'databases': []
    }

    try:
        conn = get_cxo_dev_connection()
        cursor = conn.cursor()

        if db_type == 'mongodb':
            cursor.execute(
                """
                SELECT id, host, database_name, username, password, port, tables, name,currency, predefined_questions
                FROM register_users
                WHERE user_id = %s AND db_type = 'mongodb'
                ORDER BY id DESC
                """,
                (user_id,)
            )
            rows = cursor.fetchall()
            for row in rows:
                _id, host, database_name, username, password, port, tables_json, name ,currency, predefined_questions = row
                response['databases'].append({
                    'pk_id': _id,
                    'credentials': {
                        'host_name': host,
                        'database_name': database_name,
                        'username': username,
                        'password': password,
                        'port': port,
                        'name': name
                    },
                    'tables': safe_json_load(tables_json),
                    'currency': currency.strip().upper() if currency else None,
                    'predefined_questions': safe_json_load(predefined_questions, {})
                })

        elif db_type in ['mysql', 'postgres', 'mssql', 'mariadb']:
            cursor.execute(
                """
                SELECT id, host, database_name, username, password, port, tables, name,currency, predefined_questions
                FROM register_users
                WHERE user_id = %s AND db_type = %s
                ORDER BY id DESC
                """,
                (user_id, db_type)
            )
            rows = cursor.fetchall()
            for row in rows:
                _id, host, db_name, username, password, port, tables_json, name,currency, predefined_questions = row
                response['databases'].append({
                    'pk_id': _id,
                    'credentials': {
                        'host_name': host,
                        'database_name': db_name,
                        'username': username,
                        'password': password,
                        'port': port,
                        'name': name
                    },
                    'tables': safe_json_load(tables_json),
                    'currency': currency.strip().upper() if currency else None,
                    'predefined_questions': safe_json_load(predefined_questions, {})
                })
        else:
            response['error'] = sanitize_error_message(f'Unsupported db_type: {db_type}')

        cursor.close()
        conn.close()

        if response['databases']:
            response['status'] = True
            logger.debug(f"[DB LIST] Found {len(response['databases'])} database(s) of type '{db_type}' for user_id={user_id}")
        else:
            # This is expected when no DB of this type has been registered — not an error
            logger.debug(f"[DB LIST] No '{db_type}' databases found for user_id={user_id} (user may not have registered one)")
            response['error'] = 'No database found.'

    except Exception as e:
        logger.exception(f"Error in get_database_list_controller for user_id={user_id}")
        response['error'] = sanitize_error_message(str(e))

    return jsonify(response), 200 if response['status'] else 200

def update_controller(data):
    user_id = data.get('user_id')
    db_type = data.get('db_type')
    database_name = data.get('database_name')
    object_tables = data.get('object')
    db_type = db_type.lower()
    status = False
    error = None
    metadata = {}
    mongo_url = None
 
    print(f"DEBUG: update_controller started for user_id={user_id}, db_type={db_type}, database_name={database_name}")
    try:
        conn = get_cxo_dev_connection()
        cursor = conn.cursor()
        check_query = """
            SELECT id, tables, metadata, password
            FROM register_users
            WHERE user_id = %s AND db_type = %s AND database_name = %s
        """
        cursor.execute(check_query, (user_id, db_type, database_name))
        existing_record = cursor.fetchone()
 
        if not existing_record:
            cursor.close()
            conn.close()
            return jsonify({'status': False, 'user_id': user_id, 'error': sanitize_error_message('User registration not found')}), 404
 
        record_id, existing_tables_json, existing_metadata_json, existing_password = existing_record
        existing_tables = safe_json_load(existing_tables_json, [])
        existing_metadata = safe_json_load(existing_metadata_json, {})
        cursor.close()
        conn.close()

        currency = None
        if "currency" in data:
            currency = normalize_currency(data["currency"])
 
        if db_type == 'mongodb':
            host = data.get('host_name') or data.get('host')
            username = data.get('username')
            password = data.get('password')
            
            if not password and existing_password:
                print(f"DEBUG: recover password from DB: {existing_password[:3]}***")
                password = existing_password
            elif not password:
                print("DEBUG: Password is empty and NOT found in DB!")
            port = data.get('port')
            if not host or not database_name:
                raise ValueError('Missing host_name or database_name')
           
            mongo_url = build_mongo_url(host, database_name, username, password, port)
            client = pymongo.MongoClient(mongo_url)
            db = client[database_name]
            for collection in object_tables:
                cursor = db[collection].find().limit(2)
                cleaned_docs = []
                for doc in cursor:
                    # Remove or replace binary fields before json
                    clean_doc = {k: v for k, v in doc.items() if not isinstance(v, (bytes, bytearray, memoryview))}
                    cleaned_docs.append(clean_doc)
                metadata[collection] = cleaned_docs
            client.close()
 
        elif db_type in ['mysql', 'postgres', 'mssql', 'mariadb']:
            host = data.get('host_name')
            user = data.get('username')
            pwd = data.get('password')
            port = data.get('port')
            if not all([host, database_name, user, pwd]):
                raise ValueError('Missing host_name, database_name, username, or password')
 
            conn = None
            cursor = None
            try:
                if db_type in ['mysql', 'mariadb']:
                    conn = pymysql.connect(host=host, user=user, password=pwd, database=database_name, cursorclass=pymysql.cursors.DictCursor, port=int(port) if port else 3306)
                    cursor = conn.cursor()
                elif db_type == 'postgres':
                    conn = psycopg2.connect(host=host, dbname=database_name, user=user, password=pwd, port=int(port) if port else 5432)
                    cursor = conn.cursor(cursor_factory=psycopg2.extras.DictCursor)
                elif db_type == 'mssql':
                    driver = '{ODBC Driver 17 for SQL Server}'
                    server = f"{host},{port}" if port else host
                    conn_str = f'DRIVER={driver};SERVER={server};DATABASE={database_name};UID={user};PWD={pwd}'
                    conn = pyodbc.connect(conn_str)
                    cursor = conn.cursor()
 
                for table in object_tables:
                    if db_type == 'mssql':
                        if '.' in table:
                            schema, tbl = table.split('.', 1)
                            query = f"SELECT TOP 2 * FROM [{schema}].[{tbl}]"
                        else:
                            query = f"SELECT TOP 2 * FROM [{table}]"
                    elif db_type == 'postgres':
                        query = f'SELECT * FROM "{table}" LIMIT 2'
                    else:
                        query = f"SELECT * FROM `{table}` LIMIT 2"
                    cursor.execute(query)
                    rows = cursor.fetchall()
                    if db_type == 'mssql':
                        columns = [column[0] for column in cursor.description]
                        metadata[table] = [dict(zip(columns, row)) for row in rows]
                    else:
                        metadata[table] = [dict(row) for row in rows]
            finally:
                if cursor:
                    cursor.close()
                if conn:
                    conn.close()
 
        updated_tables = object_tables
        updated_metadata = {
            tbl: metadata.get(tbl, existing_metadata.get(tbl, []))
            for tbl in object_tables
        }
 
        conn = get_cxo_dev_connection()
        cursor = conn.cursor()
        update_query = """
            UPDATE register_users
            SET
                mongo_url = %s,
                host = %s,
                database_name = %s,
                username = %s,
                password = %s,
                port = %s,
                tables = %s,
                metadata = %s,
                name = %s,
                currency = %s,
                predefined_questions = %s
            WHERE user_id = %s AND db_type = %s AND database_name = %s
            RETURNING id
        """
        currency_value = normalize_currency(data.get('currency')) if 'currency' in data else None

        cursor.execute(update_query, (
            mongo_url if db_type == 'mongodb' else None,
            (data.get('host_name') or data.get('host')) if db_type == 'mongodb' else data.get('host_name'),
            database_name,
            data.get('username') if db_type in ['mysql', 'postgres', 'mssql', 'mariadb', 'mongodb'] else None,
            data.get('password') if db_type in ['mysql', 'postgres', 'mssql', 'mariadb', 'mongodb'] else None,
            data.get('port') if db_type in ['mysql', 'postgres', 'mssql', 'mariadb', 'mongodb'] else None,
            json.dumps(updated_tables),
            json.dumps(updated_metadata, default=decimal_default),
            data.get('name'),
            currency_value,
            json.dumps(data.get('predefined_questions', {})),
            user_id,
            db_type,
            database_name
        ))
        conn.commit()
        updated_record = cursor.fetchone()
 
        if not updated_record:
            raise Exception("Failed to update record")
           
        updated_id = updated_record[0]
        cursor.close()
        conn.close()
        status = True
 
    except Exception as e:
        error = str(e)
        print(f"DEBUG: Update failed for user_id={user_id}: {error}")
        logger.exception(f"Update failed for user_id={user_id}")
        print(f"Update error: {traceback.format_exc()}")
 
    response = {
        'status': status,
        'user_id': user_id,
        'db_type': db_type,
        'database_name': database_name
    }
 
    if error:
        response['error'] = sanitize_error_message(error)
    else:
        if db_type == 'mongodb':
            response['host_name'] = data.get('host_name') or data.get('host')
            response['username'] = data.get('username')
            response['port'] = data.get('port')
        elif db_type in ['mysql', 'postgres', 'mssql', 'mariadb']:
            response['host_name'] = data.get('host_name')
            response['username'] = data.get('username')
            if data.get('port'):
                response['port'] = data.get('port')
        response['object'] = object_tables
        response['metadata'] = f"Metadata for {len(object_tables)} new tables saved successfully"

        if 'currency' in data:
            response['currency'] = currency
 
    return jsonify(response), 200 if status else 400
 

def delete_database_controller(data):
    user_id = data.get("user_id")
    db_type = data.get("db_type")
    database_name = data.get("database_name")
    print(f"DEBUG: delete_database_controller started for user_id={user_id}, db_type={db_type}, db_name={database_name}")
    db_type = db_type.lower()
    response = {"status": False, "user_id": user_id, "db_type": db_type, "database_name": database_name}

    try:
        conn = get_cxo_dev_connection()
        cursor = conn.cursor()
        cursor.execute(
            """
            DELETE FROM register_users
            WHERE user_id = %s AND db_type = %s AND database_name = %s
            """,
            (user_id, db_type, database_name)
        )
        rows_deleted = cursor.rowcount
        conn.commit()
        cursor.close()
        conn.close()

        if rows_deleted > 0:
            response["status"] = True
            response["message"] = f"{rows_deleted} record(s) deleted successfully"
        else:
            response["error"] = sanitize_error_message("No matching record found")

    except Exception as e:
        logger.exception(f"Error in delete_database_controller for user_id={user_id}")
        response["error"] = sanitize_error_message(str(e))

    return jsonify(response), 200 if response["status"] else 400

def get_chat_list_controller(data):
    user_id = data.get("user_id")
    page = int(data.get("page", 1))
    page_size = int(data.get("page_size", 10))

    try:
        total_chats = sessions_collection.count_documents({"user_id": user_id})
        total_pages = (total_chats + page_size - 1) // page_size
        sessions = list(sessions_collection.find(
            {"user_id": user_id},
            {"_id": 0, "chat_id": 1, "chat_type": 1, "chat_title": 1, "created_at": 1}
        ))

        if not sessions:
            return jsonify({
                "status": False,
                "message": "No chats found for this user",
                "user_id": user_id,
                "current_page": page,
                "total_pages": 0,
                "total_chats": 0,
                "chats": []
            }), 201

        chat_list = []
        for s in sessions:
            chat_list.append({
                "chat_id": s["chat_id"],
                "chat_type": s.get("chat_type", "talksight"),
                "header": s.get("chat_title", "No title"),
                "timestamp": s.get("created_at")
            })

        chat_list = sorted(chat_list, key=lambda x: x["timestamp"] or "", reverse=True)
        start = (page - 1) * page_size
        end = start + page_size
        paginated_chats = chat_list[start:end]
        return jsonify({
            "status": True,
            "user_id": user_id,
            "chats": paginated_chats,
            "current_page": page,
            "total_pages": total_pages,
            "total_chats": total_chats
        }), 200

    except Exception as e:
        logger.exception(f"Error in get_chat_list_controller for user_id={user_id}")
        return jsonify({"status": False, "error": sanitize_error_message(str(e))}), 500

def detailed_chat_history_controller(data):
    user_id = data.get("user_id")
    chat_id = data.get("chat_id")
 
    try:
        session = sessions_collection.find_one(
            {"user_id": user_id, "chat_id": chat_id},
            {"_id": 0}
        )

        if not session:
            return jsonify({
                "status": False,
                "error": "No chat session found"
            }), 404

        messages = list(messages_collection.find(
            {"chat_id": chat_id},
            {"_id": 0}
        ).sort("timestamp", 1))
 
        # ── Add this block ───────────────────────────────────────
        files = []
        if session.get("chat_type") == "custom_talks":
            from custom_talks.custom_talks_controller import file_metadata_collection   # import here or at top
            files = list(file_metadata_collection.find(
                {"chat_id": chat_id},
                {"_id": 0, "filename": 1, "content_type": 1, "upload_date": 1, "is_image": 1}
            ))
        # ──────────────────────────────────────────────────────────
 
        return jsonify({
            "status": True,
            "user_id": user_id,
            "chat_id": chat_id,
            "chat_type": session.get("chat_type", "talksight"),
            "chat_title": session.get("chat_title"),
            "created_at": session.get("created_at"),
            "files": files,                     # ← new field
            "chat_history": messages
        }), 200
 
    except Exception as e:
        logger.exception(f"Error in detailed_chat_history_controller for user_id={user_id}")
        return jsonify({"status": False, "error": str(e)}), 500

def user_token_count_controller(data):
    user_id = data.get('user_id')

    try:
        sessions = list(sessions_collection.find(
            {"user_id": user_id},
            {"_id": 0, "chat_id": 1}
        ))

        chat_ids = [s.get("chat_id") for s in sessions if s.get("chat_id")]

        if not chat_ids:
            return jsonify({
                "status": True,
                "user_id": user_id,
                "token_usage": {
                    "total_tokens": 0,
                    "total_messages_with_tokens": 0,
                    "chat_count": 0
                },
                "message": "No chat sessions found for this user"
            }), 200

        pipeline = [
            {"$match": {"chat_id": {"$in": chat_ids}}},
            {"$addFields": {
                "extracted_token_count": {
                    "$ifNull": [
                        {"$ifNull": ["$token_count", "$answer.token_count"]},
                        0
                    ]
                }
            }},
            {"$match": {"extracted_token_count": {"$gt": 0}}},
            {"$group": {
                "_id": None,
                "total_tokens": {"$sum": "$extracted_token_count"},
                "total_messages_with_tokens": {"$sum": 1}
            }}
        ]

        agg_result = list(messages_collection.aggregate(pipeline))
        total_tokens = int(agg_result[0].get("total_tokens", 0)) if agg_result else 0
        total_messages_with_tokens = int(agg_result[0].get("total_messages_with_tokens", 0)) if agg_result else 0

        return jsonify({
            "status": True,
            "user_id": user_id,
            "token_usage": {
                "total_tokens": total_tokens,
                "total_messages_with_tokens": total_messages_with_tokens,
                "chat_count": len(chat_ids)
            }
        }), 200

    except Exception as e:
        logger.exception(f"Error in user_token_count_controller for user_id={user_id}")
        return jsonify({
            "status": False,
            "error": sanitize_error_message(str(e))
        }), 500

def predictive_analysis_controller(data):
    chat_id = data["chat_id"]
    question = data["question"]
    pk_id = data["pk_id"]

    try:
        conn = get_cxo_dev_connection()
        cursor = conn.cursor(cursor_factory=psycopg2.extras.DictCursor)
        cursor.execute("""
            SELECT *
            FROM register_users
            WHERE id = %s
            ORDER BY id DESC LIMIT 1
        """, (pk_id,))
        user_record = cursor.fetchone()
        cursor.close()
        conn.close()

        if not user_record:
            return jsonify({
                "status": False,
                "error": sanitize_error_message("No matching record found"),
                "pk_id": pk_id,
                "chat_id": chat_id,
                "question": question
            }), 404
        
        currency = user_record.get("currency")
        db_type = user_record.get("db_type")
        metadata = safe_json_load(user_record["metadata"], {})
        tables = safe_json_load(user_record["tables"], [])
        user_id = user_record["user_id"]
        org_id = user_record.get("organization_id")
        
        save_chat_session(org_id, user_id, chat_id, "predictive_analysis", question)

        credentials = {
            "database_name": user_record.get("database_name"),
            "host": user_record.get("host"),
            "username": user_record.get("username"),
            "password": user_record.get("password"),
            "port": user_record.get("port"),
            "mongo_url": user_record.get("mongo_url")
        }

        result = get_predictive_analysis(
            db_type=db_type,
            metadata=metadata,
            tables=tables,
            question=question,
            credentials=credentials,
            user_id=user_id,
            chat_id=chat_id,
            currency=currency
        )

        if not result.get("status", True):
            error_msg = result.get("error", "Predictive analysis failed")
            error_type = result.get("error_type", "execution_error")
            # Pass error_type so sanitize_error_message can fast-path without text scanning
            sanitized = sanitize_error_message(error_msg, error_type, context=f"predictive_analysis pk_id={pk_id} q={question[:60]!r}")

            http_status = 503 if error_type == "server_busy" else 400

            response_payload = {
                "status": False,
                "error": sanitized,
                "error_type": error_type,
                "pk_id": pk_id,
                "chat_id": chat_id,
                "question": question
            }
            save_chat_message(chat_id, question, response_payload)
            return jsonify(response_payload), http_status

        response_payload = {
            "status": True,
            "chat_id": chat_id,
            "user_id": user_id,
            **result
        }
        
        save_chat_message(chat_id, question, response_payload)
        return jsonify(response_payload), 200

    except Exception as e:
        logger.exception(f"Predictive analysis error for user_id={user_id}")
        print(f"Predictive analysis error: {traceback.format_exc()}")
        return jsonify({
            "status": False, 
            "error": sanitize_error_message(str(e)), 
            "chat_id": chat_id
        }), 500
def get_questions_by_database_controller(data):
    """
    Controller to handle fetching suggested and predefined questions for a list of database PK IDs.
    Used by the sidebar and other multi-database views.
    """
    user_id = data.get("user_id")
    pk_ids = data.get("pk_ids", [])
    
    # Handle single pk_id if provided despite name
    is_single_pk = False
    if not pk_ids and data.get("pk_id"):
        pk_ids = [data.get("pk_id")]
        is_single_pk = True
        
    if not pk_ids:
        return jsonify({"status": False, "error": "No database IDs provided"}), 400

    try:
        results = []
        conn = get_cxo_dev_connection()
        cursor = conn.cursor(cursor_factory=psycopg2.extras.DictCursor)

        for pid in pk_ids:
            cursor.execute("SELECT id, database_name, db_type, predefined_questions, ai_suggestion_question FROM register_users WHERE id = %s", (pid,))
            row = cursor.fetchone()
            if not row:
                continue

            db_id_key = f"db_{pid}"
            
            ai_suggestion_raw = row.get("ai_suggestion_question")
            ai_suggestion_json = safe_json_load(ai_suggestion_raw, {}) if ai_suggestion_raw else {}
            if "suggested_questions" in ai_suggestion_json:
                 ai_suggestion_json = ai_suggestion_json["suggested_questions"]

            # Fetch suggested questions per category
            talksight_q = ai_suggestion_json.get("talksight", [])
            dashboard_q = ai_suggestion_json.get("dashboard", [])

            # Predefined questions
            predefined_data = safe_json_load(row.get("predefined_questions"), {})

            db_info = {
                "pk_id": row["id"],
                "db_type": row["db_type"],
                "database_name": row["database_name"],
                "talksight": {
                    "predefined_questions": [{"question": q} for q in predefined_data.get("talksight", [])],
                    "suggested_questions": talksight_q
                },
                "dashboard": {
                    "predefined_questions": [{"question": q} for q in predefined_data.get("dashboard", [])],
                    "suggested_questions": dashboard_q
                }
            }
            results.append(db_info)

        cursor.close()
        conn.close()

        res = {
            "status": True,
            "user_id": user_id,
            "databases": results
        }
        if is_single_pk:
            res["pk_id"] = pk_ids[0]
        else:
            res["pk_ids"] = pk_ids
            
        return jsonify(res), 200

    except Exception as e:
        logger.exception(f"get_questions_by_database_controller error: {e}")
        return jsonify({"status": False, "error": str(e)}), 500

def regenerate_suggested_questions_controller(data):
    """
    Force regeneration of AI suggested questions for a database.
    Updates the 'ai_suggestion_question' column in register_users and returns the new questions.
    """
    pk_id = data.get("pk_id")
    pk_ids = data.get("pk_ids", [])
    
    # Standardize on a single pk_id for now (regeneration is usually for one DB at a time)
    if not pk_id and pk_ids:
        pk_id = pk_ids[0]
        
    if not pk_id:
        return jsonify({"status": False, "error": "Missing pk_id"}), 400

    try:
        logger.info(f"[REGENERATE] Starting regeneration for pk_id={pk_id}")
        
        # We generate 5 fresh questions for both talksight and dashboard
        limit = 5
        
        # These functions now fetch existing questions internally and instruct AI to avoid them.
        # They update the DB internally.
        generate_proactive_suggestions_one_db(pk_id, "talksight", limit=limit)
        generate_proactive_suggestions_one_db(pk_id, "dashboard", limit=limit)
        
        logger.info(f"[REGENERATE] Successfully regenerated questions for pk_id={pk_id}")

        # Delegate to get_questions_by_database_controller to ensure the response 
        # format is EXACTLY what the UI expects (wrapped in 'databases' list, etc.)
        return get_questions_by_database_controller(data)

    except Exception as e:

        logger.exception(f"[REGENERATE] Critical error for pk_id={pk_id}: {e}")
        return jsonify({"status": False, "error": sanitize_error_message(str(e))}), 500
