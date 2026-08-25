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
    const MAX_ATTEMPTS = 15;

    const fetchDetails = () => {
      if (!isOpen || id === null) return;

      fetch(`${process.env.NEXT_PUBLIC_API_URL}/${type}s/${id}`)
        .then(res => res.json())
        .then(data => {
          if (!isSubscribed) return;
          setDetails(data);

          if (data.title === 'Loading...') {
            attempts++;
            if (attempts < MAX_ATTEMPTS) {
              timeoutId = setTimeout(fetchDetails, 1000);
            } else {
              setLoading(false);
              setDetails({ ...data, title: 'Sync Failed - Check Network' });
            }
          } else {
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
        className="modal-card hide-scrollbar"
        onClick={e => e.stopPropagation()}
        style={{
          width: '1400px',
          maxWidth: '95vw',
          height: '85vh',
          display: 'flex',
          flexDirection: 'row',
          overflow: 'hidden',
          padding: 0
        }}
      >
        <button className="modal-close" onClick={onClose} style={{ zIndex: 10 }}>&times;</button>

        {loading ? (
          <div style={{ padding: '24px' }}><p className="t-body">Loading details...</p></div>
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
              <div className="hide-scrollbar" style={{ flex: 45, overflowY: 'auto', padding: '24px', backgroundColor: 'var(--colors-background)' }}>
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
