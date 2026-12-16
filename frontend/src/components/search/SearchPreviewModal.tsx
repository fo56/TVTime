/**
 * Preview of a TMDB title that isn't in the library yet, opened from search:
 * poster, year, overview, a TMDB link, Add to library and Add to list.
 * Adding to a list puts the title in the library first (a list can only hold
 * library titles) and the toast says so.
 * Saving is done by SearchBar (onAdd); this only shows and asks.
 */
'use client';

import React, { useId, useState } from 'react';
import toast from 'react-hot-toast';
import { Dialog } from '@/components/ui/Dialog';
import { Poster } from '@/components/media/Poster';
import { TmdbLink } from '@/components/media/TmdbLink';
import FitRow from '@/components/ui/FitRow';
import AddToListMenu, { ListSummary } from '@/components/lists/AddToListMenu';
import { addTitleToList } from '@/hooks/useLists';
import { SearchResult } from './SearchBar';

interface SearchPreviewModalProps {
 isOpen: boolean;
 result: SearchResult;
 onClose: () => void;
 /** Adds to the library; resolves to the library id, or null on failure. */
 onAdd: (r: SearchResult) => Promise<number | null>;
 onOpenInLibrary: (id: number, type: 'show' | 'movie') => void;
 isAdding: boolean;
}

export default function SearchPreviewModal({ isOpen, result, onClose, onAdd, onOpenInLibrary, isAdding }: SearchPreviewModalProps) {
 const titleId = useId();
 const [busy, setBusy] = useState(false);
 const type = result.media_type === 'tv' ? 'show' : 'movie';

 const addThenOpen = async () => {
  const id = await onAdd(result);
  if (id) onOpenInLibrary(id, type);
 };

 const addToList = async (list: ListSummary) => {
  setBusy(true);
  try {
   const wasInLibrary = result.in_library;
   const id = await onAdd(result);
   if (!id) return;
   await addTitleToList(list.id, type, id);
   toast.success(wasInLibrary ? `Added to ${list.name}` : `Added to your library and to ${list.name}`);
  } catch {
   // addTitleToList showed the error
  } finally {
   setBusy(false);
  }
 };

 return (
  <Dialog isOpen={isOpen} onClose={onClose} labelledBy={titleId} className="hide-scrollbar preview-modal">
   <button type="button" className="modal-close" onClick={onClose} aria-label="Close">&times;</button>
   <div className="modal-split">
    <div className="modal-split-left preview-poster-wrap">
     <Poster path={result.poster_path} title={result.title} size="detail" className="template-card-img preview-poster" eager />
    </div>

    <div className="modal-split-right">
     <div className="t-eyebrow section-label">{type === 'show' ? 'Show' : 'Movie'}{result.year ? ` · ${result.year}` : ''}</div>
     <h2 id={titleId} className="t-display-md preview-title">{result.title}</h2>

     <h3 className="t-eyebrow section-label">Overview</h3>
     <p className="t-body details-overview">{result.overview || 'TMDB has no overview for this title.'}</p>
     <TmdbLink type={result.media_type} tmdbId={result.tmdb_id} />

     <FitRow gap={8} className="preview-actions">
      {result.in_library && result.local_id ? (
       <button type="button" className="btn btn-primary" onClick={() => onOpenInLibrary(result.local_id as number, type)}>Open in library</button>
      ) : (
       <button type="button" className="btn btn-primary" onClick={addThenOpen} disabled={isAdding || busy}>
        {isAdding ? 'Adding…' : 'Add to library'}
       </button>
      )}
      <AddToListMenu variant="button" onPick={addToList} disabled={busy || isAdding} />
     </FitRow>
    </div>
   </div>
  </Dialog>
 );
}
