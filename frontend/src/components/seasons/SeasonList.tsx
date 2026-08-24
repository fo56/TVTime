/**
 * Renders the accordion list of seasons and episodes for a TV show.
 * Handles the optimistic UI updates and API calls for marking episodes/seasons as watched.
 */
import React, { useState, useMemo } from 'react';
import { Season, ShowDetail } from '@/types/media';
import { SeasonAccordion } from './SeasonAccordion';
import { confirmAlert } from 'react-confirm-alert';
import 'react-confirm-alert/src/react-confirm-alert.css';

interface SeasonListProps {
  showId: number;
  seasons: Season[];
  setDetails: React.Dispatch<React.SetStateAction<any>>;
}

export function SeasonList({ showId, seasons, setDetails }: SeasonListProps) {
  const [expandedSeasons, setExpandedSeasons] = useState<number[]>([]);

  const sortedSeasons = useMemo(() => {
    return [...seasons].sort((a, b) => {
      const aNum = a.season_number ?? 0;
      const bNum = b.season_number ?? 0;
      if (aNum === 0) return 1;
      if (bNum === 0) return -1;
      return aNum - bNum;
    });
  }, [seasons]);

  // Set initial expanded season once when seasons load
  React.useEffect(() => {
    if (sortedSeasons.length > 0 && expandedSeasons.length === 0) {
      setExpandedSeasons([sortedSeasons[0].id]);
    }
  }, [sortedSeasons]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleSeasonAccordion = (sId: number) => {
    if (expandedSeasons.includes(sId)) {
      setExpandedSeasons(expandedSeasons.filter(x => x !== sId));
    } else {
      setExpandedSeasons([...expandedSeasons, sId]);
    }
  };

  /**
   * Toggles the watched status of a single episode.
   * Optimistically updates the deep nested state (Show -> Seasons -> Episodes) 
   * to avoid requiring a full re-fetch of the show details.
   */
  const toggleEpisodeWatched = async (episodeId: number, e: React.MouseEvent, isCurrentlyWatched: boolean) => {
    e.stopPropagation();
    
    const executeToggleEpisode = async (action?: 'watch' | 'unwatch' | 'rewatch') => {
      try {
        const payload = action ? { action } : {};
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/episodes/${episodeId}/watched`, { 
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (data.status === 'success') {
          setDetails((prev: any) => {
            if (!prev) return prev;
            const showPrev = prev as ShowDetail;
            
            let watchedDelta = 0;
            const updatedSeasons = showPrev.seasons.map(season => {
              const updatedEps = season.episodes.map(ep => {
                if (ep.id === episodeId) {
                  if (ep.is_watched !== data.is_watched) {
                    if (!ep.is_special) {
                      watchedDelta = data.is_watched ? 1 : -1;
                    }
                  }
                  return { ...ep, is_watched: data.is_watched, watched_count: action === 'unwatch' ? 0 : (action === 'rewatch' ? ep.watched_count + 1 : (ep.watched_count === 0 ? 1 : ep.watched_count)) };
                }
                return ep;
              });
              return { ...season, episodes: updatedEps };
            });
            
            return { 
              ...showPrev, 
              seasons: updatedSeasons, 
              watched_episode_count: showPrev.watched_episode_count + watchedDelta, 
              status: data.show_status || showPrev.status 
            };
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
              <p className="t-body" style={{ margin: '16px 0' }}>You've already watched this episode. Are you unwatching it or adding a rewatch?</p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                <button className="btn" style={{ padding: '8px 16px', borderRadius: 'var(--rounded-md)', border: '1px solid var(--colors-hairline)', background: 'transparent', color: 'var(--colors-ink)' }} onClick={onClose}>Cancel</button>
                <button className="btn" style={{ padding: '8px 16px', borderRadius: 'var(--rounded-md)', background: 'var(--colors-semantic-error)', color: '#fff', border: 'none' }} onClick={() => {
                  executeToggleEpisode('unwatch');
                  onClose();
                }}>Unwatch</button>
                <button className="btn" style={{ padding: '8px 16px', borderRadius: 'var(--rounded-md)', background: 'var(--colors-primary)', color: 'var(--colors-on-primary)', border: 'none' }} onClick={() => {
                  executeToggleEpisode('rewatch');
                  onClose();
                }}>Rewatch</button>
              </div>
            </div>
          );
        }
      });
      return;
    }
    
    executeToggleEpisode('watch');
  }

  /**
   * Toggles the watched status of an entire season (batch update).
   * Like toggleEpisodeWatched, it performs deep state updates optimistically.
   */
  const toggleSeasonWatched = async (seasonId: number, e: React.MouseEvent, allWatched: boolean) => {
    e.stopPropagation();
    
    const executeToggleSeason = async () => {
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/shows/${showId}/seasons/${seasonId}/watched`, { method: 'POST' });
        const data = await res.json();
        if (data.status === 'success') {
          setDetails((prev: any) => {
            if (!prev) return prev;
            const showPrev = prev as ShowDetail;
            
            let newWatchedCount = showPrev.watched_episode_count;
            const updatedSeasons = showPrev.seasons.map(season => {
              if (season.id === seasonId) {
                const updatedEps = season.episodes.map(ep => {
                  if (ep.is_watched !== data.is_watched) {
                    if (!ep.is_special) {
                      newWatchedCount += data.is_watched ? 1 : -1;
                    }
                  }
                  return { ...ep, is_watched: data.is_watched };
                });
                return { ...season, episodes: updatedEps };
              }
              return season;
            });
            
            return { 
              ...showPrev, 
              seasons: updatedSeasons, 
              watched_episode_count: newWatchedCount, 
              status: data.show_status || showPrev.status 
            };
          });
          window.dispatchEvent(new Event('library-updated'));
        }
      } catch(err) { console.error(err); }
    };

    if (allWatched) {
      confirmAlert({
        customUI: ({ onClose }) => {
          return (
            <div className="modal-card" style={{ padding: '24px', maxWidth: '400px', backgroundColor: 'var(--colors-surface)', color: 'var(--colors-ink)', border: '1px solid var(--colors-hairline)' }}>
              <h2 className="t-headline" style={{ margin: 0 }}>Confirm Unwatch</h2>
              <p className="t-body" style={{ margin: '16px 0' }}>Are you sure you want to mark this entire season as not watched?</p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                <button className="btn" style={{ padding: '8px 16px', borderRadius: 'var(--rounded-md)', border: '1px solid var(--colors-hairline)', background: 'transparent', color: 'var(--colors-ink)' }} onClick={onClose}>No</button>
                <button className="btn" style={{ padding: '8px 16px', borderRadius: 'var(--rounded-md)', background: 'var(--colors-primary)', color: '#fff', border: 'none' }} onClick={() => {
                  executeToggleSeason();
                  onClose();
                }}>Yes, Mark Unwatched</button>
              </div>
            </div>
          );
        }
      });
      return;
    }
    
    executeToggleSeason();
  }

  if (sortedSeasons.length === 0) return null;

  return (
    <div style={{ marginTop: '48px' }}>
      <h3 className="t-headline" style={{ marginBottom: '24px' }}>Seasons</h3>
      
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {sortedSeasons.map(season => {
          const seasonEps = season.episodes || [];
          return (
            <SeasonAccordion 
              key={season.id} 
              season={season} 
              isExpanded={expandedSeasons.includes(season.id)} 
              onToggleExpand={toggleSeasonAccordion} 
              onToggleSeasonWatched={toggleSeasonWatched} 
              onToggleEpisodeWatched={toggleEpisodeWatched} 
            />
          )
        })}
      </div>
    </div>
  );
}
