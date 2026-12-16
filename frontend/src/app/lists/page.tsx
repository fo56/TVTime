/**
 * Lists page: every custom list with a preview row of its titles, plus
 * create, rename, delete and reorder. Opening a list shows ListModal; an
 * entry that was never matched to a library title opens the match picker.
 * Data and saves live in useLists; this page wires the dialogs together.
 */
'use client';

import React, { useState } from 'react';
import { ArrowUpDown, Check, ChevronRight, GripVertical, Pencil, Plus, Trash2 } from 'lucide-react';
import {
 DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent,
} from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useLists, ListDetail, ListItem } from '@/hooks/useLists';
import { ListRow } from '@/components/lists/ListRow';
import { ListModal } from '@/components/lists/ListModal';
import { ListFormDialog } from '@/components/lists/ListFormDialog';
import { MatchPicker } from '@/components/lists/MatchPicker';
import { MediaModal } from '@/components/media/MediaModal';
import { PosterCardSkeleton, SkeletonBlock } from '@/components/skeletons/Skeletons';
import { useModalTarget } from '@/hooks/useModalTarget';
import { confirmAction } from '@/components/ui/ConfirmDialog';

function SortableListRow({ list }: { list: ListDetail }) {
 const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: list.id.toString() });
 return (
  <div ref={setNodeRef} className="list-sort-row" style={{ transform: CSS.Transform.toString(transform), transition }} {...attributes} {...listeners}>
   <GripVertical size={18} className="muted" aria-hidden="true" />
   <div className="list-sort-row-text">
    <div className="t-body">{list.name}</div>
    {list.description && <div className="t-body-sm muted">{list.description}</div>}
   </div>
   <div className="t-caption muted">{list.total_items === 1 ? '1 title' : `${list.total_items} titles`}</div>
  </div>
 );
}

type MatchTarget = { listId: number; listName: string; itemId: number; title: string; itemType: 'show' | 'movie' };

export default function ListsPage() {
 const { lists, setLists, loading, error, createList, updateList, deleteList, reorderLists, matchListItem } = useLists();

 const listModal = useModalTarget<number>();
 const mediaModal = useModalTarget<{ id: number; type: 'show' | 'movie' }>();
 const form = useModalTarget<ListDetail | null>();
 const match = useModalTarget<MatchTarget>();
 const [isReorderMode, setIsReorderMode] = useState(false);

 // The open list, read from state so a rename shows in the modal straight away
 const openList = listModal.target !== null ? lists.find(l => l.id === listModal.target) ?? null : null;

 const sensors = useSensors(
  useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
 );

 const handleDragEnd = (event: DragEndEvent) => {
  const { active, over } = event;
  if (!over || active.id === over.id) return;
  const next = arrayMove(lists, lists.findIndex(i => i.id.toString() === active.id), lists.findIndex(i => i.id.toString() === over.id));
  setLists(next);
  void reorderLists(next.map((item, index) => ({ id: item.id, custom_order: index + 1 })));
 };

 const openMatch = (item: ListItem, list: ListDetail) => {
  match.show({ listId: list.id, listName: list.name, itemId: item.id, title: item.external_title, itemType: item.item_type });
 };

 // Deleting a list can't be undone, so it asks first and says what stays
 const confirmDelete = async (list: ListDetail) => {
  const ok = await confirmAction({
   title: `Delete "${list.name}"?`,
   message: 'The list goes for good. Its titles stay in your library.',
   confirmLabel: 'Delete list',
   tone: 'danger',
  });
  if (!ok) return;
  try {
   await deleteList(list.id);
   if (listModal.target === list.id) listModal.close();
  } catch {
   // useLists showed the error
  }
 };

 return (
  <main>
   <section className="container section-gap page-top">
    <div className="page-header">
     <h1 className="t-display-xl">Lists.</h1>
     <div className="page-header-actions">
      {lists.length > 1 && (
       <button type="button" onClick={() => setIsReorderMode(!isReorderMode)} className={`btn ${isReorderMode ? 'btn-primary' : 'btn-outline'}`}>
        {isReorderMode ? <><Check size={16} aria-hidden="true" /> Done</> : <><ArrowUpDown size={16} aria-hidden="true" /> Reorder</>}
       </button>
      )}
      <button type="button" onClick={() => form.show(null)} className="btn btn-primary">
       <Plus size={16} aria-hidden="true" /> New list
      </button>
     </div>
    </div>

    {loading ? (
     <div role="status" aria-label="Loading lists" className="list-loading">
      {[0, 1].map(row => (
       <div key={row} className="list-section">
        <SkeletonBlock className="skeleton-heading" />
        <div className="list-row">
         {Array.from({ length: 8 }, (_, i) => <div key={i} className="list-row-item"><PosterCardSkeleton /></div>)}
        </div>
       </div>
      ))}
     </div>
    ) : error ? (
     <div className="empty-state" role="alert">
      <div className="t-headline">Couldn&apos;t load your lists</div>
      <p>{error}</p>
     </div>
    ) : lists.length === 0 ? (
     <div className="empty-state">
      <div className="t-headline">No lists yet</div>
      <p>Make one with New list, or import your TVTime data from settings.</p>
     </div>
    ) : isReorderMode ? (
     <>
      <p className="t-body-sm muted list-reorder-hint" role="status">Drag lists to reorder them. Changes save as you go.</p>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
       <SortableContext items={lists.map(l => l.id.toString())} strategy={verticalListSortingStrategy}>
        <div className="list-sort-stack">
         {lists.map(list => <SortableListRow key={list.id} list={list} />)}
        </div>
       </SortableContext>
      </DndContext>
     </>
    ) : (
     <div className="rise-in">
      {lists.map(list => (
       <section key={list.id} className="list-section" aria-labelledby={`list-${list.id}`}>
        <div className="list-heading">
         <button type="button" className="list-name-button" onClick={() => listModal.show(list.id)} id={`list-${list.id}`}>
          <span className="t-headline">{list.name}</span>
          <span className="list-name-count">({list.total_items})</span>
          <ChevronRight size={18} className="list-name-chevron" aria-hidden="true" />
         </button>
         <button type="button" className="btn btn-ghost btn-sm" onClick={() => form.show(list)} aria-label={`Rename ${list.name}`}>
          <Pencil size={14} aria-hidden="true" /><span className="hide-narrow">Rename</span>
         </button>
         <button type="button" className="btn btn-ghost btn-sm" onClick={() => confirmDelete(list)} aria-label={`Delete ${list.name}`}>
          <Trash2 size={14} aria-hidden="true" /><span className="hide-narrow">Delete</span>
         </button>
        </div>
        {list.description && <p className="t-body-sm list-description">{list.description}</p>}
        <ListRow list={list} onItemClick={(id, type) => mediaModal.show({ id, type })} onViewAll={l => listModal.show(l.id)} onMatch={openMatch} />
       </section>
      ))}
     </div>
    )}
   </section>

   {openList && (
    <ListModal
     key={openList.id}
     isOpen={listModal.isOpen}
     list={openList}
     onClose={listModal.close}
     onItemClick={(id, type) => mediaModal.show({ id, type })}
     onMatch={openMatch}
     onRename={l => form.show(l)}
     onDelete={confirmDelete}
    />
   )}

   {mediaModal.target && (
    <MediaModal isOpen={mediaModal.isOpen} id={mediaModal.target.id} type={mediaModal.target.type} onClose={mediaModal.close} />
   )}

   <ListFormDialog
    isOpen={form.isOpen}
    editing={form.target}
    onClose={form.close}
    onSave={(name, description) => form.target ? updateList(form.target.id, name, description) : createList(name, description)}
   />

   <MatchPicker isOpen={match.isOpen} target={match.target} onClose={match.close} onMatch={matchListItem} />
  </main>
 );
}
