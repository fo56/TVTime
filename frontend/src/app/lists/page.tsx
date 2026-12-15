'use client';

import React, { useState } from 'react';
import { useLists, ListDetail } from '@/hooks/useLists';
import { ListRow } from '@/components/lists/ListRow';
import { ListModal } from '@/components/lists/ListModal';
import { MediaModal } from '@/components/media/MediaModal';
import { Plus, GripVertical, Edit2, Trash2 } from 'lucide-react';
import { PosterCardSkeleton, SkeletonBlock } from '@/components/skeletons/Skeletons';
import { usePresence } from '@/hooks/usePresence';
import { useModalTarget } from '@/hooks/useModalTarget';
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
  verticalListSortingStrategy,
  useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

function SortableListRow({ list }: { list: ListDetail }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: list.id.toString() });
  const style = { transform: CSS.Transform.toString(transform), transition, cursor: 'grab' };

  return (
    <div ref={setNodeRef} style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-md)', padding: 'var(--spacing-md) var(--spacing-lg)', backgroundColor: 'var(--colors-surface)', borderRadius: 'var(--rounded-md)', border: '1px solid var(--colors-hairline)', ...style }} {...attributes} {...listeners}>
     <div style={{ color: 'var(--colors-text-muted)' }}><GripVertical size={18} /></div>
     <div style={{ flex: 1 }}>
      <h3 className="t-body" style={{ margin: 0, fontWeight: 500 }}>{list.name}</h3>
      {list.description && <p className="t-body-sm" style={{ margin: '4px 0 0 0', opacity: 0.7 }}>{list.description}</p>}
     </div>
     <div className="t-caption" style={{ opacity: 0.5 }}>{list.total_items} items</div>
    </div>
  );
}

export default function ListsPage() {
 const { lists, setLists, loading, error, createList, updateList, deleteList, reorderLists } = useLists();
 
 const listModal = useModalTarget<ListDetail>();
 const mediaModal = useModalTarget<{ id: number; type: 'show' | 'movie' }>();

 const [isReorderMode, setIsReorderMode] = useState(false);
 const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
 const [editingList, setEditingList] = useState<ListDetail | null>(null);
 const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
 const [formData, setFormData] = useState({ name: '', description: '' });
 const createModal = usePresence(isCreateModalOpen);
 const deleteModal = usePresence(deleteConfirmId !== null);

 const handleItemClick = (id: number, type: 'show' | 'movie') => {
  if (isReorderMode) return;
  mediaModal.show({ id, type });
 };

 const sensors = useSensors(
   useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
   useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
 );

 const handleDragEnd = (event: DragEndEvent) => {
  const { active, over } = event;
  if (over && active.id !== over.id) {
    const oldIndex = lists.findIndex(i => i.id.toString() === active.id);
    const newIndex = lists.findIndex(i => i.id.toString() === over.id);
    const newLists = arrayMove(lists, oldIndex, newIndex);
    
    setLists(newLists);
    
    const payload = newLists.map((item, index) => ({ id: item.id, custom_order: index + 1 }));
    reorderLists(payload);
  }
 };

 const handleCreateSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  if (editingList) {
   await updateList(editingList.id, formData.name, formData.description);
  } else {
   await createList(formData.name, formData.description);
  }
  setIsCreateModalOpen(false);
  setEditingList(null);
  setFormData({ name: '', description: '' });
 };

 const handleDelete = async (id: number) => {
  await deleteList(id);
  setDeleteConfirmId(null);
 };

 return (
  <main>
   <section className="container section-gap" style={{ marginTop: 'var(--spacing-lg)' }}>
    <div style={{ minHeight: '80vh' }}>
     
     <div className="page-header">
      <h1 className="t-display-xl" style={{ margin: 0 }}>Lists.</h1>
      
      <div style={{ display: 'flex', gap: 'var(--spacing-sm)' }}>
       <button 
        onClick={() => setIsReorderMode(!isReorderMode)}
        className={`btn ${isReorderMode ? 'btn-primary' : 'btn-outline'}`}
       >
        {isReorderMode ? 'Done Reordering' : 'Reorder Lists'}
       </button>
       <button 
        onClick={() => {
         setFormData({ name: '', description: '' });
         setEditingList(null);
         setIsCreateModalOpen(true);
        }}
        className="btn btn-primary"
       >
        <Plus size={16} /> New List
       </button>
      </div>
     </div>

    {loading ? (
     <div role="status" aria-label="Loading lists" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-xxl)' }}>
      {[0, 1].map(row => (
       <div key={row}>
        <SkeletonBlock style={{ height: 18, width: 180, marginBottom: 'var(--spacing-md)' }} />
        <div style={{ display: 'flex', gap: 'var(--spacing-md)', overflow: 'hidden' }}>
         {Array.from({ length: 8 }, (_, i) => <div key={i} style={{ flex: '0 0 140px' }}><PosterCardSkeleton /></div>)}
        </div>
       </div>
      ))}
     </div>
    ) : error ? (
     <div style={{ textAlign: 'center', padding: '100px 0', color: 'var(--colors-semantic-error)' }}>
      <div className="t-headline">Error loading lists</div>
      <p>{error}</p>
     </div>
    ) : lists.length === 0 ? (
     <div style={{ textAlign: 'center', padding: '100px 0', opacity: 0.5 }}>
      <div className="t-headline">No lists found</div>
      <p>Create some lists on TVTime or import your data.</p>
     </div>
    ) : (
     isReorderMode ? (
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
       <SortableContext items={lists.map(l => l.id.toString())} strategy={verticalListSortingStrategy}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-sm)' }}>
         {lists.map((list) => (
          <SortableListRow key={list.id} list={list} />
         ))}
        </div>
       </SortableContext>
      </DndContext>
     ) : (
      <div className="rise-in" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-xxl)' }}>
       {lists.map((list) => (
        <div key={list.id}>
         <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--spacing-md)', marginBottom: 'var(--spacing-sm)' }}>
          <div>
            <h2 
             className="t-headline card-hover" 
             style={{ margin: 0, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
             onClick={() => listModal.show(list)}
            >
             {list.name} <span style={{ color: 'var(--colors-text-muted)', fontSize: 'var(--typography-body-sm)', fontWeight: 400 }}>({list.total_items})</span>
            </h2>
            {list.description && <p className="t-body-sm" style={{ margin: '2px 0 0 0', color: 'var(--colors-text-muted)' }}>{list.description}</p>}
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
           <button 
            onClick={() => setDeleteConfirmId(list.id)}
            className="btn btn-outline btn-sm" style={{ color: 'var(--colors-semantic-error)' }} title="Delete List"
           ><Trash2 size={14} /> Delete</button>
          </div>
         </div>
         <ListRow 
          list={list} 
          onItemClick={handleItemClick}
          onViewAll={(l) => listModal.show(l)}
         />
        </div>
       ))}
      </div>
     )
    )}
    </div>
   </section>

   {/* Create/Edit Modal */}
   {createModal.mounted && (
    <div className="overlay-scrim" data-closing={createModal.closing} onClick={() => setIsCreateModalOpen(false)}>
     <div className="modal-card" onClick={e => e.stopPropagation()} style={{ maxWidth: '460px' }}>
      <h2 className="t-headline" style={{ marginTop: 0, marginBottom: 'var(--spacing-lg)' }}>{editingList ? 'Edit List' : 'Create New List'}</h2>
      <form onSubmit={handleCreateSubmit}>
       <div style={{ marginBottom: 'var(--spacing-lg)' }}>
        <label className="t-eyebrow" style={{ display: 'block', marginBottom: '6px', color: 'var(--colors-text-muted)' }}>Name</label>
        <input 
         className="input"
         autoFocus
         required
         value={formData.name}
         onChange={e => setFormData({ ...formData, name: e.target.value })}
        />
       </div>
       <div style={{ marginBottom: 'var(--spacing-xl)' }}>
        <label className="t-eyebrow" style={{ display: 'block', marginBottom: '6px', color: 'var(--colors-text-muted)' }}>Description (Optional)</label>
        <textarea 
         className="input"
         value={formData.description}
         onChange={e => setFormData({ ...formData, description: e.target.value })}
         style={{ minHeight: '96px', resize: 'vertical' }}
        />
       </div>
       <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--spacing-sm)' }}>
        <button type="button" onClick={() => setIsCreateModalOpen(false)} className="btn btn-outline">Cancel</button>
        <button type="submit" className="btn btn-primary">{editingList ? 'Save Changes' : 'Create List'}</button>
       </div>
      </form>
     </div>
    </div>
   )}

    {deleteModal.mounted && (
     <div className="overlay-scrim" data-closing={deleteModal.closing} onClick={() => setDeleteConfirmId(null)}>
      <div className="modal-card" onClick={e => e.stopPropagation()} style={{ maxWidth: '380px', textAlign: 'center' }}>
       <h2 className="t-headline" style={{ marginTop: 0, marginBottom: 'var(--spacing-sm)' }}>Delete List?</h2>
       <p className="t-body" style={{ marginBottom: 'var(--spacing-xl)', color: 'var(--colors-text-muted)' }}>Are you sure you want to delete this list? This action cannot be undone.</p>
       <div style={{ display: 'flex', gap: 'var(--spacing-sm)', justifyContent: 'center' }}>
        <button className="btn btn-secondary" onClick={() => setDeleteConfirmId(null)}>Cancel</button>
        <button className="btn btn-primary" style={{ backgroundColor: 'var(--accent-red)', color: 'var(--accent-red-ink)' }} onClick={() => deleteConfirmId && handleDelete(deleteConfirmId)}>Delete</button>
       </div>
      </div>
     </div>
    )}

   {listModal.target && (
    <ListModal 
     key={listModal.target.id}
     isOpen={listModal.isOpen}
     list={listModal.target} 
     onClose={listModal.close}
     onItemClick={handleItemClick}
    />
   )}

   {mediaModal.target && (
    <MediaModal
     isOpen={mediaModal.isOpen}
     id={mediaModal.target.id}
     type={mediaModal.target.type}
     onClose={mediaModal.close}
    />
   )}
  </main>
 );
}
