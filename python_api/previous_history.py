from flask import Flask
from pymongo import MongoClient
import json
import datetime
from dotenv import load_dotenv
import os

app = Flask(__name__)

load_dotenv()  

MONGO_URL = os.getenv("MONGO_URL")
MONGO_DATABASE = os.getenv("MONGO_DATABASE")

print(f"Using MongoDB URL: {MONGO_URL}")
print(f"Using MongoDB Database: {MONGO_DATABASE}")

mongo_client = MongoClient(MONGO_URL)
mongo_db = mongo_client[MONGO_DATABASE]

sessions_collection = mongo_db["chat_sessions"]
messages_collection = mongo_db["chat_messages"]

def get_previous_chat_history(user_id, chat_id):
    """
    Fetch chat history for a given user_id and chat_id.
    Returns Python dict (not Flask Response).
    """
    try:
        session = sessions_collection.find_one(
            {"user_id": user_id, "chat_id": chat_id},
            {"_id": 0, "org_id": 1, "chat_type": 1, "chat_id": 1, "user_id": 1}
        )

        if not session:
            return {
                "history": "No chat session found for this user, this is 1st step"
            }

        messages = list(messages_collection.find(
            {"chat_id": chat_id},
            {"_id": 0}
        ).sort("timestamp", 1))

        return {
            "status": True,
            "chat_history": messages
        }

    except Exception as e:
        return {"status": False}


def json_default(obj):
    if isinstance(obj, (datetime.datetime, datetime.date)):
        return obj.isoformat()
    raise TypeError(f"Type {obj.__class__.__name__} not serializable")


