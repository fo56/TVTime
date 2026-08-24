/**
 * TypeScript interfaces matching the Pydantic schemas from the backend.
 * Defines the exact shape of JSON consumed by the frontend components.
 * Does not handle any API fetching logic — see hooks/.
 */
export interface Show {
  id: number;
  title: string;
  tmdb_id: number | null;
  poster_path: string | null;
  overview: string | null;
  genres: string[];
  year: number | null;
  total_episode_count: number | null;
  watched_episode_count: number;
  language: string | null;
  country: string | null;
  status: string;
  is_favorite: boolean;
  is_rewatched: boolean;
}

export interface Episode {
  id: number;
  season_number: number | null;
  episode_number: number | null;
  name: string | null;
  is_watched: boolean;
  last_watched_at: string | null;
  watched_count: number;
  air_date: string | null;
  is_special: boolean;
  runtime?: number | null;
}

export interface Season {
  id: number;
  season_number: number | null;
  is_specials: boolean;
  name: string | null;
  overview: string | null;
  poster_path: string | null;
  episodes: Episode[];
}

export interface ShowDetail extends Show {
  seasons: Season[];
}

export interface Movie {
  id: number;
  title: string;
  tmdb_id: number | null;
  poster_path: string | null;
  overview: string | null;
  genres: string[];
  year: number | null;
  language: string | null;
  country: string | null;
  is_watched: boolean;
  is_favorite: boolean;
  watched_count: number;
  runtime?: number | null;
}

export interface MovieDetail extends Movie {
}
