import React from 'react';
import Link from 'next/link';
import DashboardShowsStats from '@/components/dashboard/DashboardShowsStats';
import DashboardMoviesStats from '@/components/dashboard/DashboardMoviesStats';
import DashboardShowsList from '@/components/dashboard/DashboardShowsList';
import { formatTime } from '@/utils/formatTime';
import { SERVER_API_URL } from '@/utils/serverApiUrl';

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

async function getDashboardShows() {
 const res = await fetch(`${SERVER_API_URL}/shows/dashboard`, { cache: 'no-store' });
 if (!res.ok) throw new Error('Failed to fetch dashboard shows');
 return res.json();
}

export default async function Home() {
 const stats = await getStats();
 const dashboardShows = await getDashboardShows();

 return (
  <div className="dashboard-layout" style={{ 
   padding: 'var(--spacing-xl) var(--spacing-xxl)',
   minHeight: 'calc(100vh - 72px)'
  }}>
   
   {/* Left Column: Statistics */}
   <div className="hide-scrollbar" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-xl)', paddingRight: 'var(--spacing-md)', maxHeight: 'calc(100vh - 120px)', overflowY: 'auto' }}>
    <DashboardShowsStats shows={stats.shows} episodes={stats.episodes} />
    <DashboardMoviesStats movies={stats.movies} />
   </div>

   {/* Right Column: Hero & Currently Watching Placeholder */}
   <div style={{
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-xxl)'
   }}>
    {/* Hero Section */}
    <div>
     <h1 className="t-display-xl" style={{ marginBottom: '16px', letterSpacing: '-2px' }}>Your TVTime Universe.</h1>
     <p className="t-body" style={{ color: 'var(--colors-ink)', opacity: 0.7, marginBottom: '24px', lineHeight: 1.5 }}>
      you've successfully avoided reality for {formatTime(stats.episodes.watch_time + stats.episodes.rewatch_time + stats.movies.watch_time + stats.movies.rewatch_time)}. touch grass maybe?
     </p>
     <div style={{ display: 'flex', gap: '12px' }}>
      <Link href="/shows" className="btn btn-primary" style={{ padding: '8px 16px', fontSize: 'var(--typography-body-sm)' }}>
       Browse Shows
      </Link>
      <Link href="/movies" className="btn btn-secondary" style={{ padding: '8px 16px', fontSize: 'var(--typography-body-sm)' }}>
       Browse Movies
      </Link>
     </div>
    </div>

    {/* Currently Watching and Upcoming */}
    <div style={{
     backgroundColor: 'var(--colors-surface-soft)',
     borderRadius: 'var(--rounded-lg)',
     border: '1px dashed var(--colors-hairline)',
     display: 'flex',
     padding: '24px',
     flex: 1
    }}>
     <DashboardShowsList 
      currentlyWatching={dashboardShows.currently_watching} 
      upcoming={dashboardShows.upcoming} 
     />
    </div>
   </div>

  </div>
 );
}
