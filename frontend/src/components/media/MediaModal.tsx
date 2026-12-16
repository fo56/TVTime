/**
 * The details view of one show or movie, in a Dialog. Fetches the full
 * payload (seasons and episodes for shows), polls while a newly added title
 * is still syncing from TMDB, and holds that payload as the state every
 * child edits in place (header actions, seasons).
 *
 * Doesn't do any saving itself: see MediaDetailsHeader and SeasonList.
 */
'use client';

import React, { useEffect, useId, useState } from 'react';
import toast from 'react-hot-toast';
import { MediaDetail, ShowDetail } from '@/types/media';
import { SeasonList } from '@/components/seasons/SeasonList';
import { MediaDetailsHeader } from './MediaDetailsHeader';
import { ModalSkeleton } from '@/components/skeletons/Skeletons';
import { Dialog } from '@/components/ui/Dialog';
import { Poster } from './Poster';
import { TmdbLink } from './TmdbLink';
import { api, errorMessage, notifyLibraryUpdated } from '@/utils/api';

interface MediaModalProps {
 isOpen: boolean;
 onClose: () => void;
 type: 'show' | 'movie';
 id: number | null;
}

const SYNC_POLL_MS = 1000;
const SYNC_POLL_ATTEMPTS = 15;
const SYNCING_TITLE = 'Loading...';

type LoadState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready' };

export function MediaModal({ isOpen, onClose, type, id }: MediaModalProps) {
 const [details, setDetails] = useState<MediaDetail | null>(null);
 const [load, setLoad] = useState<LoadState>({ status: 'loading' });
 const titleId = useId();
 // The id being shown; kept through the exit animation, when the parent may already have cleared `id`
 const [shownId, setShownId] = useState(id);
 if (id !== null && id !== shownId) setShownId(id);

 // Opening (or switching titles) starts a fresh load; set during render so the
 // skeleton shows on the very first frame instead of the previous title
 const [loadKey, setLoadKey] = useState<string | null>(null);
 const wantKey = isOpen && id !== null ? `${type}-${id}` : null;
 if (wantKey !== null && wantKey !== loadKey) {
  setLoadKey(wantKey);
  setLoad({ status: 'loading' });
 }

 useEffect(() => {
  if (!isOpen || id === null) return;
  let alive = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let attempts = 0;
  let polled = false;

  const fetchDetails = async () => {
   try {
    const data = await api<MediaDetail>(`/${type}s/${id}`);
    if (!alive) return;
    setDetails(data);
    if (data.title === SYNCING_TITLE) {
     // Just added: TMDB details are still on their way
     polled = true;
     attempts += 1;
     if (attempts < SYNC_POLL_ATTEMPTS) {
      timer = setTimeout(fetchDetails, SYNC_POLL_MS);
     } else {
      setLoad({ status: 'error', message: "TMDB hasn't sent this title's details yet. Check your connection, then try Sync library in settings." });
     }
     return;
    }
    if (polled) notifyLibraryUpdated();
    setLoad({ status: 'ready' });
   } catch (err) {
    if (alive) setLoad({ status: 'error', message: errorMessage(err, "Couldn't load this title") });
   }
  };
  void fetchDetails();

  return () => {
   alive = false;
   clearTimeout(timer);
  };
 }, [isOpen, id, type]);

 const restore = async () => {
  try {
   await api(`/${type}s/${shownId}/restore`, { method: 'POST' });
   setDetails(prev => (prev ? { ...prev, is_removed: false } : prev));
   notifyLibraryUpdated();
   toast.success('Back in your library');
  } catch (err) {
   toast.error(errorMessage(err, "Couldn't add it back"));
  }
 };

 const ready = load.status === 'ready' && details !== null;
 const removed = ready && details.is_removed;
 const layout = !ready ? 'media-modal-compact' : removed ? 'media-modal-compact' : 'media-modal modal-inner-layout';

 return (
  <Dialog isOpen={isOpen} onClose={onClose} labelledBy={ready ? titleId : undefined} label="Title details" className={`hide-scrollbar ${layout}`}>
   <button type="button" className="modal-close" onClick={onClose} aria-label="Close">&times;</button>

   {load.status === 'loading' ? (
    <ModalSkeleton />
   ) : load.status === 'error' || !details ? (
    <div className="modal-message">
     <h2 className="t-headline">Couldn&apos;t open this title</h2>
     <p className="t-body">{load.status === 'error' ? load.message : 'Something went wrong.'}</p>
    </div>
   ) : removed ? (
    <div className="removed-view">
     <Poster path={details.poster_path} title={details.title} size="detail" className="removed-view-poster" eager />
     <div className="removed-view-body">
      <div className="t-eyebrow section-label">{type === 'show' ? 'Show' : 'Movie'} · not in your library</div>
      <h2 id={titleId} className="t-display-md">{details.title}</h2>
      {details.year && <span className="pricing-tab chip">{details.year}</span>}
      {details.overview && <p className="t-body removed-view-overview">{details.overview}</p>}
      <TmdbLink type={type} tmdbId={details.tmdb_id} />
      <div className="removed-view-actions">
       <button type="button" className="btn btn-primary" onClick={restore}>Add back to library</button>
      </div>
     </div>
    </div>
   ) : (
    <>
     <MediaDetailsHeader details={details} type={type} id={shownId as number} titleId={titleId} setDetails={setDetails} onClose={onClose} />
     {type === 'show' && 'seasons' in details && (
      <div className="modal-column-seasons hide-scrollbar">
       <SeasonList showId={shownId as number} seasons={details.seasons} nextEpisodeId={(details as ShowDetail).next_episode_id} stopped={(details as ShowDetail).status === 'stopped'} setDetails={setDetails} />
      </div>
     )}
    </>
   )}
  </Dialog>
 );
}
