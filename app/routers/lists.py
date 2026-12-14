from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func
from typing import List, Optional
import uuid
from datetime import datetime, timezone

from app.db.database import get_db
from app.db.models import List as ListModel, ListItem, Show, Movie
from app.schemas import ListResponse, ListItemResponse, CreateListRequest, UpdateListRequest, ReorderRequest, AddListItemRequest
from app.services.shows_service import _get_show_stats

router = APIRouter(
    prefix="/lists",
    tags=["lists"]
)

@router.get("", response_model=List[ListResponse])
def get_lists(db: Session = Depends(get_db)):
    """
    Get all lists with their items, including the associated shows and movies.
    """
    lists = db.query(ListModel).options(
        joinedload(ListModel.items).joinedload(ListItem.show),
        joinedload(ListModel.items).joinedload(ListItem.movie)
    ).order_by(ListModel.custom_order.asc()).all()
    
    show_ids = []
    for l in lists:
        l.items.sort(key=lambda x: x.custom_order)
        for item in l.items[:10]: # Only get stats for the first 10 items (preview)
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
            if len(items_serialized) >= 10:
                break
                
        result.append({
            "id": l.id,
            "name": l.name,
            "description": l.description,
            "is_public": l.is_public,
            "items": items_serialized,
            "total_items": len(l.items)
        })
                
    return result

@router.get("/{list_id}/items", response_model=List[ListItemResponse])
def get_list_items(list_id: int, db: Session = Depends(get_db)):
    lst = db.query(ListModel).options(
        joinedload(ListModel.items).joinedload(ListItem.show),
        joinedload(ListModel.items).joinedload(ListItem.movie)
    ).filter(ListModel.id == list_id).first()
    
    if not lst:
        raise HTTPException(status_code=404, detail="List not found")
        
    lst.items.sort(key=lambda x: x.custom_order)
    show_ids = [i.show.id for i in lst.items if i.item_type == 'show' and i.show]
    show_stats = _get_show_stats(db, show_ids) if show_ids else {}
    
    from app.services.shows_service import _serialize_show
    from app.services.movies_service import _serialize_movie
    
    items_serialized = []
    for item in lst.items:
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
        
    return items_serialized

@router.post("")
def create_list(request: CreateListRequest, db: Session = Depends(get_db)):
    max_order = db.query(func.max(ListModel.custom_order)).scalar() or 0
    new_list = ListModel(
        tv_time_list_id=uuid.uuid4(),
        name=request.name,
        description=request.description,
        is_public=request.is_public,
        created_at=datetime.now(timezone.utc),
        custom_order=max_order + 1
    )
    db.add(new_list)
    db.commit()
    db.refresh(new_list)
    return {"status": "success", "id": new_list.id}

@router.patch("/{list_id}")
def update_list(list_id: int, request: UpdateListRequest, db: Session = Depends(get_db)):
    lst = db.query(ListModel).filter_by(id=list_id).first()
    if not lst:
        raise HTTPException(status_code=404, detail="List not found")
        
    if request.name is not None:
        lst.name = request.name
    if request.description is not None:
        lst.description = request.description
    if request.is_public is not None:
        lst.is_public = request.is_public
        
    db.commit()
    return {"status": "success"}

@router.delete("/{list_id}")
def delete_list(list_id: int, db: Session = Depends(get_db)):
    lst = db.query(ListModel).filter_by(id=list_id).first()
    if not lst:
        raise HTTPException(status_code=404, detail="List not found")
    db.delete(lst)
    db.commit()
    return {"status": "success"}

@router.post("/reorder")
def reorder_lists(request: ReorderRequest, db: Session = Depends(get_db)):
    for item in request.items:
        db.query(ListModel).filter_by(id=item.id).update({"custom_order": item.custom_order})
    db.commit()
    return {"status": "success"}

@router.post("/{list_id}/items")
def add_list_item(list_id: int, request: AddListItemRequest, db: Session = Depends(get_db)):
    lst = db.query(ListModel).filter_by(id=list_id).first()
    if not lst:
        raise HTTPException(status_code=404, detail="List not found")
        
    # Check if item exists in local db
    external_title = ""
    show_id = None
    movie_id = None
    
    if request.item_type == 'show':
        show = db.query(Show).filter_by(id=request.local_id).first()
        if not show:
            raise HTTPException(status_code=404, detail="Show not found in library")
        external_title = show.title
        show_id = show.id
        # Prevent duplicates
        exists = db.query(ListItem).filter_by(list_id=list_id, show_id=show_id).first()
        if exists:
            return {"status": "success", "id": exists.id}
    else:
        movie = db.query(Movie).filter_by(id=request.local_id).first()
        if not movie:
            raise HTTPException(status_code=404, detail="Movie not found in library")
        external_title = movie.title
        movie_id = movie.id
        exists = db.query(ListItem).filter_by(list_id=list_id, movie_id=movie_id).first()
        if exists:
            return {"status": "success", "id": exists.id}
            
    max_order = db.query(func.max(ListItem.custom_order)).filter_by(list_id=list_id).scalar() or 0
    new_item = ListItem(
        list_id=list_id,
        item_type=request.item_type,
        tv_time_uuid=uuid.uuid4(),
        external_title=external_title,
        show_id=show_id,
        movie_id=movie_id,
        custom_order=max_order + 1
    )
    db.add(new_item)
    db.commit()
    db.refresh(new_item)
    return {"status": "success", "id": new_item.id}

@router.delete("/{list_id}/items")
def delete_list_item(list_id: int, item_type: str, local_id: int, db: Session = Depends(get_db)):
    if item_type == 'show':
        item = db.query(ListItem).filter_by(list_id=list_id, item_type=item_type, show_id=local_id).first()
    else:
        item = db.query(ListItem).filter_by(list_id=list_id, item_type=item_type, movie_id=local_id).first()
        
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    db.delete(item)
    db.commit()
    return {"status": "success"}

# Removes one entry from a list by its list_items.id. Unlike the endpoint above,
# this also works for entries that were never matched to a library title
# (external_title only, no show_id / movie_id), which the list modal needs.
@router.delete("/{list_id}/items/{item_id}")
def delete_list_item_by_id(list_id: int, item_id: int, db: Session = Depends(get_db)):
    item = db.query(ListItem).filter_by(id=item_id, list_id=list_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    db.delete(item)
    db.commit()
    return {"status": "success"}

@router.post("/{list_id}/items/reorder")
def reorder_list_items(list_id: int, request: ReorderRequest, db: Session = Depends(get_db)):
    for item in request.items:
        db.query(ListItem).filter_by(id=item.id, list_id=list_id).update({"custom_order": item.custom_order})
    db.commit()
    return {"status": "success"}
