/**
 * Renders the accordion list of seasons and episodes for a TV show.
 * Handles the optimistic UI updates and API calls for marking episodes/seasons as watched.
 */
import React, { useState, useMemo } from 'react';
import { Season, ShowDetail } from '@/types/media';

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
    
    if (isCurrentlyWatched) {
      if (!window.confirm("Are you sure you want to mark this episode as not watched?")) {
        return;
      }
    }
    
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/episodes/${episodeId}/watched`, { method: 'POST' });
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
                  watchedDelta = data.is_watched ? 1 : -1;
                }
                return { ...ep, is_watched: data.is_watched };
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
      }
    } catch(err) { console.error(err); }
  }

  /**
   * Toggles the watched status of an entire season (batch update).
   * Like toggleEpisodeWatched, it performs deep state updates optimistically.
   */
  const toggleSeasonWatched = async (seasonId: number, e: React.MouseEvent, allWatched: boolean) => {
    e.stopPropagation();
    
    if (allWatched) {
      if (!window.confirm("Are you sure you want to mark this entire season as not watched?")) {
        return;
      }
    }
    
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
                   newWatchedCount += data.is_watched ? 1 : -1;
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
      }
    } catch(err) { console.error(err); }
  }

  if (sortedSeasons.length === 0) return null;

  return (
    <div style={{ marginTop: '48px' }}>
      <h3 className="t-headline" style={{ marginBottom: '24px' }}>Seasons</h3>
      
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {sortedSeasons.map(season => {
          const seasonEps = season.episodes || [];
          const isExpanded = expandedSeasons.includes(season.id);
          const allWatched = seasonEps.length > 0 && seasonEps.every(ep => ep.is_watched);
          const seasonNumber = season.season_number;
          
          return (
            <div key={season.id} style={{ backgroundColor: 'var(--colors-surface)', borderRadius: 'var(--rounded-md)', border: '1px solid var(--colors-hairline)', overflow: 'hidden' }}>
              <div 
                onClick={() => toggleSeasonAccordion(season.id)}
                style={{ padding: '16px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', backgroundColor: 'var(--colors-canvas)' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                  <h4 className="t-subhead" style={{ margin: 0 }}>
                    {seasonNumber === 0 ? "Specials" : `Season ${seasonNumber}`}
                  </h4>
                  <span style={{ color: 'var(--colors-text-muted)', fontSize: 'var(--typography-body-sm)' }}>
                    ({seasonEps.filter(e => e.is_watched).length} / {seasonEps.length} watched)
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                  <button 
                    onClick={(e) => toggleSeasonWatched(season.id, e, allWatched)}
                    title={allWatched ? "Mark Season Unwatched" : "Mark Season Watched"}
                    style={{
                      width: '32px', height: '32px', borderRadius: '50%', border: '2px solid',
                      borderColor: allWatched ? 'var(--colors-semantic-success)' : 'var(--colors-hairline)',
                      backgroundColor: allWatched ? 'var(--colors-semantic-success)' : 'transparent',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#fff', transition: 'all 0.2s ease', flexShrink: 0
                    }}
                  >
                     {allWatched && <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>}
                  </button>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ color: 'var(--colors-text-muted)', transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s ease' }}>
                    <polyline points="6 9 12 15 18 9"></polyline>
                  </svg>
                </div>
              </div>
              
              {isExpanded && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1px', backgroundColor: 'var(--colors-hairline)' }}>
                  {seasonEps.map(ep => (
                    <div key={ep.id} style={{ display: 'flex', alignItems: 'center', padding: '12px 24px', backgroundColor: 'var(--colors-surface)' }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 500, fontSize: 'var(--typography-body)' }}>
                          {ep.episode_number}. {ep.name || `Episode ${ep.episode_number}`}
                        </div>
                        <div style={{ color: 'var(--colors-text-muted)', fontSize: 'var(--typography-caption)', marginTop: '4px' }}>
                          {ep.air_date ? new Date(ep.air_date).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : 'Unknown Air Date'}
                          {ep.runtime ? ` • ${ep.runtime} min` : ''}
                        </div>
                      </div>
                      <button 
                        onClick={(e) => toggleEpisodeWatched(ep.id, e, ep.is_watched)}
                        style={{
                          width: '28px', height: '28px', borderRadius: '50%', border: '2px solid', flexShrink: 0, marginLeft: '16px',
                          borderColor: ep.is_watched ? 'var(--colors-semantic-success)' : 'var(--colors-hairline)',
                          backgroundColor: ep.is_watched ? 'var(--colors-semantic-success)' : 'transparent',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#fff', transition: 'all 0.2s ease'
                        }}
                      >
                         {ep.is_watched && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  );
}
