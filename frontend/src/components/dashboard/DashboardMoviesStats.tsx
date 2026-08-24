import React from 'react';
import HoverStackedBar from '@/components/dashboard/HoverStackedBar';
import { formatTime } from '@/utils/formatTime';

interface MoviesStats {
  total: number;
  watched: number;
  watch_time: number;
  rewatch_time: number;
  watchlist: number;
}

interface DashboardMoviesStatsProps {
  movies: MoviesStats;
}

export default function DashboardMoviesStats({ movies }: DashboardMoviesStatsProps) {
  return (
    <div style={{ paddingTop: 'var(--spacing-lg)', borderTop: '1px solid var(--colors-hairline)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '8px' }}>
        <h2 className="t-headline" style={{ fontWeight: 600 }}>Movies</h2>
        <div className="t-headline" style={{ fontWeight: 400, opacity: 0.8 }}>{movies.total.toLocaleString()}</div>
      </div>
      
      <HoverStackedBar items={[
        { label: 'Watched', numericValue: movies.watched, displayValue: movies.watched.toLocaleString(), color: '#B2E0C9' },
        { label: 'On Watchlist', numericValue: movies.watchlist, displayValue: movies.watchlist.toLocaleString(), color: '#A7C7E7' }
      ]} />

      <div style={{ marginTop: '16px', marginBottom: '8px' }}>
        <div className="t-body-sm" style={{ fontWeight: 500, opacity: 0.5, marginBottom: '4px' }}>Time Spent</div>

        <div className="t-body-lg" style={{ fontWeight: 500, marginBottom: '12px' }}>
          {formatTime(movies.watch_time + movies.rewatch_time)}
        </div>
        <HoverStackedBar 
          stackedLegend={true}
          items={[
            { label: 'Total Watch Time', numericValue: movies.watch_time, displayValue: formatTime(movies.watch_time), color: '#C3B1E1' },
            { label: 'Rewatch Time', numericValue: movies.rewatch_time, displayValue: formatTime(movies.rewatch_time), color: '#FDE1B2' }
          ]} 
        />
      </div>
    </div>
  );
}
