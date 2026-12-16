/**
 * The seasons of a show in the details view. Opens on the season holding the
 * next episode to watch and scrolls to it, so catching up is one click.
 * Saves go through useEpisodeActions; this only decides what's open.
 */
'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Episode, MediaDetail, Season } from '@/types/media';
import { SeasonAccordion, seasonName } from './SeasonAccordion';
import { useEpisodeActions } from '@/hooks/useEpisodeActions';

interface SeasonListProps {
 showId: number;
 seasons: Season[];
 nextEpisodeId: number | null;
 /** The show is stopped: unfinished seasons' progress bars turn red. */
 stopped?: boolean;
 setDetails: React.Dispatch<React.SetStateAction<MediaDetail | null>>;
}

/** Regular seasons in order, specials last. */
function sortSeasons(seasons: Season[]): Season[] {
 return [...seasons].sort((a, b) => {
  if (a.season_number === 0) return 1;
  if (b.season_number === 0) return -1;
  return a.season_number - b.season_number;
 });
}

export function SeasonList({ showId, seasons, nextEpisodeId, stopped = false, setDetails }: SeasonListProps) {
 const sorted = useMemo(() => sortSeasons(seasons), [seasons]);
 const actions = useEpisodeActions(showId, setDetails);

 // Open the season with the next episode when the show first opens
 const [expanded, setExpanded] = useState<number[]>(() => {
  const s = seasons.find(season => season.episodes.some(e => e.id === nextEpisodeId));
  return s ? [s.id] : [];
 });

 // Bring the next episode into view once, on open
 useEffect(() => {
  if (nextEpisodeId === null) return;
  const el = document.getElementById(`episode-${nextEpisodeId}`);
  // Only where the seasons scroll in their own column (wide screens). On
  // phones the whole card scrolls, and jumping would hide the title and actions.
  const column = el?.closest('.modal-column-seasons');
  if (!el || !column || getComputedStyle(column).overflowY === 'visible') return;
  const top = el.offsetTop - column.clientHeight / 2 + el.clientHeight / 2;
  column.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  // Only on first render: later changes to "next up" shouldn't yank the scroll
  // eslint-disable-next-line react-hooks/exhaustive-deps
 }, []);

 // Unwatched, aired, regular episodes in watch order: "up to here" is only
 // offered past the first of them (on the first it would equal the toggle)
 const firstOpenKey = useMemo(() => {
  for (const s of sorted) {
   if (s.is_specials || s.season_number === 0) continue;
   for (const e of s.episodes) if (!e.is_watched && !e.is_special && e.is_aired) return e.id;
  }
  return null;
 }, [sorted]);

 const canWatchUpTo = (ep: Episode) => {
  const season = sorted.find(s => s.episodes.some(e => e.id === ep.id));
  if (!season || season.is_specials || season.season_number === 0 || ep.is_special) return false;
  return firstOpenKey !== null && ep.id !== firstOpenKey && !ep.is_watched && isAfterFirstOpen(ep);
 };

 // True when ep comes after the first unwatched episode in watch order
 function isAfterFirstOpen(ep: Episode): boolean {
  let seenFirst = false;
  for (const s of sorted) {
   for (const e of s.episodes) {
    if (e.id === firstOpenKey) seenFirst = true;
    if (e.id === ep.id) return seenFirst;
   }
  }
  return false;
 }

 if (sorted.length === 0) return null;

 return (
  <section aria-labelledby={`seasons-${showId}`}>
   <h3 id={`seasons-${showId}`} className="t-eyebrow section-label">Seasons</h3>
   <div className="season-stack">
    {sorted.map(season => (
     <SeasonAccordion
      key={season.id}
      season={season}
      isExpanded={expanded.includes(season.id)}
      nextEpisodeId={nextEpisodeId}
      stopped={stopped}
      canWatchUpTo={canWatchUpTo}
      onToggleExpand={id => setExpanded(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])}
      onToggleSeasonWatched={(s, allWatched) => actions.toggleSeason(s.id, seasonName(s), allWatched)}
      onToggleEpisodeWatched={actions.toggleEpisode}
      onRateEpisode={actions.rateEpisode}
      onWatchUpTo={actions.watchUpTo}
     />
    ))}
   </div>
  </section>
 );
}
