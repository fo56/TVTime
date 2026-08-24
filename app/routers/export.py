import json
from datetime import datetime, date
from uuid import UUID
from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException
from fastapi.responses import Response
from sqlalchemy.orm import Session
from sqlalchemy import text
from app.db.database import get_db
from app.db import models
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

@router.post("/import")
async def import_data(
    file: UploadFile = File(...),
    reset_db: bool = Form(False),
    db: Session = Depends(get_db)
):
    """
    Imports a JSON backup file.
    If reset_db is true, it deletes all existing data before importing.
    """
    if not file.filename.endswith('.json'):
        raise HTTPException(status_code=400, detail="Only JSON files are supported.")
        
    try:
        content = await file.read()
        data = json.loads(content)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid JSON file: {e}")

    try:
        if reset_db:
            # Delete in reverse dependency order
            db.execute(text("TRUNCATE TABLE list_items, lists, episode_ratings, movie_ratings, episode_watch_log, movie_watch_log, episodes, seasons, shows, movies, show_genres, movie_genres, genres CASCADE;"))
            db.commit()

        # Insert/Merge in dependency order
        if "movies" in data:
            for item in data["movies"]:
                db.merge(models.Movie(**item))
        if "shows" in data:
            for item in data["shows"]:
                db.merge(models.Show(**item))
        if "seasons" in data:
            for item in data["seasons"]:
                db.merge(models.Season(**item))
        if "episodes" in data:
            for item in data["episodes"]:
                db.merge(models.Episode(**item))
        if "movie_watch_logs" in data:
            for item in data["movie_watch_logs"]:
                db.merge(models.MovieWatchLog(**item))
        if "episode_watch_logs" in data:
            for item in data["episode_watch_logs"]:
                db.merge(models.EpisodeWatchLog(**item))
        if "movie_ratings" in data:
            for item in data["movie_ratings"]:
                db.merge(models.MovieRating(**item))
        if "episode_ratings" in data:
            for item in data["episode_ratings"]:
                db.merge(models.EpisodeRating(**item))
        if "lists" in data:
            for item in data["lists"]:
                db.merge(models.List(**item))
        if "list_items" in data:
            for item in data["list_items"]:
                db.merge(models.ListItem(**item))

        db.commit()
        return {"status": "success", "message": "Import completed"}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Database import failed: {e}")
