/**
 * One poster in a grid (Shows, Movies, lists): poster, status badges, a
 * folded corner (dogear) when you've written a review, title and a
 * year · genre line. Purely presentational: the parent passes what a
 * click does. Doesn't decide status; it shows what the API says.
 */
import React from 'react';
import { Plus } from 'lucide-react';
import { Poster } from './Poster';
import { StatusBadge, badgeFor } from './StatusBadge';

interface MediaCardProps {
 title: string;
 poster_path: string | null;
 genres: string[];
 year?: number | null;
 onClick: () => void;
 /** Shows a + button (bottom right) for titles that aren't in the library yet. */
 onAddClick?: (e: React.MouseEvent) => void;
 addLabel?: string;
 is_favorite?: boolean;
 status?: string | null;
 is_watched?: boolean;
 watched_count?: number;
 type?: 'movie' | 'show';
 /** You've written a review: the poster gets a folded bottom-right corner. */
 has_review?: boolean;
}

export function MediaCard({ title, poster_path, genres, year, onClick, onAddClick, addLabel, is_favorite, status, is_watched, watched_count, type, has_review }: MediaCardProps) {
 const badge = badgeFor({ type, status, isWatched: is_watched, watchedCount: watched_count });
 // Only facts we have: a card with no genre (not synced yet) shows just the year
 const meta = [year, genres?.[0]].filter(Boolean).join(' · ');

 return (
  <div
   className="template-card"
   onClick={onClick}
   onKeyDown={e => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onClick(); } }}
   role="button"
   tabIndex={0}
   aria-label={has_review ? `${title}, reviewed` : title}
  >
   <div className="poster-frame">
    <Poster path={poster_path} title={title} />

    {is_favorite && (
     <div className="card-badge card-badge-left"><StatusBadge kind="favorite" /></div>
    )}

    {badge && (
     <div className="card-badge card-badge-right"><StatusBadge kind={badge} type={type} watchedCount={watched_count} /></div>
    )}

    {has_review && <span className="card-dogear" title="You reviewed this" aria-hidden="true" />}

    {onAddClick && (
     <button
      type="button"
      onClick={e => { e.stopPropagation(); onAddClick(e); }}
      aria-label={addLabel ?? `Add ${title} to your library`}
      title={addLabel ?? 'Add to library'}
      className="card-add-button"
     >
      <Plus size={16} strokeWidth={2.5} />
     </button>
    )}
   </div>
   <div className="template-card-body">
    <div className="template-card-title" title={title}>{title}</div>
    {meta && <div className="template-card-meta">{meta}</div>}
   </div>
  </div>
 );
}
