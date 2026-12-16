/**
 * Time spent block for one side of the dashboard (shows or movies).
 * Presentational only; totals come from GET /api/stats.
 */
import React from 'react';
import HoverStackedBar from '@/components/dashboard/HoverStackedBar';
import { daysSince, formatDuration, formatHours, formatMonthYear } from '@/utils/formatTime';

/**
 * Watch time for one side of the dashboard, put in terms people can picture:
 * one big number in days (or hours), the same total as hours, and how much
 * that is per day since the first logged watch.
 */
export default function TimeSpent({ watchTime, rewatchTime, since, hasWatches }: {
 watchTime: number;
 rewatchTime: number;
 since: string | null;
 /** Something is marked watched; with a zero total that means runtimes are missing. */
 hasWatches: boolean;
}) {
 const total = watchTime + rewatchTime;
 const days = daysSince(since);

 return (
  <div className="time-spent">
   <div className="t-eyebrow muted time-spent-label">Time spent</div>
   {total === 0 && hasWatches ? (
    // Runtimes come from TMDB; titles imported or added offline have none until synced
    <p className="t-body-sm muted time-spent-note">Sync your library (settings menu) to see your watch time.</p>
   ) : (
    <>
     <div className="t-display-md time-spent-total">{formatDuration(total)}</div>
     <div className="t-body-sm muted time-spent-detail" suppressHydrationWarning>
      {formatHours(total)}
      {days && since && total > 0 && <> · about {formatHours(total / days)} a day since {formatMonthYear(since)}</>}
     </div>
    </>
   )}
   <HoverStackedBar items={[
    { label: 'First watch', numericValue: watchTime, displayValue: formatDuration(watchTime), color: 'var(--accent-violet)' },
    { label: 'Rewatch', numericValue: rewatchTime, displayValue: formatDuration(rewatchTime), color: 'var(--accent-yellow)' }
   ]} />
  </div>
 );
}
