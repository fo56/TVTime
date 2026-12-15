import React from 'react';
import { Season } from '@/types/media';
import { EpisodeRow } from './EpisodeRow';

interface SeasonAccordionProps {
 season: Season;
 isExpanded: boolean;
 onToggleExpand: (seasonId: number) => void;
 onToggleSeasonWatched: (seasonId: number, e: React.MouseEvent, allWatched: boolean) => void;
 onToggleEpisodeWatched: (episodeId: number, e: React.MouseEvent, isWatched: boolean) => void;
}

export function SeasonAccordion({ 
 season, 
 isExpanded, 
 onToggleExpand, 
 onToggleSeasonWatched, 
 onToggleEpisodeWatched 
}: SeasonAccordionProps) {
 const seasonEps = season.episodes || [];
 const allWatched = seasonEps.length > 0 && seasonEps.every(ep => ep.is_watched);
 const minWatchCount = allWatched ? Math.min(...seasonEps.map(ep => ep.watched_count || 1)) : 0;
 const seasonNumber = season.season_number;

 return (
  <div style={{ backgroundColor: 'var(--colors-surface)', borderRadius: 'var(--rounded-md)', border: '1px solid var(--colors-hairline)', overflow: 'hidden' }}>
    <div 
     onClick={() => onToggleExpand(season.id)}
     style={{ padding: '10px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', backgroundColor: 'var(--colors-canvas)' }}
    >
     <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
      <div style={{ display: 'flex', alignItems: 'center' }}>
       <div style={{ fontWeight: 500, fontSize: 'var(--typography-body-sm)', color: 'var(--colors-ink)' }}>
        {seasonNumber === 0 ? "Specials" : season.name || `Season ${seasonNumber}`}
        {seasonEps[0]?.air_date ? ` (${new Date(seasonEps[0].air_date).getFullYear()})` : ''}
       </div>
      </div>
      <span style={{ color: 'var(--colors-text-muted)', fontSize: 'var(--typography-caption)' }}>
       {seasonEps.filter(e => e.is_watched).length}/{seasonEps.length} episodes watched
      </span>
     </div>
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-md)' }}>
     <button 
      className="check-toggle"
      onClick={(e) => onToggleSeasonWatched(season.id, e, allWatched)}
      title={allWatched ? "Mark Season Unwatched" : "Mark Season Watched"}
      style={{
       width: '28px', height: '28px', borderRadius: '50%', border: '2px solid',
       borderColor: allWatched ? 'var(--colors-semantic-success)' : 'var(--colors-hairline)',
       backgroundColor: allWatched ? 'var(--colors-semantic-success)' : 'transparent',
       display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--accent-green-ink)', transition: 'background-color var(--duration-base) var(--ease-out), border-color var(--duration-base) var(--ease-out), transform var(--duration-fast) var(--ease-out)', flexShrink: 0
      }}
     >
       {allWatched && (
        minWatchCount > 1 ? (
         <span style={{ fontSize: '11px', fontWeight: 'bold' }}>x{minWatchCount}</span>
        ) : (
         <svg className="check-pop" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
        )
       )}
     </button>
     <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ color: 'var(--colors-text-muted)', transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform var(--duration-base) var(--ease-out)' }}>
      <polyline points="6 9 12 15 18 9"></polyline>
     </svg>
    </div>
   </div>
   
   {isExpanded && (
    <div className="rise-in" style={{ display: 'flex', flexDirection: 'column', gap: '1px', backgroundColor: 'var(--colors-hairline)' }}>
     {seasonEps.map(ep => (
      <EpisodeRow key={ep.id} episode={ep} onToggleWatched={onToggleEpisodeWatched} />
     ))}
    </div>
   )}
  </div>
 );
}
