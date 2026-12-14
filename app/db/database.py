"""
Database connection and session management setup.
Provides the dependency injection `get_db` for FastAPI routes, and
`get_database_url()`, the single place the connection URL is built (alembic/env.py
uses it too, so the api and migrations can never disagree about which db to hit).
Does not contain any SQLAlchemy models — see models.py.
"""
from sqlalchemy import create_engine
from sqlalchemy.engine import URL, make_url
from sqlalchemy.orm import sessionmaker, declarative_base
import os
from dotenv import load_dotenv

load_dotenv()


def get_database_url() -> URL:
    """
    Build the db URL from DATABASE_URL, with two adjustments:

    - Bare `postgresql://` is pinned to the psycopg2 driver. SQLAlchemy 2.1+ maps
      it to psycopg 3 by default, which isn't installed (requirements.txt ships
      psycopg2-binary), so older .env files would otherwise crash on startup.
    - DATABASE_HOST / DATABASE_PORT, when set, replace the host/port. Docker sets
      these (docker-compose.yml) because inside the docker network the db is at
      `db:5432`, not `localhost`. Swapping just the host — instead of rebuilding
      the URL from POSTGRES_USER/PASSWORD — means docker uses exactly the
      credentials that already work for local dev.

    Raises RuntimeError if DATABASE_URL is missing, rather than an opaque
    SQLAlchemy error about a None URL.
    """
    raw_url = os.getenv("DATABASE_URL")
    if not raw_url:
        raise RuntimeError("DATABASE_URL is not set — copy .env.example to .env and fill it in")

    url = make_url(raw_url)
    if url.drivername == "postgresql":
        url = url.set(drivername="postgresql+psycopg2")

    host_override = os.getenv("DATABASE_HOST")
    if host_override:
        url = url.set(host=host_override, port=int(os.getenv("DATABASE_PORT", "5432")))
    return url


engine = create_engine(get_database_url())
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
