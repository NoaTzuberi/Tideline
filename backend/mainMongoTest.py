from pymongo import MongoClient
import os
from pathlib import Path
from dotenv import load_dotenv
import certifi

load_dotenv(Path(__file__).resolve().parent / ".env", override=True)

MONGO_URI = os.getenv("MONGO_URI")

print("ENV FILE LOADED")

print("MONGO_URI loaded:", bool(MONGO_URI))

if not MONGO_URI:
    print("Error: MONGO_URI not found in .env file.")
    exit()

try:
    client = MongoClient(MONGO_URI, tls=True, tlsCAFile=certifi.where()) 
    print("Databases:", client.list_database_names())
except Exception as e:
    print(f"An error occurred: {e}")
finally:
    if 'client' in locals() and client:
        client.close()
