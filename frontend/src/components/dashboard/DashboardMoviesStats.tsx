/**
 * Dashboard stats card for movies, as a FlipCard: the front has the total and
 * a Watched / Watchlist bar, the back has time spent. Numbers come from
 * GET /api/stats; this only lays them out.
 */
import React from 'react';
import FlipCard from '@/components/dashboard/FlipCard';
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
  <FlipCard
   label="Movies"
   serial="02"
   accent="var(--accent-lilac)"
   frontHint="time spent"
   backHint="movie count"
   // Half a wobble cycle behind the shows card, so they take turns
   wobbleDelay="3s"
   front={
    <>
     <div className="flip-card-figure">
      <span className="flip-card-number">{movies.total.toLocaleString()}</span>
      <span className="t-body-sm muted">{movies.total === 1 ? 'movie' : 'movies'}</span>
     </div>
     <HoverStackedBar items={[
      { label: MOVIE_STATE_LABEL.watched, numericValue: movies.watched, displayValue: movies.watched.toLocaleString(), color: 'var(--accent-green)' },
      { label: MOVIE_STATE_LABEL.watchlist, numericValue: movies.watchlist, displayValue: movies.watchlist.toLocaleString(), color: 'var(--accent-blue)' }
     ]} />
    </>
   }
   back={<TimeSpent watchTime={movies.watch_time} rewatchTime={movies.rewatch_time} since={since} hasWatches={movies.watched > 0} />}
  />
 );
}
