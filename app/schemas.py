"""
Pydantic schemas used for request validation and response serialization.
Defines the exact shape of JSON returned by the API.
Does not handle database logic or data fetching — purely for data shaping and type hints.
"""
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field
from datetime import datetime, date
from uuid import UUID

class SearchAddRequest(BaseModel):
    tmdb_id: int
    media_type: str

class ShowStatusRequest(BaseModel):
    status: str

class WatchActionRequest(BaseModel):
    action: Optional[str] = None

class GenreResponse(BaseModel):
    id: int
    name: str
    
    model_config = ConfigDict(from_attributes=True)

class WatchLogResponse(BaseModel):
    id: int
    episode_id: Optional[int] = None
    movie_id: Optional[int] = None
    watched_at: datetime
    is_rewatch: bool
    is_backfilled: bool
    source: str
    
    model_config = ConfigDict(from_attributes=True)

class RatingResponse(BaseModel):
    id: int
    episode_id: Optional[int] = None
    movie_id: Optional[int] = None
    rating_value: float
    voted_at: datetime
    
    model_config = ConfigDict(from_attributes=True)

class RatingRequest(BaseModel):
    # 1-5 stars; 0 clears the rating. Anything else is refused (422) so a
    # 10-point value can't slip in and break the "/ 5" averages.
    rating: float = Field(ge=0, le=5)

class CommentRequest(BaseModel):
    comment: str

class ListBase(BaseModel):
    id: int
    name: str

    model_config = ConfigDict(from_attributes=True)

class ShowResponse(BaseModel):
    id: int
    uuid: UUID
    title: str
    tmdb_id: Optional[int] = None
    poster_path: Optional[str] = None
    overview: Optional[str] = None
    genres: List[str] = []
    year: Optional[int] = None
    status: str
    is_favorite: bool
    is_followed: bool
    is_removed: bool
    language: Optional[str] = None
    country: Optional[str] = None
    updated_at: datetime
    # Later of date added and last watch; only filled by the list endpoints (see services/activity.py)
    last_activity_at: Optional[datetime] = None
    
    # Needs to be explicitly computed in the router
    watched_episode_count: Optional[int] = None
    total_episode_count: Optional[int] = None
    is_rewatched: bool = False
    watched_count: Optional[int] = 0
    user_rating: Optional[float] = None
    user_comment: Optional[str] = None
    # Derived: newest review has text (services/reviews.py); drives the card dogear
    has_review: bool = False
    lists: List[ListBase] = []

    model_config = ConfigDict(from_attributes=True)

class DashboardShowsResponse(BaseModel):
    currently_watching: List[ShowResponse]
    upcoming: List[ShowResponse]

class EpisodeResponse(BaseModel):
    id: int
    season_number: int
    episode_number: int
    name: Optional[str] = None
    air_date: Optional[date] = None
    is_special: bool
    runtime: Optional[int] = None
    is_watched: bool
    last_watched_at: Optional[datetime] = None
    watched_count: int
    user_rating: Optional[float] = None
    # Derived: air_date is today or earlier, or unknown
    is_aired: bool = True

    model_config = ConfigDict(from_attributes=True)

class SeasonResponse(BaseModel):
    id: int
    season_number: int
    is_specials: bool
    name: Optional[str] = None
    episodes: List[EpisodeResponse] = []
    
    model_config = ConfigDict(from_attributes=True)

class MovieResponse(BaseModel):
    id: int
    uuid: UUID
    title: str
    tmdb_id: Optional[int] = None
    poster_path: Optional[str] = None
    overview: Optional[str] = None
    genres: List[str] = []
    year: Optional[int] = None
    is_favorite: bool
    is_followed: bool
    is_removed: bool
    is_watched: bool
    last_watched_at: Optional[datetime] = None
    watched_count: int
    runtime: Optional[int] = None
    language: Optional[str] = None
    country: Optional[str] = None
    updated_at: datetime
    # Later of date added and last watch; only filled by the list endpoints (see services/activity.py)
    last_activity_at: Optional[datetime] = None
    user_rating: Optional[float] = None
    user_comment: Optional[str] = None
    # Derived: newest review has text (services/reviews.py); drives the card dogear
    has_review: bool = False
    lists: List[ListBase] = []

    model_config = ConfigDict(from_attributes=True)

class ShowDetailResponse(ShowResponse):
    seasons: List[SeasonResponse] = []
    # Derived: first aired, unwatched, non-special episode (None = caught up)
    next_episode_id: Optional[int] = None

class MovieDetailResponse(MovieResponse):
    # Could include watch history or ratings in the future
    pass

class ListItemResponse(BaseModel):
    id: int
    item_type: str
    external_title: str
    custom_order: int
    show: Optional[ShowResponse] = None
    movie: Optional[MovieResponse] = None
    
    model_config = ConfigDict(from_attributes=True)

class ListResponse(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    is_public: bool
    items: List[ListItemResponse] = []
    total_items: int = 0
    
    model_config = ConfigDict(from_attributes=True)

class CreateListRequest(BaseModel):
    name: str
    description: Optional[str] = None
    is_public: bool = False

class UpdateListRequest(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    is_public: Optional[bool] = None

class ReorderItem(BaseModel):
    id: int
    custom_order: int

class ReorderRequest(BaseModel):
    items: List[ReorderItem]

class AddListItemRequest(BaseModel):
    item_type: str
    # A library title. Leave out (with external_title set) to put back an
    # entry that was never matched to the library (Undo after a remove).
    local_id: Optional[int] = None
    external_title: Optional[str] = None
    # Position to put the entry at (Undo); default is the end of the list
    custom_order: Optional[int] = None

class MatchListItemRequest(BaseModel):
    item_type: str
    local_id: int
