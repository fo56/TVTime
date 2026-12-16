'use client';

/**
 * The dashboard's Recently watched tab as a film reel: small posters run left
 * along the top row, drop to the bottom row off the left edge, run right, and
 * climb back to the top off the right edge. Every title sits at one spot on
 * that loop, so no poster is ever on screen twice.
 *
 * Hover or focus pauses it, the corner button stops it, and with
 * prefers-reduced-motion it's the plain poster grid instead. Presentational
 * only: the list comes from GET /api/dashboard/recent and a click calls `onOpen`.
 *
 * Positions are set straight on each item's transform from one animation
 * frame loop, so moving never re-renders React.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { Poster } from '@/components/media/Poster';
import { PosterTile } from '@/components/media/PosterTile';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { formatRelativeTime } from '@/utils/formatRelativeTime';
import type { RecentItem } from './WatchShelf';

/** Belt speed in CSS pixels per second. */
const PIXELS_PER_SECOND = 24;

const caption = (item: RecentItem) => <>{item.detail} · {formatRelativeTime(item.watched_at)}</>;

export default function RecentReel({ items, onOpen }: { items: RecentItem[]; onOpen: (item: RecentItem) => void }) {
 const reducedMotion = useReducedMotion();
 const [stopped, setStopped] = useState(false);
 const [ready, setReady] = useState(false);
 const reelRef = useRef<HTMLDivElement>(null);
 const itemRefs = useRef<(HTMLLIElement | null)[]>([]);
 const hovering = useRef(false);
 // Mirrors `stopped` for the frame loop, which shouldn't restart on a toggle
 const stoppedRef = useRef(false);

 // Lay the items out on a two-row loop and move them along it every frame.
 // Half the loop is one row: the visible width plus one card's room at each
 // end, where the turn happens out of sight. With few items they spread out
 // to fill both rows.
 useEffect(() => {
  if (reducedMotion) return;
  const reel = reelRef.current;
  const els = itemRefs.current.slice(0, items.length);
  if (!reel || els.length === 0 || !els[0]) return;

  let width = 0, pitch = 0, rowY = 0, half = 0, loop = 0, spacing = 0;
  const measure = () => {
   const first = els[0]!;
   const gap = parseFloat(getComputedStyle(reel).columnGap) || 0;
   width = reel.clientWidth;
   pitch = first.offsetWidth + gap;
   rowY = first.offsetHeight + (parseFloat(getComputedStyle(reel).rowGap) || 0);
   half = width + 2 * pitch;
   loop = Math.max(els.length * pitch, 2 * half);
   spacing = loop / els.length;
  };
  measure();
  const ro = new ResizeObserver(measure);
  ro.observe(reel);

  let offset = 0;
  let last = performance.now();
  let frame = 0;
  const place = () => {
   els.forEach((el, i) => {
    if (!el) return;
    const s = (i * spacing + offset) % loop;
    // Top row runs right to left, bottom row left to right
    const x = s < half ? half - s - pitch : s - half - pitch;
    el.style.transform = `translate(${x}px, ${s < half ? 0 : rowY}px)`;
   });
  };
  const tick = (now: number) => {
   if (!hovering.current && !stoppedRef.current) offset += ((now - last) / 1000) * PIXELS_PER_SECOND;
   last = now;
   place();
   frame = requestAnimationFrame(tick);
  };
  place();
  setReady(true);
  frame = requestAnimationFrame(tick);
  return () => {
   cancelAnimationFrame(frame);
   ro.disconnect();
  };
 }, [items, reducedMotion]);

 if (reducedMotion) {
  return (
   <div className="recent-scroll">
    <div className="shelf-grid">
     {items.map(item => (
      <PosterTile key={`${item.type}-${item.id}`} title={item.title} poster_path={item.poster_path} onClick={() => onOpen(item)} captionSuppressHydrationWarning caption={caption(item)} />
     ))}
    </div>
   </div>
  );
 }

 return (
  <div
   className={`reel ${ready ? 'is-ready' : ''}`}
   onMouseEnter={() => { hovering.current = true; }}
   onMouseLeave={() => { hovering.current = false; }}
   onFocus={() => { hovering.current = true; }}
   onBlur={() => { hovering.current = false; }}
  >
   <div ref={reelRef} className="reel-belt">
    <ul className="reel-list" aria-label="Recently watched">
     {items.map((item, i) => (
      <li key={`${item.type}-${item.id}`} ref={el => { itemRefs.current[i] = el; }} className="reel-item">
       <button type="button" className="template-card carousel-card" onClick={() => onOpen(item)} title={item.title}>
        <div className="poster-frame">
         <Poster path={item.poster_path} title={item.title} eager />
        </div>
        <div className="template-card-body">
         <div className="template-card-title carousel-card-title">{item.title}</div>
         <div className="template-card-meta" suppressHydrationWarning>{caption(item)}</div>
        </div>
       </button>
      </li>
     ))}
    </ul>
   </div>
   <button
    type="button"
    className="carousel-toggle"
    onClick={() => { stoppedRef.current = !stopped; setStopped(!stopped); }}
    aria-pressed={stopped}
    aria-label={stopped ? 'Play reel' : 'Pause reel'}
    title={stopped ? 'Play' : 'Pause'}
   >
    {stopped ? <Play size={14} /> : <Pause size={14} />}
   </button>
  </div>
 );
}
