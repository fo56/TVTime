/**
 * Custom React hook for fetching, filtering, and sorting the movie library.
 * Keeps complex filtering logic out of the UI components.
 * Does not handle mutations (like favoriting or watching) — those happen at the component level.
 */
import toast from 'react-hot-toast';
import { useState, useEffect, useMemo, useCallback } from 'react';
import { Movie } from '@/types/media';

export type FilterStatus = 'All' | 'Watched' | 'Not Watched' | 'Favorites' | 'Rewatched';
export type SortOption = 'Recent Activity' | 'A-Z' | 'Year (Newest)' | 'Year (Oldest)';

export function useMovies() {
 /**
  * Fetches movies from the API on mount, then provides reactive state
  * and heavily memoized filtered/sorted lists.
  */
 const [movies, setMovies] = useState<Movie[]>([]);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);
 const [filter, setFilter] = useState<FilterStatus>('All');
 const [sort, setSort] = useState<SortOption>('Recent Activity');
 const [genreFilter, setGenreFilter] = useState<string>('All Genres');
 const [languageFilter, setLanguageFilter] = useState<string>('All Languages');
 const [countryFilter, setCountryFilter] = useState<string>('All Countries');

 const fetchMovies = useCallback(async (background = false) => {
  try {
   if (!background) setLoading(true);
   setError(null);
   const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/movies?limit=5000`);
   if (!res.ok) {
    throw new Error(`Failed to fetch movies: ${res.statusText}`);
   }
   const data = await res.json();
   setMovies(Array.isArray(data) ? data : []);
  } catch (err: any) {
   console.error(err);
   toast.error(err instanceof Error ? err.message : typeof err === "string" ? err : "An error occurred");
   setError(err.message);
  } finally {
   if (!background) setLoading(false);
  }
 }, []);

 useEffect(() => {
  fetchMovies();
  
  const handleUpdate = () => fetchMovies(true);
  window.addEventListener('library-updated', handleUpdate);
  return () => window.removeEventListener('library-updated', handleUpdate);
 }, [fetchMovies]);

 useEffect(() => {
  const hasLoading = movies.some(m => m.title === 'Loading...');
  if (hasLoading) {
   const timer = setTimeout(() => {
    fetchMovies();
   }, 2000);
   return () => clearTimeout(timer);
  }
 }, [movies]);

 // Derived lists for dropdowns.
 // We compute these from the active library dataset so they only show options that actually exist.
 const allGenres = useMemo(() => {
  const genres = new Set<string>();
  movies.forEach(m => {
   if (m.genres && Array.isArray(m.genres)) m.genres.forEach(g => genres.add(g));
  });
  return ['All Genres', ...Array.from(genres).sort()];
 }, [movies]);

 const allLanguages = useMemo(() => {
  const languages = new Set<string>();
  movies.forEach(m => {
   if (m.language) m.language.split(', ').forEach(l => languages.add(l.toUpperCase()));
  });
  return ['All Languages', ...Array.from(languages).sort()];
 }, [movies]);

 const allCountries = useMemo(() => {
  const countries = new Set<string>();
  movies.forEach(m => {
   if (m.country) m.country.split(', ').forEach(c => countries.add(c));
  });
  return ['All Countries', ...Array.from(countries).sort()];
 }, [movies]);

 // Core filtering engine.
 // Memoized so it only recalculates when dependencies change.
 const filteredMovies = useMemo(() => {
  let result = movies;
  
  if (filter !== 'All') {
   result = movies.filter(movie => {
    if (filter === 'Watched') return movie.is_watched;
    if (filter === 'Not Watched') return !movie.is_watched;
    if (filter === 'Favorites') return movie.is_favorite;
    if (filter === 'Rewatched') return movie.watched_count > 1;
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
 }, [movies, filter, sort, genreFilter, languageFilter, countryFilter]);

 return {
  loading, filteredMovies,
  filter, setFilter,
  sort, setSort,
  genreFilter, setGenreFilter, allGenres,
  languageFilter, setLanguageFilter, allLanguages,
  countryFilter, setCountryFilter, allCountries
 };
}
