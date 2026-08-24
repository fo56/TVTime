import React from 'react';
import Link from 'next/link';
import DashboardShowsStats from '@/components/dashboard/DashboardShowsStats';
import DashboardMoviesStats from '@/components/dashboard/DashboardMoviesStats';
import { formatTime } from '@/utils/formatTime';

// Interfaces mapping to /api/stats response
export interface DashboardStats {
  shows: {
    total: number;
    up_to_date: number;
    continuing: number;
    stopped: number;
    watch_later: number;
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
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/stats`, { cache: 'no-store' });
  if (!res.ok) throw new Error('Failed to fetch stats');
  return res.json();
}



export default async function Home() {
  const stats = await getStats();

  return (
    <div style={{ 
      display: 'grid', 
      gridTemplateColumns: 'minmax(300px, 400px) 1fr', 
      gap: 'var(--spacing-xxl)', 
      padding: 'var(--spacing-xl) var(--spacing-xxl)',
      height: 'calc(100vh - 72px)', 
      overflow: 'hidden'
    }}>
      
      {/* Left Column: Statistics */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-xl)', overflowY: 'auto', paddingRight: 'var(--spacing-md)' }}>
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

        {/* Currently Watching Placeholder */}
        <div style={{
          backgroundColor: 'var(--colors-surface-soft)',
          borderRadius: 'var(--rounded-lg)',
          border: '1px dashed var(--colors-hairline)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flex: 1
        }}>
          <div className="t-body" style={{ color: 'var(--colors-ink)', opacity: 0.5 }}>
            Currently Watching Shows (Coming Soon)
          </div>
        </div>
      </div>

    </div>
  );
}
