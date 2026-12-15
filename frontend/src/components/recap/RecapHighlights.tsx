'use client';

/**
 * Top shows, top movies and top genres for a recap period (a year or a month).
 * Shows and movies are poster tiles that open the usual media modal; genres are
 * ranked horizontal bars in one hue (largest first), each with its count.
 */
import React from 'react';
import { RecapPeriod } from '@/types/recap';
import { formatHours } from '@/utils/formatTime';
import { PosterTile } from '@/components/media/PosterTile';
import { MediaModal } from '@/components/media/MediaModal';

const MIN_TILE_WIDTH = '130px';
const GENRE_BAR_HEIGHT_PX = 12;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
 return (
  <section style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-md)' }}>
   <h3 className="t-headline" style={{ margin: 0 }}>{title}</h3>
   {children}
  </section>
 );
}

const grid: React.CSSProperties = { display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${MIN_TILE_WIDTH}, 1fr))`, gap: 'var(--spacing-lg)' };
const empty = (text: string) => <p className="t-body-sm" style={{ color: 'var(--colors-text-muted)', margin: 0 }}>{text}</p>;
import { useModalTarget } from '@/hooks/useModalTarget';

export default function RecapHighlights({ period }: { period: RecapPeriod }) {
 const modal = useModalTarget<{ id: number; type: 'show' | 'movie' }>();
 const maxGenre = Math.max(...period.top_genres.map(g => g.watches), 1);

 return (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-xxl)' }}>
   <Section title="Top shows">
    {period.top_shows.length === 0 ? empty('no episodes watched.') : (
     <div style={grid}>
      {period.top_shows.map(s => (
       <PosterTile key={s.id} title={s.title} poster_path={s.poster_path}
        // Non-breaking spaces keep "12 episodes" and "9h 24m" whole, so a narrow tile wraps at the dot
        caption={`${s.episodes}\u00a0${s.episodes === 1 ? 'episode' : 'episodes'}${s.minutes ? ` · ${formatHours(s.minutes).replace(' ', '\u00a0')}` : ''}`}
        onClick={() => modal.show({ id: s.id, type: 'show' })} />
      ))}
     </div>
    )}
   </Section>

   <Section title="Movies">
    {period.top_movies.length === 0 ? empty('no movies watched.') : (
     <div style={grid}>
      {period.top_movies.map(m => (
       <PosterTile key={m.id} title={m.title} poster_path={m.poster_path}
        caption={m.watches > 1 ? `watched ${m.watches}×` : 'watched once'}
        onClick={() => modal.show({ id: m.id, type: 'movie' })} />
      ))}
     </div>
    )}
   </Section>

   <Section title="Top genres">
    {period.top_genres.length === 0 ? empty('no genres yet. they show up after a library sync.') : (
     <div className="recap-viz" style={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', alignItems: 'center', gap: 'var(--spacing-sm) var(--spacing-md)', maxWidth: 560 }}>
      {period.top_genres.map(g => (
       <React.Fragment key={g.name}>
        <span className="t-body-sm">{g.name}</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-sm)' }}>
         <span style={{
          height: GENRE_BAR_HEIGHT_PX, width: `${(g.watches / maxGenre) * 100}%`, minWidth: 4,
          backgroundColor: 'var(--viz-series-shows)', borderRadius: '0 var(--rounded-xs) var(--rounded-xs) 0',
         }} />
         <span className="t-caption" style={{ color: 'var(--colors-text-muted)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
          {g.watches.toLocaleString()}
         </span>
        </span>
       </React.Fragment>
      ))}
     </div>
    )}
   </Section>

   {modal.target && <MediaModal isOpen={modal.isOpen} id={modal.target.id} type={modal.target.type} onClose={modal.close} />}
  </div>
 );
}
