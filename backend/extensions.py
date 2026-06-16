from pymongo import MongoClient
from dotenv import load_dotenv
import os
from pathlib import Path
import certifi

load_dotenv(Path(__file__).resolve().parent / ".env", override=True)

MONGO_URI = os.getenv("MONGO_URI")
if not MONGO_URI:
    raise Exception("❌ MONGO_URI not loaded. Check your .env file")

client = MongoClient(MONGO_URI, tls=True, tlsCAFile=certifi.where()) 
db = client.Tideline
        
