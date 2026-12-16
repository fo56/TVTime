'use client';

/**
 * The dashboard's Watching tab: posters of the shows in progress drift past in
 * an endless loop, each with its episode progress. Hovering or focusing it
 * pauses the drift, and the pause button stops it for good (WCAG 2.2.2: moving
 * content needs a way to stop it). With prefers-reduced-motion, or too few
 * shows to loop, it's a still row you scroll yourself.
 *
 * Purely presentational: the list and its order come from
 * GET /api/shows/dashboard, and a click just calls `onOpen`.
 *
 * How the loop works: the list is repeated enough times to cover the viewport
 * twice over, and the track slides left by exactly one copy's width, then
 * jumps back to 0, which looks identical. Copies after the first are hidden
 * from screen readers and the tab order.
 */
import React, { useLayoutEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { Poster } from '@/components/media/Poster';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import type { ShelfShow } from './WatchShelf';

/** Fewer shows than this and a loop would just show the same poster twice. */
const MIN_SHOWS_TO_LOOP = 3;
/** Drift speed in CSS pixels per second: slow enough to read the titles. */
const PIXELS_PER_SECOND = 28;

function progress(show: ShelfShow): { watched: number; total: number; ratio: number } {
 const watched = show.watched_episode_count ?? 0;
 const total = show.total_episode_count ?? 0;
 return { watched, total, ratio: total > 0 ? Math.min(1, watched / total) : 0 };
}

function CarouselCard({ show, onOpen, hidden }: { show: ShelfShow; onOpen: () => void; hidden: boolean }) {
 const { watched, total, ratio } = progress(show);
 return (
  <li className="carousel-item">
   <button type="button" className="template-card carousel-card" onClick={onOpen} title={show.title} tabIndex={hidden ? -1 : undefined}>
    <div className="poster-frame">
     {/* Eager: lazy images only start loading as they slide into view, so
         posters would pop in one by one mid-drift */}
     <Poster path={show.poster_path} title={show.title} size="carousel" eager />
    </div>
    <div className="template-card-body">
     <div className="template-card-title carousel-card-title">{show.title}</div>
     {total > 0 ? (
      <>
       <div className="carousel-progress" aria-hidden="true">
        <span className="carousel-progress-fill" style={{ width: `${ratio * 100}%` }} />
       </div>
       <div className="template-card-meta">{watched} / {total} episodes</div>
      </>
     ) : (
      <div className="template-card-meta">Show</div>
     )}
    </div>
   </button>
  </li>
 );
}

export default function WatchingCarousel({ shows, onOpen }: { shows: ShelfShow[]; onOpen: (id: number) => void }) {
 const reducedMotion = useReducedMotion();
 const [paused, setPaused] = useState(false);
 const [copies, setCopies] = useState(2);
 const [distance, setDistance] = useState(0);
 const viewportRef = useRef<HTMLDivElement>(null);
 const firstCopyRef = useRef<HTMLUListElement>(null);

 const loops = !reducedMotion && shows.length >= MIN_SHOWS_TO_LOOP;

 // Measure one copy of the list against the viewport: how far to slide, and
 // how many copies keep the row full at every point of the slide.
 useLayoutEffect(() => {
  if (!loops) return;
  const viewport = viewportRef.current;
  const first = firstCopyRef.current;
  if (!viewport || !first) return;
  const measure = () => {
   // One copy's width plus the gap that follows it, so the jump back is seamless
   const gap = parseFloat(getComputedStyle(first).columnGap) || 0;
   const copyWidth = first.getBoundingClientRect().width + gap;
   if (copyWidth <= 0) return;
   setDistance(copyWidth);
   setCopies(Math.max(2, Math.ceil(viewport.clientWidth / copyWidth) + 1));
  };
  measure();
  const ro = new ResizeObserver(measure);
  ro.observe(viewport);
  ro.observe(first);
  return () => ro.disconnect();
 }, [loops, shows]);

 const trackStyle = loops && distance > 0
  ? ({ '--carousel-distance': `${distance}px`, '--carousel-duration': `${distance / PIXELS_PER_SECOND}s` } as React.CSSProperties)
  : undefined;

 return (
  <div className={`carousel ${loops ? 'carousel-looping' : 'carousel-still'} ${paused ? 'is-paused' : ''}`}>
   <div ref={viewportRef} className="carousel-viewport">
    <div className="carousel-track" style={trackStyle}>
     {Array.from({ length: loops ? copies : 1 }, (_, copy) => (
      <ul
       key={copy}
       ref={copy === 0 ? firstCopyRef : undefined}
       className="carousel-list"
       aria-hidden={copy > 0 || undefined}
       aria-label={copy === 0 ? 'Shows you are watching' : undefined}
      >
       {shows.map(show => (
        <CarouselCard key={show.id} show={show} hidden={copy > 0} onOpen={() => onOpen(show.id)} />
       ))}
      </ul>
     ))}
    </div>
   </div>
   {loops && (
    <button
     type="button"
     className="carousel-toggle"
     onClick={() => setPaused(p => !p)}
     aria-pressed={paused}
     aria-label={paused ? 'Play carousel' : 'Pause carousel'}
     title={paused ? 'Play' : 'Pause'}
    >
     {paused ? <Play size={14} /> : <Pause size={14} />}
    </button>
   )}
  </div>
 );
}
