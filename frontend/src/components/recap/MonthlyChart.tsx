'use client';

/**
 * Stacked column chart of watch time per month (shows + movies, both in hours)
 * for one year. Each month's whole slot is a button: hover or focus shows a
 * tooltip with every value for that month, click selects the month.
 *
 * Built from plain divs (no chart library) following the dataviz mark specs:
 * columns capped at 24px with a 4px rounded top and square base, a 2px surface
 * gap between stacked segments, hairline gridlines, clean y-axis ticks.
 * Colors come from the .recap-viz CSS variables (components.css). Every value
 * shown here is also in MonthTable, so nothing depends on hover or on color.
 */
import React, { useState } from 'react';
import { RecapMonth } from '@/types/recap';
import { formatHours } from '@/utils/formatTime';

const PLOT_HEIGHT_PX = 220;
const MAX_BAR_WIDTH_PX = 24;
const SEGMENT_GAP_PX = 2;
const MAX_TICKS = 5;
// Above this share of the plot height, the tooltip moves beside the column instead of above it
const TALL_COLUMN_RATIO = 0.55;
// Candidate tick steps in hours; the smallest that keeps <= MAX_TICKS gridlines wins
const NICE_STEPS_HOURS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];

export const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTH_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Picks a clean y-axis: the top value (in minutes) and the tick values. */
function niceAxis(maxMinutes: number): { top: number; ticks: number[] } {
 const maxHours = Math.max(maxMinutes / 60, 1);
 const step = NICE_STEPS_HOURS.find(s => Math.ceil(maxHours / s) <= MAX_TICKS) ?? NICE_STEPS_HOURS[NICE_STEPS_HOURS.length - 1];
 const topHours = Math.ceil(maxHours / step) * step;
 const ticks = [];
 for (let h = 0; h <= topHours; h += step) ticks.push(h * 60);
 return { top: topHours * 60, ticks };
}

interface MonthlyChartProps {
 months: RecapMonth[];
 selectedMonth: number | null;
 onSelectMonth: (month: number | null) => void;
}

export default function MonthlyChart({ months, selectedMonth, onSelectMonth }: MonthlyChartProps) {
 const [activeMonth, setActiveMonth] = useState<number | null>(null);
 const maxMinutes = Math.max(...months.map(m => m.episode_minutes + m.movie_minutes), 0);
 const { top, ticks } = niceAxis(maxMinutes);
 const toPx = (minutes: number) => (minutes / top) * PLOT_HEIGHT_PX;

 return (
  <div className="recap-viz" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-md)' }}>
   {/* Legend: rect swatches mirror the bar marks; text stays in text colors */}
   <div className="t-body-sm" style={{ display: 'flex', gap: 'var(--spacing-lg)', color: 'var(--colors-text-muted)' }}>
    {[['Shows', 'var(--viz-series-shows)'], ['Movies', 'var(--viz-series-movies)']].map(([label, color]) => (
     <span key={label} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
      <span style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: color }} /> {label}
     </span>
    ))}
   </div>

   <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 'var(--spacing-sm)' }}>
    {/* Y axis */}
    <div style={{ position: 'relative', height: PLOT_HEIGHT_PX, minWidth: 32 }}>
     {ticks.map(t => (
      <span key={t} className="t-caption" style={{
       position: 'absolute', right: 0, bottom: toPx(t), transform: 'translateY(50%)',
       color: 'var(--colors-text-muted)', fontVariantNumeric: 'tabular-nums',
      }}>{formatHours(t)}</span>
     ))}
    </div>

    {/* Plot */}
    <div style={{ position: 'relative', height: PLOT_HEIGHT_PX }}>
     {ticks.map(t => (
      <div key={t} style={{ position: 'absolute', left: 0, right: 0, bottom: toPx(t), height: 1, backgroundColor: 'var(--viz-grid)' }} />
     ))}

     <div style={{ position: 'absolute', inset: 0, display: 'grid', gridTemplateColumns: `repeat(${months.length}, 1fr)` }}>
      {months.map(m => {
       const showsPx = toPx(m.episode_minutes);
       const moviesPx = toPx(m.movie_minutes);
       const total = m.episode_minutes + m.movie_minutes;
       const dimmed = selectedMonth !== null && selectedMonth !== m.month;
       const isActive = activeMonth === m.month;
       // Whichever segment is on top gets the rounded data-end
       const topSegment = moviesPx > 0 ? 'movies' : 'shows';
       return (
        <button
         key={m.month}
         aria-label={`${MONTH_LONG[m.month - 1]}: ${formatHours(total)} watched, ${m.episodes} ${m.episodes === 1 ? 'episode' : 'episodes'}, ${m.movies} ${m.movies === 1 ? 'movie' : 'movies'}`}
         aria-pressed={selectedMonth === m.month}
         onClick={() => onSelectMonth(selectedMonth === m.month ? null : m.month)}
         onPointerEnter={() => setActiveMonth(m.month)}
         onPointerLeave={() => setActiveMonth(null)}
         onFocus={() => setActiveMonth(m.month)}
         onBlur={() => setActiveMonth(null)}
         style={{
          position: 'relative', height: '100%', background: 'none', border: 'none', padding: 0, cursor: 'pointer',
          display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center',
          opacity: dimmed ? 0.35 : 1, transition: 'opacity 0.15s ease',
         }}
        >
         <div style={{ width: `min(${MAX_BAR_WIDTH_PX}px, 60%)`, display: 'flex', flexDirection: 'column', gap: showsPx > 0 && moviesPx > 0 ? SEGMENT_GAP_PX : 0, filter: isActive ? 'brightness(1.12)' : undefined }}>
          {moviesPx > 0 && <div style={{ height: moviesPx, backgroundColor: 'var(--viz-series-movies)', borderRadius: topSegment === 'movies' ? 'var(--rounded-xs) var(--rounded-xs) 0 0' : 0 }} />}
          {showsPx > 0 && <div style={{ height: showsPx, backgroundColor: 'var(--viz-series-shows)', borderRadius: topSegment === 'shows' ? 'var(--rounded-xs) var(--rounded-xs) 0 0' : 0 }} />}
         </div>

         {isActive && (
          <div role="tooltip" style={{
           position: 'absolute', zIndex: 10,
           // Short columns: tooltip sits just above the bar. Tall ones: beside it,
           // top-aligned, so it never pokes out above the plot over other text.
           ...(showsPx + moviesPx > PLOT_HEIGHT_PX * TALL_COLUMN_RATIO
            ? { top: 0, ...(m.month > 6 ? { right: 'calc(50% + 16px)' } : { left: 'calc(50% + 16px)' }) }
            : {
             bottom: showsPx + moviesPx + 8, left: '50%',
             transform: m.month > 9 ? 'translateX(-90%)' : m.month < 3 ? 'translateX(-10%)' : 'translateX(-50%)',
            }), pointerEvents: 'none', whiteSpace: 'nowrap', textAlign: 'left',
           backgroundColor: 'var(--colors-surface)', border: '1px solid var(--colors-hairline)', borderRadius: 'var(--rounded-md)',
           padding: 'var(--spacing-sm) var(--spacing-md)', color: 'var(--colors-ink)',
          }}>
           <div className="t-caption" style={{ color: 'var(--colors-text-muted)' }}>{MONTH_LONG[m.month - 1]}</div>
           <div style={{ fontWeight: 600 }}>{total || m.episodes + m.movies === 0 ? formatHours(total) : 'no runtime yet'}</div>
           {/* Values lead, series names follow; short line keys instead of boxes */}
           {[
            ['shows', m.episode_minutes, m.episodes, `${m.episodes} ${m.episodes === 1 ? 'episode' : 'episodes'}`],
            ['movies', m.movie_minutes, m.movies, `${m.movies} ${m.movies === 1 ? 'movie' : 'movies'}`],
           ].map(([key, minutes, n, count]) => (
            <div key={key as string} className="t-caption" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
             <span style={{ width: 10, height: 2, backgroundColor: `var(--viz-series-${key})` }} />
             {/* Watched but runtime unknown (not synced): a dash, not a misleading 0h */}
             <strong>{minutes || !n ? formatHours(minutes as number) : '–'}</strong>
             <span style={{ color: 'var(--colors-text-muted)' }}>{count}</span>
            </div>
           ))}
          </div>
         )}
        </button>
       );
      })}
     </div>
    </div>

    {/* X axis labels (empty first cell sits under the y axis) */}
    <div />
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${months.length}, 1fr)`, marginTop: 'var(--spacing-xs)' }}>
     {months.map(m => (
      <span key={m.month} className="t-caption" style={{
       textAlign: 'center', color: selectedMonth === m.month ? 'var(--colors-ink)' : 'var(--colors-text-muted)',
       fontWeight: selectedMonth === m.month ? 600 : 400,
      }}>{MONTH_SHORT[m.month - 1]}</span>
     ))}
    </div>
   </div>
  </div>
 );
}
