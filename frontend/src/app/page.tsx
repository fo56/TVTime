/**
 * Dashboard (server-rendered): watch stats on the left, the greeting and the
 * Recently watched / Watching / Upcoming poster tabs on the right. Fetches
 * through SERVER_API_URL. Holds no business logic: which shows are watching
 * or upcoming is decided by the API.
 */
import React from 'react';
import Link from 'next/link';
import DashboardShowsStats from '@/components/dashboard/DashboardShowsStats';
import DashboardMoviesStats from '@/components/dashboard/DashboardMoviesStats';
import { daysSince, formatDuration, formatMonthYear } from '@/utils/formatTime';
import { SERVER_API_URL } from '@/utils/serverApiUrl';
import FitHeight from '@/components/dashboard/FitHeight';
import WatchShelf, { DashboardShows, RecentItem } from '@/components/dashboard/WatchShelf';

// Interfaces mapping to /api/stats response
export interface DashboardStats {
 first_watched_at: string | null;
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

// Shows split into "watching" (aired episodes left) and "upcoming" (caught up, more coming)
async function getDashboardShows(): Promise<DashboardShows> {
 const res = await fetch(`${SERVER_API_URL}/shows/dashboard`, { cache: 'no-store' });
 if (!res.ok) throw new Error('Failed to fetch dashboard shows');
 return res.json();
}

export default async function Home() {
 // Independent requests, so fetch them in parallel rather than one after the other
 const [stats, recentlyWatched, dashboardShows] = await Promise.all([getStats(), getRecentlyWatched(), getDashboardShows()]);

 const totalMinutes = stats.episodes.watch_time + stats.episodes.rewatch_time + stats.movies.watch_time + stats.movies.rewatch_time;
 const hasWatches = stats.episodes.watched + stats.movies.watched > 0;
 // Watch time as a share of every minute since the first logged watch: the
 // easiest way to feel how big the total is
 const spanDays = daysSince(stats.first_watched_at);
 const share = spanDays ? (totalMinutes / (spanDays * 24 * 60)) * 100 : null;
 const sharePercent = share === null || totalMinutes === 0 ? null : share < 1 ? share.toFixed(1) : Math.round(share).toString();

 return (
  <div className="dashboard-layout">
   <FitHeight className="dashboard-stats">
    <DashboardShowsStats shows={stats.shows} episodes={stats.episodes} since={stats.first_watched_at} />
    <DashboardMoviesStats movies={stats.movies} since={stats.first_watched_at} />
   </FitHeight>

   <div className="dashboard-main">
    <div>
     <h1 className="t-hero dashboard-hero-title">Your TVTime universe.</h1>
     <p className="t-body-lg muted dashboard-hero-text">
      {totalMinutes > 0 ? (
       <>
        you&apos;ve successfully avoided reality for {formatDuration(totalMinutes)}.
        {sharePercent !== null && stats.first_watched_at && <> that&apos;s about {sharePercent}% of all your time since {formatMonthYear(stats.first_watched_at)}.</>} touch grass maybe?
       </>
      ) : hasWatches ? (
       <>you&apos;ve watched things, but we don&apos;t know how long they run yet. sync your library (settings menu) to see your watch time.</>
      ) : (
       <>nothing watched yet. search for a show or movie above to get started.</>
      )}
     </p>
     <div className="page-header-actions">
      <Link href="/shows" className="btn btn-primary">Browse shows</Link>
      <Link href="/movies" className="btn btn-secondary">Browse movies</Link>
     </div>
    </div>

    <WatchShelf recent={recentlyWatched} shows={dashboardShows} />
   </div>
  </div>
 );
}
