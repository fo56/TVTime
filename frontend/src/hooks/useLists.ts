import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';

export interface ListItem {
 id: number;
 item_type: string;
 external_title: string;
 custom_order: number;
 show?: any;
 movie?: any;
}

export interface ListDetail {
 id: number;
 name: string;
 description?: string;
 is_public: boolean;
 items: ListItem[];
 total_items: number;
}

export function useLists() {
 const [lists, setLists] = useState<ListDetail[]>([]);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);
 const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

 const fetchLists = useCallback(async (background = false) => {
  try {
   if (!background) setLoading(true);
   setError(null);
   const res = await fetch(`${API_URL}/lists`);
   if (!res.ok) throw new Error(`Failed to fetch lists: ${res.statusText}`);
   const data = await res.json();
   setLists(Array.isArray(data) ? data : []);
  } catch (err: any) {
   setError(err.message);
  } finally {
   if (!background) setLoading(false);
  }
 }, [API_URL]);

 useEffect(() => {
  fetchLists();
  
  const handleUpdate = () => fetchLists(true);
  window.addEventListener('library-updated', handleUpdate);
  return () => window.removeEventListener('library-updated', handleUpdate);
 }, [fetchLists]);

 const createList = async (name: string, description?: string) => {
  try {
   const res = await fetch(`${API_URL}/lists`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, description })
   });
   if (!res.ok) throw new Error('Failed to create list');
   await fetchLists(true);
   toast.success('List created');
  } catch (err: any) {
   toast.error(err.message);
  }
 };

 const updateList = async (id: number, name: string, description?: string) => {
  try {
   const res = await fetch(`${API_URL}/lists/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, description })
   });
   if (!res.ok) throw new Error('Failed to update list');
   await fetchLists(true);
   toast.success('List updated');
  } catch (err: any) {
   toast.error(err.message);
  }
 };

 const deleteList = async (id: number) => {
  try {
   const res = await fetch(`${API_URL}/lists/${id}`, { method: 'DELETE' });
   if (!res.ok) throw new Error('Failed to delete list');
   await fetchLists(true);
   toast.success('List deleted');
  } catch (err: any) {
   toast.error(err.message);
  }
 };

 const fetchListItems = async (id: number): Promise<ListItem[]> => {
  try {
   const res = await fetch(`${API_URL}/lists/${id}/items`);
   if (!res.ok) throw new Error('Failed to fetch list items');
   return res.json();
  } catch (err: any) {
   console.error(err);
   toast.error(err.message);
   return [];
  }
 };

 const reorderLists = async (reorderedItems: { id: number, custom_order: number }[]) => {
  try {
   const res = await fetch(`${API_URL}/lists/reorder`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items: reorderedItems })
   });
   if (!res.ok) throw new Error('Failed to reorder lists');
  } catch (err: any) {
   toast.error(err.message);
   await fetchLists(true); // Revert on failure
  }
 };

 const addToList = async (listId: number, itemType: string, localId: number) => {
  try {
   const res = await fetch(`${API_URL}/lists/${listId}/items`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ item_type: itemType, local_id: localId })
   });
   if (!res.ok) throw new Error('Failed to add item to list');
   await fetchLists(true);
   window.dispatchEvent(new Event('library-updated'));
   toast.success('Added to list');
  } catch (err: any) {
   toast.error(err.message);
  }
 };

 const removeFromList = async (listId: number, itemType: string, localId: number) => {
  try {
   const res = await fetch(`${API_URL}/lists/${listId}/items?item_type=${itemType}&local_id=${localId}`, { method: 'DELETE' });
   if (!res.ok) throw new Error('Failed to remove item from list');
   await fetchLists(true);
   window.dispatchEvent(new Event('library-updated'));
   toast.success('Removed from list');
  } catch (err: any) {
   toast.error(err.message);
  }
 };

 /**
  * Removes a single list entry by its list item id. Use this instead of
  * removeFromList when the entry may not be in the library (imported list
  * items that were never matched have no show/movie id to look up by).
  */
 const removeListItem = async (listId: number, itemId: number) => {
  try {
   const res = await fetch(`${API_URL}/lists/${listId}/items/${itemId}`, { method: 'DELETE' });
   if (!res.ok) throw new Error('Failed to remove item from list');
   await fetchLists(true);
   window.dispatchEvent(new Event('library-updated'));
   toast.success('Removed from list');
  } catch (err) {
   toast.error(err instanceof Error ? err.message : 'Failed to remove item from list');
  }
 };

 const reorderListItems = async (listId: number, reorderedItems: { id: number, custom_order: number }[]) => {
  try {
   const res = await fetch(`${API_URL}/lists/${listId}/items/reorder`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items: reorderedItems })
   });
   if (!res.ok) throw new Error('Failed to reorder list items');
  } catch (err: any) {
   toast.error(err.message);
   await fetchLists(true); // Revert on failure
  }
 };

 return { 
  lists, setLists, loading, error, refreshLists: fetchLists,
  createList,  updateList,
  deleteList,
  reorderLists,
  addToList,
  removeFromList,
  removeListItem,
  reorderListItems,
  fetchListItems
 };
}
