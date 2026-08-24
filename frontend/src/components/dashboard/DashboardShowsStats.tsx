import React from 'react';
import HoverStackedBar from '@/components/dashboard/HoverStackedBar';
import { formatTime } from '@/utils/formatTime';

interface ShowsStats {
  total: number;
  up_to_date: number;
  continuing: number;
  stopped: number;
  watch_later: number;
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
  shows: ShowsStats;
  episodes: EpisodesStats;
}

export default function DashboardShowsStats({ shows, episodes }: DashboardShowsStatsProps) {
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '8px' }}>
        <h2 className="t-headline" style={{ fontWeight: 600 }}>Shows</h2>
        <div className="t-headline" style={{ fontWeight: 400, opacity: 0.8 }}>{shows.total.toLocaleString()}</div>
      </div>
      
      <HoverStackedBar items={[
        { label: 'Continuing', numericValue: shows.continuing, displayValue: shows.continuing.toLocaleString(), color: '#A7C7E7' },
        { label: 'Up to Date / Finished', numericValue: shows.up_to_date, displayValue: shows.up_to_date.toLocaleString(), color: '#B2E0C9' },
        { label: 'Stopped', numericValue: shows.stopped, displayValue: shows.stopped.toLocaleString(), color: '#F4C2C2' },
        { label: 'Not Started', numericValue: shows.not_started, displayValue: shows.not_started.toLocaleString(), color: '#D1D1E9' }
      ]} />

      <div style={{ marginTop: '16px', marginBottom: '8px' }}>
        <div className="t-body-sm" style={{ fontWeight: 500, opacity: 0.5, marginBottom: '4px' }}>Time Spent</div>
        <div className="t-body-lg" style={{ fontWeight: 500, marginBottom: '12px' }}>
          {formatTime(episodes.watch_time + episodes.rewatch_time)}
        </div>
        <HoverStackedBar 
          stackedLegend={true}
          items={[
            { label: 'Total Watch Time', numericValue: episodes.watch_time, displayValue: formatTime(episodes.watch_time), color: '#C3B1E1' },
            { label: 'Rewatch Time', numericValue: episodes.rewatch_time, displayValue: formatTime(episodes.rewatch_time), color: '#FDE1B2' }
          ]} 
        />
      </div>
    </div>
  );
}
