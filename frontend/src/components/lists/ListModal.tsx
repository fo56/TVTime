/**
 * One list, all of its entries, in a Dialog. Two modes beside normal
 * browsing: Reorder (drag posters) and Edit (remove buttons on each poster,
 * with Undo), so the grid isn't covered in red buttons the rest of the time.
 * Rename and Delete list live here (in the ⋯ menu), not on the Lists page,
 * so the overview stays a place to browse. Renaming opens the page's rename
 * dialog on top (onRename); deleting asks first (the page's onDelete).
 *
 * Loads the entries itself; the list's name and description come from the
 * page, so a rename shows here straight away.
 */
'use client';

import React, { useEffect, useId, useState } from 'react';
import { ArrowUpDown, Check, GripVertical, ListX, MoreHorizontal, Pencil, Trash2, X } from 'lucide-react';
import {
 DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent,
} from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, rectSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ListDetail, ListItem, itemMedia, itemTitleRefs, useLists } from '@/hooks/useLists';
import { TitleRef } from '@/types/media';
import { MediaCard } from '@/components/media/MediaCard';
import { PosterGridSkeleton } from '@/components/skeletons/Skeletons';
import { Dialog } from '@/components/ui/Dialog';
import { MenuButton } from '@/components/ui/MenuButton';
import { undoToast } from '@/components/ui/undoToast';
import { confirmAction } from '@/components/ui/ConfirmDialog';
import { listItemCardProps } from './ListRow';

type Mode = 'browse' | 'reorder' | 'edit';

interface SortableItemProps {
 item: ListItem;
 mode: Mode;
 onOpen: (item: ListItem) => void;
 onRemove: (item: ListItem) => void;
 /** 1-based place in the list, shown before the title */
 position: number;
}

function SortableItem({ item, mode, onOpen, onRemove, position }: SortableItemProps) {
 const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: item.id.toString(), disabled: mode !== 'reorder' });
 const card = listItemCardProps(item);
 const media = itemMedia(item);
 const unmatched = !media || media.is_removed;

 return (
  <div
   ref={setNodeRef}
   className="list-grid-item"
   data-mode={mode}
   style={{ transform: CSS.Transform.toString(transform), transition }}
   {...(mode === 'reorder' ? { ...attributes, ...listeners } : {})}
  >
   <div className="list-grid-card">
    <MediaCard
     {...card}
     title={`${position}. ${card.title}`}
     onClick={() => { if (mode === 'browse') onOpen(item); }}
     onAddClick={mode === 'browse' && unmatched ? () => onOpen(item) : undefined}
     addLabel={`Find ${card.title} on TMDB and add it to your library`}
    />
   </div>
   {mode === 'reorder' && (
    <span className="list-grid-handle" aria-hidden="true"><GripVertical size={16} /></span>
   )}
   {mode === 'edit' && (
    <button type="button" className="list-grid-remove" onClick={() => onRemove(item)} aria-label={`Remove ${card.title} from this list`} title="Remove from list">
     <X size={14} strokeWidth={2.5} />
    </button>
   )}
  </div>
 );
}

interface ListModalProps {
 list: ListDetail;
 isOpen: boolean;
 onClose: () => void;
 /** `sequence`: the list's titles, for the details view's back / forward arrows. */
 onItemClick: (id: number, type: 'show' | 'movie', sequence: TitleRef[]) => void;
 onMatch: (item: ListItem, list: ListDetail) => void;
 onRename: (list: ListDetail) => void;
 onDelete: (list: ListDetail) => void;
}

export function ListModal({ list, isOpen, onClose, onItemClick, onMatch, onRename, onDelete }: ListModalProps) {
 const titleId = useId();
 const [mode, setMode] = useState<Mode>('browse');
 const [items, setItems] = useState<ListItem[] | null>(null);
 const { reorderListItems, removeListItem, restoreListItem, fetchListItems } = useLists();

 useEffect(() => {
  let alive = true;
  const load = () => fetchListItems(list.id).then(data => { if (alive) setItems(data); }).catch(() => { if (alive) setItems([]); });
  void load();
  // Re-load after anything changes (e.g. a match picked on top of this modal)
  window.addEventListener('library-updated', load);
  return () => { alive = false; window.removeEventListener('library-updated', load); };
  // fetchListItems is recreated each render; the list id is what matters
  // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [list.id]);

 const sensors = useSensors(
  useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
 );

 const handleDragEnd = (event: DragEndEvent) => {
  const { active, over } = event;
  if (!items || !over || active.id === over.id) return;
  const before = items;
  const next = arrayMove(items, items.findIndex(i => i.id.toString() === active.id), items.findIndex(i => i.id.toString() === over.id));
  setItems(next);
  reorderListItems(list.id, next.map((item, index) => ({ id: item.id, custom_order: index + 1 }))).catch(() => setItems(before));
 };

 const openItem = (item: ListItem) => {
  const media = itemMedia(item);
  if (media && !media.is_removed) onItemClick(media.id, item.item_type, itemTitleRefs(items ?? []));
  else onMatch(item, list);
 };

 // Asks first, then keeps Undo as a second safety net
 const removeItem = async (item: ListItem) => {
  if (!items) return;
  const ok = await confirmAction({
   title: `Remove "${listItemCardProps(item).title}" from ${list.name}?`,
   message: 'It stays in your library.',
   confirmLabel: 'Remove',
   tone: 'danger',
  });
  if (!ok) return;
  const before = items;
  setItems(items.filter(i => i.id !== item.id));
  try {
   await removeListItem(list.id, item.id);
   undoToast(`Removed "${listItemCardProps(item).title}" from ${list.name}`, async () => {
    await restoreListItem(list.id, item);
   });
  } catch {
   setItems(before);
  }
 };

 const count = items?.length ?? list.total_items;

 return (
  <Dialog isOpen={isOpen} onClose={onClose} labelledBy={titleId} className="list-modal hide-scrollbar">
   <div className="list-modal-header">
    <div className="list-modal-heading">
     <h2 id={titleId} className="t-display-md">{list.name}</h2>
     {list.description && <p className="t-body muted">{list.description}</p>}
     <p className="t-eyebrow muted">{count === 1 ? '1 title' : `${count} titles`}</p>
    </div>

    <div className="list-modal-actions">
     {mode === 'browse' ? (
      <>
       {items && items.length > 1 && (
        <button type="button" className="btn btn-outline btn-sm" onClick={() => setMode('reorder')}><ArrowUpDown size={14} aria-hidden="true" /> Reorder</button>
       )}
       {items && items.length > 0 && (
        <button type="button" className="btn btn-outline btn-sm" onClick={() => setMode('edit')}><ListX size={14} aria-hidden="true" /> Remove titles</button>
       )}
       <MenuButton
        label={`More actions for ${list.name}`}
        triggerClassName="btn btn-outline btn-sm btn-icon-only"
        trigger={<MoreHorizontal size={16} aria-hidden="true" />}
       >
        {close => (
         <>
          <button type="button" role="menuitem" tabIndex={-1} className="menu-item" onClick={() => { close(); onRename(list); }}>
           <span className="menu-item-icon"><Pencil size={16} aria-hidden="true" /></span>Rename list
          </button>
          <button type="button" role="menuitem" tabIndex={-1} className="menu-item menu-item-danger" onClick={() => { close(); onDelete(list); }}>
           <span className="menu-item-icon"><Trash2 size={16} aria-hidden="true" /></span>Delete list
          </button>
         </>
        )}
       </MenuButton>
      </>
     ) : (
      <button type="button" className="btn btn-primary btn-sm" onClick={() => setMode('browse')}><Check size={14} aria-hidden="true" /> Done</button>
     )}
     <button type="button" className="modal-close list-modal-close" onClick={onClose} aria-label="Close">&times;</button>
    </div>
   </div>

   {mode !== 'browse' && (
    <p className="list-modal-mode-hint t-body-sm muted" role="status">
     {mode === 'reorder' ? 'Drag posters to reorder. Changes save as you go.' : 'Press × on a poster to remove it from this list. Each removal can be undone.'}
    </p>
   )}

   <div className="list-modal-body">
    {items === null ? (
     <PosterGridSkeleton count={12} className="list-grid" />
    ) : items.length === 0 ? (
     <div className="empty-state">
      <div className="t-headline">This list is empty</div>
      <p>Open any title and use Add to list to put it here.</p>
     </div>
    ) : (
     <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={items.map(i => i.id.toString())} strategy={rectSortingStrategy}>
       <div className="list-grid rise-in">
        {items.map((item, index) => (
         <SortableItem key={item.id} item={item} mode={mode} onOpen={openItem} onRemove={removeItem} position={index + 1} />
        ))}
       </div>
      </SortableContext>
     </DndContext>
    )}
   </div>
  </Dialog>
 );
}
