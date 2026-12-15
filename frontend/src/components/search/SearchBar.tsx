/**
 * Global search bar component located in the top navigation.
 * Queries TMDB directly via the backend and allows adding new items to the library.
 * Debounces search input to prevent API rate limiting.
 */
"use client";

import React, { useState, useEffect, useRef } from 'react';
import styles from '@/app/styles/SearchBar.module.css';
import { MediaModal } from '@/components/media/MediaModal';
import SearchPreviewModal from './SearchPreviewModal';
import SearchResultsDropdown from './SearchResultsDropdown';
import toast from 'react-hot-toast';
import { X } from 'lucide-react';

export interface SearchResult {
 tmdb_id: number;
 local_id?: number;
 title: string;
 media_type: 'movie' | 'tv';
 poster_path: string | null;
 year: number | null;
 overview?: string;
 in_library: boolean;
}
import { useModalTarget } from '@/hooks/useModalTarget';
import { usePresence } from '@/hooks/usePresence';

export default function SearchBar() {
 const [query, setQuery] = useState('');
 const [results, setResults] = useState<SearchResult[]>([]);
 const [isSearching, setIsSearching] = useState(false);
 const [isOpen, setIsOpen] = useState(false);
 // Results fade out on close instead of vanishing
 const dropdown = usePresence(isOpen && results.length > 0, 120);
 const wrapperRef = useRef<HTMLDivElement>(null);
 
 const [addingIds, setAddingIds] = useState<Set<number>>(new Set());
 
 const mediaModal = useModalTarget<{ id: number, type: 'movie' | 'show' }>();
 const preview = useModalTarget<SearchResult>();
 const closePreview = preview.close;
 // The preview on screen and open (not animating out), or null
 const previewMedia = preview.isOpen ? preview.target : null;

 useEffect(() => {
  function handleClickOutside(event: MouseEvent) {
   if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
    setIsOpen(false);
   }
  }
  document.addEventListener("mousedown", handleClickOutside);
  
  const handleOpenSearch = (e: Event) => {
   const customEvent = e as CustomEvent;
   if (customEvent.detail && customEvent.detail.query) {
    setQuery(customEvent.detail.query);
    setIsOpen(true);
   }
  };
  window.addEventListener('open-search', handleOpenSearch);
  
  return () => {
   document.removeEventListener("mousedown", handleClickOutside);
   window.removeEventListener('open-search', handleOpenSearch);
  };
 }, []);

 useEffect(() => {
  const handleKeyDown = (e: KeyboardEvent) => {
   if (e.key === 'Escape' && previewMedia) {
    closePreview();
   }
  };
  window.addEventListener('keydown', handleKeyDown);
  return () => window.removeEventListener('keydown', handleKeyDown);
 }, [previewMedia, closePreview]);

 // Debounced search. Each new query aborts the previous request: without that, a
 // slow earlier response could land after a newer one and overwrite its results.
 useEffect(() => {
  const controller = new AbortController();
  const timer = setTimeout(() => {
   if (query.trim().length > 0) {
    setIsSearching(true);
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/library/search?q=${encodeURIComponent(query)}`, { signal: controller.signal })
     .then(res => res.json())
     .then(data => {
      setResults(data.results || []);
      setIsSearching(false);
      setIsOpen(true);
     })
     .catch(err => {
      // Aborted because the user kept typing: expected, and the newer request owns the spinner.
      if (err.name === 'AbortError') return;
      console.error(err);
      toast.error('Search failed. Check network.');
      setIsSearching(false);
     });
   } else {
    setResults([]);
    setIsOpen(false);
   }
  }, 300);

  return () => {
   clearTimeout(timer);
   controller.abort();
  };
 }, [query]);

 /**
  * Dispatches the API call to add a newly searched item to the library.
  * Tracks loading state via `addingIds` to prevent duplicate submissions.
  */
 const handleAdd = async (e: React.MouseEvent, result: SearchResult) => {
  e.preventDefault();
  e.stopPropagation();
  
  if (result.in_library || addingIds.has(result.tmdb_id)) return;
  
  setAddingIds(prev => new Set(prev).add(result.tmdb_id));
  
  const toastId = toast.loading(`Adding ${result.title}...`);
  try {
   const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/library/add`, {
    method: 'POST',
    headers: {
     'Content-Type': 'application/json'
    },
    body: JSON.stringify({ tmdb_id: result.tmdb_id, media_type: result.media_type })
   });
   const data = await res.json();
   if (res.ok && data.status === 'success') {
    const localId = data.local_id;
    setResults(prev => prev.map(r => r.tmdb_id === result.tmdb_id ? { ...r, in_library: true, local_id: localId } : r));
    
    if (previewMedia && previewMedia.tmdb_id === result.tmdb_id) {
      preview.close();
      mediaModal.show({ id: localId, type: result.media_type === 'tv' ? 'show' : 'movie' });
    }
    window.dispatchEvent(new Event('library-updated'));
    toast.success(`Added ${result.title} to library`, { id: toastId });
   } else {
    toast.error(`Failed to add: ${data.detail || 'Unknown error'}`, { id: toastId });
   }
  } catch(err) {
   console.error(err);
   
   toast.error('An error occurred while adding to library.', { id: toastId });
  } finally {
   setAddingIds(prev => {
    const next = new Set(prev);
    next.delete(result.tmdb_id);
    return next;
   });
  }
 };

 return (
  <div ref={wrapperRef} className="search-bar-wrapper">
   <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
    <svg style={{ position: 'absolute', left: '12px', color: 'var(--colors-text-muted)' }} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
     <circle cx="11" cy="11" r="8"></circle>
     <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
    </svg>
    <input 
     type="text" 
     placeholder="Search TMDB for movies or shows..." 
     value={query}
     onChange={(e) => setQuery(e.target.value)}
     onFocus={() => { if (results.length > 0) setIsOpen(true); }}
     className={styles.searchInput}
    />
     {isSearching ? (
      <div style={{ position: 'absolute', right: '12px' }}>
       <span className={styles.spinner}></span>
      </div>
     ) : query.length > 0 ? (
      <div 
       style={{ position: 'absolute', right: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', color: 'var(--colors-text-muted)' }}
       onClick={() => { setQuery(''); setResults([]); setIsOpen(false); }}
      >
       <X size={16} />
      </div>
     ) : null}
    </div>

   {dropdown.mounted && results.length > 0 && (
    <SearchResultsDropdown 
     closing={dropdown.closing}
     results={results}
     addingIds={addingIds}
     onAdd={handleAdd}
     onSelectResult={(r) => {
      if (r.in_library && r.local_id) {
       mediaModal.show({ id: r.local_id, type: r.media_type === 'tv' ? 'show' : 'movie' });
      } else {
       preview.show(r);
      }
      setIsOpen(false);
     }}
    />
   )}

   {mediaModal.target && (
    <MediaModal
     isOpen={mediaModal.isOpen}
     onClose={mediaModal.close}
     type={mediaModal.target.type}
     id={mediaModal.target.id}
    />
   )}

   {preview.target && (
    <SearchPreviewModal 
     isOpen={preview.isOpen}
     previewMedia={preview.target}
     onClose={() => preview.close()}
     onAdd={handleAdd}
     isAdding={addingIds.has(preview.target.tmdb_id)}
    />
   )}
  </div>
 );
}
