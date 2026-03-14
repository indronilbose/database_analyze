from core_ai_logics.MongoDB.mongo_talksight import MongoTalksightGenerator
from core_ai_logics.MsSQL.mssql_talk import MSSQLTalksightGenerator
from core_ai_logics.MySQL.mysql_talksight import MysqlTalksightGenerator
from core_ai_logics.PostgresSQL.postgres_talksight import PostgresTalksightGenerator
from asyncio.log import logger
import os
import json
import re
from difflib import SequenceMatcher
from core_ai_logics.MongoDB.mongo_talksight import ChartFormatter

def load_sample_questions():
    """
    Load predefined questions and queries from sample_questions.json
    Returns a dictionary mapping questions to their MongoDB aggregation pipelines
    """
    try:
        current_dir = os.path.dirname(os.path.abspath(__file__))
        # Update path to point to the new .json file
        sample_file_path = os.path.join(current_dir, '..', 'MongoDB', 'sample_questions.json')
        
        if not os.path.exists(sample_file_path):
            logger.warning(f"Sample questions file not found at: {sample_file_path}")
            return {}
        
        with open(sample_file_path, 'r', encoding='utf-8') as file:
            data = json.load(file)
        
        # Convert list of dicts to {question: query}
        questions_dict = {}
        for item in data:
            question = item.get("question", "").strip()
            query = item.get("query", [])
            if question and isinstance(query, list):
                questions_dict[question] = query
            else:
                logger.warning(f"Skipping invalid entry: missing question or query - {item}")
        
        loaded_count = len(questions_dict)
        logger.info(f"Loaded {loaded_count} predefined questions from JSON file")
        
        return questions_dict
        
    except json.JSONDecodeError as e:
        logger.error(f"JSON decode error in sample_questions.json: {e}")
        return {}


def find_matching_question(user_question, sample_questions):
    """
    Find the best matching predefined question for the user's question
    Returns the matching question and its query, or None if no good match found
    """
    if not sample_questions:
        return None
    
    user_question_lower = user_question.lower().strip()
    best_match = None
    best_score = 0.0
    
    for predefined_question in sample_questions.keys():
        predefined_lower = predefined_question.lower().strip()

        similarity = SequenceMatcher(None, user_question_lower, predefined_lower).ratio()
        if user_question_lower in predefined_lower or predefined_lower in user_question_lower:
            similarity = max(similarity, 0.9)

        user_words = set(user_question_lower.split())
        predefined_words = set(predefined_lower.split())
        word_overlap = len(user_words.intersection(predefined_words)) / max(len(user_words), len(predefined_words))
        combined_score = (similarity * 0.7) + (word_overlap * 0.3)
        
        if combined_score > best_score and combined_score > 0.8:  
            best_score = combined_score
            best_match = predefined_question
    
    if best_match:
        logger.info(f"Found matching predefined question: '{best_match}' (score: {best_score:.2f})")
        return best_match, sample_questions[best_match]
    
    return None

def ai_postgres(metadata, tables, question, credentials, user_id=None, chat_id=None,currency=None):
    """
    AI generates Postgres query using PostgresTalksightGenerator
    """
    try:
        connection_params = {
            'host': credentials["host"],
            'database': credentials["database_name"],
            'user': credentials["username"],
            'password': credentials["password"],
            'port': credentials.get("port", 5432)
        }
       
        postgres_generator = PostgresTalksightGenerator(connection_params)       
        table_name = tables[0] if tables else "default_table"
       
        if metadata:
            schema_info = postgres_generator.schema_from_metadata(table_name, metadata)
        else:
            return {
                "query": "",
                "error": "Please ask a relevant question or choose from the suggested questions."
            }
       
        result = postgres_generator.process_question(
            question=question,
            table_name=table_name,
            schema_info=schema_info,
            allowed_tables=tables,
            metadata=metadata,
            user_id=user_id,
            chat_id=chat_id,
            currency=currency
        )
       
        postgres_generator.close()  
        return result
       
    except Exception as e:
        return {
            "query": "",
            "error": f"Processing failed: {str(e)}"
        }


def ai_mysql(metadata, tables, question, credentials, user_id=None, chat_id=None,currency=None):
    """
    AI generates MySQL query using MysqlTalksightGenerator
    """
    try:
        if not tables or not isinstance(tables, list) or not tables[0]:
            logger.error("No valid table provided")
            return {
                "query": "",
                "error": "Please ask a relevant question or choose from the suggested questions."
            }

        mysql_generator = MysqlTalksightGenerator({
            "host": credentials["host"],
            "user": credentials["username"],
            "password": credentials["password"],
            "database": credentials["database_name"]
        })

        question_lower = question.lower()
        target_table = tables[0]  
        for table in tables:
            if table.lower() in question_lower or any(col.lower() in question_lower for col in metadata.get(table, [{}])[0].keys()):
                target_table = table
                break
        logger.info(f"Selected table for query: {target_table}")
        if metadata:
            schema_info = mysql_generator.schema_from_metadata(target_table, metadata)
        else:
            logger.error("Failed to analyze schema: No metadata provided")
            return {
                "query": "",
                "error": "Please ask a relevant question or choose from the suggested questions."
            }

        result = mysql_generator.process_question(
            question=question,
            table_name=target_table,
            schema_info=schema_info,
            allowed_tables=tables,
            metadata=metadata,
            user_id=user_id,
            chat_id=chat_id,
            currency=currency
        )

        mysql_generator.close_connection()
        return result

    except Exception as e:
        logger.error(f"Error in ai_mysql: {str(e)}")
        return {
            "query": "",
            "error": f"Processing failed: {str(e)}"
        }

def ai_mssql(metadata, tables, question, credentials, user_id=None, chat_id=None,currency=None):
    """
    AI generates MSSQL query using MSSQLTalksightGenerator
    """
    try:
        connection_params = {
            'host': credentials["host"],
            'database': credentials["database_name"],
            'username': credentials["username"],
            'password': credentials["password"],
            'port': credentials.get("port", 1433)
        }
        
        mssql_generator = MSSQLTalksightGenerator(connection_params)
        
        table_name = tables[0] if tables else "default_table"
        
        if metadata:
            schema_info = mssql_generator.schema_from_metadata(table_name, metadata)
        else:
            return {
                "query": "",
                "error": "Please ask a relevant question or choose from the suggested questions."
            }
        
        result = mssql_generator.process_question(
            question=question,
            table_name=table_name,
            schema_info=schema_info,
            allowed_tables=tables,
            metadata=metadata,
            user_id=user_id,
            chat_id=chat_id,
            currency=currency
        )
        
        mssql_generator.close()
        return result
        
    except Exception as e:
        return {
            "query": "",
            "error": f"Processing failed: {str(e)}"
        }

def ai_mongo(metadata, tables, question, credentials, user_id=None, chat_id=None,currency=None):
    """
    AI generates MongoDB query using MongoTalksightGenerator
    First checks if question matches predefined queries in sample_question.txt
    """
    try:
        sample_questions = load_sample_questions()
        if sample_questions:
            match_result = find_matching_question(question, sample_questions)
            if match_result:
                matching_question, predefined_query = match_result
                logger.info(f"Using predefined query for question: '{matching_question}'")
                mongo_generator = MongoTalksightGenerator(
                    mongo_url=credentials["mongo_url"],
                    database_name=credentials["database_name"]
                )
                
                collection_name = tables[0] if tables else "default_collection"
                
                try:
                    df = mongo_generator.run_pipeline(collection_name, predefined_query)
                    
                    if df.empty:
                        logger.warning(f"No data returned for predefined query: {predefined_query}")
                        mongo_generator.close()
                        return {
                            "query": predefined_query,
                            "error": "No data found for the given criteria"
                        }
                    
                    df.columns = [mongo_generator._format_column(c) for c in df.columns]

                    chart_payload = ChartFormatter.dataframe_to_chart_payload(df)
                    summary = mongo_generator.get_gemini_summary(question, df, user_id, chat_id)
                    
                    if summary:
                        if summary == "Server is busy, please try after some time":
                            mongo_generator.close()
                            return {"error": "Server is busy, please try after some time"}
                        chart_payload["summary"] = summary
                    
                    chart_payload["question"] = question
                    chart_payload["used_predefined_query"] = True
                    chart_payload["matching_question"] = matching_question
                    
                    mongo_generator.close()
                    logger.info(f"Successfully executed predefined query for: '{matching_question}'")
                    return chart_payload
                    
                except Exception as e:
                    logger.error(f"Error executing predefined query: {e}")
                    mongo_generator.close()

        logger.info("No predefined query found, using AI generation")
        mongo_generator = MongoTalksightGenerator(
            mongo_url=credentials["mongo_url"],
            database_name=credentials["database_name"]
        )
       
        collection_name = tables[0] if tables else "default_collection"
       
        if metadata:
            schema_info = mongo_generator.schema_from_metadata(collection_name, metadata)
        else:
            return {
                "query": [],
                "error": "Please ask a relevant question or choose from the suggested questions."
            }
       
        result = mongo_generator.process_question(
            question=question,
            collection_name=collection_name,
            schema_info=schema_info,
            allowed_collections=tables,
            metadata=metadata,
            user_id=user_id,
            chat_id=chat_id,
            currency=currency
        )
       
        mongo_generator.close()
        return result
       
    except Exception as e:
        error_str = str(e)
        if "Server is busy" in error_str or "server is busy" in error_str.lower():
            return {
                "query": [],
                "error": "Server is busy, please try after some time"
            }
        return {
            "query": [],
            "error": f"Processing failed: {error_str}"
        }

def execute_postgres(credentials, query_result=None):
    """
    Execute PostgreSQL query - query_result is already the processed result from ai_postgres
    """
    try:
        if query_result and isinstance(query_result, dict):
            if "chart_type" in query_result:
                return query_result
            elif "query" in query_result:
                if "error" in query_result:
                    return {
                        "query": query_result.get("query", ""),
                        "error": query_result.get("error", "PostgreSQL execution failed")
                    }
                else:
                    return query_result
            elif query_result.get("status") == True:
                return query_result
            else:
                return {
                    "query": "",
                    "error": query_result.get("error", "PostgreSQL execution failed")
                }
        else:
            return {
                "query": "",
                "error": "Invalid PostgreSQL query result"
            }
    except Exception as e:
        return {
            "query": "",
            "error": str(e)
        }

def execute_mysql(credentials, query_result=None):
    try:
        if query_result and isinstance(query_result, dict):
            if "chart_type" in query_result:
                return query_result
            elif "query" in query_result:
                if "error" in query_result:
                    return {
                        "query": query_result.get("query", ""),
                        "error": query_result.get("error", "MySQL execution failed")
                    }
                else:
                    return query_result
            elif query_result.get("status") == True:
                return query_result
            else:
                return {
                    "query": "",
                    "error": query_result.get("error", "MySQL execution failed")
                }
        else:
            return {
                "query": "",
                "error": "Invalid MySQL query result"
            }
    except Exception as e:
        logger.error(f"Error in execute_mysql: {str(e)}")
        return {
            "query": "",
            "error": str(e)
        }

def execute_mssql(credentials, query_result=None):
    """
    Execute MSSQL query - query_result is already the processed result from ai_mssql
    """
    try:
        if query_result and isinstance(query_result, dict):
            if "chart_type" in query_result:
                return query_result
            elif "query" in query_result:
                if "error" in query_result:
                    return {
                        "query": query_result.get("query", ""),
                        "error": query_result.get("error", "MSSQL execution failed")
                    }
                else:
                    return query_result
            elif query_result.get("status") == True:
                return query_result
            else:
                return {
                    "query": "",
                    "error": query_result.get("error", "MSSQL execution failed")
                }
        else:
            return {
                "query": "",
                "error": "Invalid MSSQL query result"
            }
    except Exception as e:
        return {
            "query": "",
            "error": str(e)
        }

def execute_mongo(credentials, query_result=None):
    """
    Execute MongoDB query - query_result is already the processed result from ai_mongo
    """
    try:
        if query_result and isinstance(query_result, dict):
            if "chart_type" in query_result:
                return query_result
            elif "query" in query_result:
                if "error" in query_result:
                    return {
                        "query": query_result.get("query", []),
                        "error": query_result.get("error", "MongoDB execution failed")
                    }
                else:
                    return query_result
            elif query_result.get("status") == True:
                return query_result
            else:
                return {
                    "query": [],
                    "error": query_result.get("error", "MongoDB execution failed")
                }
        else:
            return {
                "query": [],
                "error": "Invalid MongoDB query result"
            }
    except Exception as e:
        return {
            "query": [],
            "error": str(e)
        }
 