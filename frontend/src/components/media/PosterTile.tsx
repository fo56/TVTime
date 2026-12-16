/**
 * Compact clickable poster with a title and one caption line, used where a
 * full MediaCard (genres, status badges) would be too busy: the dashboard's
 * Recently Watched grid and the recap's top lists.
 * Purely presentational — the parent decides what the caption says and what a
 * click does.
 */
import React from 'react';
import { Poster } from './Poster';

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
   type="button"
  >
   <div className="poster-frame">
    <Poster path={poster_path} title={title} />
   </div>
   <div className="template-card-body">
    <div className="template-card-title">{title}</div>
    <div
     // Wraps rather than truncating: captions carry numbers ("38 episodes · 18h 4m")
     className="template-card-meta template-card-meta-wrap"
     suppressHydrationWarning={captionSuppressHydrationWarning}
    >
     {caption}
    </div>
   </div>
  </button>
 );
}
