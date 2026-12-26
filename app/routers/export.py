"""
Handles data ingestion (import) and extraction (export) of the user's library.
Includes support for legacy TVTime GDPR zip archives and native JSON backups;
the backup format and "Replace library" safeguards live in services/backup_service.py.
Does not handle TMDB metadata syncing — see services/tmdb_sync.py.
"""

import json
import traceback
from datetime import datetime
from fastapi import APIRouter, BackgroundTasks, Depends, UploadFile, File, Form, HTTPException
from fastapi.responses import Response
from sqlalchemy.orm import Session
from sqlalchemy import text
from app.db.database import get_db
from app.services import backup_service
from app.services.library_service import background_sync_all, get_sync_status

router = APIRouter(tags=["export"])

# Exports the library (titles, history, ratings, reviews, genres, lists) as one JSON file
@router.get("/export")
def export_data(db: Session = Depends(get_db)):
    """
    Downloads the library as one JSON file (see backup_service.export_library
    for what's in it; TMDB details like posters are left out and come back on
    the sync after an import).
    """
    json_str = json.dumps(backup_service.export_library(db))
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

    if reset_db and get_sync_status()["running"]:
        # The sync holds the tables open between TMDB calls, so the truncate
        # would wait for the whole sync to finish with the request hanging
        raise HTTPException(status_code=409, detail="A library sync is running. Wait for it to finish, then replace the library.")

    try:
        content = await file.read()
        data = None if file.filename.endswith('.zip') else json.loads(content)

        snapshot = None
        if reset_db:
            # Keep reviews and genres to put back on the same titles: older
            # backups and TV Time exports don't carry them. The truncate is
            # not committed on its own, so a failed import rolls it back too.
            snapshot = backup_service.snapshot_extras(db)
            db.execute(text(backup_service.REPLACE_TRUNCATE_SQL))

        if data is None:
            handle_tvtime_zip_import(db, content)
            message = "ZIP Import completed"
        elif isinstance(data, list):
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
            message = "Legacy JSON Import completed"
        else:
            backup_service.restore_native_backup(db, data)
            message = "Import completed"

        kept = backup_service.restore_extras(db, snapshot, data) if snapshot else None
        backup_service.reset_sequences(db)
        print("Committing all data to the database (this may take a moment)...")
        db.commit()
        background_tasks.add_task(background_sync_all)
        result = {"status": "success", "message": message, "sync_started": True}
        if kept is not None:
            result["kept"] = kept
        return result
    except HTTPException:
        # Our own 400s (wrong file type) must reach the user as they are, not as a 500
        db.rollback()
        raise
    except Exception as e:
        db.rollback()
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Database import failed: {e}")
