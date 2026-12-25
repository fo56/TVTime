/**
 * Everything in the details view except the seasons: poster, rating, title,
 * actions (next up / mark watched, favorite, lists, status, remove), facts,
 * overview and review. Every action saves through the API and patches the
 * open title in place; a failed save shows a toast and puts the screen back.
 *
 * Layout: on wide screens a poster column sits left of the details; below
 * 1024px the poster shrinks into the heading and the parts reorder so the
 * seasons come before the overview (see .media-modal in components.css).
 * Doesn't handle seasons or episodes (SeasonList) or loading (MediaModal).
 */
'use client';

import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { Check, Edit2, Heart, PenLine, Quote, Trash2 } from 'lucide-react';
import { Episode, MediaDetail, MovieDetail, ShowDetail } from '@/types/media';
import { Poster } from './Poster';
import { TmdbLink } from './TmdbLink';
import { RatingCard } from './RatingCard';
import FitRow from '@/components/ui/FitRow';
import AddToListMenu, { ListSummary } from '@/components/lists/AddToListMenu';
import { addTitleToList, removeTitleFromList } from '@/hooks/useLists';
import { askUnwatchOrRewatch, useEpisodeActions } from '@/hooks/useEpisodeActions';
import { confirmAction } from '@/components/ui/ConfirmDialog';
import { undoToast } from '@/components/ui/undoToast';
import { api, errorMessage, notifyLibraryUpdated } from '@/utils/api';
import { SHOW_STATUS_HINT, showStatusLabel, timesWatchedLabel } from '@/utils/labels';

interface MediaDetailsHeaderProps {
 details: MediaDetail;
 type: 'show' | 'movie';
 id: number;
 /** id for the title heading, which names the dialog */
 titleId: string;
 setDetails: React.Dispatch<React.SetStateAction<MediaDetail | null>>;
 onClose: () => void;
 /** Set while the details view loads the next title: shown dimmed, can't be used. */
 inert?: boolean;
}

type WatchAction = 'watch' | 'unwatch' | 'rewatch';

function findEpisode(show: ShowDetail, episodeId: number | null): Episode | null {
 if (episodeId === null) return null;
 for (const s of show.seasons) for (const e of s.episodes) if (e.id === episodeId) return e;
 return null;
}

/** "12 / 40 episodes", "45 min / ep", year, "EN · US": facts we actually have. */
function factChips(details: MediaDetail, type: 'show' | 'movie'): string[] {
 const facts: string[] = [];
 if (type === 'show') {
  const show = details as ShowDetail;
  facts.push(`${show.watched_episode_count} / ${show.total_episode_count || '?'} episodes`);
  let total = 0;
  let count = 0;
  show.seasons?.forEach(s => s.episodes?.forEach(e => { if (e.runtime) { total += e.runtime; count++; } }));
  if (count > 0) facts.push(`${Math.round(total / count)} min / ep`);
 } else if ((details as MovieDetail).runtime) {
  facts.push(`${(details as MovieDetail).runtime} min`);
 }
 if (details.year) facts.push(String(details.year));
 // Language and country share a chip: two tiny chips made the row wrap and
 // left one stranded on a line of its own
 const origin = [details.language?.toUpperCase(), details.country].filter(Boolean).join(' · ');
 if (origin) facts.push(origin);
 return facts;
}

export function MediaDetailsHeader({ details, type, id, titleId, setDetails, onClose, inert = false }: MediaDetailsHeaderProps) {
 const [isEditingReview, setIsEditingReview] = useState(false);
 const [reviewDraft, setReviewDraft] = useState('');
 const [savingReview, setSavingReview] = useState(false);
 const episodeActions = useEpisodeActions(id, setDetails);

 const show = type === 'show' ? (details as ShowDetail) : null;
 const movie = type === 'movie' ? (details as MovieDetail) : null;
 const nextEpisode = show ? findEpisode(show, show.next_episode_id) : null;

 /** Patches the open title; returns a function that puts the old values back. */
 const patch = (changes: Partial<ShowDetail & MovieDetail>) => {
  const before: Partial<ShowDetail & MovieDetail> = {};
  (Object.keys(changes) as (keyof typeof changes)[]).forEach(k => { (before as Record<string, unknown>)[k] = (details as unknown as Record<string, unknown>)[k]; });
  setDetails(prev => (prev ? { ...prev, ...changes } as MediaDetail : prev));
  return () => setDetails(prev => (prev ? { ...prev, ...before } as MediaDetail : prev));
 };

 const toggleList = async (list: ListSummary) => {
  const inList = details.lists?.some(l => l.id === list.id);
  const undo = patch({ lists: inList ? details.lists.filter(l => l.id !== list.id) : [...(details.lists || []), list] });
  try {
   if (inList) await removeTitleFromList(list.id, type, id);
   else await addTitleToList(list.id, type, id);
  } catch {
   undo();
  }
 };

 const toggleFavorite = async () => {
  const undo = patch({ is_favorite: !details.is_favorite });
  try {
   const data = await api<{ is_favorite: boolean }>(`/${type}s/${id}/favorite`, { method: 'POST' });
   setDetails(prev => (prev ? { ...prev, is_favorite: data.is_favorite } : prev));
   notifyLibraryUpdated();
  } catch (err) {
   undo();
   toast.error(errorMessage(err, "Couldn't update favorite"));
  }
 };

 const setStatus = async (status: 'stopped' | 'continuing') => {
  try {
   const data = await api<{ show_status: string }>(`/shows/${id}/status`, { json: { status } });
   setDetails(prev => (prev ? { ...prev, status: data.show_status } as MediaDetail : prev));
   notifyLibraryUpdated();
  } catch (err) {
   toast.error(errorMessage(err, "Couldn't change the status"));
  }
 };

 const setMovieWatched = async (action: WatchAction) => {
  if (!movie) return;
  try {
   const data = await api<{ is_watched: boolean }>(`/movies/${id}/watched`, { json: { action } });
   const count = action === 'unwatch' ? 0 : action === 'rewatch' ? movie.watched_count + 1 : Math.max(1, movie.watched_count);
   setDetails(prev => (prev ? { ...prev, is_watched: data.is_watched, watched_count: count } : prev));
   notifyLibraryUpdated();
  } catch (err) {
   toast.error(errorMessage(err, "Couldn't update the movie"));
  }
 };

 const toggleMovieWatched = async () => {
  if (!movie) return;
  if (!movie.is_watched) return setMovieWatched('watch');
  const action = await askUnwatchOrRewatch('this movie');
  if (action) await setMovieWatched(action);
 };

 // Asks first (the person wants a say before anything goes), then keeps
 // Undo as a second safety net: removing is a soft delete
 const remove = async () => {
  const ok = await confirmAction({
   title: `Remove "${details.title}" from your library?`,
   message: 'Your watch history and ratings are kept, so adding it back restores them.',
   confirmLabel: 'Remove',
   tone: 'danger',
  });
  if (!ok) return;
  try {
   await api(`/${type}s/${id}`, { method: 'DELETE' });
   notifyLibraryUpdated();
   onClose();
   undoToast(`Removed "${details.title}"`, async () => {
    try {
     await api(`/${type}s/${id}/restore`, { method: 'POST' });
     notifyLibraryUpdated();
    } catch (err) {
     toast.error(errorMessage(err, "Couldn't add it back"));
    }
   });
  } catch (err) {
   toast.error(errorMessage(err, "Couldn't remove it"));
  }
 };

 /** Movie rating. Rating an unwatched movie also marks it watched (API rule): that gets Undo. */
 const rateMovie = async (rating: number) => {
  if (!movie) return;
  const marksWatched = rating > 0 && !movie.is_watched;
  const before = { user_rating: movie.user_rating, is_watched: movie.is_watched, watched_count: movie.watched_count };
  const undoLocal = patch({ user_rating: rating === 0 ? null : rating, ...(marksWatched ? { is_watched: true, watched_count: Math.max(1, movie.watched_count) } : {}) });
  try {
   await api(`/movies/${id}/rating`, { json: { rating } });
   notifyLibraryUpdated();
   if (marksWatched) {
    undoToast('Rated and marked watched', async () => {
     try {
      await api(`/movies/${id}/rating`, { json: { rating: before.user_rating ?? 0 } });
      await api(`/movies/${id}/watched`, { json: { action: 'unwatch' } });
      setDetails(prev => (prev ? { ...prev, ...before } : prev));
      notifyLibraryUpdated();
     } catch (err) {
      toast.error(errorMessage(err, "Couldn't undo"));
     }
    });
   }
  } catch (err) {
   undoLocal();
   toast.error(errorMessage(err, "Couldn't save the rating"));
  }
 };

 const startReview = () => {
  setReviewDraft(details.user_comment || '');
  setIsEditingReview(true);
 };

 const saveReview = async () => {
  setSavingReview(true);
  try {
   await api(`/${type}s/${id}/comment`, { json: { comment: reviewDraft } });
   setDetails(prev => (prev ? { ...prev, user_comment: reviewDraft, has_review: reviewDraft.trim() !== '' } : prev));
   setIsEditingReview(false);
   // Cards show a dogear for reviewed titles
   notifyLibraryUpdated();
  } catch (err) {
   toast.error(errorMessage(err, "Couldn't save the review"));
  } finally {
   setSavingReview(false);
  }
 };

 // Escape in the review box ends the edit instead of closing the whole view;
 // unsaved text asks first
 const onReviewKeyDown = async (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
  if (e.key !== 'Escape') return;
  e.preventDefault();
  if (reviewDraft === (details.user_comment || '')) {
   setIsEditingReview(false);
   return;
  }
  if (await confirmAction({ title: 'Discard your review changes?', confirmLabel: 'Discard', tone: 'danger', cancelLabel: 'Keep editing' })) {
   setIsEditingReview(false);
  }
 };

 const ratingCard = (className: string) => (
  <RatingCard type={type} show={show} rating={details.user_rating ?? null} onRate={rateMovie} className={className} />
 );

 const statusLabel = show ? showStatusLabel(show.status) : null;

 return (
  <>
   <div className="modal-poster-col hide-scrollbar" inert={inert}>
    <Poster path={details.poster_path} title={details.title} size="detail" className="template-card-img detail-poster" eager />
    {ratingCard('rating-card-wide')}
   </div>

   <div className="modal-column-details" inert={inert} aria-busy={inert}>
    <div className="modal-details-top">
     <div className="details-heading">
      <Poster path={details.poster_path} title={details.title} size="card" className="template-card-img detail-poster-mini" eager />
      <div className="details-heading-text">
       <div className="t-eyebrow details-eyebrow">{type === 'show' ? `Show · ${statusLabel}` : `Movie${movie?.is_watched ? ' · Watched' : ''}`}</div>
       <h2 id={titleId} className="t-display-lg details-title">{details.title}</h2>
       {/* Wraps rather than shrinking: the heading column is narrow on phones */}
       <div className="details-facts">
        {factChips(details, type).map(f => <span key={f} className="pricing-tab chip">{f}</span>)}
       </div>
      </div>
     </div>

     <FitRow className="details-actions">
      {nextEpisode && (
       <button type="button" className="pricing-tab chip-action chip-primary" onClick={() => episodeActions.toggleEpisode(nextEpisode)} title={`Mark S${nextEpisode.season_number} E${nextEpisode.episode_number} watched`}>
        <Check size={14} aria-hidden="true" /><span className="fit-label">Next up: S{nextEpisode.season_number} E{nextEpisode.episode_number}</span>
       </button>
      )}
      {movie && (
       <button
        type="button"
        className={`pricing-tab chip-action ${movie.is_watched ? 'chip-done' : 'chip-primary'}`}
        onClick={toggleMovieWatched}
        title={movie.is_watched ? `${timesWatchedLabel(movie.watched_count)}. Unwatch or log a rewatch` : 'Mark watched'}
       >
        <Check size={14} aria-hidden="true" />
        <span className="fit-label">{movie.is_watched ? (movie.watched_count > 1 ? `Watched ×${movie.watched_count}` : 'Watched') : 'Mark watched'}</span>
       </button>
      )}
      <button type="button" onClick={toggleFavorite} aria-pressed={details.is_favorite} title={details.is_favorite ? 'Remove from favorites' : 'Add to favorites'} className={`pricing-tab chip-action ${details.is_favorite ? 'pricing-tab-selected' : ''}`}>
       <Heart size={14} fill={details.is_favorite ? 'var(--accent-pink)' : 'none'} color={details.is_favorite ? 'var(--accent-pink)' : 'currentColor'} aria-hidden="true" /><span className="fit-label">Favorite</span>
      </button>
      <AddToListMenu checked={(details.lists || []).map(l => l.id)} onPick={toggleList} />
      {show && (
       // One click stops a show, another resumes it: the other statuses follow
       // your episodes, so there's nothing else to pick
       <button
        type="button"
        className="pricing-tab chip-action"
        aria-pressed={show.status === 'stopped'}
        onClick={() => void setStatus(show.status === 'stopped' ? 'continuing' : 'stopped')}
        title={`${statusLabel}: ${SHOW_STATUS_HINT[show.status] ?? SHOW_STATUS_HINT.not_started_yet} Click to ${show.status === 'stopped' ? 'resume' : 'stop'} watching.`}
       >
        <span className="status-dot" data-status={show.status} aria-hidden="true" />
        <span className="fit-label">{statusLabel}</span>
       </button>
      )}
      <button type="button" onClick={remove} title="Remove from library" className="pricing-tab chip-action chip-danger">
       <Trash2 size={14} aria-hidden="true" /><span className="fit-label">Remove</span>
      </button>
     </FitRow>

     {/* Tags wrap onto more lines rather than shrinking */}
     {(details.genres?.length > 0 || details.lists?.length > 0) && (
      <div className="details-tags">
       {details.genres?.map(g => <span key={g} className="pricing-tab chip">{g}</span>)}
       {details.lists?.map(l => <span key={`list-${l.id}`} className="pricing-tab chip chip-list">#{l.name}</span>)}
      </div>
     )}

     {ratingCard('rating-card-inline')}
    </div>

    <div className="modal-details-body hide-scrollbar">
     <h3 className="t-eyebrow section-label">Overview</h3>
     <p className="t-body details-overview">{details.overview || 'No overview yet. Sync your library to fetch it from TMDB.'}</p>
     <TmdbLink type={type} tmdbId={details.tmdb_id} />

     <div className="details-review">
      <div className="details-review-head">
       <h3 className="t-eyebrow section-label">Review</h3>
       {!isEditingReview && details.user_comment && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={startReview}>
         <Edit2 size={12} aria-hidden="true" /> Edit
        </button>
       )}
      </div>

      {isEditingReview ? (
       <div className="details-review-edit">
        <textarea
         ref={el => { if (el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px`; } }}
         aria-label="Your review"
         placeholder="What did you think?"
         value={reviewDraft}
         onChange={e => {
          setReviewDraft(e.target.value);
          e.target.style.height = 'auto';
          e.target.style.height = `${e.target.scrollHeight}px`;
         }}
         onKeyDown={onReviewKeyDown}
         // Lets the details view ask before an arrow steps away from unsaved text
         data-unsaved={reviewDraft !== (details.user_comment || '') ? 'true' : undefined}
         className="panel panel-body"
         data-autofocus
         autoFocus
        />
        <div className="details-review-actions">
         <button type="button" className="btn btn-outline btn-sm" onClick={() => setIsEditingReview(false)}>Cancel</button>
         <button type="button" className="btn btn-primary btn-sm" onClick={saveReview} disabled={savingReview}>{savingReview ? 'Saving…' : 'Save'}</button>
        </div>
       </div>
      ) : details.user_comment ? (
       <blockquote className="review-quote">
        <Quote size={16} className="review-quote-mark" aria-hidden="true" />
        <p className="t-body details-review-text">{details.user_comment}</p>
       </blockquote>
      ) : (
       <button type="button" className="review-empty" onClick={startReview}>
        <PenLine size={16} aria-hidden="true" /> What did you think? Write a review
       </button>
      )}
     </div>
    </div>
   </div>
  </>
 );
}
