"""
Handles base HTTP communication with the TMDB API (httpx only — one HTTP
library for the whole backend). Provides clients with retry logic and thin
wrappers around the TMDB endpoints we use.
Does not handle database logic or ORM synchronization — see tmdb_sync.py.
"""
import os
from dotenv import load_dotenv
import httpx

load_dotenv()
TMDB_API_KEY = os.getenv("TMDB_API_KEY")
TMDB_BASE_URL = "https://api.themoviedb.org/3"

# NOTE: httpx transport retries cover connection failures only (not 429/5xx
# responses). Fine at personal scale; the bulk sync is sequential, which keeps
# it well under TMDB's rate limit anyway.
TRANSPORT_RETRIES = 5
BACKGROUND_TIMEOUT_SECONDS = 10.0
# Search is user-facing (typing in the search bar), so fail fast rather than hang:
# one retry instead of five, so an unreachable TMDB falls back to local results
# quickly instead of stalling every keystroke.
SEARCH_TIMEOUT_SECONDS = 5.0
SEARCH_TRANSPORT_RETRIES = 1


def get_async_client() -> httpx.AsyncClient:
    """
    Async client for background TMDB work (sync, add-to-library).
    Caller owns it and must `await client.aclose()` when done.
    """
    transport = httpx.AsyncHTTPTransport(retries=TRANSPORT_RETRIES)
    return httpx.AsyncClient(transport=transport, timeout=BACKGROUND_TIMEOUT_SECONDS)


def search_multi(query: str) -> list:
    """
    Searches TMDB movies + shows + people in one call (/search/multi) and returns
    the raw `results` list. Synchronous on purpose: it's called from a plain
    (non-async) route, which FastAPI runs in a threadpool, so it doesn't block
    the event loop.

    Raises httpx.HTTPError on network failure or non-2xx — the caller decides
    how to degrade (search falls back to local library results).
    """
    params = {"api_key": TMDB_API_KEY, "query": query, "language": "en-US", "page": 1}
    transport = httpx.HTTPTransport(retries=SEARCH_TRANSPORT_RETRIES)
    with httpx.Client(transport=transport, timeout=SEARCH_TIMEOUT_SECONDS) as client:
        response = client.get(f"{TMDB_BASE_URL}/search/multi", params=params)
        response.raise_for_status()
        return response.json().get("results", [])

async def fetch_genres_async(client: httpx.AsyncClient, media_type: str):
    url = f"{TMDB_BASE_URL}/genre/{media_type}/list"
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
    url = f"{TMDB_BASE_URL}/find/{external_id}"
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
    url = f"{TMDB_BASE_URL}/search/{media_type}"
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
