/**
 * One episode in a season: number, name, air date, runtime, rating and the
 * watched toggle. Episodes that haven't aired yet are dimmed and say when
 * they air. "Up to here" marks this and every earlier aired episode watched.
 * Controlled: the parent owns the episode and does every save.
 */
import React from 'react';
import { CheckCheck } from 'lucide-react';
import { Episode } from '@/types/media';
import RatingStars from '../media/RatingStars';
import { WatchToggle } from './WatchToggle';
import { formatDateOnly } from '@/utils/dates';

interface EpisodeRowProps {
 episode: Episode;
 isNext: boolean;
 onToggleWatched: (ep: Episode) => void;
 onRate: (ep: Episode, rating: number) => void;
 /** Absent for the first unwatched episode in order, where it would do the same as the toggle. */
 onWatchUpTo?: (ep: Episode) => void;
}

export function EpisodeRow({ episode, isNext, onToggleWatched, onRate, onWatchUpTo }: EpisodeRowProps) {
 const date = formatDateOnly(episode.air_date);
 const label = episode.name || `Episode ${episode.episode_number}`;
 const meta = [
  !episode.is_aired && date ? `Airs ${date}` : date ?? 'Air date unknown',
  episode.runtime ? `${episode.runtime} min` : null,
 ].filter(Boolean).join(' · ');

 return (
  <div className="panel-row episode-row" data-unaired={!episode.is_aired || undefined} data-next={isNext || undefined} id={`episode-${episode.id}`}>
   <div className="episode-row-text">
    <div className="episode-row-title">
     {episode.episode_number}. {label}
     {isNext && <span className="episode-next-tag">Next up</span>}
    </div>
    <div className="episode-row-meta">{meta}</div>
   </div>

   <div className="episode-row-actions">
    {onWatchUpTo && !episode.is_watched && (
     <button
      type="button"
      className="btn btn-ghost btn-sm episode-upto"
      onClick={() => onWatchUpTo(episode)}
      title="Mark this and every earlier episode watched"
      aria-label={`Mark everything up to episode ${episode.episode_number} watched`}
     >
      <CheckCheck size={14} /><span className="episode-upto-label">Up to here</span>
     </button>
    )}
    <RatingStars rating={episode.user_rating} onRate={r => onRate(episode, r)} size={16} gap={2} />
    <WatchToggle watched={episode.is_watched} count={episode.watched_count} what={`episode ${episode.episode_number}`} onToggle={() => onToggleWatched(episode)} />
   </div>
  </div>
 );
}
