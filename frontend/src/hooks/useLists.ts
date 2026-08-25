import { useState, useEffect, useCallback } from 'react';

// Using inline types to avoid circular dependencies or missing type exports in media.ts yet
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
}

export function useLists() {
 const [lists, setLists] = useState<ListDetail[]>([]);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);

 const fetchLists = useCallback(async () => {
  try {
   setLoading(true);
   setError(null);
   const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api'}/lists`);
   if (!res.ok) {
    throw new Error(`Failed to fetch lists: ${res.statusText}`);
   }
   const data = await res.json();
   setLists(Array.isArray(data) ? data : []);
  } catch (err: any) {
   setError(err.message);
  } finally {
   setLoading(false);
  }
 }, []);

 useEffect(() => {
  fetchLists();
  
  const handleUpdate = () => fetchLists();
  window.addEventListener('library-updated', handleUpdate);
  return () => window.removeEventListener('library-updated', handleUpdate);
 }, [fetchLists]);

 return { lists, loading, error, refreshLists: fetchLists };
}
