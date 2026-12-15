"use client";

import React, { useState } from 'react';
import { MediaModal } from '@/components/media/MediaModal';

interface SimpleShow {
 id: number;
 title: string;
 poster_path: string | null;
 status: string;
}

interface DashboardShowsListProps {
 currentlyWatching: SimpleShow[];
 upcoming: SimpleShow[];
}

export default function DashboardShowsList({ currentlyWatching, upcoming }: DashboardShowsListProps) {
 const [selectedShowId, setSelectedShowId] = useState<number | null>(null);

 return (
  <div style={{ display: 'flex', gap: 'var(--spacing-xl)', flex: 1 }}>
   
   {/* Currently Watching Column */}
   <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '16px' }}>
    <h2 className="t-headline" style={{ fontSize: '1.25rem', borderBottom: '1px solid var(--colors-hairline)', paddingBottom: '8px' }}>
     Currently Watching
    </h2>
    <div className="hide-scrollbar" style={{ display: 'flex', flexDirection: 'column', gap: '12px', overflowY: 'auto', maxHeight: 'calc(100vh - 350px)', paddingRight: '8px' }}>
     {currentlyWatching.length === 0 ? (
      <p className="t-body" style={{ color: 'var(--colors-text-muted)' }}>You aren't watching anything right now.</p>
     ) : (
      currentlyWatching.map(show => (
       <div 
        key={show.id}
        onClick={() => setSelectedShowId(show.id)}
        style={{
         display: 'flex', alignItems: 'center', gap: '16px', padding: '12px',
         backgroundColor: 'var(--colors-surface)', borderRadius: 'var(--rounded-md)',
         border: '1px solid var(--colors-hairline)', cursor: 'pointer',
         transition: 'border-color 0.2s'
        }}
        onMouseEnter={(e) => e.currentTarget.style.borderColor = 'var(--colors-primary)'}
        onMouseLeave={(e) => e.currentTarget.style.borderColor = 'var(--colors-hairline)'}
       >
        {show.poster_path ? (
         <img 
          src={`https://image.tmdb.org/t/p/w92${show.poster_path}`} 
          alt={show.title}
          style={{ width: '40px', height: '60px', objectFit: 'cover', borderRadius: 'var(--rounded-xs)' }}
         />
        ) : (
         <div style={{ width: '40px', height: '60px', backgroundColor: 'var(--colors-surface-soft)', borderRadius: 'var(--rounded-xs)' }} />
        )}
        <div style={{ flex: 1 }}>
         <h3 className="t-headline" style={{ margin: 0, fontSize: '1.1rem' }}>{show.title}</h3>
        </div>
       </div>
      ))
     )}
    </div>
   </div>

   {/* Upcoming Column */}
   <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '16px' }}>
    <h2 className="t-headline" style={{ fontSize: '1.25rem', borderBottom: '1px solid var(--colors-hairline)', paddingBottom: '8px' }}>
     Upcoming
    </h2>
    <div className="hide-scrollbar" style={{ display: 'flex', flexDirection: 'column', gap: '12px', overflowY: 'auto', maxHeight: 'calc(100vh - 350px)', paddingRight: '8px' }}>
     {upcoming.length === 0 ? (
      <p className="t-body" style={{ color: 'var(--colors-text-muted)' }}>No upcoming shows in your library.</p>
     ) : (
      upcoming.map(show => (
       <div 
        key={show.id}
        onClick={() => setSelectedShowId(show.id)}
        style={{
         display: 'flex', alignItems: 'center', gap: '16px', padding: '12px',
         backgroundColor: 'var(--colors-surface)', borderRadius: 'var(--rounded-md)',
         border: '1px solid var(--colors-hairline)', cursor: 'pointer',
         transition: 'border-color 0.2s'
        }}
        onMouseEnter={(e) => e.currentTarget.style.borderColor = 'var(--colors-primary)'}
        onMouseLeave={(e) => e.currentTarget.style.borderColor = 'var(--colors-hairline)'}
       >
        {show.poster_path ? (
         <img 
          src={`https://image.tmdb.org/t/p/w92${show.poster_path}`} 
          alt={show.title}
          style={{ width: '40px', height: '60px', objectFit: 'cover', borderRadius: 'var(--rounded-xs)' }}
         />
        ) : (
         <div style={{ width: '40px', height: '60px', backgroundColor: 'var(--colors-surface-soft)', borderRadius: 'var(--rounded-xs)' }} />
        )}
        <div style={{ flex: 1 }}>
         <h3 className="t-headline" style={{ margin: 0, fontSize: '1.1rem' }}>{show.title}</h3>
        </div>
       </div>
      ))
     )}
    </div>
   </div>
   
   <MediaModal 
    isOpen={selectedShowId !== null} 
    onClose={() => {
     setSelectedShowId(null);
     // Note: if status changes we might need to refresh dashboard
     // We can just rely on normal navigation to refresh server components
    }} 
    type="show" 
    id={selectedShowId} 
   />
  </div>
 );
}
