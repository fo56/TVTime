/**
 * "View on TMDB" link, on its own line under an overview, so it shows for
 * every title that has a TMDB id, overview or not. Renders nothing without one.
 */
import React from 'react';
import { ExternalLink } from 'lucide-react';

export function TmdbLink({ type, tmdbId }: { type: 'show' | 'movie' | 'tv'; tmdbId: number | null | undefined }) {
 if (!tmdbId || tmdbId < 0) return null;
 const path = type === 'movie' ? 'movie' : 'tv';
 return (
  <a className="tmdb-link" href={`https://www.themoviedb.org/${path}/${tmdbId}`} target="_blank" rel="noopener noreferrer">
   View on TMDB <ExternalLink size={12} aria-hidden="true" />
  </a>
 );
}
