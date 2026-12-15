/**
 * Compact clickable poster with a title and one caption line, used where a
 * full MediaCard (genres, status badges) would be too busy: the dashboard's
 * Recently Watched grid and the recap's top lists.
 * Purely presentational — the parent decides what the caption says and what a
 * click does.
 */
import React from 'react';

const TMDB_POSTER_BASE = 'https://image.tmdb.org/t/p/w342';

interface PosterTileProps {
 title: string;
 poster_path: string | null;
 caption: React.ReactNode;
 onClick: () => void;
 /** Set when the caption differs between server and browser render (e.g. "3 min. ago"). */
 captionSuppressHydrationWarning?: boolean;
}

export function PosterTile({ title, poster_path, caption, onClick, captionSuppressHydrationWarning }: PosterTileProps) {
 return (
  <button
   className="template-card"
   onClick={onClick}
   title={title}
   style={{ border: 'none', textAlign: 'left', overflow: 'hidden', font: 'inherit', color: 'inherit', padding: 0 }}
  >
   {poster_path ? (
    // eslint-disable-next-line @next/next/no-img-element -- TMDB posters, same as MediaCard
    <img src={`${TMDB_POSTER_BASE}${poster_path}`} alt={title} className="template-card-img" loading="lazy" style={{ display: 'block' }} />
   ) : (
    <div className="template-card-img" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
     <span className="t-caption">No Image</span>
    </div>
   )}
   <div style={{ padding: 'var(--spacing-sm) var(--spacing-md) var(--spacing-md)' }}>
    <div className="t-body-sm" style={{ fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
     {title}
    </div>
    <div
     className="t-caption"
     style={{ color: 'var(--colors-text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
     suppressHydrationWarning={captionSuppressHydrationWarning}
    >
     {caption}
    </div>
   </div>
  </button>
 );
}
