"""
Handles the monolithic import of user library data from TVTime GDPR/JSON exports into the local 16-table schema.
Does not handle schema migrations or database resets — see alembic and reset_db.py.
"""
from app.db.database import SessionLocal
from scripts.csv_parser import (
    parse_movies_export, parse_shows_export, parse_lists_export, parse_ratings_csv
)
from scripts.db_writer import (
    write_movies, write_shows, write_lists, write_ratings
)

def import_movies(db):
    print("Importing Movies...")
    movies_data = parse_movies_export()
    if movies_data:
        write_movies(db, movies_data)
        print("Movies imported.")

def import_shows(db):
    print("Importing Shows...")
    shows_data = parse_shows_export()
    if shows_data:
        write_shows(db, shows_data)
        print("Shows imported.")

def import_lists(db):
    print("Importing Lists...")
    lists_data = parse_lists_export()
    if lists_data:
        write_lists(db, lists_data)
        print("Lists imported.")

def import_ratings(db):
    print("Importing Ratings from GDPR CSVs...")
    ratings_df = parse_ratings_csv()
    if ratings_df is not None:
        write_ratings(db, ratings_df)
        print("Ratings imported.")

def main():
    """
    Main orchestrator for wiping and ingesting the full TVTime dataset.
    Dependencies: export/*.json and gdpr/*.csv files must exist in the root dir.
    """
    print("Starting Data Import into 16-Table Schema...")
    db = SessionLocal()
    
    try:
        import_movies(db)
        import_shows(db)
        import_lists(db)
        import_ratings(db)
        print("Data Import Completed Successfully.")
    except Exception as e:
        print(f"Error during import: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    main()
