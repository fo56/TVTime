/**
 * TypeScript interfaces matching the Pydantic schemas from the backend.
 * Defines the exact shape of JSON consumed by the frontend components.
 * Does not handle any API fetching logic — see hooks/.
 */
export interface Show {
 id: number;
 uuid: string;
 title: string;
 tmdb_id: number | null;
 poster_path: string | null;
 overview: string | null;
 genres: string[];
 year: number | null;
 status: string;
 is_favorite: boolean;
 is_followed: boolean;
 is_removed: boolean;
 language: string | null;
 country: string | null;
 watched_episode_count: number;
 total_episode_count: number | null;
 is_rewatched: boolean;
 watched_count: number;
 user_rating: number | null;
 user_comment: string | null;
 /** Derived by the API: the newest review has text. Drives the dogear on cards. */
 has_review: boolean;
 updated_at: string;
 /** Later of date added and last watch — what the "Recent Activity" sort uses. Not updated_at, which a TMDB sync also bumps. */
 last_activity_at: string | null;
 lists: { id: number; name: string }[];
}

export interface Episode {
 id: number;
 season_number: number;
 episode_number: number;
 name: string | null;
 air_date: string | null;
 is_special: boolean;
 runtime?: number | null;
 is_watched: boolean;
 last_watched_at: string | null;
 watched_count: number;
 user_rating: number | null;
 /** Derived by the API: aired today or earlier, or has no date */
 is_aired: boolean;
}

export interface Season {
 id: number;
 season_number: number;
 is_specials: boolean;
 name: string | null;
 episodes: Episode[];
}

export interface ShowDetail extends Show {
 seasons: Season[];
 /** Derived by the API: first aired, unwatched, non-special episode; null when caught up */
 next_episode_id: number | null;
}

export interface Movie {
 id: number;
 uuid: string;
 title: string;
 tmdb_id: number | null;
 poster_path: string | null;
 overview: string | null;
 genres: string[];
 year: number | null;
 is_favorite: boolean;
 is_followed: boolean;
 is_removed: boolean;
 is_watched: boolean;
 last_watched_at: string | null;
 watched_count: number;
 runtime?: number | null;
 language: string | null;
 country: string | null;
 user_rating: number | null;
 user_comment: string | null;
 /** Derived by the API: the newest review has text. Drives the dogear on cards. */
 has_review: boolean;
 updated_at: string;
 /** Later of date added and last watch — what the "Recent Activity" sort uses. Not updated_at, which a TMDB sync also bumps. */
 last_activity_at: string | null;
 lists: { id: number; name: string }[];
}

export type MovieDetail = Movie;

/** A title the details view can step to with its back / forward arrows. */
export interface TitleRef {
 id: number;
 type: 'show' | 'movie';
 /** For the arrow's label ("Next: Severance"); optional. */
 title?: string;
}

export type MediaType = 'show' | 'movie';
export type MediaDetail = ShowDetail | MovieDetail;
