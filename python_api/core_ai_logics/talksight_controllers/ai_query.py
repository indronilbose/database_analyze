from core_ai_logics.talksight_controllers.talksight_query_controller import ai_mongo, ai_mssql, ai_mysql, ai_postgres, execute_mongo, execute_mssql,execute_mysql,execute_postgres

def get_ai_generated_query(db_type, metadata, tables, question, credentials=None, user_id=None, chat_id=None,currency=None):
    db_type_lower = db_type.lower()
    if db_type_lower == "postgres":
        return ai_postgres(metadata, tables, question, credentials, user_id, chat_id,currency)
    elif db_type_lower == "mysql":
        return ai_mysql(metadata, tables, question, credentials, user_id, chat_id,currency)
    elif db_type_lower == "mariadb":
        return ai_mysql(metadata, tables, question, credentials, user_id, chat_id,currency)
    elif db_type_lower == "mssql":
        return ai_mssql(metadata, tables, question, credentials, user_id, chat_id,currency)
    elif db_type_lower == "mongodb":
        return ai_mongo(metadata, tables, question, credentials, user_id, chat_id,currency)
    else:
        return None
 
def execute_query(db_type, credentials, query):
    db_type_lower = db_type.lower()
    if db_type_lower == "postgres":
        return execute_postgres(credentials, query)
    elif db_type_lower == "mysql":
        return execute_mysql(credentials, query)
    elif db_type_lower == "mariadb":
        return execute_mysql(credentials, query)
    elif db_type_lower == "mssql":
        return execute_mssql(credentials, query)
    elif db_type_lower == "mongodb":
        return execute_mongo(credentials, query)
    else:
        return {"error": f"Unsupported db_type {db_type}"}
 