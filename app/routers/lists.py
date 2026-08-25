from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, joinedload, selectinload
from typing import List

from app.db.database import get_db
from app.db.models import List as ListModel, ListItem
from app.schemas import ListResponse
from app.services.shows_service import _get_show_stats

router = APIRouter(
    prefix="/lists",
    tags=["lists"]
)

# Returns all custom lists and their associated items
@router.get("", response_model=List[ListResponse])
def get_lists(db: Session = Depends(get_db)):
    """
    Get all lists with their items, including the associated shows and movies.
    """
    lists = db.query(ListModel).options(
        joinedload(ListModel.items).joinedload(ListItem.show),
        joinedload(ListModel.items).joinedload(ListItem.movie)
    ).all()
    
    show_ids = []
    for l in lists:
        for item in l.items:
            if item.item_type == 'show' and item.show:
                show_ids.append(item.show.id)
                
    show_stats = _get_show_stats(db, show_ids) if show_ids else {}
    
    from app.services.shows_service import _serialize_show
    from app.services.movies_service import _serialize_movie
    
    result = []
    for l in lists:
        l.items.sort(key=lambda x: x.custom_order)
        items_serialized = []
        for item in l.items:
            item_dict = {
                "id": item.id,
                "item_type": item.item_type,
                "external_title": item.external_title,
                "custom_order": item.custom_order,
                "show": None,
                "movie": None
            }
            if item.item_type == 'show' and item.show:
                st = show_stats.get(item.show.id, {"watched": 0, "total": 0})
                show_dict = _serialize_show(item.show)
                show_dict["watched_episode_count"] = st["watched"]
                show_dict["total_episode_count"] = st["total"]
                show_dict["is_rewatched"] = False
                show_dict["user_rating"] = None
                item_dict["show"] = show_dict
            elif item.item_type == 'movie' and item.movie:
                movie_dict = _serialize_movie(item.movie)
                movie_dict["is_rewatched"] = False
                item_dict["movie"] = movie_dict
                
            items_serialized.append(item_dict)
            
        result.append({
            "id": l.id,
            "name": l.name,
            "description": l.description,
            "is_public": l.is_public,
            "items": items_serialized
        })
                
    return result

from pydantic import BaseModel
from typing import Optional
from fastapi import HTTPException

class ListUpdateRequest(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None

# Updates the name of a custom list
@router.patch("/{list_id}")
def update_list(list_id: int, request: ListUpdateRequest, db: Session = Depends(get_db)):
    lst = db.query(ListModel).filter_by(id=list_id).first()
    if not lst:
        raise HTTPException(status_code=404, detail="List not found")
        
    if request.name is not None:
        lst.name = request.name
    if request.description is not None:
        lst.description = request.description
        
    db.commit()
    return {"status": "success"}
