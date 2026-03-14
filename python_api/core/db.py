import os
import psycopg2
from decimal import Decimal
import datetime
from dotenv import load_dotenv
from bson import ObjectId


load_dotenv()
HOST = os.getenv("HOST")
DB_NAME = os.getenv("DB_NAME")
DB_USER = os.getenv("DB_USER")
DB_PASSWORD = os.getenv("DB_PASSWORD")

def get_cxo_dev_connection():
    return psycopg2.connect(
        host=HOST,
        user=DB_USER,
        password=DB_PASSWORD,
        database=DB_NAME
    )

def decimal_default(obj):
    if isinstance(obj, Decimal):
        return float(obj)
    elif isinstance(obj, (datetime.date, datetime.datetime)):
        return obj.isoformat()
    elif isinstance(obj, (bytes, bytearray, memoryview)):
        return "<binary data>"          
    elif isinstance(obj, ObjectId):  
        return str(obj)
    raise TypeError(f"Object of type {type(obj)} is not JSON serializable")


