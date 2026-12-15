import React from 'react';
import Link from 'next/link';
import DashboardShowsStats from '@/components/dashboard/DashboardShowsStats';
import DashboardMoviesStats from '@/components/dashboard/DashboardMoviesStats';
import { formatTime } from '@/utils/formatTime';
import { SERVER_API_URL } from '@/utils/serverApiUrl';
import FitHeight from '@/components/dashboard/FitHeight';
import RecentlyWatched, { RecentItem } from '@/components/dashboard/RecentlyWatched';

// Interfaces mapping to /api/stats response
export interface DashboardStats {
 shows: {
  total: number;
  up_to_date: number;
  continuing: number;
  stopped: number;
  not_started: number;
 };
 episodes: {
  total: number;
  watched: number;
  watch_time: number;
  rewatch_time: number;
  time_to_complete: number;
 };
 movies: {
  total: number;
  watched: number;
  watch_time: number;
  rewatch_time: number;
  watchlist: number;
 };
}

async function getStats(): Promise<DashboardStats> {
 const res = await fetch(`${SERVER_API_URL}/stats`, { cache: 'no-store' });
 if (!res.ok) throw new Error('Failed to fetch stats');
 return res.json();
}


// Most recently watched shows/movies for the poster grid (see dashboard_service.py)
async function getRecentlyWatched(): Promise<RecentItem[]> {
 const res = await fetch(`${SERVER_API_URL}/dashboard/recent`, { cache: 'no-store' });
 if (!res.ok) throw new Error('Failed to fetch recently watched');
 return res.json();
}

export default async function Home() {
 // Independent requests, so fetch them in parallel rather than one after the other
 const [stats, recentlyWatched] = await Promise.all([getStats(), getRecentlyWatched()]);

 return (
  <div className="dashboard-layout">
   
   {/* Left Column: Statistics */}
   <FitHeight className="dashboard-stats" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-xl)' }}>
    <DashboardShowsStats shows={stats.shows} episodes={stats.episodes} />
    <DashboardMoviesStats movies={stats.movies} />
   </FitHeight>

   {/* Right Column: Hero & Recently Watched */}
   <div className="dashboard-main" style={{
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-xxl)',
    minWidth: 0
   }}>
    {/* Hero Section */}
    <div>
     <h1 className="t-hero" style={{ marginBottom: 'var(--spacing-md)' }}>Your TVTime Universe.</h1>
     <p className="t-body-lg" style={{ color: 'var(--colors-text-muted)', marginBottom: 'var(--spacing-xl)', maxWidth: '60ch' }}>
      you've successfully avoided reality for {formatTime(stats.episodes.watch_time + stats.episodes.rewatch_time + stats.movies.watch_time + stats.movies.rewatch_time)}. touch grass maybe?
     </p>
     <div style={{ display: 'flex', gap: 'var(--spacing-sm)' }}>
      <Link href="/shows" className="btn btn-primary">
       Browse Shows
      </Link>
      <Link href="/movies" className="btn btn-secondary">
       Browse Movies
      </Link>
     </div>
    </div>

    <RecentlyWatched items={recentlyWatched} />
   </div>

  </div>
 );
}
