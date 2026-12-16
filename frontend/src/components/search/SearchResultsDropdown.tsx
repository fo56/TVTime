/**
 * The results list under the search box: "In your library" first (it
 * arrives first), then "From TMDB". Each section says when it's loading,
 * empty or unavailable, so no results never looks like a broken search.
 * A listbox for the combobox in SearchBar, which owns all state.
 */
import React from 'react';
import styles from '@/app/styles/SearchBar.module.css';
import { Poster } from '@/components/media/Poster';
import { SearchResult, TmdbState, resultKey } from './SearchBar';

interface SearchResultsDropdownProps {
 id: string;
 query: string;
 local: SearchResult[];
 tmdb: SearchResult[];
 localLoading: boolean;
 tmdbState: TmdbState;
 activeKey: string | null;
 addingIds: Set<number>;
 onSelect: (r: SearchResult) => void;
 onHover: (r: SearchResult) => void;
 onAdd: (r: SearchResult) => void;
 closing?: boolean;
}

export default function SearchResultsDropdown({ id, query, local, tmdb, localLoading, tmdbState, activeKey, addingIds, onSelect, onHover, onAdd, closing }: SearchResultsDropdownProps) {
 const option = (r: SearchResult) => {
  const key = resultKey(r);
  const adding = addingIds.has(r.tmdb_id);
  return (
   <li
    key={key}
    id={`${id}-${key}`}
    role="option"
    aria-selected={key === activeKey}
    className={styles.searchResultItem}
    data-active={key === activeKey || undefined}
    onClick={() => onSelect(r)}
    onMouseEnter={() => onHover(r)}
   >
    <Poster path={r.poster_path} title={r.title} size="thumb" className={styles.searchResultPoster} />
    <div className={styles.searchResultInfo}>
     <div className={styles.searchResultTitle}>{r.title}</div>
     <div className={styles.searchResultMeta}>{r.media_type === 'tv' ? 'Show' : 'Movie'}{r.year ? ` · ${r.year}` : ''}</div>
    </div>
    {r.in_library ? (
     <span className={styles.searchInLibrary}>In library</span>
    ) : (
     <button
      type="button"
      tabIndex={-1}
      className={styles.searchAddBtn}
      onClick={e => { e.stopPropagation(); onAdd(r); }}
      disabled={adding}
      aria-label={`Add ${r.title} to your library`}
     >
      {adding ? 'Adding…' : 'Add'}
     </button>
    )}
   </li>
  );
 };

 const nothingAnywhere = !localLoading && local.length === 0 && tmdbState !== 'loading' && tmdb.length === 0;

 return (
  <div className={`${styles.searchDropdown} hide-scrollbar popover`} data-closing={closing}>
   <ul id={id} role="listbox" aria-label="Search results" className={styles.searchList}>
    {nothingAnywhere ? (
     <li className={styles.searchNote} role="presentation">
      No results for &ldquo;{query}&rdquo;{tmdbState === 'unavailable' || tmdbState === 'error' ? ' in your library, and TMDB isn’t reachable right now.' : '.'}
     </li>
    ) : (
     <>
      {(localLoading || local.length > 0) && (
       <li role="presentation">
        <div className={styles.searchSection}>In your library</div>
        <ul role="group" aria-label="In your library" className={styles.searchList}>
         {localLoading && local.length === 0 ? <li className={styles.searchNote} role="presentation">Searching…</li> : local.map(option)}
        </ul>
       </li>
      )}
      <li role="presentation">
       <div className={styles.searchSection}>From TMDB</div>
       <ul role="group" aria-label="From TMDB" className={styles.searchList}>
        {tmdbState === 'loading' && tmdb.length === 0 ? (
         <li className={styles.searchNote} role="presentation">Searching TMDB…</li>
        ) : tmdbState === 'unavailable' || tmdbState === 'error' ? (
         <li className={styles.searchNote} role="presentation">TMDB isn&apos;t reachable right now. Check your TMDB key and connection.</li>
        ) : tmdb.length === 0 ? (
         <li className={styles.searchNote} role="presentation">Nothing else on TMDB.</li>
        ) : tmdb.map(option)}
       </ul>
      </li>
     </>
    )}
   </ul>
  </div>
 );
}
