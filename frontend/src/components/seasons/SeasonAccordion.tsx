/**
 * One season: a header that opens and closes the episode list (a real
 * button with aria-expanded, so it works from the keyboard) and, beside it,
 * the toggle that marks the whole season.
 * Controlled: the parent owns which seasons are open and does every save.
 */
import React from 'react';
import { ChevronDown } from 'lucide-react';
import { Episode, Season } from '@/types/media';
import { EpisodeRow } from './EpisodeRow';
import { WatchToggle } from './WatchToggle';
import { yearOf } from '@/utils/dates';

interface SeasonAccordionProps {
 season: Season;
 isExpanded: boolean;
 nextEpisodeId: number | null;
 /** Episodes before this one in watch order that are still unwatched exist, so "up to here" helps. */
 canWatchUpTo: (ep: Episode) => boolean;
 onToggleExpand: (seasonId: number) => void;
 onToggleSeasonWatched: (season: Season, allWatched: boolean) => void;
 onToggleEpisodeWatched: (ep: Episode) => void;
 onRateEpisode: (ep: Episode, rating: number) => void;
 onWatchUpTo: (ep: Episode) => void;
}

export function seasonName(season: Season): string {
 return season.season_number === 0 ? 'Specials' : season.name || `Season ${season.season_number}`;
}

export function SeasonAccordion({ season, isExpanded, nextEpisodeId, canWatchUpTo, onToggleExpand, onToggleSeasonWatched, onToggleEpisodeWatched, onRateEpisode, onWatchUpTo }: SeasonAccordionProps) {
 const eps = season.episodes || [];
 const allWatched = eps.length > 0 && eps.every(ep => ep.is_watched);
 const minWatchCount = allWatched ? Math.min(...eps.map(ep => ep.watched_count || 1)) : 0;
 const watched = eps.filter(e => e.is_watched).length;
 const year = yearOf(eps[0]?.air_date);
 const name = seasonName(season);
 const panelId = `season-panel-${season.id}`;

 return (
  <div className="panel">
   <div className="panel-row season-header">
    <button
     type="button"
     className="season-header-button"
     onClick={() => onToggleExpand(season.id)}
     aria-expanded={isExpanded}
     aria-controls={panelId}
    >
     <span className="season-header-text">
      <span className="season-header-title">{name}{year ? ` (${year})` : ''}</span>
      <span className="season-header-meta">{watched}/{eps.length} episodes watched</span>
     </span>
     <ChevronDown size={18} className="season-chevron" data-open={isExpanded || undefined} aria-hidden="true" />
    </button>
    <WatchToggle watched={allWatched} count={minWatchCount} what={name} onToggle={() => onToggleSeasonWatched(season, allWatched)} />
   </div>

   {isExpanded && (
    <div className="rise-in panel-divided" id={panelId}>
     {eps.map(ep => (
      <EpisodeRow
       key={ep.id}
       episode={ep}
       isNext={ep.id === nextEpisodeId}
       onToggleWatched={onToggleEpisodeWatched}
       onRate={onRateEpisode}
       onWatchUpTo={canWatchUpTo(ep) ? onWatchUpTo : undefined}
      />
     ))}
    </div>
   )}
  </div>
 );
}
