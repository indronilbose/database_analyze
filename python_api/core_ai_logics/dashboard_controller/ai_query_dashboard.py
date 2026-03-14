from core_ai_logics.dashboard_controller.dashboard_query_controller import ai_mongo_dashboard, ai_mssql_dashboard, ai_mysql_dashboard, ai_postgres_dashboard, execute_mongo_dashboard, execute_mssql_dashboard, execute_mysql_dashboard, execute_postgres_dashboard 


def get_ai_generated_query_dashboard(db_type, metadata, tables, question, credentials, pk_id, chat_id,currency=None):
    db_type_lower = db_type.lower()
    if db_type_lower == "postgres":
        return ai_postgres_dashboard(metadata, tables, question, credentials, pk_id, chat_id,currency)
    elif db_type_lower == "mysql":
        return ai_mysql_dashboard(metadata, tables, question, credentials, pk_id, chat_id,currency)
    elif db_type_lower == "mariadb":
        return ai_mysql_dashboard(metadata, tables, question, credentials, pk_id, chat_id,currency)
    elif db_type_lower == "mssql":
        return ai_mssql_dashboard(metadata, tables, question, credentials, pk_id, chat_id,currency)
    elif db_type_lower == "mongodb":
        return ai_mongo_dashboard(metadata, tables, question, credentials, pk_id, chat_id,currency)
    else:
        return None
 
def execute_query_dashboard(db_type, credentials, query):
    db_type_lower = db_type.lower()
    if db_type_lower == "postgres":
        return execute_postgres_dashboard(credentials, query)
    elif db_type_lower == "mysql":
        return execute_mysql_dashboard(credentials, query)
    elif db_type_lower == "mariadb":
        return execute_mysql_dashboard(credentials, query)
    elif db_type_lower == "mssql":
        return execute_mssql_dashboard(credentials, query)
    elif db_type_lower == "mongodb":
        return execute_mongo_dashboard(credentials, query)
    else:
        return {"error": f"Unsupported db_type {db_type}"}

