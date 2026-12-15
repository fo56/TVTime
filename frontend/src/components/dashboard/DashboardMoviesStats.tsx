import React from 'react';
import HoverStackedBar from '@/components/dashboard/HoverStackedBar';
import TimeSpent from '@/components/dashboard/TimeSpent';

interface MoviesStats {
 total: number;
 watched: number;
 watch_time: number;
 rewatch_time: number;
 watchlist: number;
}

interface DashboardMoviesStatsProps {
 since: string | null;
 movies: MoviesStats;
}

export default function DashboardMoviesStats({ movies, since }: DashboardMoviesStatsProps) {
 return (
  <div style={{ paddingTop: 'var(--spacing-lg)', borderTop: '1px solid var(--colors-hairline)' }}>
   <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '8px' }}>
    <h2 className="t-headline" style={{ fontWeight: 500 }}>Movies</h2>
    <div className="t-headline" style={{ fontWeight: 300, opacity: 0.8 }}>{movies.total.toLocaleString()}</div>
   </div>
   
   <HoverStackedBar items={[
    { label: 'Watched', numericValue: movies.watched, displayValue: movies.watched.toLocaleString(), color: '#B2E0C9' },
    { label: 'On Watchlist', numericValue: movies.watchlist, displayValue: movies.watchlist.toLocaleString(), color: '#A7C7E7' }
   ]} />

   <TimeSpent watchTime={movies.watch_time} rewatchTime={movies.rewatch_time} since={since} />
  </div>
 );
}
