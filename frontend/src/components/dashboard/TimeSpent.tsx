/**
 * Time spent block for one side of the dashboard (shows or movies).
 * Presentational only; totals come from GET /api/stats.
 */
import React from 'react';
import HoverStackedBar from '@/components/dashboard/HoverStackedBar';
import { formatDaysHours } from '@/utils/formatTime';

/**
 * Watch time for one side of the dashboard, in days and hours only: the
 * total, then how it splits into first watches and rewatches.
 */
export default function TimeSpent({ watchTime, rewatchTime, hasWatches }: {
 watchTime: number;
 rewatchTime: number;
 /** Something is marked watched; with a zero total that means runtimes are missing. */
 hasWatches: boolean;
}) {
 const total = watchTime + rewatchTime;

 return (
  <div className="time-spent">
   <div className="t-eyebrow muted time-spent-label">Time spent</div>
   {total === 0 && hasWatches ? (
    // Runtimes come from TMDB; titles imported or added offline have none until synced
    <p className="t-body-sm muted time-spent-note">Sync your library (settings menu) to see your watch time.</p>
   ) : (
    <div className="t-display-md time-spent-total">{formatDaysHours(total)}</div>
   )}
   <HoverStackedBar items={[
    { label: 'First watch', numericValue: watchTime, displayValue: formatDaysHours(watchTime), color: 'var(--accent-lilac)' },
    { label: 'Rewatch', numericValue: rewatchTime, displayValue: formatDaysHours(rewatchTime), color: 'var(--accent-yellow)' }
   ]} />
  </div>
 );
}
