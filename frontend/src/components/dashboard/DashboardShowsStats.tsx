/**
 * Dashboard stats card for shows, as a FlipCard: the front has the total and
 * a status bar (Watching / Up to date / Stopped / Not started), the back has
 * time spent. Numbers come from GET /api/stats; this only lays them out.
 * Colours match the status badges on cards.
 */
import React from 'react';
import FlipCard from '@/components/dashboard/FlipCard';
import HoverStackedBar from '@/components/dashboard/HoverStackedBar';
import TimeSpent from '@/components/dashboard/TimeSpent';
import { SHOW_STATUS_LABEL } from '@/utils/labels';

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
  <FlipCard
   label="Shows"
   serial="01"
   accent="var(--accent-blue)"
   frontHint="time spent"
   backHint="show count"
   front={
    <>
     <div className="flip-card-figure">
      <span className="flip-card-number">{shows.total.toLocaleString()}</span>
      <span className="t-body-sm muted">{shows.total === 1 ? 'show' : 'shows'}</span>
     </div>
     <HoverStackedBar items={[
      { label: SHOW_STATUS_LABEL.continuing, numericValue: shows.continuing, displayValue: shows.continuing.toLocaleString(), color: 'var(--accent-blue)' },
      { label: SHOW_STATUS_LABEL.up_to_date, numericValue: shows.up_to_date, displayValue: shows.up_to_date.toLocaleString(), color: 'var(--accent-green)' },
      { label: SHOW_STATUS_LABEL.stopped, numericValue: shows.stopped, displayValue: shows.stopped.toLocaleString(), color: 'var(--accent-red)' },
      { label: SHOW_STATUS_LABEL.not_started, numericValue: shows.not_started, displayValue: shows.not_started.toLocaleString(), color: 'var(--accent-lilac)' }
     ]} />
    </>
   }
   back={<TimeSpent watchTime={episodes.watch_time} rewatchTime={episodes.rewatch_time} since={since} hasWatches={episodes.watched > 0} />}
  />
 );
}
