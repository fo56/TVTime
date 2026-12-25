/**
 * The user's custom lists for the Lists page: loads them (re-fetching on
 * `library-updated`) and wraps every list mutation. Each mutation throws on
 * failure (after a toast), so callers can keep a form open or roll back.
 *
 * Doesn't load lists for the Add to list menu: that menu fetches its own
 * when it opens (components/lists/AddToListMenu.tsx).
 */
'use client';

import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { Movie, Show, TitleRef } from '@/types/media';
import { api, errorMessage, notifyLibraryUpdated } from '@/utils/api';

export interface ListItem {
 id: number;
 item_type: 'show' | 'movie';
 external_title: string;
 custom_order: number;
 /** Null for imported entries never matched to a library title. */
 show?: Show | null;
 movie?: Movie | null;
}

export interface ListDetail {
 id: number;
 name: string;
 description?: string | null;
 is_public: boolean;
 /** The first 10 entries (the page's preview row); the modal loads the rest. */
 items: ListItem[];
 total_items: number;
}

type Order = { id: number; custom_order: number }[];

/** Runs a mutation; on failure shows `failMsg` (or the API's message) and re-throws. */
async function mutate<T>(run: () => Promise<T>, failMsg: string): Promise<T> {
 try {
  return await run();
 } catch (err) {
  toast.error(errorMessage(err, failMsg));
  throw err;
 }
}

/** Library title (show or movie) a list entry points at, or null if unmatched. */
export function itemMedia(item: ListItem): Show | Movie | null {
 return (item.item_type === 'show' ? item.show : item.movie) ?? null;
}

/** The entries the details view's arrows can step through: those matched to a title still in the library. */
export function itemTitleRefs(items: ListItem[]): TitleRef[] {
 return items.flatMap(item => {
  const media = itemMedia(item);
  return media && !media.is_removed ? [{ id: media.id, type: item.item_type, title: media.title }] : [];
 });
}

export function useLists() {
 const [lists, setLists] = useState<ListDetail[]>([]);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);

 // Only sets state after the request, so it's safe to call from an effect
 const fetchLists = useCallback(async () => {
  try {
   const data = await api<ListDetail[]>('/lists');
   setLists(Array.isArray(data) ? data : []);
   setError(null);
  } catch (err) {
   setError(errorMessage(err, "Couldn't load your lists"));
  } finally {
   setLoading(false);
  }
 }, []);

 useEffect(() => {
  // Deferred a tick so no state is set while the effect itself runs
  const first = window.setTimeout(() => { void fetchLists(); }, 0);
  const handleUpdate = () => { void fetchLists(); };
  window.addEventListener('library-updated', handleUpdate);
  return () => {
   window.clearTimeout(first);
   window.removeEventListener('library-updated', handleUpdate);
  };
 }, [fetchLists]);

 const createList = (name: string, description?: string) => mutate(async () => {
  await api('/lists', { json: { name, description } });
  await fetchLists();
  toast.success(`Created "${name}"`);
 }, "Couldn't create the list");

 const updateList = (id: number, name: string, description?: string) => mutate(async () => {
  await api(`/lists/${id}`, { method: 'PATCH', json: { name, description } });
  await fetchLists();
  notifyLibraryUpdated();
  toast.success('List saved');
 }, "Couldn't save the list");

 const deleteList = (id: number) => mutate(async () => {
  await api(`/lists/${id}`, { method: 'DELETE' });
  await fetchLists();
  notifyLibraryUpdated();
 }, "Couldn't delete the list");

 const fetchListItems = (id: number) => mutate(() => api<ListItem[]>(`/lists/${id}/items`), "Couldn't load this list");

 const reorderLists = (order: Order) => mutate(async () => {
  await api('/lists/reorder', { json: { items: order } });
 }, "Couldn't save the new order").catch(() => fetchLists());

 /** Removes one entry by its list item id (works for unmatched entries too). */
 const removeListItem = (listId: number, itemId: number) => mutate(async () => {
  await api(`/lists/${listId}/items/${itemId}`, { method: 'DELETE' });
  notifyLibraryUpdated();
 }, "Couldn't remove it from the list");

 /** Puts a removed entry back where it was (Undo). Returns the new entry's id. */
 const restoreListItem = (listId: number, item: ListItem) => mutate(async () => {
  const media = itemMedia(item);
  const res = await api<{ id: number }>(`/lists/${listId}/items`, {
   json: media
    ? { item_type: item.item_type, local_id: media.id, custom_order: item.custom_order }
    : { item_type: item.item_type, external_title: item.external_title, custom_order: item.custom_order },
  });
  notifyLibraryUpdated();
  return res.id;
 }, "Couldn't put it back");

 const reorderListItems = (listId: number, order: Order) => mutate(async () => {
  await api(`/lists/${listId}/items/reorder`, { json: { items: order } });
 }, "Couldn't save the new order");

 /** Links an unmatched imported entry to a library title. */
 const matchListItem = (listId: number, itemId: number, itemType: 'show' | 'movie', localId: number) => mutate(async () => {
  await api(`/lists/${listId}/items/${itemId}/match`, { method: 'PATCH', json: { item_type: itemType, local_id: localId } });
  notifyLibraryUpdated();
 }, "Couldn't link that title");

 return {
  lists, setLists, loading, error, refreshLists: fetchLists,
  createList, updateList, deleteList, reorderLists,
  fetchListItems, removeListItem, restoreListItem, reorderListItems, matchListItem,
 };
}

/** Adds a library title to a list. Used outside the Lists page (details view, search). */
export function addTitleToList(listId: number, itemType: 'show' | 'movie', localId: number) {
 return mutate(async () => {
  await api(`/lists/${listId}/items`, { json: { item_type: itemType, local_id: localId } });
  notifyLibraryUpdated();
 }, "Couldn't add it to the list");
}

/** Removes a library title from a list by its show/movie id (details view). */
export function removeTitleFromList(listId: number, itemType: 'show' | 'movie', localId: number) {
 return mutate(async () => {
  await api(`/lists/${listId}/items?item_type=${itemType}&local_id=${localId}`, { method: 'DELETE' });
  notifyLibraryUpdated();
 }, "Couldn't remove it from the list");
}
