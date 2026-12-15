import React from 'react';
import HoverStackedBar from '@/components/dashboard/HoverStackedBar';
import TimeSpent from '@/components/dashboard/TimeSpent';

interface ShowsStats {
 total: number;
 up_to_date: number;
 continuing: number;
 stopped: number;
 not_started: number;
}

interface EpisodesStats {
 total: number;
 watched: number;
 watch_time: number;
 rewatch_time: number;
 time_to_complete: number;
}

interface DashboardShowsStatsProps {
 since: string | null;
 shows: ShowsStats;
 episodes: EpisodesStats;
}

export default function DashboardShowsStats({ shows, episodes, since }: DashboardShowsStatsProps) {
 return (
  <div>
   <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '8px' }}>
    <h2 className="t-headline" style={{ fontWeight: 500 }}>Shows</h2>
    <div className="t-headline" style={{ fontWeight: 300, opacity: 0.8 }}>{shows.total.toLocaleString()}</div>
   </div>
   
   <HoverStackedBar items={[
    { label: 'Continuing', numericValue: shows.continuing, displayValue: shows.continuing.toLocaleString(), color: '#A7C7E7' },
    { label: 'Up to Date / Finished', numericValue: shows.up_to_date, displayValue: shows.up_to_date.toLocaleString(), color: '#B2E0C9' },
    { label: 'Stopped', numericValue: shows.stopped, displayValue: shows.stopped.toLocaleString(), color: '#F4C2C2' },
    { label: 'Not Started', numericValue: shows.not_started, displayValue: shows.not_started.toLocaleString(), color: '#D1D1E9' }
   ]} />

   <TimeSpent watchTime={episodes.watch_time} rewatchTime={episodes.rewatch_time} since={since} />
  </div>
 );
}
