'use client';

/**
 * The recap's poster wall: every show and movie watched in the period, grouped
 * by month, as a dense grid of posters (one per title per month, in the order
 * they were first watched that month). A small pastel corner badge gives the
 * episode count for shows and the watch count for rewatched movies, in the same
 * colours as the monthly chart. Clicking a poster opens the usual media modal.
 * Data comes ready-grouped from the API (poster_months); this only lays it out.
 */
import React, { useMemo } from 'react';
import { RecapPosterMonth, RecapPosterTitle } from '@/types/recap';
import { TitleRef } from '@/types/media';
import { Poster } from '@/components/media/Poster';
import { MediaModal } from '@/components/media/MediaModal';
import { useModalTarget } from '@/hooks/useModalTarget';
import { MONTH_LONG } from './MonthlyChart';

/** Corner badge text: "12 ep" for shows, "2×" for a movie watched more than once, none otherwise. */
function badgeText(t: RecapPosterTitle): string | null {
 if (t.type === 'show') return `${t.episodes} ep`;
 return t.watches > 1 ? `${t.watches}×` : null;
}

/** Full label for screen readers and the tooltip, e.g. "Severance, 9 episodes". */
function tileLabel(t: RecapPosterTitle): string {
 if (t.type === 'show') return `${t.title}, ${t.episodes} ${t.episodes === 1 ? 'episode' : 'episodes'}`;
 return t.watches > 1 ? `${t.title}, watched ${t.watches} times` : t.title;
}

/** "3 shows · 2 movies", leaving out a zero side. */
function monthSummary(titles: RecapPosterTitle[]): string {
 const shows = titles.filter(t => t.type === 'show').length;
 const movies = titles.length - shows;
 const parts: string[] = [];
 if (shows) parts.push(`${shows} ${shows === 1 ? 'show' : 'shows'}`);
 if (movies) parts.push(`${movies} ${movies === 1 ? 'movie' : 'movies'}`);
 return parts.join(' · ');
}

export default function PosterWall({ months, year }: { months: RecapPosterMonth[]; year: number }) {
 const modal = useModalTarget<{ id: number; type: 'show' | 'movie' }>();
 // The details view's arrows step through the wall in order, each title once
 // (a title watched across several months shows in each of them)
 const sequence = useMemo<TitleRef[]>(() => {
  const seen = new Set<string>();
  return months.flatMap(m => m.titles).filter(t => {
   const key = `${t.type}-${t.id}`;
   if (seen.has(key)) return false;
   seen.add(key);
   return true;
  }).map(t => ({ id: t.id, type: t.type, title: t.title }));
 }, [months]);

 if (months.length === 0) {
  return <p className="t-body-sm" style={{ color: 'var(--colors-text-muted)', margin: 0 }}>nothing watched here yet.</p>;
 }

 return (
  // recap-viz brings the chart's series colours, which the badges reuse
  <div className="recap-wall recap-viz">
   {months.map(m => (
    <section key={m.month} className="recap-wall-month" aria-label={`${MONTH_LONG[m.month - 1]} ${year}`}>
     <div className="recap-wall-label">
      <h3 className="t-headline" style={{ margin: 0 }}>{MONTH_LONG[m.month - 1]}</h3>
      <span className="t-caption" style={{ color: 'var(--colors-text-muted)' }}>{monthSummary(m.titles)}</span>
     </div>
     <div className="recap-wall-grid">
      {m.titles.map(t => {
       const badge = badgeText(t);
       const label = tileLabel(t);
       return (
        <button key={`${t.type}-${t.id}`} type="button" className="recap-wall-tile" title={label} aria-label={label}
         onClick={() => modal.show({ id: t.id, type: t.type })}>
         <div className="poster-frame">
          <Poster path={t.poster_path} title={t.title} size="wall" />
          {badge && <span className="recap-wall-badge" data-type={t.type} aria-hidden="true">{badge}</span>}
         </div>
        </button>
       );
      })}
     </div>
    </section>
   ))}
   {modal.target && <MediaModal isOpen={modal.isOpen} id={modal.target.id} type={modal.target.type} onClose={modal.close} sequence={sequence} onNavigate={modal.show} />}
  </div>
 );
}
