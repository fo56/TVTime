import React from 'react';
import { ListDetail } from '@/hooks/useLists';
import { MediaCard } from '@/components/media/MediaCard';

interface ListRowProps {
 list: ListDetail;
 onItemClick: (id: number, type: 'show' | 'movie') => void;
 onViewAll: (list: ListDetail) => void;
 colorClass?: string;
}
export function ListRow({ list, onItemClick, onViewAll }: ListRowProps) {
 if (!list.items || list.items.length === 0) return null;

 const displayItems = list.items.slice(0, 10);
 const hasMore = list.items.length > 10;

 return (
  <div style={{ marginBottom: '48px' }}>
   <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
    <h2 className="t-headline" style={{ margin: 0, fontSize: '1.5rem' }}>{list.name}</h2>
    {hasMore && (
     <button 
      onClick={() => onViewAll(list)}
      className="btn btn-secondary"
      style={{ padding: '6px 16px', fontSize: '1rem', backgroundColor: 'var(--colors-canvas)' }}
     >
      View All
     </button>
    )}
   </div>

   <div 
    className="hide-scrollbar"
    style={{ 
     display: 'flex', 
     gap: '12px', 
     overflowX: 'auto', 
     paddingBottom: '12px',
     scrollSnapType: 'x mandatory'
    }}
   >
    {displayItems.map((item, idx) => {
     const media = item.item_type === 'show' ? item.show : item.movie;
     
     return (
      <div key={`${item.id}-${idx}`} style={{ flex: '0 0 160px', scrollSnapAlign: 'start' }}>
       <MediaCard 
        title={media ? media.title : item.external_title}
        poster_path={media ? media.poster_path : null}
        genres={media ? media.genres : []}
        year={media ? media.year : undefined}
        is_favorite={media ? media.is_favorite : false}
        status={item.item_type === 'show' && media ? media.status : undefined}
        is_watched={item.item_type === 'movie' && media ? media.is_watched : undefined}
        type={item.item_type as 'show' | 'movie'}
        onClick={() => {
         if (media) {
          onItemClick(media.id, item.item_type as 'show' | 'movie');
         } else {
          window.dispatchEvent(new CustomEvent('open-search', { detail: { query: item.external_title } }));
         }
        }}
       />
      </div>
     );
    })}
    {hasMore && (
     <div 
      style={{ 
       flex: '0 0 160px', 
       display: 'flex', 
       alignItems: 'center', 
       justifyContent: 'center',
       cursor: 'pointer',
       borderRadius: 'var(--rounded-md)',
       backgroundColor: 'var(--colors-surface)',
       border: '1px solid var(--colors-hairline)'
      }}
      onClick={() => onViewAll(list)}
      className="card-hover"
     >
      <div style={{ textAlign: 'center', padding: '20px' }}>
       <div style={{ fontSize: '2rem', marginBottom: '8px' }}>&rarr;</div>
       <div className="t-subhead">View All</div>
       <div className="t-body" style={{ color: 'var(--colors-text-muted)', fontSize: '0.85rem' }}>
        +{list.items.length - 10} more
       </div>
      </div>
     </div>
    )}
   </div>
  </div>
 );
}
