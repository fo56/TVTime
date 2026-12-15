"""
SQLAlchemy ORM models defining the 16-table normalized schema.
Does not handle data validation for API payloads — see schemas.py.
All cross-table relationships and constraints are defined here.
"""
from sqlalchemy import Column, Integer, BigInteger, String, Boolean, DateTime, Date, ForeignKey, Numeric, Text, CheckConstraint, UniqueConstraint, Index
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from .database import Base
from datetime import datetime, timezone
import sqlalchemy as sa
from sqlalchemy.sql import func

# association tables for genres
show_genres = sa.Table(
    "show_genres",
    Base.metadata,
    Column("show_id", BigInteger, ForeignKey("shows.id", ondelete="CASCADE"), primary_key=True),
    Column("genre_id", Integer, ForeignKey("genres.id", ondelete="CASCADE"), primary_key=True),
)

movie_genres = sa.Table(
    "movie_genres",
    Base.metadata,
    Column("movie_id", BigInteger, ForeignKey("movies.id", ondelete="CASCADE"), primary_key=True),
    Column("genre_id", Integer, ForeignKey("genres.id", ondelete="CASCADE"), primary_key=True),
)

class Genre(Base):
    __tablename__ = "genres"
    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(Text, unique=True, nullable=False)

class Show(Base):
    __tablename__ = "shows"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    uuid = Column(UUID(as_uuid=True), unique=True, nullable=False)
    tv_time_show_id = Column(BigInteger, unique=True, nullable=True)
    tvdb_id = Column(BigInteger, unique=True, nullable=True)
    imdb_id = Column(Text, unique=True, nullable=True)
    tmdb_id = Column(BigInteger, unique=True, nullable=True)
    
    title = Column(Text, nullable=False)
    overview = Column(Text, nullable=True)
    poster_path = Column(Text, nullable=True)
    year = Column(sa.SmallInteger, nullable=True)
    status = Column(
        Text, 
        CheckConstraint("status IN ('up_to_date', 'continuing', 'stopped', 'not_started_yet')", name="chk_show_status"),
        nullable=False, 
        default='not_started_yet'
    )
    is_favorite = Column(Boolean, nullable=False, default=False)
    is_followed = Column(Boolean, nullable=False, default=True)
    is_removed = Column(Boolean, nullable=False, default=False)
    removed_at = Column(DateTime(timezone=True), nullable=True)
    followed_at = Column(DateTime(timezone=True), nullable=True)
    language = Column(Text, nullable=True)
    country = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=lambda: datetime.now(timezone.utc))

    genres = relationship("Genre", secondary=show_genres, backref="shows")
    seasons = relationship("Season", back_populates="show", cascade="all, delete-orphan")
    reactions = relationship("ShowReaction", back_populates="show", cascade="all, delete-orphan")
    
    __table_args__ = (
        Index('ix_shows_active_id', 'id', postgresql_where=sa.text('is_removed = false')),
    )

class Season(Base):
    __tablename__ = "seasons"
    id = Column(BigInteger, primary_key=True, autoincrement=True)
    show_id = Column(BigInteger, ForeignKey("shows.id", ondelete="CASCADE"), nullable=False, index=True)
    season_number = Column(sa.SmallInteger, nullable=False)
    is_specials = Column(Boolean, nullable=False, default=False)
    name = Column(Text, nullable=True)
    overview = Column(Text, nullable=True)
    poster_path = Column(Text, nullable=True)

    __table_args__ = (
        UniqueConstraint('show_id', 'season_number', name='uq_show_season'),
    )

    show = relationship("Show", back_populates="seasons")
    episodes = relationship("Episode", back_populates="season", cascade="all, delete-orphan")

class Episode(Base):
    __tablename__ = "episodes"
    id = Column(BigInteger, primary_key=True, autoincrement=True)
    season_id = Column(BigInteger, ForeignKey("seasons.id", ondelete="CASCADE"), nullable=False, index=True)
    tvdb_id = Column(BigInteger, unique=True, nullable=True)
    tmdb_id = Column(BigInteger, unique=True, nullable=True)
    episode_number = Column(sa.SmallInteger, nullable=False)
    name = Column(Text, nullable=True)
    air_date = Column(Date, nullable=True)
    is_special = Column(Boolean, nullable=False, default=False)
    runtime = Column(Integer, nullable=True) # minutes, as TMDB reports it (stats and recaps sum it as minutes)
    
    # Derived / Cached fields
    # Note: is_watched, last_watched_at, and watched_count are caches to speed up reads.
    # The true source of truth is the EpisodeWatchLog table. 
    # Do not mutate these directly without also updating the watch log.
    is_watched = Column(Boolean, nullable=False, default=False)
    last_watched_at = Column(DateTime(timezone=True), nullable=True)
    watched_count = Column(Integer, nullable=False, default=0)

    __table_args__ = (
        UniqueConstraint('season_id', 'episode_number', name='uq_season_episode'),
    )

    season = relationship("Season", back_populates="episodes")
    watch_logs = relationship("EpisodeWatchLog", back_populates="episode", cascade="all, delete-orphan")
    ratings = relationship("EpisodeRating", back_populates="episode", cascade="all, delete-orphan")

class Movie(Base):
    __tablename__ = "movies"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    uuid = Column(UUID(as_uuid=True), unique=True, nullable=False)
    tv_time_movie_id = Column(BigInteger, unique=True, nullable=True)
    tvdb_id = Column(BigInteger, unique=True, nullable=True)
    imdb_id = Column(Text, unique=True, nullable=True)
    tmdb_id = Column(BigInteger, unique=True, nullable=True)
    title = Column(Text, nullable=False)
    year = Column(sa.SmallInteger, nullable=True)
    overview = Column(Text, nullable=True)
    poster_path = Column(Text, nullable=True)
    is_favorite = Column(Boolean, nullable=False, default=False)
    is_followed = Column(Boolean, nullable=False, default=True)
    is_removed = Column(Boolean, nullable=False, default=False)
    removed_at = Column(DateTime(timezone=True), nullable=True)
    
    # Derived / Cached fields
    # Note: is_watched, last_watched_at, and watched_count are caches to speed up reads.
    # The true source of truth is the MovieWatchLog table. 
    # Do not mutate these directly without also updating the watch log.
    is_watched = Column(Boolean, nullable=False, default=False)
    last_watched_at = Column(DateTime(timezone=True), nullable=True)
    watched_count = Column(Integer, nullable=False, default=0)
    
    runtime = Column(Integer, nullable=True)
    language = Column(Text, nullable=True)
    country = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=lambda: datetime.now(timezone.utc))

    genres = relationship("Genre", secondary=movie_genres, backref="movies")
    watch_logs = relationship("MovieWatchLog", back_populates="movie", cascade="all, delete-orphan")
    ratings = relationship("MovieRating", back_populates="movie", cascade="all, delete-orphan")
    reactions = relationship("MovieReaction", back_populates="movie", cascade="all, delete-orphan")
    
    __table_args__ = (
        Index('ix_movies_active_id', 'id', postgresql_where=sa.text('is_removed = false')),
    )

class EpisodeWatchLog(Base):
    __tablename__ = "episode_watch_log"
    id = Column(BigInteger, primary_key=True, autoincrement=True)
    episode_id = Column(BigInteger, ForeignKey("episodes.id", ondelete="CASCADE"), nullable=False, index=True)
    watched_at = Column(DateTime(timezone=True), nullable=False, index=True)
    is_rewatch = Column(Boolean, nullable=False, default=False)
    is_backfilled = Column(Boolean, nullable=False, default=False)
    source = Column(
        Text, 
        CheckConstraint("source IN ('json_export', 'gdpr_csv', 'manual', 'app')", name="chk_ep_watch_source"), 
        nullable=False
    )
    raw_key = Column(Text, unique=True, nullable=True)

    episode = relationship("Episode", back_populates="watch_logs")
    
    __table_args__ = (
        Index('ix_episode_watch_log_episode_watched_at', 'episode_id', 'watched_at'),
    )

class MovieWatchLog(Base):
    __tablename__ = "movie_watch_log"
    id = Column(BigInteger, primary_key=True, autoincrement=True)
    movie_id = Column(BigInteger, ForeignKey("movies.id", ondelete="CASCADE"), nullable=False, index=True)
    watched_at = Column(DateTime(timezone=True), nullable=False, index=True)
    is_rewatch = Column(Boolean, nullable=False, default=False)
    is_backfilled = Column(Boolean, nullable=False, default=False)
    source = Column(
        Text, 
        CheckConstraint("source IN ('json_export', 'gdpr_csv', 'manual', 'app')", name="chk_movie_watch_source"), 
        nullable=False
    )
    raw_key = Column(Text, unique=True, nullable=True)

    movie = relationship("Movie", back_populates="watch_logs")

    __table_args__ = (
        Index('ix_movie_watch_log_movie_watched_at', 'movie_id', 'watched_at'),
    )

class EpisodeRating(Base):
    __tablename__ = "episode_ratings"
    id = Column(BigInteger, primary_key=True, autoincrement=True)
    episode_id = Column(BigInteger, ForeignKey("episodes.id", ondelete="CASCADE"), nullable=False, index=True)
    rating_value = Column(Numeric(3,1), nullable=False)
    voted_at = Column(DateTime(timezone=True), nullable=False)
    source_vote_key = Column(Text, unique=True, nullable=True)

    episode = relationship("Episode", back_populates="ratings")

class MovieRating(Base):
    __tablename__ = "movie_ratings"
    id = Column(BigInteger, primary_key=True, autoincrement=True)
    movie_id = Column(BigInteger, ForeignKey("movies.id", ondelete="CASCADE"), nullable=False, index=True)
    rating_value = Column(Numeric(3,1), nullable=False)
    voted_at = Column(DateTime(timezone=True), nullable=False)
    source_vote_key = Column(Text, unique=True, nullable=True)

    movie = relationship("Movie", back_populates="ratings")

class Comment(Base):
    __tablename__ = "comments"
    id = Column(BigInteger, primary_key=True, autoincrement=True)
    comment_type = Column(Text, CheckConstraint("comment_type IN ('like', 'comment', 'report')", name="chk_comment_type"), nullable=False)
    show_id = Column(BigInteger, ForeignKey("shows.id"), nullable=True)
    movie_id = Column(BigInteger, ForeignKey("movies.id"), nullable=True)
    message = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False)

    __table_args__ = (
        CheckConstraint("num_nonnulls(show_id, movie_id) = 1", name="chk_comment_target"),
    )

class ShowReaction(Base):
    __tablename__ = "show_reactions"
    id = Column(BigInteger, primary_key=True, autoincrement=True)
    show_id = Column(BigInteger, ForeignKey("shows.id", ondelete="CASCADE"), nullable=False, index=True)
    emotion_id = Column(sa.SmallInteger, nullable=False)
    count = Column(Integer, nullable=False, default=0)

    __table_args__ = (
        UniqueConstraint('show_id', 'emotion_id', name='uq_show_reaction'),
    )

    show = relationship("Show", back_populates="reactions")

class MovieReaction(Base):
    __tablename__ = "movie_reactions"
    id = Column(BigInteger, primary_key=True, autoincrement=True)
    movie_id = Column(BigInteger, ForeignKey("movies.id", ondelete="CASCADE"), nullable=False, index=True)
    emotion_id = Column(sa.SmallInteger, nullable=False)
    count = Column(Integer, nullable=False, default=0)

    __table_args__ = (
        UniqueConstraint('movie_id', 'emotion_id', name='uq_movie_reaction'),
    )

    movie = relationship("Movie", back_populates="reactions")

class List(Base):
    __tablename__ = "lists"
    id = Column(BigInteger, primary_key=True, autoincrement=True)
    tv_time_list_id = Column(UUID(as_uuid=True), unique=True, nullable=False)
    name = Column(Text, nullable=False)
    description = Column(Text, nullable=True)
    is_public = Column(Boolean, nullable=False, default=False)
    custom_order = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime(timezone=True), nullable=False)

    items = relationship("ListItem", back_populates="list_parent", cascade="all, delete-orphan")

class ListItem(Base):
    __tablename__ = "list_items"
    id = Column(BigInteger, primary_key=True, autoincrement=True)
    list_id = Column(BigInteger, ForeignKey("lists.id", ondelete="CASCADE"), nullable=False, index=True)
    item_type = Column(Text, CheckConstraint("item_type IN ('show', 'movie')", name="chk_list_item_type"), nullable=False)
    tv_time_uuid = Column(UUID(as_uuid=True), nullable=False)
    external_title = Column(Text, nullable=False)
    show_id = Column(BigInteger, ForeignKey("shows.id"), nullable=True, index=True)
    movie_id = Column(BigInteger, ForeignKey("movies.id"), nullable=True, index=True)
    custom_order = Column(Integer, nullable=False)

    __table_args__ = (
        CheckConstraint("(item_type='show' AND movie_id IS NULL) OR (item_type!='show')", name="chk_list_item_show"),
        CheckConstraint("(item_type='movie' AND show_id IS NULL) OR (item_type!='movie')", name="chk_list_item_movie"),
        UniqueConstraint('list_id', 'tv_time_uuid', name='uq_list_item_uuid'),
    )

    list_parent = relationship("List", back_populates="items")
    show = relationship("Show")
    movie = relationship("Movie")
