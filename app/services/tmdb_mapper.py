from datetime import datetime
from app.db import models

def get_or_create_genre(db, genre_name):
    genre = db.query(models.Genre).filter_by(name=genre_name).first()
    if not genre:
        genre = models.Genre(name=genre_name)
        db.add(genre)
        db.commit()
    return genre

def map_show_metadata(show, data, tv_genres, db):
    show.poster_path = data.get("poster_path", show.poster_path)
    show.overview = data.get("overview", show.overview)
    show.title = data.get("name", show.title)
    
    ext_ids = data.get("external_ids", {})
    if ext_ids.get("imdb_id"):
        show.imdb_id = ext_ids.get("imdb_id")
    
    g_ids = [g["id"] for g in data.get("genres", [])]
    names = [tv_genres.get(gid) for gid in g_ids if tv_genres.get(gid)]
    
    show.genres = []
    for name in names:
        show.genres.append(get_or_create_genre(db, name))
    
    first_air_date = data.get("first_air_date")
    if first_air_date:
        try: show.year = int(first_air_date.split("-")[0])
        except: pass
    
    show.language = data.get("original_language")
    countries = data.get("origin_country", [])
    show.country = ", ".join(countries) if countries else None

def map_movie_metadata(movie, data, movie_genres, db):
    movie.poster_path = data.get("poster_path", movie.poster_path)
    movie.overview = data.get("overview", movie.overview)
    movie.title = data.get("title", movie.title)
    
    if data.get("imdb_id"):
        movie.imdb_id = data.get("imdb_id")
    
    g_ids = [g["id"] for g in data.get("genres", [])]
    names = [movie_genres.get(gid) for gid in g_ids if movie_genres.get(gid)]
    
    movie.genres = []
    for name in names:
        movie.genres.append(get_or_create_genre(db, name))
    
    release_date = data.get("release_date")
    if release_date:
        try: movie.year = int(release_date.split("-")[0])
        except: pass
        
    movie.language = data.get("original_language")
    countries = data.get("origin_country", [])
    movie.country = ", ".join(countries) if countries else None
    movie.runtime = data.get("runtime")

def get_or_create_season(db, show_id, s_num, s_data, season_map):
    if s_num not in season_map:
        new_season = models.Season(
            show_id=show_id,
            season_number=s_num,
            name=s_data.get("name"),
            overview=s_data.get("overview"),
            poster_path=s_data.get("poster_path"),
            is_specials=(s_num == 0)
        )
        db.add(new_season)
        db.commit()
        season_map[s_num] = new_season
    return season_map[s_num]

def map_episode_data(db, season_id, ep_num, tmdb_ep, ep_map):
    air_date_str = tmdb_ep.get("air_date")
    air_date_val = None
    if air_date_str:
        try: air_date_val = datetime.strptime(air_date_str, "%Y-%m-%d").date()
        except: pass
        
    if ep_num in ep_map:
        ep = ep_map[ep_num]
        ep.name = tmdb_ep.get("name", ep.name)
        if air_date_val: ep.air_date = air_date_val
        ep.runtime = tmdb_ep.get("runtime")
    else:
        new_ep = models.Episode(
            season_id=season_id,
            episode_number=ep_num,
            name=tmdb_ep.get("name"),
            air_date=air_date_val,
            runtime=tmdb_ep.get("runtime"),
            is_watched=False
        )
        db.add(new_ep)
        ep_map[ep_num] = new_ep
