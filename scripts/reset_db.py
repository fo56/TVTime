"""
Utility script to quickly wipe the entire public schema in Postgres.
Does NOT handle table creation — rely on Alembic migrations (`alembic upgrade head`) to rebuild the schema after running this.
"""
from app.db.database import engine
from sqlalchemy import text

with engine.connect() as conn:
    # Drop and recreate the public schema to ensure a clean slate,
    # rather than dropping tables individually which can fail on foreign key constraints.
    conn.execute(text("DROP SCHEMA public CASCADE;"))
    conn.execute(text("CREATE SCHEMA public;"))
    conn.commit()

print("Database wiped successfully.")
