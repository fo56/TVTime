import toast from 'react-hot-toast';
import React from 'react';
import { Heart, CheckCircle2, Trash2, ExternalLink, Circle, Edit2, ListPlus } from 'lucide-react';
import { confirmAlert } from 'react-confirm-alert';
import 'react-confirm-alert/src/react-confirm-alert.css';
import { ShowDetail, MovieDetail } from '@/types/media';
import { FadeImage } from './FadeImage';
import RatingStars from './RatingStars';
import { useLists } from '@/hooks/useLists';

interface MediaDetailsHeaderProps {
  details: ShowDetail | MovieDetail;
  type: 'show' | 'movie';
  id: number;
  setDetails: React.Dispatch<React.SetStateAction<ShowDetail | MovieDetail | null>>;
  onClose: () => void;
}

export function MediaDetailsHeader({ details, type, id, setDetails, onClose }: MediaDetailsHeaderProps) {
  const [isEditingReview, setIsEditingReview] = React.useState(false);
  const [reviewDraft, setReviewDraft] = React.useState(details.user_comment || '');
  
  const { lists, addToList, removeFromList } = useLists();
  const [showListMenu, setShowListMenu] = React.useState(false);
  const listMenuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (listMenuRef.current && !listMenuRef.current.contains(event.target as Node)) {
        setShowListMenu(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [listMenuRef]);

  const toggleList = (listId: number) => {
    const isInList = details.lists?.some(l => l.id === listId);
    if (isInList) {
      removeFromList(listId, type, id);
      setDetails(prev => prev ? { ...prev as any, lists: prev.lists?.filter(l => l.id !== listId) || [] } : prev);
    } else {
      addToList(listId, type, id);
      const listObj = lists.find(l => l.id === listId);
      if (listObj) {
        setDetails(prev => prev ? { ...prev as any, lists: [...(prev.lists || []), { id: listId, name: listObj.name }] } : prev);
      }
    }
  };

  React.useEffect(() => {
    if (!isEditingReview) {
      setReviewDraft(details.user_comment || '');
    }
  }, [details.user_comment, isEditingReview]);

  React.useEffect(() => {
    const handleRatingUpdate = (e: any) => {
      if (e.detail && e.detail.show_rating !== undefined) {
        setDetails(prev => prev ? { ...prev as any, user_rating: e.detail.show_rating } : prev);
      }
    };
    window.addEventListener('show-rating-updated', handleRatingUpdate);
    return () => window.removeEventListener('show-rating-updated', handleRatingUpdate);
  }, [setDetails]);

  const toggleMovieWatched = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (type !== 'movie') return;

    const isCurrentlyWatched = (details as MovieDetail).is_watched;
    const executeToggle = async (action?: 'watch' | 'unwatch' | 'rewatch') => {
      try {
        const payload = action ? { action } : {};
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/movies/${id}/watched`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (data.status === 'success') {
          setDetails(prev => {
            if (!prev || type !== 'movie') return prev;
            const moviePrev = prev as MovieDetail;
            if (action === 'unwatch') {
              return { ...moviePrev, is_watched: false, watched_count: 0 };
            }
            return { ...moviePrev, is_watched: true, watched_count: action === 'rewatch' ? moviePrev.watched_count + 1 : (moviePrev.watched_count === 0 ? 1 : moviePrev.watched_count) };
          });
          window.dispatchEvent(new Event('library-updated'));
        }
      } catch (err) { console.error(err); toast.error(err instanceof Error ? err.message : typeof err === "string" ? err : "An error occurred"); }
    };

    if (isCurrentlyWatched) {
      confirmAlert({
        customUI: ({ onClose }) => {
          return (
            <div className="modal-card" style={{ padding: '24px', maxWidth: '400px', backgroundColor: 'var(--colors-surface)', color: 'var(--colors-ink)', border: '1px solid var(--colors-hairline)' }}>
              <h2 className="t-headline" style={{ margin: 0 }}>Already Watched</h2>
              <p className="t-body" style={{ margin: '16px 0' }}>You've already watched this movie. Are you unwatching it or adding a rewatch?</p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                <button className="btn" style={{ padding: '8px 16px', borderRadius: 'var(--rounded-md)', border: '1px solid var(--colors-hairline)', background: 'transparent', color: 'var(--colors-ink)' }} onClick={onClose}>Cancel</button>
                <button className="btn" style={{ padding: '8px 16px', borderRadius: 'var(--rounded-md)', background: 'var(--colors-semantic-error)', color: '#fff', border: 'none' }} onClick={() => {
                  executeToggle('unwatch');
                  onClose();
                }}>Unwatch</button>
                <button className="btn" style={{ padding: '8px 16px', borderRadius: 'var(--rounded-md)', background: 'var(--colors-primary)', color: 'var(--colors-on-primary)', border: 'none' }} onClick={() => {
                  executeToggle('rewatch');
                  onClose();
                }}>Rewatch</button>
              </div>
            </div>
          );
        }
      });
      return;
    }

    executeToggle('watch');
  }

  const toggleFavorite = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/${type}s/${id}/favorite`, { method: 'POST' });
      const data = await res.json();
      if (data.status === 'success') {
        setDetails(prev => prev ? { ...prev as any, is_favorite: data.is_favorite } : prev);
        window.dispatchEvent(new Event('library-updated'));
      }
    } catch (err) { console.error(err); toast.error(err instanceof Error ? err.message : typeof err === "string" ? err : "An error occurred"); }
  };

  const toggleStatus = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (type !== 'show') return;
    const currentStatus = (details as ShowDetail).status;
    const newStatus = currentStatus === 'stopped' ? 'continuing' : 'stopped';
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/shows/${id}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      const data = await res.json();
      if (data.status === 'success') {
        setDetails(prev => prev ? { ...prev as any, status: newStatus } : prev);
        window.dispatchEvent(new Event('library-updated'));
      }
    } catch (err) { console.error(err); toast.error(err instanceof Error ? err.message : typeof err === "string" ? err : "An error occurred"); }
  };

  const handleDelete = async (e: React.MouseEvent) => {
    e.stopPropagation();
    confirmAlert({
      customUI: ({ onClose: onConfirmClose }) => {
        return (
          <div className="modal-card" style={{ padding: '24px', maxWidth: '400px', backgroundColor: 'var(--colors-surface)', color: 'var(--colors-ink)', border: '1px solid var(--colors-hairline)' }}>
            <h2 className="t-headline" style={{ margin: 0, color: 'var(--colors-semantic-error)' }}>Confirm Delete</h2>
            <p className="t-body" style={{ margin: '16px 0' }}>Remove this {type} from your library? Your watch history is kept, and you can restore it anytime.</p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
              <button className="btn" style={{ padding: '8px 16px', borderRadius: 'var(--rounded-md)', border: '1px solid var(--colors-hairline)', background: 'transparent', color: 'var(--colors-ink)' }} onClick={onConfirmClose}>Cancel</button>
              <button className="btn" style={{ padding: '8px 16px', borderRadius: 'var(--rounded-md)', background: 'var(--colors-semantic-error)', color: '#fff', border: 'none' }} onClick={async () => {
                onConfirmClose();
                try {
                  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/${type}s/${id}`, { method: 'DELETE' });
                  if (res.ok) {
                    window.dispatchEvent(new Event('library-updated'));
                    onClose();
                  }
                } catch (err) { console.error(err); toast.error(err instanceof Error ? err.message : typeof err === "string" ? err : "An error occurred"); }
              }}>Yes, Remove</button>
            </div>
          </div>
        );
      }
    });
  };

  const handleRate = async (rating: number) => {
    const previousRating = (details as any).user_rating;
    const previousWatched = type === 'movie' ? (details as MovieDetail).is_watched : undefined;
    const previousWatchedCount = type === 'movie' ? (details as MovieDetail).watched_count : undefined;

    setDetails(prev => prev ? {
      ...prev as any,
      user_rating: rating === 0 ? null : rating,
      ...(type === 'movie' && rating > 0 ? {
        is_watched: true,
        watched_count: !previousWatched ? (previousWatchedCount || 1) : previousWatchedCount
      } : {})
    } : prev);

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/${type}s/${id}/rating`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating: rating })
      });
      const data = await res.json();
      if (data.status !== 'success') {
        setDetails(prev => prev ? {
          ...prev as any,
          user_rating: previousRating,
          ...(type === 'movie' ? { is_watched: previousWatched, watched_count: previousWatchedCount } : {})
        } : prev);
      } else {
        window.dispatchEvent(new Event('library-updated'));
      }
    } catch (err) {
      setDetails(prev => prev ? {
        ...prev as any,
        user_rating: previousRating,
        ...(type === 'movie' ? { is_watched: previousWatched, watched_count: previousWatchedCount } : {})
      } : prev);
      console.error(err);
      toast.error(err instanceof Error ? err.message : typeof err === "string" ? err : "An error occurred");
    }
  };

  const saveComment = async (comment: string) => {
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/${type}s/${id}/comment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ comment })
      });
      const data = await res.json();
      if (data.status === 'success') {
        setDetails(prev => prev ? { ...prev as any, user_comment: comment } : prev);
        setIsEditingReview(false);
      }
    } catch (err) { console.error(err); toast.error(err instanceof Error ? err.message : typeof err === "string" ? err : "An error occurred"); }
  };

  return (
    <>
      <div className="hide-scrollbar modal-poster-col" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-md)', flex: '0 0 auto', width: '100%', maxWidth: '300px', margin: '0 auto', padding: 'var(--spacing-xl)', overflowY: 'auto' }}>
        {details.poster_path ? (
          <FadeImage
            src={`https://image.tmdb.org/t/p/w500${details.poster_path}`}
            alt={details.title}
            className="template-card-img"
            style={{ borderRadius: 'var(--rounded-md)', boxShadow: 'var(--shadow-md)' }}
          />
        ) : (
          <div style={{ width: '100%', aspectRatio: '2 / 3', borderRadius: 'var(--rounded-md)', backgroundColor: 'var(--colors-surface)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span className="t-caption">No Image</span>
          </div>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-sm)', width: '100%', padding: '0 4px', marginTop: 'var(--spacing-sm)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <h3 className="t-eyebrow" style={{ color: 'var(--colors-text-muted)', margin: 0 }}>RATING</h3>
              <span className="t-eyebrow" style={{ color: 'var(--colors-text-muted)' }}>
                {details.user_rating ? (details.user_rating).toFixed(1) : '—'}
              </span>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <RatingStars rating={details.user_rating ? details.user_rating : null} onRate={handleRate} size={28} readonly={type === 'show'} hideValue={true} gap={6} />
          </div>
        </div>
      </div>

      {/* Right Column (Details) */}
      <div className="modal-column-details">
        <div style={{ padding: 'var(--spacing-xl) var(--spacing-xl) 0', flexShrink: 0 }}>
          {/* Type */}
          <div style={{ marginBottom: 'var(--spacing-sm)' }}>
            <span className="t-eyebrow" style={{ color: 'var(--colors-text-muted)' }}>{type.toUpperCase()}</span>
          </div>
          {/* Actions */}
          <div style={{ display: 'flex', gap: '6px', alignItems: 'center', marginBottom: 'var(--spacing-lg)', flexWrap: 'wrap', paddingRight: '40px' }}>
            <button onClick={toggleFavorite} className={`pricing-tab ${details.is_favorite ? 'pricing-tab-selected' : ''}`} style={{ fontSize: 'var(--typography-caption)', minHeight: '1.75rem', padding: '0 10px' }}>
              <Heart size={14} fill={details.is_favorite ? '#ff3d8b' : 'none'} color={details.is_favorite ? '#ff3d8b' : 'currentColor'} /> Favorite
            </button>
            <div style={{ position: 'relative' }} ref={listMenuRef}>
              <button onClick={() => setShowListMenu(!showListMenu)} className="pricing-tab" style={{ fontSize: 'var(--typography-caption)', minHeight: '1.75rem', padding: '0 10px' }}>
                <ListPlus size={14} /> Add to List
              </button>
              {showListMenu && (
                <div className="popover" style={{ position: 'absolute', top: '100%', left: 0, marginTop: '6px', backgroundColor: 'var(--colors-canvas)', border: '1px solid var(--colors-hairline)', borderRadius: 'var(--rounded-md)', padding: 'var(--spacing-xs)', zIndex: 10, minWidth: '180px', boxShadow: 'var(--shadow-lg)', transformOrigin: 'top left' }}>
                  {lists.length === 0 ? (
                    <div className="t-caption" style={{ padding: '8px', color: 'var(--colors-text-muted)' }}>No lists yet</div>
                  ) : (
                    lists.map(list => {
                      const isSelected = details.lists?.some(l => l.id === list.id);
                      return (
                        <label key={list.id} className="menu-item">
                          <input type="checkbox" checked={isSelected || false} onChange={() => toggleList(list.id)} style={{ accentColor: 'var(--colors-primary)' }} />
                          <span>{list.name}</span>
                        </label>
                      );
                    })
                  )}
                </div>
              )}
            </div>
            {type === 'show' && ['continuing', 'stopped', 'up_to_date'].includes((details as ShowDetail).status || '') && (
              <button onClick={toggleStatus} className="pricing-tab" style={{ fontSize: 'var(--typography-caption)', minHeight: '1.75rem', padding: '0 10px' }}>
                {(details as ShowDetail).status === 'stopped' ? (
                  <><Circle size={10} fill="#e53e3e" color="#e53e3e" /> Resume</>
                ) : (
                  <><Circle size={10} fill="#1ea64a" color="#1ea64a" /> Stop</>
                )}
              </button>
            )}
            <button onClick={handleDelete} className="pricing-tab" style={{ fontSize: 'var(--typography-caption)', minHeight: '1.75rem', padding: '0 10px', color: 'var(--colors-semantic-error)' }}>
              <Trash2 size={14} /> Remove
            </button>
          </div>

          {/* Title */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 'var(--spacing-md)', gap: 'var(--spacing-md)' }}>
            <h2 className="t-display-lg" style={{ margin: 0 }}>{details.title}</h2>
            {type === 'movie' && (
              <button
                onClick={toggleMovieWatched}
                style={{
                  width: '34px', height: '34px', borderRadius: '50%', border: '2px solid', flexShrink: 0, marginTop: '2px',
                  borderColor: (details as MovieDetail).is_watched ? 'var(--colors-semantic-success)' : 'var(--colors-hairline)',
                  backgroundColor: (details as MovieDetail).is_watched ? 'var(--colors-semantic-success)' : 'transparent',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#fff', transition: 'background-color var(--duration-base) var(--ease-out), border-color var(--duration-base) var(--ease-out), transform var(--duration-fast) var(--ease-out)'
                }}
                aria-label={(details as MovieDetail).is_watched ? 'Watched' : 'Mark as watched'}
              >
                {(details as MovieDetail).is_watched && (
                  (details as MovieDetail).watched_count > 1 ? (
                    <span style={{ fontSize: '12px', fontWeight: 'bold' }}>x{(details as MovieDetail).watched_count}</span>
                  ) : (
                    <svg className="check-pop" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                  )
                )}
              </button>
            )}
          </div>

          {/* Metadata */}
          <div style={{ display: 'flex', gap: '6px', marginBottom: 'var(--spacing-lg)', flexWrap: 'wrap' }}>
            <span className="pricing-tab pricing-tab-selected" style={{ cursor: 'default', fontSize: 'var(--typography-caption)', minHeight: '1.625rem', padding: '0 10px' }}>
              {type === 'show' ? `Watched: ${(details as ShowDetail).watched_episode_count} / ${(details as ShowDetail).total_episode_count || '?'}` : `Watches: ${(details as MovieDetail).watched_count}`}
            </span>
            {type === 'movie' && (details as MovieDetail).runtime && (
              <span className="pricing-tab" style={{ cursor: 'default', backgroundColor: 'var(--colors-surface-soft)', fontSize: 'var(--typography-caption)', minHeight: '1.625rem', padding: '0 10px' }}>
                {(details as MovieDetail).runtime} min
              </span>
            )}
            {type === 'show' && (() => {
              let total = 0;
              let count = 0;
              (details as ShowDetail).seasons?.forEach(s => s.episodes?.forEach(e => {
                if (e.runtime) { total += e.runtime; count++; }
              }));
              const avg = count > 0 ? Math.round(total / count) : 0;
              return avg > 0 ? (
                <span className="pricing-tab" style={{ cursor: 'default', backgroundColor: 'var(--colors-surface-soft)', fontSize: 'var(--typography-caption)', minHeight: '1.625rem', padding: '0 10px' }}>
                  {avg} min / ep
                </span>
              ) : null;
            })()}
            {details.year && (
              <span className="pricing-tab" style={{ cursor: 'default', backgroundColor: 'var(--colors-surface-soft)', fontSize: 'var(--typography-caption)', minHeight: '1.625rem', padding: '0 10px' }}>
                Year: {details.year}
              </span>
            )}
            {details.language && (
              <span className="pricing-tab" style={{ cursor: 'default', backgroundColor: 'var(--colors-surface-soft)', fontSize: 'var(--typography-caption)', minHeight: '1.625rem', padding: '0 10px', textTransform: 'uppercase' }}>
                {details.language}
              </span>
            )}

            {details.country && (
              <span className="pricing-tab" style={{ cursor: 'default', backgroundColor: 'var(--colors-surface-soft)', fontSize: 'var(--typography-caption)', minHeight: '1.625rem', padding: '0 10px' }}>
                {details.country}
              </span>
            )}
            {details.genres?.map(g => (
              <span key={g} className="pricing-tab" style={{ cursor: 'default', backgroundColor: 'var(--colors-surface-soft)', fontSize: 'var(--typography-caption)', minHeight: '1.625rem', padding: '0 10px' }}>{g}</span>
            ))}
            {details.lists?.map(l => (
              <span key={`list-${l.id}`} className="pricing-tab" style={{ cursor: 'default', backgroundColor: 'var(--colors-surface-soft)', fontSize: 'var(--typography-caption)', minHeight: '1.625rem', padding: '0 10px', color: 'var(--colors-primary)', fontWeight: 'bold' }}>#{l.name}</span>
            ))}
          </div>
        </div>

        <div className="hide-scrollbar" style={{ padding: '0 var(--spacing-xl) var(--spacing-xl)', overflowY: 'auto', flex: 1 }}>

          {/* Overview */}
          <h3 className="t-eyebrow" style={{ color: 'var(--colors-text-muted)', marginBottom: '6px' }}>OVERVIEW</h3>
          <p className="t-body" style={{ color: 'var(--colors-ink)', marginBottom: 'var(--spacing-xl)', lineHeight: '1.6' }}>
            {details.overview || 'No overview available.'}
            {details.tmdb_id && (
              <a href={`https://www.themoviedb.org/${type === 'show' ? 'tv' : 'movie'}/${details.tmdb_id}`} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--colors-primary)', textDecoration: 'none', marginLeft: '8px', display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 500, fontSize: 'var(--typography-caption)' }}>
                TMDB <ExternalLink size={12} />
              </a>
            )}
          </p>

          {/* Review Box */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
              <h3 className="t-eyebrow" style={{ color: 'var(--colors-text-muted)', margin: 0 }}>REVIEW</h3>
              {!isEditingReview && (
                <button onClick={() => setIsEditingReview(true)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--colors-text-muted)', display: 'flex', alignItems: 'center', gap: '4px', fontSize: 'var(--typography-caption)', padding: '0 4px' }}>
                  <Edit2 size={12} /> Edit
                </button>
              )}
            </div>

            {isEditingReview ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <textarea
                  ref={(el) => {
                    if (el) {
                      el.style.height = 'auto';
                      el.style.height = el.scrollHeight + 'px';
                    }
                  }}
                  placeholder="Add a review..."
                  value={reviewDraft}
                  onChange={(e) => {
                    setReviewDraft(e.target.value);
                    e.target.style.height = 'auto';
                    e.target.style.height = e.target.scrollHeight + 'px';
                  }}
                  style={{
                    width: '100%',
                    minHeight: '100px',
                    padding: '12px',
                    borderRadius: 'var(--rounded-md)',
                    border: '1px solid var(--colors-hairline)',
                    backgroundColor: 'var(--colors-surface-soft)',
                    color: 'var(--colors-ink)',
                    resize: 'none',
                    fontFamily: 'var(--font-sans)',
                    fontSize: 'var(--typography-body)',
                    lineHeight: '1.6',
                    outline: 'none',
                    overflow: 'hidden',
                    transition: 'border-color 0.2s ease'
                  }}
                  onFocus={(e) => e.target.style.borderColor = 'var(--colors-primary)'}
                  onBlur={(e) => e.target.style.borderColor = 'var(--colors-hairline)'}
                  autoFocus
                />
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                  <button className="pricing-tab" onClick={() => { setIsEditingReview(false); setReviewDraft(details.user_comment || ''); }}>Cancel</button>
                  <button className="pricing-tab pricing-tab-selected" onClick={() => saveComment(reviewDraft)}>Save</button>
                </div>
              </div>
            ) : (
              <div style={{ padding: '12px', border: '1px solid var(--colors-hairline)', borderRadius: 'var(--rounded-md)', backgroundColor: 'var(--colors-surface-soft)' }}>
                <p className="t-body" style={{ color: details.user_comment ? 'var(--colors-ink)' : 'var(--colors-text-muted)', fontSize: 'var(--typography-body)', lineHeight: '1.6', whiteSpace: 'pre-wrap', margin: 0, fontStyle: details.user_comment ? 'normal' : 'italic' }}>
                  {details.user_comment || 'No review added yet.'}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
