'use client';

/**
 * Table view of the monthly chart: every month's numbers as text, so nothing
 * on the chart depends on hovering or telling colors apart. Rows with activity
 * are buttons that select the month, same as clicking its column.
 */
import React from 'react';
import { RecapMonth } from '@/types/recap';
import { formatHours } from '@/utils/formatTime';
import { MONTH_LONG } from './MonthlyChart';

interface MonthTableProps {
 months: RecapMonth[];
 selectedMonth: number | null;
 onSelectMonth: (month: number | null) => void;
}

const cell: React.CSSProperties = { padding: 'var(--spacing-sm) var(--spacing-md)', textAlign: 'right', fontVariantNumeric: 'tabular-nums' };
const headCell: React.CSSProperties = { ...cell, fontWeight: 500, color: 'var(--colors-text-muted)' };

export default function MonthTable({ months, selectedMonth, onSelectMonth }: MonthTableProps) {
 return (
  <table className="t-body-sm" style={{ width: '100%', borderCollapse: 'collapse' }}>
   <thead>
    <tr style={{ borderBottom: '1px solid var(--colors-hairline)' }}>
     <th style={{ ...headCell, textAlign: 'left' }}>Month</th>
     <th style={headCell}>Episodes</th>
     <th style={headCell}>Movies</th>
     <th style={headCell}>Shows time</th>
     <th style={headCell}>Movies time</th>
     <th style={headCell}>Total</th>
    </tr>
   </thead>
   <tbody>
    {months.map(m => {
     const total = m.episode_minutes + m.movie_minutes;
     const hasActivity = m.episodes + m.movies > 0;
     const selected = selectedMonth === m.month;
     return (
      <tr
       key={m.month}
       onClick={hasActivity ? () => onSelectMonth(selected ? null : m.month) : undefined}
       style={{
        borderBottom: '1px solid var(--colors-hairline)',
        cursor: hasActivity ? 'pointer' : 'default',
        color: hasActivity ? 'var(--colors-ink)' : 'var(--colors-text-muted)',
        backgroundColor: selected ? 'var(--colors-surface)' : undefined,
        fontWeight: selected ? 600 : 400,
       }}
      >
       <td style={{ ...cell, textAlign: 'left' }}>
        {hasActivity ? (
         // A real button so the row is reachable by keyboard
         <button
          onClick={e => { e.stopPropagation(); onSelectMonth(selected ? null : m.month); }}
          aria-pressed={selected}
          style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', color: 'inherit', cursor: 'pointer' }}
         >{MONTH_LONG[m.month - 1]}</button>
        ) : MONTH_LONG[m.month - 1]}
       </td>
       <td style={cell}>{m.episodes || '–'}</td>
       <td style={cell}>{m.movies || '–'}</td>
       <td style={cell}>{m.episode_minutes ? formatHours(m.episode_minutes) : '–'}</td>
       <td style={cell}>{m.movie_minutes ? formatHours(m.movie_minutes) : '–'}</td>
       <td style={cell}>{total ? formatHours(total) : '–'}</td>
      </tr>
     );
    })}
   </tbody>
  </table>
 );
}
