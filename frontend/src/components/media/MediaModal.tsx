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
import { Plus } from 'lucide-react';

interface MediaModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: 'show' | 'movie';
  id: number | null;
}

export function MediaModal({ isOpen, onClose, type, id }: MediaModalProps) {
  const [details, setDetails] = useState<ShowDetail | MovieDetail | null>(null);
  const [loading, setLoading] = useState(false);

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
      setDetails(null);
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

  if (!isOpen) return null;

  return (
    <div className="overlay-scrim" onClick={onClose}>
      <div
        className={`modal-card hide-scrollbar ${!details || details.is_removed ? '' : 'modal-inner-layout'}`}
        onClick={e => e.stopPropagation()}
        style={loading ? {
          width: 'auto',
          height: 'auto',
          minWidth: '300px',
          minHeight: '200px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          overflow: 'hidden'
        } : {
          width: details && details.is_removed ? '800px' : '1200px',
          maxWidth: '95vw',
          padding: 0
        }}
      >
        <button className="modal-close" onClick={onClose} style={{ zIndex: 10 }}>&times;</button>

        {loading ? (
          <div><p className="t-body">Loading details...</p></div>
        ) : details && details.is_removed ? (
          <div style={{ padding: '40px', width: '100%', display: 'flex', gap: '40px', flexWrap: 'wrap', alignItems: 'flex-start' }}>
            {details.poster_path ? (
              <img
                src={`https://image.tmdb.org/t/p/w500${details.poster_path}`}
                alt={details.title}
                style={{ width: '280px', flexShrink: 0, aspectRatio: '2 / 3', borderRadius: 'var(--rounded-md)', objectFit: 'cover', boxShadow: '0 10px 30px rgba(0,0,0,0.15)' }}
              />
            ) : (
              <div style={{ width: '280px', flexShrink: 0, aspectRatio: '2 / 3', backgroundColor: 'var(--colors-surface-soft)', borderRadius: 'var(--rounded-md)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>No Image</div>
            )}

            <div style={{ flex: 1, minWidth: '350px', display: 'flex', flexDirection: 'column' }}>
              <div className="t-eyebrow" style={{ color: 'var(--colors-primary)', marginBottom: '12px' }}>
                {type === 'show' ? 'SHOW' : 'MOVIE'}
              </div>

              <h2 className="t-headline" style={{ marginBottom: '20px', fontSize: '2rem' }}>{details.title}</h2>

              <div style={{ display: 'flex', gap: '12px', marginBottom: '24px', flexWrap: 'wrap' }}>
                {details.year && (
                  <span className="pricing-tab" style={{ cursor: 'default', backgroundColor: 'var(--colors-surface-soft)', fontSize: '0.8rem', padding: '6px 12px' }}>
                    {details.year}
                  </span>
                )}
              </div>

              {details.overview && (
                <div style={{ marginBottom: '40px' }}>
                  <h3 className="t-eyebrow" style={{ marginBottom: '16px' }}>Overview</h3>
                  <p className="t-body" style={{ color: 'var(--colors-text-muted)', lineHeight: '1.6' }}>
                    {details.overview}
                    <a href={`https://www.themoviedb.org/${type === 'show' ? 'tv' : 'movie'}/${details.tmdb_id || (details as any).external_id || details.id}`} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--colors-primary)', textDecoration: 'none', marginLeft: '8px', display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 500, fontSize: '0.8rem' }}>
                      TMDB <ExternalLink size={14} />
                    </a>
                  </p>
                </div>
              )}

              <div style={{ display: 'flex', gap: '12px', marginTop: 'auto' }}>
                <button
                  className="btn btn-primary"
                  onClick={async () => {
                    try {
                      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/${type}s/${id}/restore`, { method: 'POST' });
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
              id={id as number}
              setDetails={setDetails as any}
              onClose={onClose}
            />


            {type === 'show' && (details as ShowDetail).seasons && (
              <div className="modal-column-seasons hide-scrollbar">
                <SeasonList
                  showId={id as number}
                  seasons={(details as ShowDetail).seasons}
                  setDetails={setDetails}
                />
              </div>
            )}
          </>
        ) : (
          <div style={{ padding: '24px' }}><p className="t-body">Failed to load details.</p></div>
        )}
      </div>
    </div>
  );
}
