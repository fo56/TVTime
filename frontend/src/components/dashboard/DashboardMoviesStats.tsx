/**
 * Dashboard stats block for movies: total, a Watched / Watchlist bar and time
 * spent. Numbers come from GET /api/stats; this only lays them out.
 */
import React from 'react';
import HoverStackedBar from '@/components/dashboard/HoverStackedBar';
import TimeSpent from '@/components/dashboard/TimeSpent';
import { MOVIE_STATE_LABEL } from '@/utils/labels';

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
  <div className="stats-divided">
   <div className="stats-head">
    <h2 className="t-headline stats-title">Movies</h2>
    <div className="t-headline stats-total">{movies.total.toLocaleString()}</div>
   </div>

   <HoverStackedBar items={[
    { label: MOVIE_STATE_LABEL.watched, numericValue: movies.watched, displayValue: movies.watched.toLocaleString(), color: 'var(--accent-green)' },
    { label: MOVIE_STATE_LABEL.watchlist, numericValue: movies.watchlist, displayValue: movies.watchlist.toLocaleString(), color: 'var(--accent-blue)' }
   ]} />

   <TimeSpent watchTime={movies.watch_time} rewatchTime={movies.rewatch_time} since={since} hasWatches={movies.watched > 0} />
  </div>
 );
}
