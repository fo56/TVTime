import React from 'react';
import styles from '@/app/styles/SearchBar.module.css';
import { SearchResult } from './SearchBar';

interface SearchResultsDropdownProps {
  results: SearchResult[];
  addingIds: Set<number>;
  onSelectResult: (result: SearchResult) => void;
  onAdd: (e: React.MouseEvent, result: SearchResult) => void;
}

export default function SearchResultsDropdown({ results, addingIds, onSelectResult, onAdd }: SearchResultsDropdownProps) {
  return (
    <div className={`${styles.searchDropdown} hide-scrollbar`}>
      {results.map(r => (
        <div 
          key={r.tmdb_id} 
          className={styles.searchResultItem}
          onClick={() => onSelectResult(r)}
          style={{ cursor: 'pointer' }}
        >
          {r.poster_path ? (
            <img src={`https://image.tmdb.org/t/p/w92${r.poster_path}`} alt={r.title} className={styles.searchResultPoster} />
          ) : (
            <div className={styles.searchResultPosterFallback}>No Image</div>
          )}
          
          <div className={styles.searchResultInfo}>
            <div className={styles.searchResultTitle}>{r.title}</div>
            <div className={styles.searchResultMeta}>
              <span style={{ textTransform: 'uppercase' }}>{r.media_type === 'tv' ? 'Show' : 'Movie'}</span>
              {r.year && <span> • {r.year}</span>}
            </div>
          </div>
          
          <button 
            className={`${styles.searchAddBtn} ${r.in_library ? styles.searchAddBtnAdded : ''}`}
            onClick={(e) => onAdd(e, r)}
            disabled={r.in_library || addingIds.has(r.tmdb_id)}
          >
            {r.in_library ? 'In Library' : addingIds.has(r.tmdb_id) ? 'Adding...' : 'Add'}
          </button>
        </div>
      ))}
    </div>
  );
}
