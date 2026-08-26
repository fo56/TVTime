'use client';

import React, { useState } from 'react';
import { useLists, ListDetail } from '@/hooks/useLists';
import { ListRow } from '@/components/lists/ListRow';
import { ListModal } from '@/components/lists/ListModal';
import { MediaModal } from '@/components/media/MediaModal';
import { Plus, GripVertical, Edit2, Trash2 } from 'lucide-react';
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
    <div ref={setNodeRef} style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '16px', backgroundColor: 'var(--colors-surface)', borderRadius: 'var(--rounded-md)', border: '1px solid var(--colors-hairline)', ...style }} {...attributes} {...listeners}>
     <div style={{ color: 'var(--colors-text-muted)' }}><GripVertical size={24} /></div>
     <div style={{ flex: 1 }}>
      <h3 className="t-headline" style={{ margin: 0, fontSize: '1.2rem' }}>{list.name}</h3>
      {list.description && <p className="t-body" style={{ margin: '4px 0 0 0', opacity: 0.7 }}>{list.description}</p>}
     </div>
     <div className="t-caption" style={{ opacity: 0.5 }}>{list.total_items} items</div>
    </div>
  );
}

export default function ListsPage() {
 const { lists, setLists, loading, error, createList, updateList, deleteList, reorderLists } = useLists();
 
 const [selectedList, setSelectedList] = useState<ListDetail | null>(null);
 const [selectedMediaId, setSelectedMediaId] = useState<number | null>(null);
 const [selectedMediaType, setSelectedMediaType] = useState<'show' | 'movie' | null>(null);

 const [isReorderMode, setIsReorderMode] = useState(false);
 const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
 const [editingList, setEditingList] = useState<ListDetail | null>(null);
 const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
 const [formData, setFormData] = useState({ name: '', description: '' });

 const handleItemClick = (id: number, type: 'show' | 'movie') => {
  if (isReorderMode) return;
  setSelectedMediaId(id);
  setSelectedMediaType(type);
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
  <main className="page-transition">
   <section className="container section-gap" style={{ marginTop: 'var(--spacing-lg)' }}>
    <div style={{ minHeight: '80vh' }}>
     
     <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '48px' }}>
      <h1 className="t-display-xl" style={{ margin: 0 }}>Lists.</h1>
      
      <div style={{ display: 'flex', gap: '12px' }}>
       <button 
        onClick={() => setIsReorderMode(!isReorderMode)}
        className={`btn ${isReorderMode ? 'btn-primary' : 'btn-outline'}`}
        style={{ padding: '8px 16px', borderRadius: 'var(--rounded-md)' }}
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
        style={{ padding: '8px 16px', borderRadius: 'var(--rounded-md)', display: 'flex', alignItems: 'center', gap: '6px' }}
       >
        <Plus size={16} /> New List
       </button>
      </div>
     </div>

    {loading ? (
     <div style={{ textAlign: 'center', padding: '100px 0', opacity: 0.5 }}>
      <div className="t-headline">Loading lists...</div>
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
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
         {lists.map((list) => (
          <SortableListRow key={list.id} list={list} />
         ))}
        </div>
       </SortableContext>
      </DndContext>
     ) : (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '48px' }}>
       {lists.map((list) => (
        <div key={list.id}>
         <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <div>
            <h2 
             className="t-headline card-hover" 
             style={{ margin: 0, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
             onClick={() => setSelectedList(list)}
            >
             {list.name} <span style={{ color: 'var(--colors-text-muted)', fontSize: '1rem', fontWeight: 400 }}>({list.total_items})</span>
            </h2>
            {list.description && <p className="t-body" style={{ margin: '4px 0 0 0', opacity: 0.7 }}>{list.description}</p>}
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
           <button 
            onClick={() => setDeleteConfirmId(list.id)}
            className="btn btn-outline" style={{ padding: '6px 12px', color: 'var(--colors-semantic-error)', borderColor: 'var(--colors-semantic-error)' }} title="Delete List"
           ><Trash2 size={16} /> Delete</button>
          </div>
         </div>
         <ListRow 
          list={list} 
          onItemClick={handleItemClick}
          onViewAll={(l) => setSelectedList(l)}
         />
        </div>
       ))}
      </div>
     )
    )}
    </div>
   </section>

   {/* Create/Edit Modal */}
   {isCreateModalOpen && (
    <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.8)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
     <div style={{ backgroundColor: 'var(--colors-surface)', padding: '32px', borderRadius: 'var(--rounded-lg)', width: '90%', maxWidth: '500px', border: '1px solid var(--colors-hairline)' }}>
      <h2 className="t-headline" style={{ marginTop: 0, marginBottom: '24px' }}>{editingList ? 'Edit List' : 'Create New List'}</h2>
      <form onSubmit={handleCreateSubmit}>
       <div style={{ marginBottom: '16px' }}>
        <label className="t-eyebrow" style={{ display: 'block', marginBottom: '8px' }}>Name</label>
        <input 
         required
         value={formData.name}
         onChange={e => setFormData({ ...formData, name: e.target.value })}
         style={{ width: '100%', padding: '12px', borderRadius: 'var(--rounded-md)', border: '1px solid var(--colors-hairline)', backgroundColor: 'var(--colors-background)', color: 'var(--colors-ink)' }}
        />
       </div>
       <div style={{ marginBottom: '24px' }}>
        <label className="t-eyebrow" style={{ display: 'block', marginBottom: '8px' }}>Description (Optional)</label>
        <textarea 
         value={formData.description}
         onChange={e => setFormData({ ...formData, description: e.target.value })}
         style={{ width: '100%', padding: '12px', borderRadius: 'var(--rounded-md)', border: '1px solid var(--colors-hairline)', backgroundColor: 'var(--colors-background)', color: 'var(--colors-ink)', minHeight: '100px' }}
        />
       </div>
       <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
        <button type="button" onClick={() => setIsCreateModalOpen(false)} className="btn btn-outline" style={{ padding: '8px 16px', borderRadius: 'var(--rounded-md)' }}>Cancel</button>
        <button type="submit" className="btn btn-primary" style={{ padding: '8px 16px', borderRadius: 'var(--rounded-md)' }}>{editingList ? 'Save Changes' : 'Create List'}</button>
       </div>
      </form>
     </div>
    </div>
   )}

    {deleteConfirmId && (
     <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.8)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ backgroundColor: 'var(--colors-surface)', padding: '32px', borderRadius: 'var(--rounded-lg)', width: '90%', maxWidth: '400px', border: '1px solid var(--colors-hairline)', textAlign: 'center' }}>
       <h2 className="t-headline" style={{ marginTop: 0, marginBottom: '16px' }}>Delete List?</h2>
       <p className="t-body" style={{ marginBottom: '24px', color: 'var(--colors-text-muted)' }}>Are you sure you want to delete this list? This action cannot be undone.</p>
       <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
        <button className="btn btn-secondary" onClick={() => setDeleteConfirmId(null)}>Cancel</button>
        <button className="btn btn-primary" style={{ backgroundColor: 'var(--colors-semantic-error)' }} onClick={() => handleDelete(deleteConfirmId)}>Delete</button>
       </div>
      </div>
     </div>
    )}

   {selectedList && (
    <ListModal 
     list={selectedList} 
     onClose={() => {
      setSelectedList(null);
     }}
     onItemClick={handleItemClick}
    />
   )}

   {selectedMediaId && selectedMediaType && (
    <MediaModal
     isOpen={true}
     id={selectedMediaId}
     type={selectedMediaType}
     onClose={() => {
      setSelectedMediaId(null);
      setSelectedMediaType(null);
     }}
    />
   )}
  </main>
 );
}
