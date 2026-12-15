import toast from 'react-hot-toast';
import React, { useEffect, useState } from 'react';
import { ListDetail, ListItem, useLists } from '@/hooks/useLists';
import { MediaCard } from '@/components/media/MediaCard';
import { Edit2, Check, X, Trash2, Grid, GripVertical } from 'lucide-react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
  useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { PosterGridSkeleton } from '@/components/skeletons/Skeletons';
import { usePresence } from '@/hooks/usePresence';

interface SortableItemProps {
  item: ListItem;
  onItemClick: (id: number, type: 'show' | 'movie') => void;
  onRemove: (id: number) => void;
  isReordering: boolean;
}

function SortableItem({ item, onItemClick, onRemove, isReordering }: SortableItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
  } = useSortable({ id: item.id.toString() });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    cursor: isReordering ? 'grab' : 'default',
  };

  const media = item.item_type === 'show' ? item.show : item.movie;
  const title = media ? media.title : item.external_title;

  return (
    <div ref={setNodeRef} style={{ ...style, position: 'relative' }} {...(isReordering ? attributes : {})} {...(isReordering ? listeners : {})}>
      <div style={{ pointerEvents: isReordering ? 'none' : 'auto' }}>
        <MediaCard
          title={title}
          poster_path={media ? media.poster_path : null}
          genres={media ? media.genres : []}
          year={media ? media.year : undefined}
          is_favorite={media ? media.is_favorite : false}
          status={item.item_type === 'show' && media ? media.status : undefined}
          is_watched={item.item_type === 'movie' && media ? media.is_watched : undefined}
          type={item.item_type as 'show' | 'movie'}
          onClick={() => {
            if (isReordering) return;
            if (media) {
              onItemClick(media.id, item.item_type as 'show' | 'movie');
            }
          }}
        />
      </div>
      
      {/* If reordering, we can show a small drag handle overlay or just let them drag the card. Since the whole card is draggable, we just need a visual indicator. */}
      {isReordering && (
        <div style={{ position: 'absolute', top: 8, left: 8, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 'var(--rounded-xs)', padding: '4px', color: 'white' }}>
          <GripVertical size={16} />
        </div>
      )}
      
      {/* If NOT reordering, show remove button on top right */}
      {!isReordering && (
        <button
          onClick={(e) => { e.stopPropagation(); onRemove(item.id); }}
          className="btn-icon-circular"
          // Sits under the card's status badge (top-right) instead of over it
          style={{ position: 'absolute', top: 36, right: 6, zIndex: 3, width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--accent-red)', color: 'var(--accent-red-ink)', borderRadius: 'var(--rounded-full)', border: 'none', cursor: 'pointer', boxShadow: 'var(--shadow-sm, 0 2px 4px rgba(0,0,0,0.2))' }}
          title="Remove from list"
          aria-label="Remove from list"
        >
          <Trash2 size={14} />
        </button>
      )}
    </div>
  );
}

interface ListModalProps {
 list: ListDetail;
 onClose: () => void;
 onItemClick: (id: number, type: 'show' | 'movie') => void;
 isTop?: boolean;
 /** false plays the exit animation, then unmounts */
 isOpen?: boolean;
}

export function ListModal({ list: initialList, onClose, onItemClick, isTop = true, isOpen = true }: ListModalProps) {
 const presence = usePresence(isOpen);
 const [isEditing, setIsEditing] = useState(false);
 const [isReordering, setIsReordering] = useState(false);
 const [editName, setEditName] = useState(initialList.name);
 const [editDesc, setEditDesc] = useState(initialList.description || '');
 const [localList, setLocalList] = useState<ListDetail>(initialList);
 const [isLoadingItems, setIsLoadingItems] = useState(true);
 const [removeItemConfirmId, setRemoveItemConfirmId] = useState<number | null>(null);
 
 const { reorderListItems, removeListItem, updateList, fetchListItems } = useLists();

 useEffect(() => {
  setIsLoadingItems(true);
  fetchListItems(initialList.id).then(items => {
   setLocalList({ ...initialList, items, total_items: items.length });
   setIsLoadingItems(false);
  });
 }, [initialList.id]);

 useEffect(() => {
  const handleKeyDown = (e: KeyboardEvent) => {
   if (e.key === 'Escape' && isTop && isOpen && !isEditing && !removeItemConfirmId) onClose();
   if (e.key === 'Escape' && isEditing) setIsEditing(false);
   if (e.key === 'Escape' && removeItemConfirmId) setRemoveItemConfirmId(null);
  };
  window.addEventListener('keydown', handleKeyDown);
  document.body.style.overflow = 'hidden';
  return () => {
   window.removeEventListener('keydown', handleKeyDown);
   document.body.style.overflow = '';
  };
 }, [onClose, isTop, isOpen, isEditing, removeItemConfirmId]);

 const handleSave = async () => {
  try {
   await updateList(localList.id, editName, editDesc);
   setIsEditing(false);
   window.dispatchEvent(new Event('library-updated'));
  } catch (err) { 
   console.error(err); 
  }
 };

 const sensors = useSensors(
   useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
   useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
 );

 const handleDragEnd = (event: DragEndEvent) => {
  const { active, over } = event;

  if (over && active.id !== over.id) {
    const oldIndex = localList.items.findIndex(i => i.id.toString() === active.id);
    const newIndex = localList.items.findIndex(i => i.id.toString() === over.id);

    const newItems = arrayMove(localList.items, oldIndex, newIndex);
    setLocalList({ ...localList, items: newItems });

    // Payload for backend
    const payload = newItems.map((item, index) => ({ id: item.id, custom_order: index + 1 }));
    reorderListItems(localList.id, payload);
  }
 };

 // Removes by list item id so entries that aren't in the library can be removed too
 // (they have no show/movie id; the old library-id lookup silently did nothing).
 const executeRemoveItem = () => {
  if (!removeItemConfirmId) return;
  removeListItem(localList.id, removeItemConfirmId);
  setLocalList({ ...localList, items: localList.items.filter(i => i.id !== removeItemConfirmId), total_items: localList.total_items - 1 });
  setRemoveItemConfirmId(null);
 };

 if (!presence.mounted) return null;

 return (
  <div className="overlay-scrim" data-closing={presence.closing} onClick={onClose}>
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
     padding: 0,
     position: 'relative',
     backgroundColor: 'var(--colors-surface)'
    }}
   >
    
    {/* Sticky Header */}
    <div style={{ 
      position: 'sticky', top: 0, zIndex: 20, backgroundColor: 'var(--colors-surface)', 
      padding: 'var(--spacing-xl)', borderBottom: '1px solid var(--colors-hairline)',
      display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' 
    }}>
      <div style={{ flex: 1, paddingRight: 'var(--spacing-xl)' }}>
       {isEditing ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
         <input 
          value={editName} 
          onChange={e => setEditName(e.target.value)} 
          style={{ 
           fontSize: 'var(--typography-display-md)', 
           fontWeight: 400, 
           padding: '6px 12px', 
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
           fontSize: 'var(--typography-body)', 
           padding: '8px 12px', 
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
          <h2 className="t-display-md" style={{ margin: 0 }}>{localList.name}</h2>
          <button className="btn-icon-circular" onClick={() => setIsEditing(true)} aria-label="Edit list">
           <Edit2 size={18} />
          </button>
         </div>
         {localList.description && <p className="t-body" style={{ color: 'var(--colors-text-muted)' }}>{localList.description}</p>}
         <p className="t-eyebrow" style={{ marginTop: '16px' }}>{localList.total_items} items</p>
        </>
       )}
      </div>
      
      {/* Actions sit in the header's flex row (not absolutely positioned) so the
          close button can never overlap the reorder button. */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-md)' }}>
       {!isEditing && localList.items && localList.items.length > 0 && (
        <button 
         onClick={() => setIsReordering(!isReordering)}
         className={`btn ${isReordering ? 'btn-primary' : 'btn-outline'}`}
         style={{ padding: '8px 16px', borderRadius: 'var(--rounded-md)', display: 'flex', alignItems: 'center', gap: '6px' }}
        >
         {isReordering ? <><Check size={16} /> Done Reordering</> : <><Grid size={16} /> Reorder Items</>}
        </button>
       )}
       <button onClick={onClose} aria-label="Close list" style={{ background: 'none', border: 'none', color: 'var(--colors-text-muted)', cursor: 'pointer', display: 'flex' }}>
        <X size={24} />
       </button>
      </div>
    </div>

    {/* Content Area */}
    <div style={{ padding: 'var(--spacing-xl)' }}>
      {isLoadingItems ? (
        <PosterGridSkeleton count={12} className="" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 'var(--spacing-lg) var(--spacing-md)' }} />
      ) : localList.items.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '100px 0', opacity: 0.5 }}>
          <div className="t-headline">This list is empty</div>
          <p>Add some items to get started.</p>
        </div>
      ) : (
        <DndContext 
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext 
            items={localList.items.map(i => i.id.toString())}
            strategy={rectSortingStrategy}
          >
            <div className="rise-in" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 'var(--spacing-lg) var(--spacing-md)' }}>
              {localList.items.map((item) => (
                <SortableItem 
                  key={item.id} 
                  item={item} 
                  onItemClick={onItemClick} 
                  onRemove={(id) => setRemoveItemConfirmId(id)}
                  isReordering={isReordering}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}
    </div>

    {removeItemConfirmId && (
     <div className="overlay-scrim" style={{ zIndex: 1100 }} onClick={() => setRemoveItemConfirmId(null)}>
      <div className="modal-card" onClick={e => e.stopPropagation()} style={{ maxWidth: '380px', textAlign: 'center' }}>
       <h2 className="t-headline" style={{ marginTop: 0, marginBottom: 'var(--spacing-sm)' }}>Remove Item?</h2>
       <p className="t-body" style={{ marginBottom: 'var(--spacing-xl)', color: 'var(--colors-text-muted)' }}>Are you sure you want to remove this item from the list?</p>
       <div style={{ display: 'flex', gap: 'var(--spacing-sm)', justifyContent: 'center' }}>
        <button className="btn btn-secondary" onClick={() => setRemoveItemConfirmId(null)}>Cancel</button>
        <button className="btn btn-primary" style={{ backgroundColor: 'var(--accent-red)', color: 'var(--accent-red-ink)' }} onClick={executeRemoveItem}>Remove</button>
       </div>
      </div>
     </div>
    )}
   </div>
  </div>
 );
}
