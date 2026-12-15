/**
 * Shapes returned by the /api/recap endpoints (see app/services/recap_service.py).
 * Minutes are runtime per sitting, so rewatches count each time.
 */

export interface RecapYear {
 year: number;
 episodes: number;
 movies: number;
 minutes: number;
}

export interface RecapTotals {
 episodes: number;
 movies: number;
 shows: number;
 distinct_movies: number;
 episode_minutes: number;
 movie_minutes: number;
 minutes: number;
 rewatches: number;
 /** Watches whose title has no runtime yet (never synced) — counted as 0 minutes. */
 missing_runtime: number;
}

export interface RecapMonth {
 month: number; // 1-12
 episodes: number;
 movies: number;
 episode_minutes: number;
 movie_minutes: number;
}

export interface RecapTopShow { id: number; title: string; poster_path: string | null; episodes: number; minutes: number; }
export interface RecapTopMovie { id: number; title: string; poster_path: string | null; watches: number; }
export interface RecapGenre { name: string; watches: number; }

/** Totals + top lists: the shape shared by a year and a month. */
export interface RecapPeriod {
 totals: RecapTotals;
 top_shows: RecapTopShow[];
 top_movies: RecapTopMovie[];
 top_genres: RecapGenre[];
}

export interface YearRecap extends RecapPeriod {
 year: number;
 timezone: string;
 months: RecapMonth[];
}

export interface MonthRecap extends RecapPeriod {
 year: number;
 month: number;
 timezone: string;
}
