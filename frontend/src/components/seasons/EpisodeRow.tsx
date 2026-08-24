import React from 'react';

interface EpisodeRowProps {
  episode: any;
  onToggleWatched: (episodeId: number, e: React.MouseEvent, isWatched: boolean) => void;
}

export function EpisodeRow({ episode, onToggleWatched }: EpisodeRowProps) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', padding: '12px 24px', backgroundColor: 'var(--colors-surface)' }}>
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 500, fontSize: 'var(--typography-body)' }}>
          {episode.episode_number}. {episode.name || `Episode ${episode.episode_number}`}
        </div>
        <div style={{ color: 'var(--colors-text-muted)', fontSize: 'var(--typography-caption)', marginTop: '4px' }}>
          {episode.air_date ? new Date(episode.air_date).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : 'Unknown Air Date'}
          {episode.runtime ? ` • ${episode.runtime} min` : ''}
        </div>
      </div>
      <button 
        onClick={(e) => onToggleWatched(episode.id, e, episode.is_watched)}
        style={{
          width: '28px', height: '28px', borderRadius: '50%', border: '2px solid', flexShrink: 0, marginLeft: '16px',
          borderColor: episode.is_watched ? 'var(--colors-semantic-success)' : 'var(--colors-hairline)',
          backgroundColor: episode.is_watched ? 'var(--colors-semantic-success)' : 'transparent',
          display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#fff', transition: 'all 0.2s ease'
        }}
      >
         {episode.is_watched && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>}
      </button>
    </div>
  );
}
