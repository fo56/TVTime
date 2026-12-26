/**
 * One season: a header that opens and closes the episode list (a real
 * button with aria-expanded, so it works from the keyboard) and, beside it,
 * the toggle that marks the whole season.
 * Controlled: the parent owns which seasons are open and does every save.
 *
 * A season that hasn't aired (TMDB lists it with no episodes yet, or every
 * episode is dated in the future) says so instead of "0/0 episodes watched",
 * and has no watched toggle: there's nothing to mark yet. One with no
 * episodes at all doesn't open either.
 */
import React from 'react';
import { ChevronDown } from 'lucide-react';
import { Episode, Season } from '@/types/media';
import { EpisodeRow } from './EpisodeRow';
import { WatchToggle } from './WatchToggle';
import { formatDateOnly, yearOf } from '@/utils/dates';

interface SeasonAccordionProps {
 season: Season;
 isExpanded: boolean;
 nextEpisodeId: number | null;
 /** The show is stopped: an unfinished season's bar turns red. */
 stopped?: boolean;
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

/** "3/8 episodes watched", or what we know about a season that hasn't aired. */
function seasonMeta(eps: Episode[], watched: number, notAired: boolean): string {
 if (eps.length === 0) return 'Not aired yet';
 if (!notAired) return `${watched}/${eps.length} episodes watched`;
 const premiere = formatDateOnly(eps[0].air_date);
 const count = `${eps.length} episode${eps.length === 1 ? '' : 's'}`;
 return premiere ? `${count} · airs ${premiere}` : `${count} · not aired yet`;
}

export function SeasonAccordion({ season, isExpanded, nextEpisodeId, stopped = false, canWatchUpTo, onToggleExpand, onToggleSeasonWatched, onToggleEpisodeWatched, onRateEpisode, onWatchUpTo }: SeasonAccordionProps) {
 const eps = season.episodes || [];
 // "All watched" means every aired episode (all of them if none has aired),
 // the same episodes the season watch/rewatch acts on in the API
 const airedEps = eps.filter(ep => ep.is_aired);
 const countedEps = airedEps.length > 0 ? airedEps : eps;
 const allWatched = countedEps.length > 0 && countedEps.every(ep => ep.is_watched);
 const minWatchCount = allWatched ? Math.min(...countedEps.map(ep => ep.watched_count || 1)) : 0;
 const watched = eps.filter(e => e.is_watched).length;
 const year = yearOf(eps[0]?.air_date);
 const name = seasonName(season);
 const panelId = `season-panel-${season.id}`;
 const isEmpty = eps.length === 0;
 // Nothing aired and nothing watched: no toggle. (Something watched early
 // keeps it, so it can still be unwatched.)
 const notAired = eps.every(ep => !ep.is_aired);
 const showToggle = !(notAired && watched === 0);
 const titleText = (
  <span className="season-header-text">
   <span className="season-header-title">{name}{year ? ` (${year})` : ''}</span>
   <span className="season-header-meta">{seasonMeta(eps, watched, notAired)}</span>
  </span>
 );

 return (
  <div className="panel">
   <div className="panel-row season-header">
    {isEmpty ? (
     <div className="season-header-button" data-static>{titleText}</div>
    ) : (
     <button
      type="button"
      className="season-header-button"
      onClick={() => onToggleExpand(season.id)}
      aria-expanded={isExpanded}
      aria-controls={panelId}
     >
      {titleText}
      <ChevronDown size={18} className="season-chevron" data-open={isExpanded || undefined} aria-hidden="true" />
     </button>
    )}
    {showToggle ? (
     <WatchToggle watched={allWatched} count={minWatchCount} what={name} onToggle={() => onToggleSeasonWatched(season, allWatched)} />
    ) : (
     // Keeps the chevrons of every season lined up
     <span className="check-toggle check-toggle-sm season-toggle-spacer" aria-hidden="true" />
    )}
    {/* Share of the season watched, along the bottom of the header, in the
        status colours: blue while watching, green when done, red when the
        show is stopped. The meta line says the same in words, so screen
        readers skip it. */}
    {watched > 0 && (
     <span className="season-progress" data-state={allWatched ? 'done' : stopped ? 'stopped' : 'watching'} aria-hidden="true">
      <span style={{ width: `${(watched / eps.length) * 100}%` }} />
     </span>
    )}
   </div>

   {isExpanded && !isEmpty && (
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
