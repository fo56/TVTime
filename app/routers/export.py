"""
Handles data ingestion (import) and extraction (export) of the user's library.
Includes support for legacy TVTime GDPR zip archives and native JSON backups.
Does not handle TMDB metadata syncing — see services/tmdb_sync.py.
"""

import json
import traceback
from datetime import datetime, date
from uuid import UUID
from fastapi import APIRouter, BackgroundTasks, Depends, UploadFile, File, Form, HTTPException
from fastapi.responses import Response
from sqlalchemy.orm import Session
from sqlalchemy import text
from app.db.database import get_db
from app.db import models
from app.services.library_service import background_sync_all
from decimal import Decimal

router = APIRouter(tags=["export"])

def serialize_row(row):
    d = {**row.__dict__}
    d.pop('_sa_instance_state', None)
    
    # Exclude metadata that can be fetched from TMDB
    tmdb_metadata_fields = [
        'overview', 'poster_path', 'year', 'language', 'country',
        'air_date', 'is_special', 'is_specials', 'runtime', 'genres'
    ]
    for field in tmdb_metadata_fields:
        d.pop(field, None)
        
    for k, v in d.items():
        if isinstance(v, (datetime, date)):
            d[k] = v.isoformat()
        elif isinstance(v, UUID):
            d[k] = str(v)
        elif isinstance(v, Decimal):
            d[k] = float(v)
    return d

# Exports the entire library (shows, movies, history, lists) into a single JSON file
@router.get("/export")
def export_data(db: Session = Depends(get_db)):
    """
    Exports the entire library into a single, clean JSON file.
    Includes Shows, Seasons, Episodes, Movies, Watch Logs, Ratings, and Lists.
    """
    export_obj = {
        "exported_at": datetime.utcnow().isoformat(),
        "movies": [serialize_row(r) for r in db.query(models.Movie).all()],
        "shows": [serialize_row(r) for r in db.query(models.Show).all()],
        "seasons": [serialize_row(r) for r in db.query(models.Season).all()],
        "episodes": [serialize_row(r) for r in db.query(models.Episode).all()],
        "movie_watch_logs": [serialize_row(r) for r in db.query(models.MovieWatchLog).all()],
        "episode_watch_logs": [serialize_row(r) for r in db.query(models.EpisodeWatchLog).all()],
        "movie_ratings": [serialize_row(r) for r in db.query(models.MovieRating).all()],
        "episode_ratings": [serialize_row(r) for r in db.query(models.EpisodeRating).all()],
        "lists": [serialize_row(r) for r in db.query(models.List).all()],
        "list_items": [serialize_row(r) for r in db.query(models.ListItem).all()]
    }

    json_str = json.dumps(export_obj)
    
    return Response(
        content=json_str,
        media_type="application/json",
        headers={
            "Content-Disposition": f"attachment; filename=tvtime-backup-{datetime.now().strftime('%Y-%m-%d')}.json"
        }
    )

# Accepts a JSON backup or GDPR ZIP file and ingests it into the database
@router.post("/import")
async def import_data(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    reset_db: bool = Form(False),
    db: Session = Depends(get_db)
):
    """
    Imports a JSON backup file or a ZIP file containing JSONs/CSVs.
    If reset_db is true, it deletes all existing data before importing.
    A successful import queues a full TMDB sync (exports carry no posters,
    overviews or runtimes), so the library fills in without a manual sync.
    """
    from app.services.import_service import handle_tvtime_zip_import, import_movies, import_shows, import_lists

    if not (file.filename.endswith('.json') or file.filename.endswith('.zip')):
        raise HTTPException(status_code=400, detail="Only JSON or ZIP files are supported.")

    try:
        if reset_db:
            # Delete in reverse dependency order
            db.execute(text("TRUNCATE TABLE list_items, lists, episode_ratings, movie_ratings, episode_watch_log, movie_watch_log, episodes, seasons, shows, movies, show_genres, movie_genres, genres CASCADE;"))
            db.commit()

        content = await file.read()
        
        if file.filename.endswith('.zip'):
            handle_tvtime_zip_import(db, content)
            background_tasks.add_task(background_sync_all)
            return {"status": "success", "message": "ZIP Import completed", "sync_started": True}

        # Otherwise it's a JSON file
        data = json.loads(content)

        # Detect format
        if isinstance(data, list):
            # It's a legacy TVTime JSON file (movies, series, or lists)
            filename_lower = file.filename.lower()
            if 'movies' in filename_lower:
                import_movies(db, data)
            elif 'series' in filename_lower:
                import_shows(db, data)
            elif 'lists' in filename_lower:
                import_lists(db, data)
            else:
                raise HTTPException(status_code=400, detail="Could not determine the type of TVTime JSON from filename. Name should include 'movies', 'series', or 'lists'.")
            background_tasks.add_task(background_sync_all)
            return {"status": "success", "message": "Legacy JSON Import completed", "sync_started": True}

        # Standard custom JSON format
        if "movies" in data:
            print(f"Importing {len(data['movies'])} movies...")
            for item in data["movies"]:
                db.merge(models.Movie(**item))
        if "shows" in data:
            print(f"Importing {len(data['shows'])} shows...")
            for item in data["shows"]:
                if item.get("status") == "watch_later":
                    item["status"] = "not_started_yet"
                db.merge(models.Show(**item))
        if "seasons" in data:
            print(f"Importing {len(data['seasons'])} seasons...")
            for item in data["seasons"]:
                db.merge(models.Season(**item))
        if "episodes" in data:
            print(f"Importing {len(data['episodes'])} episodes...")
            for item in data["episodes"]:
                db.merge(models.Episode(**item))
        if "movie_watch_logs" in data:
            print(f"Importing {len(data['movie_watch_logs'])} movie watch logs...")
            for item in data["movie_watch_logs"]:
                db.merge(models.MovieWatchLog(**item))
        if "episode_watch_logs" in data:
            print(f"Importing {len(data['episode_watch_logs'])} episode watch logs...")
            for item in data["episode_watch_logs"]:
                db.merge(models.EpisodeWatchLog(**item))
        if "movie_ratings" in data:
            print(f"Importing {len(data['movie_ratings'])} movie ratings...")
            for item in data["movie_ratings"]:
                rv = item.get("rating_value")
                if rv is not None:
                    try:
                        rv = float(rv)
                        if 5 < rv <= 10: rv = rv / 2.0
                        elif rv < 0 or rv > 5: continue
                        item["rating_value"] = rv
                    except: continue
                db.merge(models.MovieRating(**item))
        if "episode_ratings" in data:
            print(f"Importing {len(data['episode_ratings'])} episode ratings...")
            for item in data["episode_ratings"]:
                rv = item.get("rating_value")
                if rv is not None:
                    try:
                        rv = float(rv)
                        if 5 < rv <= 10: rv = rv / 2.0
                        elif rv < 0 or rv > 5: continue
                        item["rating_value"] = rv
                    except: continue
                db.merge(models.EpisodeRating(**item))
        if "lists" in data:
            print(f"Importing {len(data['lists'])} lists...")
            for item in data["lists"]:
                db.merge(models.List(**item))
        if "list_items" in data:
            print(f"Importing {len(data['list_items'])} list items...")
            for item in data["list_items"]:
                db.merge(models.ListItem(**item))

        print("Committing all data to the database (this may take a moment)...")
        db.commit()
        background_tasks.add_task(background_sync_all)
        return {"status": "success", "message": "Import completed", "sync_started": True}
    except HTTPException:
        # Our own 400s (wrong file type) must reach the user as they are, not as a 500
        db.rollback()
        raise
    except Exception as e:
        db.rollback()
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Database import failed: {e}")
