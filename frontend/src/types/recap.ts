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

/** One title on the recap poster wall: a show or movie watched in that month. */
export interface RecapPosterTitle {
 type: 'show' | 'movie';
 id: number;
 title: string;
 poster_path: string | null;
 /** Episode sittings of this show in the month (0 for movies). */
 episodes: number;
 /** Sittings of any kind in the month, so a movie watched twice is 2. */
 watches: number;
 /** First watch that month, local wall-clock time without an offset. */
 first_watched_at: string | null;
}

/** A month on the poster wall; only months with watches are sent. */
export interface RecapPosterMonth {
 month: number; // 1-12
 titles: RecapPosterTitle[];
}

/** Totals + poster wall: the shape shared by a year and a month. */
export interface RecapPeriod {
 totals: RecapTotals;
 poster_months: RecapPosterMonth[];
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
