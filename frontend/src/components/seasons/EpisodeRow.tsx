import React, { useState } from 'react';
import toast from 'react-hot-toast';
import RatingStars from '../media/RatingStars';

interface EpisodeRowProps {
 episode: any;
 onToggleWatched: (episodeId: number, e: React.MouseEvent, isWatched: boolean) => void;
}

export function EpisodeRow({ episode: initialEpisode, onToggleWatched }: EpisodeRowProps) {
 const [isExpanded, setIsExpanded] = useState(false);
 const [episode, setEpisode] = useState(initialEpisode);

 // Sync with props if they change
 React.useEffect(() => {
  setEpisode(initialEpisode);
 }, [initialEpisode]);

 const handleRate = async (rating: number) => {
  const previousRating = episode.user_rating;
  const previousWatched = episode.is_watched;
  const previousWatchedCount = episode.watched_count;
  setEpisode((prev: any) => ({ 
   ...prev, 
   user_rating: rating === 0 ? null : rating,
   is_watched: rating > 0 ? true : prev.is_watched,
   watched_count: (rating > 0 && !prev.is_watched) ? (prev.watched_count || 1) : prev.watched_count
  }));
  try {
   const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/episodes/${episode.id}/rating`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rating })
   });
   const data = await res.json();
   if (data.status === 'success') {
    window.dispatchEvent(new CustomEvent('show-rating-updated', { detail: { show_rating: data.show_rating } }));
    window.dispatchEvent(new Event('library-updated'));
   } else {
    setEpisode((prev: any) => ({ ...prev, user_rating: previousRating, is_watched: previousWatched, watched_count: previousWatchedCount }));
   }
  } catch (err) {
   setEpisode((prev: any) => ({ ...prev, user_rating: previousRating, is_watched: previousWatched, watched_count: previousWatchedCount }));
   console.error(err);
   toast.error(err instanceof Error ? err.message : "An error occurred");
  }
 };

 return (
  <div style={{ display: 'flex', alignItems: 'center', padding: '10px var(--spacing-lg)', backgroundColor: 'var(--colors-surface)', borderBottom: '1px solid var(--colors-hairline)' }}>
   <div style={{ flex: 1, display: 'flex', flexDirection: 'column', paddingRight: '16px' }}>
    <div style={{ fontWeight: 500, fontSize: 'var(--typography-body-sm)', color: 'var(--colors-ink)' }}>
     {episode.episode_number}. {episode.name || `Episode ${episode.episode_number}`}
    </div>
    <div style={{ color: 'var(--colors-text-muted)', fontSize: 'var(--typography-caption)', marginTop: '4px' }}>
     {episode.air_date ? new Date(episode.air_date).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : 'Unknown Air Date'}
     {episode.runtime ? ` • ${episode.runtime} min` : ''}
    </div>
   </div>
   
   <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-lg)' }}>
    <RatingStars rating={episode.user_rating} onRate={handleRate} size={16} gap={2} />
    <button 
     className="check-toggle"
     aria-label={episode.is_watched ? 'Mark unwatched' : 'Mark watched'}
     onClick={(e) => onToggleWatched(episode.id, e, episode.is_watched)}
     style={{
      width: '28px', height: '28px', borderRadius: '50%', border: '2px solid', flexShrink: 0,
      borderColor: episode.is_watched ? 'var(--colors-semantic-success)' : 'var(--colors-hairline)',
      backgroundColor: episode.is_watched ? 'var(--colors-semantic-success)' : 'transparent',
      display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--accent-green-ink)', transition: 'background-color var(--duration-base) var(--ease-out), border-color var(--duration-base) var(--ease-out), transform var(--duration-fast) var(--ease-out)'
     }}
    >
      {episode.is_watched && (
       episode.watched_count > 1 ? (
        <span style={{ fontSize: '11px', fontWeight: 'bold' }}>x{episode.watched_count}</span>
       ) : (
        <svg className="check-pop" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
       )
      )}
    </button>
   </div>
  </div>
 );
}
