/**
 * Headline numbers for a recap period (a year or a month): one hero figure
 * (time watched) plus a row of stat tiles. Also says when the watch time is
 * incomplete because some titles have no runtime until a TMDB sync.
 */
import React from 'react';
import { RecapTotals } from '@/types/recap';
import { formatHours } from '@/utils/formatTime';

function Tile({ label, value }: { label: string; value: string }) {
 return (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-xs)', minWidth: 90 }}>
   <span className="t-body-sm" style={{ color: 'var(--colors-text-muted)' }}>{label}</span>
   <span style={{ fontSize: 'var(--typography-card-title)', fontWeight: 600 }}>{value}</span>
  </div>
 );
}

export default function RecapStatTiles({ totals }: { totals: RecapTotals }) {
 return (
  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 'var(--spacing-xl) var(--spacing-xxl)' }}>
   <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-xs)' }}>
    <span className="t-body-sm" style={{ color: 'var(--colors-text-muted)' }}>Time watched</span>
    {/* Hero figure: the one number this view leads with */}
    <span style={{ fontSize: '2.5rem', fontWeight: 600, lineHeight: 1, letterSpacing: '-0.03em' }}>{formatHours(totals.minutes)}</span>
   </div>
   <Tile label="Episodes" value={totals.episodes.toLocaleString()} />
   <Tile label="Shows" value={totals.shows.toLocaleString()} />
   <Tile label="Movies" value={totals.movies.toLocaleString()} />
   <Tile label="Rewatches" value={totals.rewatches.toLocaleString()} />
   {totals.missing_runtime > 0 && (
    <p className="t-caption" style={{ color: 'var(--colors-text-muted)', flexBasis: '100%', margin: 0 }}>
     {totals.missing_runtime.toLocaleString()} {totals.missing_runtime === 1 ? 'watch has' : 'watches have'} no runtime yet, so time watched is
     undercounted. run &quot;sync library&quot; in settings to fill it in.
    </p>
   )}
  </div>
 );
}
