import toast from 'react-hot-toast';
import React, { useEffect, useState } from 'react';
import { ListDetail } from '@/hooks/useLists';
import { MediaCard } from '@/components/media/MediaCard';
import { Edit2, Check, X } from 'lucide-react';

interface ListModalProps {
 list: ListDetail;
 onClose: () => void;
 onItemClick: (id: number, type: 'show' | 'movie') => void;
 isTop?: boolean;
}

export function ListModal({ list, onClose, onItemClick, isTop = true }: ListModalProps) {
 const [isEditing, setIsEditing] = useState(false);
 const [editName, setEditName] = useState(list.name);
 const [editDesc, setEditDesc] = useState(list.description || '');

 useEffect(() => {
  const handleKeyDown = (e: KeyboardEvent) => {
   if (e.key === 'Escape' && isTop && !isEditing) onClose();
   if (e.key === 'Escape' && isEditing) setIsEditing(false);
  };
  window.addEventListener('keydown', handleKeyDown);
  document.body.style.overflow = 'hidden';
  return () => {
   window.removeEventListener('keydown', handleKeyDown);
   document.body.style.overflow = '';
  };
 }, [onClose, isTop, isEditing]);

 const handleSave = async () => {
  try {
   const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api'}/lists/${list.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: editName, description: editDesc })
   });
   if (res.ok) {
    setIsEditing(false);
    // Dispatch an event so useLists re-fetches
    window.dispatchEvent(new Event('library-updated'));
   }
  } catch (err) { console.error(err); toast.error(err instanceof Error ? err.message : typeof err === "string" ? err : "An error occurred");  }
 };

 const handleDirectAdd = async (title: string, type: 'show' | 'movie') => {
  try {
   const toastId = toast.loading(`Adding ${title}...`);
   const searchRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api'}/search/tmdb?query=${encodeURIComponent(title)}`);
   const searchData = await searchRes.json();
   if (searchData.status === 'success' && searchData.results && searchData.results.length > 0) {
    const match = searchData.results.find((r: any) => r.media_type === type) || searchData.results[0];
    
    const addRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api'}/library/add`, {
     method: 'POST',
     headers: { 'Content-Type': 'application/json' },
     body: JSON.stringify({ tmdb_id: match.tmdb_id, media_type: match.media_type })
    });
    const addData = await addRes.json();
    if (addData.status === 'success') {
     toast.success(`Added ${title} to library`, { id: toastId });
     window.dispatchEvent(new Event('library-updated'));
    } else {
     toast.error(`Failed to add: ${addData.message}`, { id: toastId });
    }
   } else {
    toast.error('Could not find item on TMDB', { id: toastId });
   }
  } catch (err) {
   console.error(err);
   toast.dismiss();
   toast.error('An error occurred while adding');
  }
 };

 return (
  <div className="overlay-scrim" onClick={onClose}>
   <div 
    className="modal-card hide-scrollbar" 
    onClick={e => e.stopPropagation()}
    style={{ 
     maxWidth: '1600px', 
     width: '95vw', 
     height: '90vh',
     overflowY: 'auto',
     display: 'flex',
     flexDirection: 'column',
     padding: 'var(--spacing-xl)',
     position: 'relative',
     backgroundColor: 'var(--colors-surface)'
    }}
   >
    <button className="modal-close" onClick={onClose} style={{ zIndex: 10 }}>
     <X size={24} />
    </button>
    
    <div style={{ marginBottom: '40px', paddingRight: '40px' }}>
     {isEditing ? (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
       <input 
        value={editName} 
        onChange={e => setEditName(e.target.value)} 
        style={{ 
         fontSize: '2rem', 
         fontWeight: 700, 
         padding: '12px 16px', 
         backgroundColor: 'var(--colors-canvas)',
         color: 'var(--colors-ink)',
         border: '1px solid var(--colors-hairline)',
         borderRadius: 'var(--rounded-md)',
         outline: 'none'
        }} 
       />
       <textarea 
        value={editDesc} 
        onChange={e => setEditDesc(e.target.value)} 
        style={{ 
         fontSize: '1rem', 
         padding: '12px 16px', 
         minHeight: '80px', 
         resize: 'vertical',
         backgroundColor: 'var(--colors-canvas)',
         color: 'var(--colors-ink)',
         border: '1px solid var(--colors-hairline)',
         borderRadius: 'var(--rounded-md)',
         outline: 'none',
         fontFamily: 'inherit'
        }} 
        placeholder="Description..."
       />
       <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
        <button className="btn btn-primary" onClick={handleSave} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
         <Check size={16} /> Save
        </button>
        <button className="btn btn-secondary" onClick={() => setIsEditing(false)} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
         <X size={16} /> Cancel
        </button>
       </div>
      </div>
     ) : (
      <>
       <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '8px' }}>
        <h2 className="t-display-md" style={{ margin: 0 }}>{list.name}</h2>
        <button className="btn-icon-circular" onClick={() => setIsEditing(true)} aria-label="Edit list">
         <Edit2 size={18} />
        </button>
       </div>
       {list.description && <p className="t-body" style={{ color: 'var(--colors-text-muted)' }}>{list.description}</p>}
       <p className="t-eyebrow" style={{ marginTop: '16px' }}>{list.items.length} items</p>
      </>
     )}
    </div>

    <div className="media-grid">
     {list.items.map((item, idx) => {
      const media = item.item_type === 'show' ? item.show : item.movie;
      
      return (
       <MediaCard 
        key={`${item.id}-${idx}`}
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
          // If modal is open, we might want to close it or keep it open.
          // Since the SearchBar is in the top nav, opening the search bar will overlay over this.
          // Actually, SearchBar has position relative, but its dropdown has absolute.
          // Let's just dispatch the event.
          window.dispatchEvent(new CustomEvent('open-search', { detail: { query: item.external_title } }));
         }
        }}
        onAddClick={!media ? (e) => {
         e.stopPropagation();
         handleDirectAdd(item.external_title, item.item_type as 'show' | 'movie');
        } : undefined}
       />
      );
     })}
    </div>
   </div>
  </div>
 );
}
