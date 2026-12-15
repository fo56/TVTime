import React from 'react';
import HoverStackedBar from '@/components/dashboard/HoverStackedBar';
import { daysSince, formatDuration, formatHours, formatMonthYear } from '@/utils/formatTime';

/**
 * Watch time for one side of the dashboard, put in terms people can picture:
 * one big number in days (or hours), the same total as hours, and how much
 * that is per day since the first logged watch.
 */
export default function TimeSpent({ watchTime, rewatchTime, since }: {
 watchTime: number;
 rewatchTime: number;
 since: string | null;
}) {
 const total = watchTime + rewatchTime;
 const days = daysSince(since);

 return (
  <div style={{ marginTop: 'var(--spacing-lg)' }}>
   <div className="t-eyebrow" style={{ color: 'var(--colors-text-muted)', marginBottom: 'var(--spacing-xxs)' }}>Time spent</div>
   <div className="t-display-md" style={{ fontWeight: 300, lineHeight: 1.15 }}>{formatDuration(total)}</div>
   <div className="t-body-sm" style={{ color: 'var(--colors-text-muted)', marginBottom: 'var(--spacing-md)' }} suppressHydrationWarning>
    {formatHours(total)}
    {days && since && total > 0 && <> · about {formatHours(total / days)} a day since {formatMonthYear(since)}</>}
   </div>
   <HoverStackedBar items={[
    { label: 'First watch', numericValue: watchTime, displayValue: formatDuration(watchTime), color: 'var(--accent-lilac)' },
    { label: 'Rewatch', numericValue: rewatchTime, displayValue: formatDuration(rewatchTime), color: 'var(--accent-yellow)' }
   ]} />
  </div>
 );
}
