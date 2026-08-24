/**
 * Header component for the Media Modal.
 * Displays the poster, title, overview, and quick-action tags (Favorite, Rewatch).
 * Handles API calls for mutations (favoriting, watching, rewatching) directly to keep state localized.
 */
import React from 'react';
import { Heart, RotateCcw, Trash2 } from 'lucide-react';
import { confirmAlert } from 'react-confirm-alert';
import 'react-confirm-alert/src/react-confirm-alert.css';
import { ShowDetail, MovieDetail } from '@/types/media';

interface MediaDetailsHeaderProps {
  details: ShowDetail | MovieDetail;
  type: 'show' | 'movie';
  id: number;
  setDetails: React.Dispatch<React.SetStateAction<ShowDetail | MovieDetail | null>>;
  onClose: () => void;
}

export function MediaDetailsHeader({ details, type, id, setDetails, onClose }: MediaDetailsHeaderProps) {
  /**
   * Toggles the watched status for a movie (shows use SeasonList for this).
   * Updates the local React state optimistically or based on the API response.
   */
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
      } catch(err) { console.error(err); }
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

  /**
   * Toggles the favorite status for either a movie or a show.
   */
  const toggleFavorite = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/${type}s/${id}/favorite`, { method: 'POST' });
      const data = await res.json();
      if (data.status === 'success') {
        setDetails(prev => prev ? { ...prev, is_favorite: data.is_favorite } : prev);
        window.dispatchEvent(new Event('library-updated'));
      }
    } catch (err) { console.error(err); }
  };
  const handleDelete = async (e: React.MouseEvent) => {
    e.stopPropagation();
    confirmAlert({
      customUI: ({ onClose: onConfirmClose }) => {
        return (
          <div className="modal-card" style={{ padding: '24px', maxWidth: '400px', backgroundColor: 'var(--colors-surface)', color: 'var(--colors-ink)', border: '1px solid var(--colors-hairline)' }}>
            <h2 className="t-headline" style={{ margin: 0, color: 'var(--colors-semantic-error)' }}>Confirm Delete</h2>
            <p className="t-body" style={{ margin: '16px 0' }}>Are you sure you want to remove this {type} from your library? This action cannot be undone.</p>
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
                } catch(err) { console.error(err); }
              }}>Yes, Remove</button>
            </div>
          </div>
        );
      }
    });
  };

  return (
    <div style={{ display: 'flex', gap: '40px', flexWrap: 'wrap', alignItems: 'flex-start' }}>
      {details.poster_path && (
        <img
          src={`https://image.tmdb.org/t/p/w500${details.poster_path}`}
          alt={details.title}
          style={{ width: '280px', flexShrink: 0, aspectRatio: '2 / 3', borderRadius: 'var(--rounded-md)', objectFit: 'cover', boxShadow: '0 10px 30px rgba(0,0,0,0.15)' }}
        />
      )}
      <div style={{ flex: 1, minWidth: '350px', display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div className="t-eyebrow" style={{ color: 'var(--colors-primary)', marginBottom: '12px' }}>
            {type.toUpperCase()}
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap' }}>
          <span className="t-eyebrow" style={{ marginRight: '8px' }}>TAGS</span>
          <button 
            onClick={toggleFavorite}
            className={`pricing-tab ${details.is_favorite ? 'pricing-tab-selected' : ''}`}
            style={{ fontSize: '0.85rem', padding: '4px 10px', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <Heart size={14} fill={details.is_favorite ? 'currentColor' : 'none'} />
            Favorite
          </button>
          <button 
            onClick={handleDelete}
            className="pricing-tab"
            style={{ fontSize: '0.85rem', padding: '4px 10px', display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--colors-semantic-error)' }}
          >
            <Trash2 size={14} />
            Remove
          </button>
        </div>

        <h2 className="t-headline" style={{ marginBottom: '20px', fontSize: '2rem' }}>{details.title}</h2>

        <div style={{ display: 'flex', gap: '12px', marginBottom: '24px', flexWrap: 'wrap' }}>
          <span className="pricing-tab pricing-tab-selected" style={{ cursor: 'default', fontSize: '0.9rem', padding: '6px 12px' }}>
            {type === 'show' ? `Watched: ${(details as ShowDetail).watched_episode_count} / ${(details as ShowDetail).total_episode_count || '?'}` : `Watches: ${(details as MovieDetail).watched_count}`}
          </span>
          {type === 'movie' && (details as MovieDetail).runtime && (
            <span className="pricing-tab" style={{ cursor: 'default', backgroundColor: 'var(--colors-surface-soft)', fontSize: '0.9rem', padding: '6px 12px' }}>
              {(details as MovieDetail).runtime} min
            </span>
          )}
          {type === 'show' && (() => {
            const show = details as ShowDetail;
            let total = 0;
            let count = 0;
            show.seasons?.forEach(s => s.episodes?.forEach(e => {
              if (e.runtime) { total += e.runtime; count++; }
            }));
            const avg = count > 0 ? Math.round(total / count) : 0;
            return avg > 0 ? (
              <span className="pricing-tab" style={{ cursor: 'default', backgroundColor: 'var(--colors-surface-soft)', fontSize: '0.9rem', padding: '6px 12px' }}>
                {avg} min / ep
              </span>
            ) : null;
          })()}
          {details.year && (
            <span className="pricing-tab" style={{ cursor: 'default', backgroundColor: 'var(--colors-surface-soft)', fontSize: '0.9rem', padding: '6px 12px' }}>
              Year: {details.year}
            </span>
          )}
          {details.language && (
            <span className="pricing-tab" style={{ cursor: 'default', backgroundColor: 'var(--colors-surface-soft)', fontSize: '0.9rem', padding: '6px 12px', textTransform: 'uppercase' }}>
              {details.language}
            </span>
          )}
          {details.country && (
            <span className="pricing-tab" style={{ cursor: 'default', backgroundColor: 'var(--colors-surface-soft)', fontSize: '0.9rem', padding: '6px 12px' }}>
              {details.country}
            </span>
          )}
          {details.is_favorite && (
            <span className="pricing-tab" style={{ cursor: 'default', backgroundColor: 'var(--colors-surface-soft)', fontSize: '0.9rem', padding: '6px 12px' }}>
              Favorited
            </span>
          )}
          {((type === 'movie' && (details as MovieDetail).watched_count > 1) || (type === 'show' && (details as ShowDetail).is_rewatched)) && (
            <span className="pricing-tab" style={{ cursor: 'default', backgroundColor: 'var(--colors-surface-soft)', fontSize: '0.9rem', padding: '6px 12px' }}>
              Rewatched
            </span>
          )}
        </div>
        
        <p className="t-body" style={{ color: 'var(--colors-text-muted)', marginBottom: '32px', fontSize: '1.1rem', lineHeight: '1.6' }}>
          {details.overview || 'No overview available.'}
        </p>
        
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto' }}>
          {details.tmdb_id ? (
            <a
              href={`https://www.themoviedb.org/${type === 'show' ? 'tv' : 'movie'}/${details.tmdb_id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="t-eyebrow"
              style={{ color: 'var(--colors-primary)', textDecoration: 'underline' }}
            >
              View on TMDB &rarr;
            </a>
          ) : <div></div>}
          {type === 'movie' && (
            <button 
              onClick={toggleMovieWatched}
              title={(details as MovieDetail).is_watched ? "Mark Unwatched" : "Mark Watched"}
              style={{
                width: '40px', height: '40px', borderRadius: '50%', border: '2px solid',
                borderColor: (details as MovieDetail).is_watched ? 'var(--colors-semantic-success)' : 'var(--colors-hairline)',
                backgroundColor: (details as MovieDetail).is_watched ? 'var(--colors-semantic-success)' : 'transparent',
                display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#fff', transition: 'all 0.2s ease', flexShrink: 0
              }}
            >
               {(details as MovieDetail).is_watched && <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
