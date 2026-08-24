import json
import os
import pandas as pd

def parse_movies_export():
    movies_path = os.path.join("export", "tvtime-movies-2026-07-13.json")
    if not os.path.exists(movies_path):
        print(f"File not found: {movies_path}")
        return []
        
    with open(movies_path, 'r', encoding='utf-8') as f:
        return json.load(f)

def parse_shows_export():
    shows_path = os.path.join("export", "tvtime-series-2026-07-13.json")
    if not os.path.exists(shows_path):
        print(f"File not found: {shows_path}")
        return []
        
    with open(shows_path, 'r', encoding='utf-8') as f:
        return json.load(f)

def parse_lists_export():
    lists_path = os.path.join("export", "tvtime-lists-2026-07-13.json")
    if not os.path.exists(lists_path):
        print(f"File not found: {lists_path}")
        return []
        
    with open(lists_path, 'r', encoding='utf-8') as f:
        return json.load(f)

def parse_ratings_csv():
    gdpr_dir = "gdpr"
    ep_ratings_path = os.path.join(gdpr_dir, "ratings-3-prod-episode_votes.csv")
    if os.path.exists(ep_ratings_path):
        return pd.read_csv(ep_ratings_path)
    return None
