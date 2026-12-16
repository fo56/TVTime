/**
 * Data and filters for the Shows and Movies pages (one hook for both, so the
 * pages can't drift apart). Loads the whole library once, re-fetches on
 * `library-updated`, polls while newly added titles are still syncing, and
 * keeps the title filter, status tab, genre, language, country and sort in
 * the URL, so a refresh or Back keeps them.
 *
 * Status comes from the API; the tabs only match on it (see FILTER_RULES).
 */
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Movie, Show } from '@/types/media';
import { api, errorMessage } from '@/utils/api';
import { MOVIE_FILTERS, SHOW_FILTERS, SORT_OPTIONS, SortOption } from '@/utils/labels';

export type LibraryKind = 'show' | 'movie';
type Item = Show | Movie;

const SYNC_POLL_MS = 2000;
const SYNCING_TITLE = 'Loading...';
export const ALL_GENRES = 'All genres';
export const ALL_LANGUAGES = 'All languages';
export const ALL_COUNTRIES = 'All countries';

/** What each status tab keeps. Keyed by the tab names in utils/labels.ts. */
const FILTER_RULES: Record<string, (item: Item) => boolean> = {
 All: () => true,
 Watching: i => (i as Show).status === 'continuing',
 'Up to date': i => (i as Show).status === 'up_to_date',
 'Not started': i => ['not_started_yet', 'not_started'].includes((i as Show).status),
 Stopped: i => (i as Show).status === 'stopped',
 Watched: i => (i as Movie).is_watched,
 Watchlist: i => !(i as Movie).is_watched,
 Favorites: i => i.is_favorite,
 Rewatched: i => ('is_rewatched' in i ? (i as Show).is_rewatched : (i as Movie).watched_count > 1),
};

const SORTS: Record<SortOption, (a: Item, b: Item) => number> = {
 // Last watched or added, newest first (the API computes it from the watch log)
 'Recent activity': (a, b) => {
  const diff = (b.last_activity_at ? Date.parse(b.last_activity_at) : 0) - (a.last_activity_at ? Date.parse(a.last_activity_at) : 0);
  return diff !== 0 && !Number.isNaN(diff) ? diff : b.id - a.id;
 },
 'A–Z': (a, b) => a.title.localeCompare(b.title),
 'Newest first': (a, b) => (b.year || 0) - (a.year || 0),
 'Oldest first': (a, b) => (a.year || 9999) - (b.year || 9999),
};

/** URL keys for each filter, and their defaults (a default is left out of the URL). */
const PARAMS = { q: '', status: 'All', genre: ALL_GENRES, lang: ALL_LANGUAGES, country: ALL_COUNTRIES, sort: SORT_OPTIONS[0] } as const;
export type LibraryParam = keyof typeof PARAMS;

/** Distinct values of a comma-separated field, sorted, after an "All …" entry. */
function options(items: Item[], pick: (i: Item) => string[] | null | undefined, all: string): string[] {
 const set = new Set<string>();
 items.forEach(i => pick(i)?.forEach(v => v && set.add(v)));
 return [all, ...Array.from(set).sort()];
}

/** Writes the given params into the URL without a navigation (no history entry). */
export function replaceParams(update: Record<string, string | null>) {
 const params = new URLSearchParams(window.location.search);
 Object.entries(update).forEach(([k, v]) => (v === null ? params.delete(k) : params.set(k, v)));
 const qs = params.toString();
 window.history.replaceState(null, '', qs ? `?${qs}` : window.location.pathname);
}

export function useLibrary(kind: LibraryKind) {
 const [items, setItems] = useState<Item[]>([]);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);
 const searchParams = useSearchParams();

 const read = (key: LibraryParam): string => searchParams.get(key) ?? PARAMS[key];
 const filters = {
  q: read('q'),
  status: read('status'),
  genre: read('genre'),
  lang: read('lang'),
  country: read('country'),
  sort: (SORT_OPTIONS as readonly string[]).includes(read('sort')) ? read('sort') as SortOption : SORT_OPTIONS[0],
 };

 const setFilter = useCallback((key: LibraryParam, value: string) => {
  replaceParams({ [key]: value === PARAMS[key] ? null : value });
 }, []);

 const clearFilters = useCallback(() => {
  replaceParams({ q: null, status: null, genre: null, lang: null, country: null });
 }, []);

 // Only sets state after the request, so it's safe to call from effects
 const fetchItems = useCallback(async () => {
  try {
   const data = await api<Item[]>(`/${kind}s?limit=5000`);
   setItems(Array.isArray(data) ? data : []);
   setError(null);
  } catch (err) {
   setError(errorMessage(err, `Couldn't load your ${kind}s`));
  } finally {
   setLoading(false);
  }
 }, [kind]);

 useEffect(() => {
  // Deferred a tick so no state is set while the effect itself runs
  const first = window.setTimeout(() => { void fetchItems(); }, 0);
  const onUpdate = () => { void fetchItems(); };
  window.addEventListener('library-updated', onUpdate);
  return () => {
   window.clearTimeout(first);
   window.removeEventListener('library-updated', onUpdate);
  };
 }, [fetchItems]);

 // Newly added titles show "Loading..." until their TMDB sync lands
 useEffect(() => {
  if (!items.some(i => i.title === SYNCING_TITLE)) return;
  const timer = setTimeout(() => { void fetchItems(); }, SYNC_POLL_MS);
  return () => clearTimeout(timer);
 }, [items, fetchItems]);

 const allGenres = useMemo(() => options(items, i => i.genres, ALL_GENRES), [items]);
 const allLanguages = useMemo(() => options(items, i => i.language?.split(', ').map(l => l.toUpperCase()), ALL_LANGUAGES), [items]);
 const allCountries = useMemo(() => options(items, i => i.country?.split(', '), ALL_COUNTRIES), [items]);

 const { q, status, genre, lang, country, sort } = filters;
 const filtered = useMemo(() => {
  const needle = q.trim().toLowerCase();
  const rule = FILTER_RULES[status] ?? FILTER_RULES.All;
  const result = items.filter(i =>
   rule(i)
   && (!needle || i.title.toLowerCase().includes(needle))
   && (genre === ALL_GENRES || i.genres?.includes(genre))
   && (lang === ALL_LANGUAGES || !!i.language?.toUpperCase().includes(lang))
   && (country === ALL_COUNTRIES || !!i.country?.includes(country)),
  );
  return [...result].sort(SORTS[sort]);
 }, [items, q, status, genre, lang, country, sort]);

 const statusTabs = kind === 'show' ? SHOW_FILTERS : MOVIE_FILTERS;
 const isFiltered = q.trim() !== '' || status !== 'All' || genre !== ALL_GENRES || lang !== ALL_LANGUAGES || country !== ALL_COUNTRIES;

 return {
  loading, error, total: items.length, filtered, filters, setFilter, clearFilters, isFiltered,
  statusTabs, allGenres, allLanguages, allCountries,
 };
}
