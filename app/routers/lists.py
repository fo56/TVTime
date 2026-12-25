"""
Custom lists: create, rename, delete and reorder lists, and add, remove,
reorder and match their entries.
Doesn't import TVTime lists (services/import_service.py) or decide show
status (services/shows_service.py).
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func
from typing import List, Optional
import uuid
from datetime import datetime, timezone

from app.db.database import get_db
from app.db.models import List as ListModel, ListItem, Show, Movie
from app.schemas import ListResponse, ListItemResponse, CreateListRequest, UpdateListRequest, ReorderRequest, AddListItemRequest, MatchListItemRequest
from app.services.shows_service import _get_show_stats
from app.services.reviews import reviewed_ids

router = APIRouter(
    prefix="/lists",
    tags=["lists"]
)

def _reviewed_in(db: Session, items) -> set:
    """('show' | 'movie', id) pairs among these list items that have a review."""
    show_ids = [i.show.id for i in items if i.item_type == 'show' and i.show]
    movie_ids = [i.movie.id for i in items if i.item_type == 'movie' and i.movie]
    return {('show', i) for i in reviewed_ids(db, 'show', show_ids)} | {('movie', i) for i in reviewed_ids(db, 'movie', movie_ids)}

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
    reviewed = _reviewed_in(db, [i for l in lists for i in l.items[:10]])
    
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
                show_dict["has_review"] = ('show', item.show.id) in reviewed
                item_dict["show"] = show_dict
            elif item.item_type == 'movie' and item.movie:
                movie_dict = _serialize_movie(item.movie)
                movie_dict["is_rewatched"] = False
                movie_dict["has_review"] = ('movie', item.movie.id) in reviewed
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
    reviewed = _reviewed_in(db, lst.items)
    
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
            show_dict["has_review"] = ('show', item.show.id) in reviewed
            item_dict["show"] = show_dict
        elif item.item_type == 'movie' and item.movie:
            movie_dict = _serialize_movie(item.movie)
            movie_dict["is_rewatched"] = False
            movie_dict["has_review"] = ('movie', item.movie.id) in reviewed
            item_dict["movie"] = movie_dict
            
        items_serialized.append(item_dict)
        
    return items_serialized

@router.post("")
def create_list(request: CreateListRequest, db: Session = Depends(get_db)):
    name = (request.name or "").strip()
    if not name:
        raise HTTPException(status_code=400, detail="Give the list a name")
    max_order = db.query(func.max(ListModel.custom_order)).scalar() or 0
    new_list = ListModel(
        tv_time_list_id=uuid.uuid4(),
        name=name,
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
        if not request.name.strip():
            raise HTTPException(status_code=400, detail="Give the list a name")
        lst.name = request.name.strip()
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

def _library_title(db: Session, item_type: str, local_id: int):
    """The show or movie a list entry points at, or a 404."""
    model = Show if item_type == 'show' else Movie
    title = db.query(model).filter_by(id=local_id).first()
    if not title:
        raise HTTPException(status_code=404, detail=f"{'Show' if item_type == 'show' else 'Movie'} not found in library")
    return title


@router.post("/{list_id}/items")
def add_list_item(list_id: int, request: AddListItemRequest, db: Session = Depends(get_db)):
    """
    Adds a library title to a list (no duplicates), or puts back an unmatched
    entry by external_title. custom_order puts it at a given position (used by
    Undo); otherwise it goes at the end. Returns {"status", "id"}.
    """
    lst = db.query(ListModel).filter_by(id=list_id).first()
    if not lst:
        raise HTTPException(status_code=404, detail="List not found")

    show_id = None
    movie_id = None
    if request.local_id is not None:
        title = _library_title(db, request.item_type, request.local_id)
        external_title = title.title
        if request.item_type == 'show':
            show_id = title.id
            exists = db.query(ListItem).filter_by(list_id=list_id, show_id=show_id).first()
        else:
            movie_id = title.id
            exists = db.query(ListItem).filter_by(list_id=list_id, movie_id=movie_id).first()
        if exists:
            return {"status": "success", "id": exists.id}
    elif request.external_title and request.external_title.strip():
        external_title = request.external_title.strip()
    else:
        raise HTTPException(status_code=400, detail="Give a library title (local_id) or an external_title")

    if request.custom_order is not None:
        order = request.custom_order
    else:
        order = (db.query(func.max(ListItem.custom_order)).filter_by(list_id=list_id).scalar() or 0) + 1
    new_item = ListItem(
        list_id=list_id,
        item_type=request.item_type,
        tv_time_uuid=uuid.uuid4(),
        external_title=external_title,
        show_id=show_id,
        movie_id=movie_id,
        custom_order=order
    )
    db.add(new_item)
    db.commit()
    db.refresh(new_item)
    return {"status": "success", "id": new_item.id}


# Links an imported entry that was never matched to a library title, once the
# user has picked the right TMDB match and it's been added to the library
@router.patch("/{list_id}/items/{item_id}/match")
def match_list_item(list_id: int, item_id: int, request: MatchListItemRequest, db: Session = Depends(get_db)):
    item = db.query(ListItem).filter_by(id=item_id, list_id=list_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    title = _library_title(db, request.item_type, request.local_id)
    # Already in this list under its own entry: drop the unmatched duplicate
    dup_filter = {"show_id": title.id} if request.item_type == 'show' else {"movie_id": title.id}
    dup = db.query(ListItem).filter_by(list_id=list_id, **dup_filter).first()
    if dup and dup.id != item.id:
        db.delete(item)
        db.commit()
        return {"status": "success", "id": dup.id}
    item.item_type = request.item_type
    item.show_id = title.id if request.item_type == 'show' else None
    item.movie_id = title.id if request.item_type == 'movie' else None
    item.external_title = title.title
    db.commit()
    return {"status": "success", "id": item.id}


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
