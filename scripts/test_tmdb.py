"""
Scratch script to manually verify that the TMDB API integration is working.
Does not handle application logic or error checking.
"""
import os
import requests
from dotenv import load_dotenv

load_dotenv()
api_key = os.getenv("TMDB_API_KEY")

# Make a test request to TMDB's /find endpoint using a known IMDB ID (tt0163025)
# This confirms our API key is active and external lookups are functioning.
res = requests.get(f"https://api.themoviedb.org/3/find/tt0163025?api_key={api_key}&external_source=imdb_id")
print(res.json())
