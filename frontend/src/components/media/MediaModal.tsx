/**
 * The details view of one show or movie, in a Dialog. Fetches the full
 * payload (seasons and episodes for shows), polls while a newly added title
 * is still syncing from TMDB, and holds that payload as the state every
 * child edits in place (header actions, seasons).
 *
 * Given a `sequence` (the titles of the grid or row it was opened from) it
 * shows back / forward arrows, also on the ← → keys, that step through it.
 * While the next title loads, the current one stays up, dimmed, so the card
 * doesn't jump to a skeleton between titles.
 *
 * Doesn't do any saving itself: see MediaDetailsHeader and SeasonList.
 */
'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { MediaDetail, ShowDetail, TitleRef } from '@/types/media';
import { SeasonList } from '@/components/seasons/SeasonList';
import { MediaDetailsHeader } from './MediaDetailsHeader';
import { ModalSkeleton } from '@/components/skeletons/Skeletons';
import { Dialog } from '@/components/ui/Dialog';
import { confirmAction } from '@/components/ui/ConfirmDialog';
import { Poster } from './Poster';
import { TmdbLink } from './TmdbLink';
import { api, errorMessage, notifyLibraryUpdated } from '@/utils/api';

interface MediaModalProps {
 isOpen: boolean;
 onClose: () => void;
 type: 'show' | 'movie';
 id: number | null;
 /** Titles the arrows step through, in order; the open title should be one of them. */
 sequence?: TitleRef[];
 /** An arrow (or ← →) picked another title from `sequence`. */
 onNavigate?: (title: TitleRef) => void;
}

const SYNC_POLL_MS = 1000;
const SYNC_POLL_ATTEMPTS = 15;
const SYNCING_TITLE = 'Loading...';

// 'switching': stepping to another title; the previous one stays up until it loads
type LoadState = { status: 'loading' } | { status: 'switching' } | { status: 'error'; message: string } | { status: 'ready' };

// Arrow keys keep their own meaning in fields, star ratings, sliders and menus
const KEEP_ARROWS = 'input, textarea, select, [contenteditable="true"], [role="radio"], [role="slider"], [role="menu"], [role="menuitem"], [role="listbox"], [role="option"], [role="tablist"]';

/** The neighbours of the open title in `sequence` (null at either end, or when it isn't there). */
function neighbours(sequence: TitleRef[] | undefined, type: string, id: number | null): { prev: TitleRef | null; next: TitleRef | null } {
 const i = sequence && id !== null ? sequence.findIndex(t => t.type === type && t.id === id) : -1;
 if (!sequence || i === -1) return { prev: null, next: null };
 return { prev: sequence[i - 1] ?? null, next: sequence[i + 1] ?? null };
}

export function MediaModal({ isOpen, onClose, type, id, sequence, onNavigate }: MediaModalProps) {
 const [details, setDetails] = useState<MediaDetail | null>(null);
 // Which kind `details` is; `type` moves ahead of it while the next title loads
 const [detailsType, setDetailsType] = useState(type);
 const [load, setLoad] = useState<LoadState>({ status: 'loading' });
 const titleId = useId();
 // The id being shown; kept through the exit animation, when the parent may already have cleared `id`
 const [shownId, setShownId] = useState(id);
 if (id !== null && id !== shownId) setShownId(id);

 // Opening starts a fresh load; set during render so the skeleton shows on the
 // very first frame instead of the last title. Stepping with the arrows while
 // open keeps the shown title up instead ('switching').
 const [loadKey, setLoadKey] = useState<string | null>(null);
 const wantKey = isOpen && id !== null ? `${type}-${id}` : null;
 if (!isOpen && loadKey !== null) setLoadKey(null);
 if (wantKey !== null && wantKey !== loadKey) {
  const stepping = loadKey !== null && (load.status === 'ready' || load.status === 'switching') && details !== null;
  setLoadKey(wantKey);
  setLoad({ status: stepping ? 'switching' : 'loading' });
 }

 const { prev, next } = neighbours(sequence, type, shownId);
 const showNav = Boolean(onNavigate && sequence && sequence.length > 1 && (prev || next));
 const navRef = useRef<HTMLDivElement>(null);

 /** Steps to `to`, asking first if a half-written review would be lost. */
 const go = useCallback(async (to: TitleRef) => {
  if (!onNavigate) return;
  const unsaved = navRef.current?.closest('.overlay-scrim')?.querySelector('[data-unsaved="true"]');
  if (unsaved && !(await confirmAction({ title: 'Discard your review changes?', confirmLabel: 'Discard', tone: 'danger', cancelLabel: 'Keep editing' }))) return;
  onNavigate(to);
 }, [onNavigate]);

 // ← → step too, unless focus is somewhere that uses the arrows itself or a
 // dialog on top of this one (a confirm) has focus
 useEffect(() => {
  if (!isOpen || !showNav) return;
  const onKey = (e: KeyboardEvent) => {
   if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
   if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
   const target = e.target instanceof HTMLElement ? e.target : null;
   if (target && target !== document.body) {
    if (target.closest(KEEP_ARROWS)) return;
    if (!target.closest('.overlay-scrim')?.querySelector('[data-title-nav]')) return;
   }
   const to = e.key === 'ArrowLeft' ? prev : next;
   if (!to) return;
   e.preventDefault();
   void go(to);
  };
  window.addEventListener('keydown', onKey);
  return () => window.removeEventListener('keydown', onKey);
 }, [isOpen, showNav, go, prev, next]);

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
    setDetailsType(type);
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
   await api(`/${detailsType}s/${details?.id ?? shownId}/restore`, { method: 'POST' });
   setDetails(prev => (prev ? { ...prev, is_removed: false } : prev));
   notifyLibraryUpdated();
   toast.success('Back in your library');
  } catch (err) {
   toast.error(errorMessage(err, "Couldn't add it back"));
  }
 };

 const switching = load.status === 'switching';
 const ready = (load.status === 'ready' || switching) && details !== null;
 const removed = ready && details.is_removed;
 const layout = !ready ? 'media-modal-compact' : removed ? 'media-modal-compact' : 'media-modal modal-inner-layout';
 const navLabel = (dir: 'Previous' | 'Next', to: TitleRef | null) => (to ? `${dir}${to.title ? `: ${to.title}` : ' title'}` : `No ${dir.toLowerCase()} title`);

 return (
  <Dialog
   isOpen={isOpen}
   onClose={onClose}
   labelledBy={ready ? titleId : undefined}
   label="Title details"
   className={`hide-scrollbar ${layout}${showNav ? ' has-title-nav' : ''}${switching ? ' is-switching' : ''}`}
   scrimClassName={showNav ? 'has-title-nav' : ''}
   outside={showNav && (
    // On the scrim, either side of the card. aria-disabled rather than
    // disabled: a disabled button drops focus out of the dialog
    <div ref={navRef} className="modal-title-nav" data-title-nav role="group" aria-label="Step through titles">
     <button type="button" className="modal-nav-button modal-nav-prev" aria-disabled={!prev} onClick={() => prev && void go(prev)} aria-label={navLabel('Previous', prev)} title={navLabel('Previous', prev)}>
      <ChevronLeft size={22} aria-hidden="true" />
     </button>
     <button type="button" className="modal-nav-button modal-nav-next" aria-disabled={!next} onClick={() => next && void go(next)} aria-label={navLabel('Next', next)} title={navLabel('Next', next)}>
      <ChevronRight size={22} aria-hidden="true" />
     </button>
    </div>
   )}
  >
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
      <div className="t-eyebrow section-label">{detailsType === 'show' ? 'Show' : 'Movie'} · not in your library</div>
      <h2 id={titleId} className="t-display-md">{details.title}</h2>
      {details.year && <span className="pricing-tab chip">{details.year}</span>}
      {details.overview && <p className="t-body removed-view-overview">{details.overview}</p>}
      <TmdbLink type={detailsType} tmdbId={details.tmdb_id} />
      <div className="removed-view-actions">
       <button type="button" className="btn btn-primary" onClick={restore}>Add back to library</button>
      </div>
     </div>
    </div>
   ) : (
    // Keyed by title so edit state (an open review box) never carries over to
    // the next one; inert while the next title loads
    <React.Fragment key={`${detailsType}-${details.id}`}>
     <MediaDetailsHeader details={details} type={detailsType} id={details.id} titleId={titleId} setDetails={setDetails} onClose={onClose} inert={switching} />
     {detailsType === 'show' && 'seasons' in details && (
      <div className="modal-column-seasons hide-scrollbar" inert={switching} aria-busy={switching}>
       <SeasonList showId={details.id} seasons={details.seasons} nextEpisodeId={(details as ShowDetail).next_episode_id} stopped={(details as ShowDetail).status === 'stopped'} setDetails={setDetails} />
      </div>
     )}
    </React.Fragment>
   )}
  </Dialog>
 );
}
