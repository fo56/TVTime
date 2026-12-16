/**
 * The round "watched" button used for episodes, seasons and movies: empty
 * ring when unwatched, green tick when watched, ×N for rewatches. Its label
 * says what pressing it does, so screen readers don't hear "button".
 * Purely presentational: the parent decides what a press means.
 */
import React from 'react';

interface WatchToggleProps {
 watched: boolean;
 /** Times watched; above 1 shows ×N instead of the tick. */
 count?: number;
 /** What it marks, for the label: "episode 3", "Season 2", "this movie". */
 what: string;
 onToggle: (e: React.MouseEvent) => void;
 size?: 'sm' | 'md';
}

export function WatchToggle({ watched, count = 0, what, onToggle, size = 'sm' }: WatchToggleProps) {
 const label = watched
  ? `${what}: watched${count > 1 ? ` ${count} times` : ''}. Unwatch or log a rewatch`
  : `Mark ${what} watched`;
 return (
  <button
   type="button"
   className={`check-toggle check-toggle-${size}`}
   data-watched={watched || undefined}
   onClick={onToggle}
   aria-label={label}
   title={label}
  >
   {watched && (count > 1 ? (
    <span className="check-toggle-count">×{count}</span>
   ) : (
    <svg className="check-pop" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12" /></svg>
   ))}
  </button>
 );
}
