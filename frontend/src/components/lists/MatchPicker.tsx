/**
 * Picks the right TMDB title for a list entry that came from an import with
 * only a name. Shows TMDB's matches for that name; nothing is added until the
 * person picks one. Then the title goes into the library and the list entry
 * is linked to it.
 * Used from the Lists page and the list modal, so both behave the same.
 */
'use client';

import React, { useEffect, useId, useState } from 'react';
import toast from 'react-hot-toast';
import { Dialog } from '@/components/ui/Dialog';
import { Poster } from '@/components/media/Poster';
import { api, errorMessage } from '@/utils/api';
import type { SearchResult } from '@/components/search/SearchBar';

interface MatchPickerProps {
 /** The entry being matched; null when closed. */
 target: { listId: number; listName: string; itemId: number; title: string; itemType: 'show' | 'movie' } | null;
 isOpen: boolean;
 onClose: () => void;
 onMatch: (listId: number, itemId: number, itemType: 'show' | 'movie', localId: number) => Promise<void>;
}

type State = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; results: SearchResult[] };

export function MatchPicker({ target, isOpen, onClose, onMatch }: MatchPickerProps) {
 const titleId = useId();
 const [state, setState] = useState<State>({ status: 'loading' });
 const [busyId, setBusyId] = useState<number | null>(null);
 const [query, setQuery] = useState(target?.title ?? '');

 // A new entry starts a new search, set during render so it never flashes old results
 const [forItem, setForItem] = useState<number | null>(null);
 if (target && target.itemId !== forItem) {
  setForItem(target.itemId);
  setQuery(target.title);
  setState({ status: 'loading' });
 }

 useEffect(() => {
  if (!isOpen || !query.trim()) return;
  const controller = new AbortController();
  const timer = setTimeout(async () => {
   try {
    const data = await api<{ results: SearchResult[]; tmdb_available: boolean }>(`/library/search/tmdb?q=${encodeURIComponent(query.trim())}`, { signal: controller.signal });
    if (!data.tmdb_available) setState({ status: 'error', message: "TMDB isn't reachable right now (check your TMDB key and connection)." });
    else setState({ status: 'ready', results: data.results });
   } catch (err) {
    if (!controller.signal.aborted) setState({ status: 'error', message: errorMessage(err) });
   }
  }, 250);
  return () => { clearTimeout(timer); controller.abort(); };
 }, [isOpen, query]);

 const pick = async (r: SearchResult) => {
  if (!target) return;
  setBusyId(r.tmdb_id);
  try {
   const itemType = r.media_type === 'tv' ? 'show' : 'movie';
   let localId = r.local_id;
   if (!r.in_library || !localId) {
    const added = await api<{ local_id: number }>('/library/add', { json: { tmdb_id: r.tmdb_id, media_type: r.media_type } });
    localId = added.local_id;
   }
   await onMatch(target.listId, target.itemId, itemType, localId);
   toast.success(r.in_library ? `Linked "${r.title}" in ${target.listName}` : `Added "${r.title}" to your library and ${target.listName}`);
   onClose();
  } catch (err) {
   toast.error(errorMessage(err, "Couldn't add that title"));
  } finally {
   setBusyId(null);
  }
 };

 return (
  <Dialog isOpen={isOpen} onClose={onClose} labelledBy={titleId} className="match-picker" scrimClassName="overlay-scrim-strong">
   <button type="button" className="modal-close" onClick={onClose} aria-label="Close">&times;</button>
   <h2 id={titleId} className="t-headline dialog-title">Which title is this?</h2>
   <p className="t-body-sm muted match-picker-intro">
    This entry came from your import with only a name. Pick the right match and it goes into your library{target ? ` and stays in ${target.listName}` : ''}.
   </p>
   <label className="field">
    <span className="t-eyebrow field-label">Search TMDB</span>
    <input className="input" value={query} onChange={e => setQuery(e.target.value)} data-autofocus />
   </label>

   <div className="match-picker-results" aria-live="polite">
    {state.status === 'loading' ? (
     <p className="muted t-body-sm" role="status">Searching TMDB…</p>
    ) : state.status === 'error' ? (
     <p className="muted t-body-sm">{state.message}</p>
    ) : state.results.length === 0 ? (
     <p className="muted t-body-sm">No matches for &ldquo;{query}&rdquo;. Try a shorter name.</p>
    ) : (
     <ul className="match-picker-list">
      {state.results.map(r => (
       <li key={`${r.media_type}-${r.tmdb_id}`}>
        <button type="button" className="match-picker-option" onClick={() => pick(r)} disabled={busyId !== null}>
         <Poster path={r.poster_path} title={r.title} size="thumb" className="match-picker-poster" />
         <span className="match-picker-text">
          <span className="match-picker-title">{r.title}</span>
          <span className="t-caption muted">{r.media_type === 'tv' ? 'Show' : 'Movie'}{r.year ? ` · ${r.year}` : ''}{r.in_library ? ' · In your library' : ''}</span>
         </span>
         <span className="t-caption match-picker-action">{busyId === r.tmdb_id ? 'Adding…' : 'Pick'}</span>
        </button>
       </li>
      ))}
     </ul>
    )}
   </div>
  </Dialog>
 );
}
