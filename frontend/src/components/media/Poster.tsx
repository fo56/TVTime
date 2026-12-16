/**
 * Every TMDB poster in the app: grid cards, the details view, search, the
 * dashboard. One place for the image sizes and for what shows when there's
 * no poster or it fails to load (a quiet tile with the title, never the
 * browser's broken-image icon or an endless grey box).
 *
 * `size` picks how big it's drawn; srcSet lets the browser fetch a sharper
 * file on high-density screens without loading w500 for a 150px tile.
 */
'use client';

import React, { useState } from 'react';
import { FadeImage } from './FadeImage';

const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/';

// TMDB widths for each use, and the CSS width they're drawn at (for `sizes`)
const SIZES = {
 thumb: { src: 'w92', srcSet: ['w92 92w', 'w185 185w'], sizes: '48px' },
 wall: { src: 'w154', srcSet: ['w154 154w', 'w342 342w'], sizes: '(max-width: 599px) 72px, 110px' },
 card: { src: 'w185', srcSet: ['w185 185w', 'w342 342w'], sizes: '(max-width: 599px) 30vw, 160px' },
 // Dashboard Watching carousel: up to 230px wide beside the stats, 128px on phones
 carousel: { src: 'w342', srcSet: ['w185 185w', 'w342 342w', 'w500 500w'], sizes: '(max-width: 959px) 128px, 230px' },
 detail: { src: 'w342', srcSet: ['w342 342w', 'w500 500w', 'w780 780w'], sizes: '(max-width: 767px) 120px, 300px' },
} as const;

export type PosterSize = keyof typeof SIZES;

/** Full TMDB URL for a poster path at a given width, e.g. tmdbImage('/abc.jpg', 'w342'). */
export function tmdbImage(path: string, width: string): string {
 return `${TMDB_IMAGE_BASE}${width}${path}`;
}

interface PosterProps {
 path: string | null | undefined;
 title: string;
 size?: PosterSize;
 className?: string;
 style?: React.CSSProperties;
 /** Lazy unless it's above the fold (details view). */
 eager?: boolean;
}

export function Poster({ path, title, size = 'card', className = 'template-card-img', style, eager }: PosterProps) {
 // The path that failed (stale TMDB path, offline); a different path retries
 const [failedPath, setFailedPath] = useState<string | null>(null);
 const s = SIZES[size];

 if (!path || path === failedPath) {
  return (
   <div className={`${className} poster-fallback`} style={style} role="img" aria-label={title}>
    {size !== 'thumb' && <span className="poster-fallback-title">{title}</span>}
   </div>
  );
 }

 return (
  <FadeImage
   src={tmdbImage(path, s.src)}
   srcSet={s.srcSet.map(entry => `${TMDB_IMAGE_BASE}${entry.split(' ')[0]}${path} ${entry.split(' ')[1]}`).join(', ')}
   sizes={s.sizes}
   alt={title}
   className={className}
   style={style}
   loading={eager ? 'eager' : 'lazy'}
   onError={() => setFailedPath(path)}
  />
 );
}
