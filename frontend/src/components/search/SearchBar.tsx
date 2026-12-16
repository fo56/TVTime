/**
 * The search box in the top nav. Searches your library and TMDB at the same
 * time: library matches show as soon as they arrive (a quick local query),
 * TMDB results follow under their own heading. Works as an ARIA combobox:
 * arrows move through results, Enter opens one, Escape closes the list.
 *
 * Picking a library title opens its details; a TMDB title opens a preview
 * with Add to library. Doesn't filter the grid pages (they have their own box).
 */
"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Search, X } from 'lucide-react';
import styles from '@/app/styles/SearchBar.module.css';
import { MediaModal } from '@/components/media/MediaModal';
import SearchPreviewModal from './SearchPreviewModal';
import SearchResultsDropdown from './SearchResultsDropdown';
import { useModalTarget } from '@/hooks/useModalTarget';
import { usePresence } from '@/hooks/usePresence';
import { api, errorMessage, isAbort, notifyLibraryUpdated } from '@/utils/api';

export interface SearchResult {
 tmdb_id: number;
 local_id?: number | null;
 title: string;
 media_type: 'movie' | 'tv';
 poster_path: string | null;
 year: number | null;
 overview?: string | null;
 in_library: boolean;
}

export type TmdbState = 'idle' | 'loading' | 'done' | 'unavailable' | 'error';

const DEBOUNCE_MS = 250;

/** Stable key for a result across both sources. */
export const resultKey = (r: SearchResult) => `${r.media_type}-${r.local_id ?? `t${r.tmdb_id}`}`;

export default function SearchBar() {
 const listboxId = useId();
 const [query, setQuery] = useState('');
 const [local, setLocal] = useState<SearchResult[]>([]);
 const [tmdb, setTmdb] = useState<SearchResult[]>([]);
 const [localLoading, setLocalLoading] = useState(false);
 const [tmdbState, setTmdbState] = useState<TmdbState>('idle');
 const [isOpen, setIsOpen] = useState(false);
 const [active, setActive] = useState(-1);
 const [addingIds, setAddingIds] = useState<Set<number>>(new Set());
 const wrapperRef = useRef<HTMLDivElement>(null);
 const inputRef = useRef<HTMLInputElement>(null);

 const mediaModal = useModalTarget<{ id: number; type: 'movie' | 'show' }>();
 const preview = useModalTarget<SearchResult>();

 const trimmed = query.trim();
 const hasQuery = trimmed.length > 0;
 const dropdown = usePresence(isOpen && hasQuery, 120);

 // TMDB results that aren't already listed under "In your library"
 const localIds = useMemo(() => new Set(local.map(r => `${r.media_type}-${r.local_id}`)), [local]);
 const tmdbOnly = useMemo(() => tmdb.filter(r => !(r.in_library && localIds.has(`${r.media_type}-${r.local_id}`))), [tmdb, localIds]);
 const options = useMemo(() => [...local, ...tmdbOnly], [local, tmdbOnly]);

 useEffect(() => {
  const onDown = (e: MouseEvent) => {
   if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) setIsOpen(false);
  };
  document.addEventListener('mousedown', onDown);
  return () => document.removeEventListener('mousedown', onDown);
 }, []);

 // Two requests per query: the local one lands first and shows right away.
 // A new query aborts both, so a slow old answer can't overwrite a newer one.
 useEffect(() => {
  if (!trimmed) return;
  const controller = new AbortController();
  const q = encodeURIComponent(trimmed);
  const timer = setTimeout(() => {
   setLocalLoading(true);
   setTmdbState('loading');
   setActive(-1);
   api<{ results: SearchResult[] }>(`/library/search/local?q=${q}`, { signal: controller.signal })
    .then(d => setLocal(d.results))
    .catch(err => { if (!isAbort(err)) setLocal([]); })
    .finally(() => { if (!controller.signal.aborted) setLocalLoading(false); });
   api<{ results: SearchResult[]; tmdb_available: boolean }>(`/library/search/tmdb?q=${q}`, { signal: controller.signal })
    .then(d => { setTmdb(d.results); setTmdbState(d.tmdb_available ? 'done' : 'unavailable'); })
    .catch(err => { if (!isAbort(err)) { setTmdb([]); setTmdbState('error'); } });
  }, DEBOUNCE_MS);
  return () => { clearTimeout(timer); controller.abort(); };
 }, [trimmed]);

 const clear = () => {
  setQuery('');
  setLocal([]);
  setTmdb([]);
  setTmdbState('idle');
  setIsOpen(false);
  inputRef.current?.focus();
 };

 const select = (r: SearchResult) => {
  if (r.in_library && r.local_id) mediaModal.show({ id: r.local_id, type: r.media_type === 'tv' ? 'show' : 'movie' });
  else preview.show(r);
  setIsOpen(false);
 };

 /** Adds a TMDB result to the library; returns its new library id, or null on failure. */
 const addToLibrary = async (r: SearchResult): Promise<number | null> => {
  if (r.in_library && r.local_id) return r.local_id;
  if (addingIds.has(r.tmdb_id)) return null;
  setAddingIds(prev => new Set(prev).add(r.tmdb_id));
  const toastId = toast.loading(`Adding ${r.title}…`);
  try {
   const data = await api<{ local_id: number }>('/library/add', { json: { tmdb_id: r.tmdb_id, media_type: r.media_type } });
   const mark = (list: SearchResult[]) => list.map(x => x.tmdb_id === r.tmdb_id && x.media_type === r.media_type ? { ...x, in_library: true, local_id: data.local_id } : x);
   setTmdb(mark);
   notifyLibraryUpdated();
   toast.success(`Added ${r.title} to your library`, { id: toastId });
   return data.local_id;
  } catch (err) {
   toast.error(errorMessage(err, `Couldn't add ${r.title}`), { id: toastId });
   return null;
  } finally {
   setAddingIds(prev => { const next = new Set(prev); next.delete(r.tmdb_id); return next; });
  }
 };

 const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
   if (!hasQuery) return;
   e.preventDefault();
   setIsOpen(true);
   if (options.length === 0) return;
   setActive(i => e.key === 'ArrowDown' ? (i + 1) % options.length : (i <= 0 ? options.length - 1 : i - 1));
  } else if (e.key === 'Enter') {
   if (isOpen && active >= 0 && options[active]) {
    e.preventDefault();
    select(options[active]);
   }
  } else if (e.key === 'Escape') {
   if (isOpen && hasQuery) {
    e.preventDefault();
    setIsOpen(false);
   } else if (query) {
    e.preventDefault();
    clear();
   }
  }
 };

 const activeId = isOpen && active >= 0 && options[active] ? `${listboxId}-${resultKey(options[active])}` : undefined;

 return (
  <div ref={wrapperRef} className="search-bar-wrapper">
   <div className={styles.inputWrap}>
    <Search size={16} className={styles.searchIcon} aria-hidden="true" />
    <input
     ref={inputRef}
     type="search"
     role="combobox"
     aria-label="Search your library and TMDB"
     aria-expanded={dropdown.mounted}
     aria-controls={listboxId}
     aria-autocomplete="list"
     aria-activedescendant={activeId}
     placeholder="Search shows and movies"
     value={query}
     onChange={e => {
      setQuery(e.target.value);
      setIsOpen(true);
      if (!e.target.value.trim()) { setLocal([]); setTmdb([]); setTmdbState('idle'); }
     }}
     onFocus={() => { if (hasQuery) setIsOpen(true); }}
     onKeyDown={onKeyDown}
     className={styles.searchInput}
    />
    {localLoading || tmdbState === 'loading' ? (
     <span className={styles.trailing} role="status" aria-label="Searching"><span className={styles.spinner} /></span>
    ) : query.length > 0 ? (
     <button type="button" className={`${styles.trailing} ${styles.clearButton}`} onClick={clear} aria-label="Clear search">
      <X size={16} aria-hidden="true" />
     </button>
    ) : null}
   </div>

   {dropdown.mounted && (
    <SearchResultsDropdown
     id={listboxId}
     closing={dropdown.closing}
     query={trimmed}
     local={local}
     tmdb={tmdbOnly}
     localLoading={localLoading}
     tmdbState={tmdbState}
     activeKey={active >= 0 && options[active] ? resultKey(options[active]) : null}
     addingIds={addingIds}
     onSelect={select}
     onHover={r => setActive(options.indexOf(r))}
     onAdd={r => { void addToLibrary(r); }}
    />
   )}

   {mediaModal.target && (
    <MediaModal isOpen={mediaModal.isOpen} onClose={mediaModal.close} type={mediaModal.target.type} id={mediaModal.target.id} />
   )}

   {preview.target && (
    <SearchPreviewModal
     isOpen={preview.isOpen}
     result={tmdb.find(r => r.tmdb_id === preview.target!.tmdb_id && r.media_type === preview.target!.media_type) ?? preview.target}
     onClose={preview.close}
     onAdd={addToLibrary}
     onOpenInLibrary={(id, type) => { preview.close(); mediaModal.show({ id, type }); }}
     isAdding={addingIds.has(preview.target.tmdb_id)}
    />
   )}
  </div>
 );
}
