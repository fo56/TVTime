/**
 * Watching and rating episodes of one show, for the details view (season
 * list, episode rows, the "Next up" button). Each action calls the API, then
 * patches the open show in place so nothing has to re-fetch, and fires
 * `library-updated` so the grids and dashboard catch up.
 *
 * Doesn't decide show status or "next up": both come back from the API.
 * Failures show a toast and leave the screen as it was.
 */
'use client';

import React, { useCallback } from 'react';
import toast from 'react-hot-toast';
import { Episode, MediaDetail, ShowDetail } from '@/types/media';
import { api, errorMessage, notifyLibraryUpdated } from '@/utils/api';
import { chooseAction } from '@/components/ui/ConfirmDialog';
import { undoToast } from '@/components/ui/undoToast';

type SetDetails = React.Dispatch<React.SetStateAction<MediaDetail | null>>;
type WatchAction = 'watch' | 'unwatch' | 'rewatch';

interface WatchResponse { status: string; is_watched: boolean; show_status: string | null }
/** The season call also says which episodes it changed (unaired and already-watched ones are skipped on "watch"). */
interface SeasonWatchResponse extends WatchResponse { episode_ids: number[] }
interface WatchUpToResponse { status: string; show_status: string | null; episode_ids: number[] }
interface RateResponse { status: string; show_rating: number | null }

const isCounted = (season: { season_number: number; is_specials: boolean }, ep?: Episode) =>
 !season.is_specials && season.season_number !== 0 && !ep?.is_special;

/** New watched_count after an action, mirroring the API's watch log. */
function nextCount(ep: Episode, action: WatchAction): number {
 if (action === 'unwatch') return 0;
 if (action === 'rewatch') return ep.watched_count + 1;
 return ep.watched_count === 0 ? 1 : ep.watched_count;
}

/**
 * Applies `change` to the episodes it returns a value for and recounts the
 * show's watched episodes. Specials never count (same rule as the API).
 */
function patchEpisodes(prev: MediaDetail | null, change: (ep: Episode) => Partial<Episode> | null, extra: Partial<ShowDetail> = {}): MediaDetail | null {
 if (!prev || !('seasons' in prev)) return prev;
 let watched = 0;
 const seasons = prev.seasons.map(season => ({
  ...season,
  episodes: season.episodes.map(ep => {
   const patch = change(ep);
   const next = patch ? { ...ep, ...patch } : ep;
   if (next.is_watched && isCounted(season, next)) watched += 1;
   return next;
  }),
 }));
 return { ...prev, seasons, watched_episode_count: watched, ...extra };
}

/** Asks "unwatch or rewatch?" for something already watched. Resolves null on Cancel. */
export function askUnwatchOrRewatch(what: string): Promise<WatchAction | null> {
 return chooseAction({
  title: `You've already watched ${what}`,
  message: 'Remove it from your history, or log another watch?',
  actions: [
   { key: 'unwatch', label: 'Unwatch', tone: 'secondary' },
   { key: 'rewatch', label: 'Log rewatch', tone: 'primary' },
  ],
 }) as Promise<WatchAction | null>;
}

export function useEpisodeActions(showId: number, setDetails: SetDetails) {
 /** Refreshes the show's next episode after a change (cheap: it's in the detail payload). */
 const refreshNextUp = useCallback(async () => {
  try {
   const fresh = await api<ShowDetail>(`/shows/${showId}`);
   setDetails(prev => (prev && 'seasons' in prev ? { ...prev, next_episode_id: fresh.next_episode_id } : prev));
  } catch {
   // Next up is a convenience; a failed refresh leaves the old one showing
  }
 }, [showId, setDetails]);

 /** Watches one episode, or asks unwatch/rewatch when it's already watched. */
 const toggleEpisode = useCallback(async (ep: Episode) => {
  const action: WatchAction | null = ep.is_watched ? await askUnwatchOrRewatch('this episode') : 'watch';
  if (!action) return;
  try {
   const data = await api<WatchResponse>(`/episodes/${ep.id}/watched`, { json: { action } });
   setDetails(prev => patchEpisodes(prev, e => e.id === ep.id ? { is_watched: data.is_watched, watched_count: nextCount(e, action) } : null, data.show_status ? { status: data.show_status } : {}));
   notifyLibraryUpdated();
   void refreshNextUp();
  } catch (err) {
   toast.error(errorMessage(err, "Couldn't update the episode"));
  }
 }, [setDetails, refreshNextUp]);

 /** Watches a whole season, or asks unwatch/rewatch when all of it is watched. */
 const toggleSeason = useCallback(async (seasonId: number, seasonName: string, allWatched: boolean) => {
  const action: WatchAction | null = allWatched ? await askUnwatchOrRewatch(seasonName) : 'watch';
  if (!action) return;
  try {
   const data = await api<SeasonWatchResponse>(`/shows/${showId}/seasons/${seasonId}/watched`, { json: { action } });
   const ids = new Set(data.episode_ids);
   setDetails(prev => patchEpisodes(prev, e => ids.has(e.id) ? { is_watched: data.is_watched, watched_count: nextCount(e, action) } : null, data.show_status ? { status: data.show_status } : {}));
   notifyLibraryUpdated();
   void refreshNextUp();
  } catch (err) {
   toast.error(errorMessage(err, "Couldn't update the season"));
  }
 }, [showId, setDetails, refreshNextUp]);

 /** Marks this episode and every aired, unwatched one before it as watched. */
 const watchUpTo = useCallback(async (ep: Episode) => {
  try {
   const data = await api<WatchUpToResponse>(`/shows/${showId}/episodes/${ep.id}/watch-up-to`, { method: 'POST' });
   const ids = new Set(data.episode_ids);
   setDetails(prev => patchEpisodes(prev, e => ids.has(e.id) ? { is_watched: true, watched_count: e.watched_count + 1 } : null, data.show_status ? { status: data.show_status } : {}));
   notifyLibraryUpdated();
   void refreshNextUp();
   toast.success(ids.size === 1 ? 'Marked 1 episode watched' : `Marked ${ids.size} episodes watched`);
  } catch (err) {
   toast.error(errorMessage(err, "Couldn't mark those episodes"));
  }
 }, [showId, setDetails, refreshNextUp]);

 /**
  * Rates an episode (0 clears the rating). Rating an unwatched episode also
  * marks it watched (API rule), so that gets a toast with Undo.
  */
 const rateEpisode = useCallback(async (ep: Episode, rating: number) => {
  const before = { user_rating: ep.user_rating, is_watched: ep.is_watched, watched_count: ep.watched_count };
  const marksWatched = rating > 0 && !ep.is_watched;
  setDetails(prev => patchEpisodes(prev, e => e.id === ep.id ? {
   user_rating: rating === 0 ? null : rating,
   ...(marksWatched ? { is_watched: true, watched_count: Math.max(1, e.watched_count) } : {}),
  } : null));
  try {
   const data = await api<RateResponse>(`/episodes/${ep.id}/rating`, { json: { rating } });
   setDetails(prev => (prev ? { ...prev, user_rating: data.show_rating } : prev));
   notifyLibraryUpdated();
   if (marksWatched) {
    void refreshNextUp();
    undoToast('Rated and marked watched', async () => {
     try {
      await api(`/episodes/${ep.id}/rating`, { json: { rating: before.user_rating ?? 0 } });
      const undone = await api<WatchResponse>(`/episodes/${ep.id}/watched`, { json: { action: 'unwatch' } });
      setDetails(prev => patchEpisodes(prev, e => e.id === ep.id ? before : null, undone.show_status ? { status: undone.show_status } : {}));
      notifyLibraryUpdated();
      void refreshNextUp();
     } catch (err) {
      toast.error(errorMessage(err, "Couldn't undo"));
     }
    });
   }
  } catch (err) {
   setDetails(prev => patchEpisodes(prev, e => e.id === ep.id ? before : null));
   toast.error(errorMessage(err, "Couldn't save the rating"));
  }
 }, [setDetails, refreshNextUp]);

 return { toggleEpisode, toggleSeason, watchUpTo, rateEpisode };
}
