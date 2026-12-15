/**
 * Modal overlay component for displaying full details of a show or movie.
 * Handles fetching the deep-dive API payload (which includes nested seasons/episodes).
 * Acts as the state container for the opened media item.
 */
import toast from 'react-hot-toast';
import React, { useEffect, useState } from 'react';
import { ShowDetail, MovieDetail } from '@/types/media';
import { SeasonList } from '@/components/seasons/SeasonList';
import { MediaDetailsHeader } from './MediaDetailsHeader';
import { ExternalLink } from 'lucide-react';
import { ModalSkeleton } from '@/components/skeletons/Skeletons';
import { usePresence } from '@/hooks/usePresence';

interface MediaModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: 'show' | 'movie';
  id: number | null;
}

export function MediaModal({ isOpen, onClose, type, id }: MediaModalProps) {
  const [details, setDetails] = useState<ShowDetail | MovieDetail | null>(null);
  const [loading, setLoading] = useState(false);
  // Keeps the modal on screen for its exit animation after isOpen turns false
  const presence = usePresence(isOpen);
  // The id being shown; kept through the exit animation, when the parent may already have cleared `id`
  const [shownId, setShownId] = useState(id);
  if (id !== null && id !== shownId) setShownId(id);

  useEffect(() => {
    let isSubscribed = true;
    let timeoutId: NodeJS.Timeout;
    let attempts = 0;
    let didPoll = false;
    const MAX_ATTEMPTS = 15;

    const fetchDetails = () => {
      if (!isOpen || id === null) return;

      fetch(`${process.env.NEXT_PUBLIC_API_URL}/${type}s/${id}`)
        .then(res => res.json())
        .then(data => {
          if (!isSubscribed) return;
          setDetails(data);

          if (data.title === 'Loading...') {
            didPoll = true;
            attempts++;
            if (attempts < MAX_ATTEMPTS) {
              timeoutId = setTimeout(fetchDetails, 1000);
            } else {
              setLoading(false);
              setDetails({ ...data, title: 'Sync Failed - Check Network' });
            }
          } else {
            if (didPoll) {
              window.dispatchEvent(new Event('library-updated'));
            }
            setLoading(false);
          }
        })
        .catch(err => {
          console.error(err); toast.error(err instanceof Error ? err.message : typeof err === "string" ? err : "An error occurred");
          if (isSubscribed) setLoading(false);
        });
    };

    if (isOpen && id !== null) {
      setLoading(true);
      attempts = 0;
      fetchDetails();
    } else {
      // Details stay as they are while the modal animates out; reopening fetches afresh
      setLoading(false);
    }

    return () => {
      isSubscribed = false;
      clearTimeout(timeoutId);
    };
  }, [isOpen, id, type]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  if (!presence.mounted) return null;

  return (
    <div className="overlay-scrim" data-closing={presence.closing} onClick={onClose}>
      <div
        className={`modal-card hide-scrollbar ${loading || !details || details.is_removed ? '' : 'modal-inner-layout'}`}
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        style={loading ? {
          width: '760px',
          maxWidth: '95vw',
          padding: 0,
          overflow: 'hidden'
        } : {
          width: details && details.is_removed ? '760px' : '1100px',
          maxWidth: '95vw',
          padding: 0
        }}
      >
        <button className="modal-close" onClick={onClose} aria-label="Close" style={{ zIndex: 10 }}>&times;</button>

        {loading ? (
          <ModalSkeleton />
        ) : details && details.is_removed ? (
          <div style={{ padding: 'var(--spacing-xl)', width: '100%', display: 'flex', gap: 'var(--spacing-xl)', flexWrap: 'wrap', alignItems: 'flex-start' }}>
            {details.poster_path ? (
              <img
                src={`https://image.tmdb.org/t/p/w500${details.poster_path}`}
                alt={details.title}
                style={{ width: '220px', flexShrink: 0, aspectRatio: '2 / 3', borderRadius: 'var(--rounded-md)', objectFit: 'cover', boxShadow: 'var(--shadow-md)' }}
              />
            ) : (
              <div style={{ width: '220px', flexShrink: 0, aspectRatio: '2 / 3', backgroundColor: 'var(--colors-surface-soft)', borderRadius: 'var(--rounded-md)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>No Image</div>
            )}

            <div style={{ flex: 1, minWidth: 'min(320px, 100%)', display: 'flex', flexDirection: 'column' }}>
              <div className="t-eyebrow" style={{ color: 'var(--colors-text-muted)', marginBottom: '8px' }}>
                {type === 'show' ? 'SHOW' : 'MOVIE'}
              </div>

              <h2 className="t-display-md" style={{ marginBottom: 'var(--spacing-md)' }}>{details.title}</h2>

              <div style={{ display: 'flex', gap: '6px', marginBottom: 'var(--spacing-lg)', flexWrap: 'wrap' }}>
                {details.year && (
                  <span className="pricing-tab" style={{ cursor: 'default', backgroundColor: 'var(--colors-surface-soft)', fontSize: 'var(--typography-caption)', minHeight: '1.625rem' }}>
                    {details.year}
                  </span>
                )}
              </div>

              {details.overview && (
                <div style={{ marginBottom: 'var(--spacing-xl)' }}>
                  <h3 className="t-eyebrow" style={{ marginBottom: 'var(--spacing-sm)', color: 'var(--colors-text-muted)' }}>Overview</h3>
                  <p className="t-body" style={{ color: 'var(--colors-text-muted)', lineHeight: '1.6' }}>
                    {details.overview}
                    <a href={`https://www.themoviedb.org/${type === 'show' ? 'tv' : 'movie'}/${details.tmdb_id || (details as any).external_id || details.id}`} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--colors-primary)', textDecoration: 'none', marginLeft: '8px', display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 500, fontSize: 'var(--typography-caption)' }}>
                      TMDB <ExternalLink size={12} />
                    </a>
                  </p>
                </div>
              )}

              <div style={{ display: 'flex', gap: '12px', marginTop: 'auto' }}>
                <button
                  className="btn btn-primary"
                  onClick={async () => {
                    try {
                      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/${type}s/${shownId}/restore`, { method: 'POST' });
                      if (res.ok) {
                        toast.success("Added to library! Syncing full details in background...", { duration: 4000 });
                        setDetails(prev => prev ? { ...prev as any, is_removed: false } : prev);
                        window.dispatchEvent(new Event('library-updated'));
                      }
                    } catch (err) { console.error(err); toast.error("Failed to restore item"); }
                  }}
                >
                  Add to Library
                </button>
              </div>
            </div>
          </div>
        ) : details ? (
          <>

            <MediaDetailsHeader
              details={details}
              type={type}
              id={shownId as number}
              setDetails={setDetails as any}
              onClose={onClose}
            />


            {type === 'show' && (details as ShowDetail).seasons && (
              <div className="modal-column-seasons hide-scrollbar">
                <SeasonList
                  showId={shownId as number}
                  seasons={(details as ShowDetail).seasons}
                  setDetails={setDetails}
                />
              </div>
            )}
          </>
        ) : (
          <div style={{ padding: 'var(--spacing-xl)' }}><p className="t-body" style={{ color: 'var(--colors-text-muted)' }}>Failed to load details.</p></div>
        )}
      </div>
    </div>
  );
}
