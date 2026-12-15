/**
 * Custom React hook for fetching, filtering, and sorting the TV show library.
 * Keeps complex filtering logic out of the UI components.
 * Does not handle mutations (like favoriting or watching) — those happen at the component level.
 */
import toast from 'react-hot-toast';
import { useState, useEffect, useMemo, useCallback } from 'react';
import { Show } from '@/types/media';

export type FilterStatus = 'All' | 'Watching' | 'Haven\'t Started' | 'Stopped' | 'Up to Date' | 'Favorites' | 'Rewatched';
export type SortOption = 'Recent Activity' | 'A-Z' | 'Year (Newest)' | 'Year (Oldest)';

export function useShows() {
 /**
  * Fetches TV shows from the API on mount, then provides reactive state
  * and heavily memoized filtered/sorted lists based on TVTime statuses.
  */
 const [shows, setShows] = useState<Show[]>([]);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);
 const [filter, setFilter] = useState<FilterStatus>('All');
 const [sort, setSort] = useState<SortOption>('Recent Activity');
 const [genreFilter, setGenreFilter] = useState<string>('All Genres');
 const [languageFilter, setLanguageFilter] = useState<string>('All Languages');
 const [countryFilter, setCountryFilter] = useState<string>('All Countries');

 const fetchShows = useCallback(async (background = false) => {
  try {
   if (!background) setLoading(true);
   setError(null);
   const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/shows?limit=5000`);
   if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
   const data = await res.json();
   setShows(Array.isArray(data) ? data : []);
  } catch (err: any) {
   console.error(err);
   toast.error(err instanceof Error ? err.message : typeof err === "string" ? err : "An error occurred");
   setError(err.message);
  } finally {
   setLoading(false);
  }
 }, []);

 useEffect(() => {
  fetchShows();
  
  const handleUpdate = () => fetchShows(true);
  window.addEventListener('library-updated', handleUpdate);
  return () => window.removeEventListener('library-updated', handleUpdate);
 }, [fetchShows]);

 useEffect(() => {
  const hasLoading = shows.some(s => s.title === 'Loading...');
  if (hasLoading) {
   const timer = setTimeout(() => {
    fetchShows(true);
   }, 2000);
   return () => clearTimeout(timer);
  }
 }, [shows]);

 // Derived lists for dropdowns.
 // We compute these from the active library dataset so they only show options that actually exist.
 const allGenres = useMemo(() => {
  const genres = new Set<string>();
  shows.forEach(m => {
   if (m.genres && Array.isArray(m.genres)) m.genres.forEach(g => genres.add(g));
  });
  return ['All Genres', ...Array.from(genres).sort()];
 }, [shows]);

 const allLanguages = useMemo(() => {
  const languages = new Set<string>();
  shows.forEach(m => {
   if (m.language) m.language.split(', ').forEach(l => languages.add(l.toUpperCase()));
  });
  return ['All Languages', ...Array.from(languages).sort()];
 }, [shows]);

 const allCountries = useMemo(() => {
  const countries = new Set<string>();
  shows.forEach(m => {
   if (m.country) m.country.split(', ').forEach(c => countries.add(c));
  });
  return ['All Countries', ...Array.from(countries).sort()];
 }, [shows]);

 // Core filtering engine.
 // Memoized so it only recalculates when dependencies change.
 const filteredShows = useMemo(() => {
  let result = shows;
  
  if (filter !== 'All') {
   result = shows.filter(show => {
    if (filter === 'Stopped') return show.status === 'stopped';
    if (filter === 'Haven\'t Started') return show.status === 'not_started_yet';
    if (filter === 'Watching') return show.status === 'continuing';
    if (filter === 'Up to Date') return show.status === 'up_to_date';
    if (filter === 'Favorites') return show.is_favorite;
    if (filter === 'Rewatched') return show.is_rewatched;
    return true;
   });
  }

  if (genreFilter !== 'All Genres') {
   result = result.filter(m => m.genres && m.genres.includes(genreFilter));
  }

  if (languageFilter !== 'All Languages') {
   result = result.filter(m => m.language && m.language.toUpperCase().includes(languageFilter));
  }

  if (countryFilter !== 'All Countries') {
   result = result.filter(m => m.country && m.country.includes(countryFilter));
  }

  if (sort === 'Recent Activity') {
   // Last watched or added, newest first (computed by the API from the watch log).
   result = [...result].sort((a, b) => {
    const timeA = a.last_activity_at ? new Date(a.last_activity_at).getTime() : 0;
    const timeB = b.last_activity_at ? new Date(b.last_activity_at).getTime() : 0;
    const timeDiff = timeB - timeA;
    if (timeDiff !== 0 && !isNaN(timeDiff)) return timeDiff;
    return b.id - a.id;
   });
  } else if (sort === 'A-Z') {
   result = [...result].sort((a, b) => a.title.localeCompare(b.title));
  } else if (sort === 'Year (Newest)') {
   result = [...result].sort((a, b) => (b.year || 0) - (a.year || 0));
  } else if (sort === 'Year (Oldest)') {
   result = [...result].sort((a, b) => {
    const yA = a.year || 9999;
    const yB = b.year || 9999;
    return yA - yB;
   });
  }

  return result;
 }, [shows, filter, sort, genreFilter, languageFilter, countryFilter]);

 return {
  loading,
  filteredShows,
  filter, setFilter,
  sort, setSort,
  genreFilter, setGenreFilter, allGenres,
  languageFilter, setLanguageFilter, allLanguages,
  countryFilter, setCountryFilter, allCountries
 };
}
