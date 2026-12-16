/**
 * The one name for each state and action shown in the UI, so the dashboard,
 * filters, badges and dialogs never call the same thing two names.
 * Words only: which status a title is in is decided by the API
 * (app/services/shows_service.py), never here.
 */

/** API show status → the name people see. */
export const SHOW_STATUS_LABEL: Record<string, string> = {
 continuing: 'Watching',
 up_to_date: 'Up to date',
 not_started_yet: 'Not started',
 not_started: 'Not started',
 stopped: 'Stopped',
};

/**
 * One line on why a show has its status, for the status menu. Every status
 * but Stopped follows your episodes; Stopped is the only one you set.
 */
export const SHOW_STATUS_HINT: Record<string, string> = {
 continuing: 'You have aired episodes left to watch.',
 up_to_date: "You've watched every aired episode.",
 not_started_yet: "You haven't watched an episode yet.",
 not_started: "You haven't watched an episode yet.",
 stopped: "You stopped watching. It's off your dashboard.",
};

/** The word for each star step, 1 to 5 (TV Time's scale: bad … wow). */
export const RATING_WORDS = ['Bad', 'Okay', 'Good', 'Great', 'Wow'] as const;

/** "Good" for 3, and for an average like 3.3 (rounded to the nearest star). */
export function ratingWord(rating: number): string {
 return RATING_WORDS[Math.min(5, Math.max(1, Math.round(rating))) - 1];
}

export function showStatusLabel(status: string | null | undefined): string {
 return (status && SHOW_STATUS_LABEL[status]) || 'Not started';
}

export const MOVIE_STATE_LABEL = {
 watched: 'Watched',
 watchlist: 'Watchlist',
} as const;

/** Filter tab names; each maps to one rule in hooks/useLibrary.ts. */
export const SHOW_FILTERS = ['All', 'Watching', 'Up to date', 'Not started', 'Stopped', 'Favorites', 'Rewatched'] as const;
export const MOVIE_FILTERS = ['All', 'Watched', 'Watchlist', 'Favorites', 'Rewatched'] as const;
export type ShowFilter = typeof SHOW_FILTERS[number];
export type MovieFilter = typeof MOVIE_FILTERS[number];

export const SORT_OPTIONS = ['Recent activity', 'A–Z', 'Newest first', 'Oldest first'] as const;
export type SortOption = typeof SORT_OPTIONS[number];

/** "Watched 2 times" for badges and screen readers. */
export function timesWatchedLabel(count: number): string {
 return count === 1 ? 'Watched once' : `Watched ${count} times`;
}

export const SYNC_LIBRARY_LABEL = 'Sync library';
