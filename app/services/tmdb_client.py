"""
Handles base HTTP communication with the TMDB API.
Provides a resilient session with retry logic.
Does not handle database logic or ORM synchronization — see tmdb_sync.py.
"""
import os
import requests
from dotenv import load_dotenv
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry
import httpx
import asyncio

load_dotenv()
TMDB_API_KEY = os.getenv("TMDB_API_KEY")

def get_session():
    """
    Returns a configured requests.Session with an HTTPAdapter that automatically
    retries on 429 Too Many Requests and 500-level server errors.
    """
    session = requests.Session()
    retry = Retry(
        total=5,
        backoff_factor=1,
        status_forcelist=[429, 500, 502, 503, 504],
    )
    adapter = HTTPAdapter(max_retries=retry)
    session.mount("https://", adapter)
    return session

def fetch_genres(session, media_type):
    """
    Fetches the static list of genres from TMDB (movie or tv).
    Returns a mapping of genre_id to genre_name.
    """
    url = f"https://api.themoviedb.org/3/genre/{media_type}/list"
    params = {"api_key": TMDB_API_KEY, "language": "en-US"}
    try:
        response = session.get(url, params=params, timeout=10)
        response.raise_for_status()
        data = response.json()
        return {genre["id"]: genre["name"] for genre in data.get("genres", [])}
    except Exception as e:
        print(f"Error fetching genres: {e}")
        return {}

def find_tmdb_id(session, external_id, source):
    """
    Looks up a TMDB entity using an external ID (e.g. imdb_id, tvdb_id).
    Returns the raw JSON response containing potential matches across media types,
    or None if the lookup fails.
    """
    if not external_id: return None
    url = f"https://api.themoviedb.org/3/find/{external_id}"
    params = {"api_key": TMDB_API_KEY, "external_source": source}
    try:
        response = session.get(url, params=params, timeout=10)
        response.raise_for_status()
        return response.json()
    except:
        return None

def get_async_client():
    transport = httpx.AsyncHTTPTransport(retries=5)
    return httpx.AsyncClient(transport=transport, timeout=10.0)

async def fetch_genres_async(client: httpx.AsyncClient, media_type: str):
    url = f"https://api.themoviedb.org/3/genre/{media_type}/list"
    params = {"api_key": TMDB_API_KEY, "language": "en-US"}
    try:
        response = await client.get(url, params=params)
        response.raise_for_status()
        data = response.json()
        return {genre["id"]: genre["name"] for genre in data.get("genres", [])}
    except Exception as e:
        print(f"Error fetching genres async: {repr(e)}")
        return {}

async def find_tmdb_id_async(client: httpx.AsyncClient, external_id: str, source: str):
    if not external_id: return None
    url = f"https://api.themoviedb.org/3/find/{external_id}"
    params = {"api_key": TMDB_API_KEY, "external_source": source}
    try:
        response = await client.get(url, params=params)
        response.raise_for_status()
        return response.json()
    except:
        return None

async def search_by_title_async(client: httpx.AsyncClient, title: str, media_type: str, year: int = None):
    """
    Falls back to searching TMDB by title if no external IDs are available.
    Returns the first (most relevant) result.
    """
    if not title: return None
    url = f"https://api.themoviedb.org/3/search/{media_type}"
    params = {"api_key": TMDB_API_KEY, "query": title, "page": 1}
    
    if year:
        if media_type == "movie":
            params["year"] = year
        else:
            params["first_air_date_year"] = year
            
    try:
        response = await client.get(url, params=params)
        response.raise_for_status()
        data = response.json()
        results = data.get("results", [])
        if results:
            return results[0]
        return None
    except Exception as e:
        print(f"Error searching by title '{title}': {e}")
        return None
