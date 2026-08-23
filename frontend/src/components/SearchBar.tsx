/**
 * Global search bar component located in the top navigation.
 * Queries TMDB directly via the backend and allows adding new items to the library.
 * Debounces search input to prevent API rate limiting.
 */
"use client";

import React, { useState, useEffect, useRef } from 'react';
import styles from './SearchBar.module.css';
import { MediaModal } from './MediaModal';

interface SearchResult {
  tmdb_id: number;
  local_id?: number;
  title: string;
  media_type: 'movie' | 'tv';
  poster_path: string | null;
  year: number | null;
  overview?: string;
  in_library: boolean;
}

export default function SearchBar() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  
  const [addingIds, setAddingIds] = useState<Set<number>>(new Set());
  
  const [selectedMedia, setSelectedMedia] = useState<{ id: number, type: 'movie' | 'tv' } | null>(null);
  const [previewMedia, setPreviewMedia] = useState<SearchResult | null>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (query.trim().length > 0) {
        setIsSearching(true);
        fetch(`${process.env.NEXT_PUBLIC_API_URL}/search?q=${encodeURIComponent(query)}`)
          .then(res => res.json())
          .then(data => {
            setResults(data.results || []);
            setIsSearching(false);
            setIsOpen(true);
          })
          .catch(err => {
            console.error(err);
            setIsSearching(false);
          });
      } else {
        setResults([]);
        setIsOpen(false);
      }
    }, 300);

    return () => clearTimeout(timer);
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
    
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/library/add`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ tmdb_id: result.tmdb_id, media_type: result.media_type })
      });
      const data = await res.json();
      if (data.status === 'success') {
        setResults(prev => prev.map(r => r.tmdb_id === result.tmdb_id ? { ...r, in_library: true } : r));
        if (previewMedia && previewMedia.tmdb_id === result.tmdb_id) {
            setPreviewMedia({ ...previewMedia, in_library: true });
        }
      }
    } catch(err) {
      console.error(err);
    } finally {
      setAddingIds(prev => {
        const next = new Set(prev);
        next.delete(result.tmdb_id);
        return next;
      });
    }
  };

  return (
    <div ref={wrapperRef} style={{ position: 'relative', flex: 1, maxWidth: '500px', margin: '0 24px' }}>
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
        {isSearching && (
          <div style={{ position: 'absolute', right: '12px' }}>
            <span className={styles.spinner}></span>
          </div>
        )}
      </div>

      {isOpen && results.length > 0 && (
        <div className={`${styles.searchDropdown} hide-scrollbar`}>
          {results.map(r => (
            <div 
              key={r.tmdb_id} 
              className={styles.searchResultItem}
              onClick={() => {
                if (r.in_library && r.local_id) {
                  setSelectedMedia({ id: r.local_id, type: r.media_type });
                } else {
                  setPreviewMedia(r);
                }
                setIsOpen(false);
              }}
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
                onClick={(e) => handleAdd(e, r)}
                disabled={r.in_library || addingIds.has(r.tmdb_id)}
              >
                {r.in_library ? 'In Library' : addingIds.has(r.tmdb_id) ? 'Adding...' : 'Add'}
              </button>
            </div>
          ))}
        </div>
      )}

      {selectedMedia && (
        <MediaModal
          isOpen={true}
          onClose={() => setSelectedMedia(null)}
          type={selectedMedia.type as 'movie' | 'show'}
          id={selectedMedia.id}
        />
      )}

      {previewMedia && (
        <div className="overlay-scrim" onClick={() => setPreviewMedia(null)}>
          <div className="modal-card hide-scrollbar" onClick={e => e.stopPropagation()} style={{ maxWidth: '500px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <button className="modal-close" onClick={() => setPreviewMedia(null)}>&times;</button>
            
            <div style={{ display: 'flex', gap: '24px' }}>
              {previewMedia.poster_path ? (
                <img src={`https://image.tmdb.org/t/p/w342${previewMedia.poster_path}`} alt={previewMedia.title} style={{ width: '140px', borderRadius: '8px' }} />
              ) : (
                <div style={{ width: '140px', height: '210px', backgroundColor: 'var(--colors-surface-soft)', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>No Image</div>
              )}
              
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <h2 className="t-headline">{previewMedia.title}</h2>
                <div className="t-body-sm" style={{ color: 'var(--colors-text-muted)' }}>
                  <span style={{ textTransform: 'uppercase' }}>{previewMedia.media_type === 'tv' ? 'Show' : 'Movie'}</span>
                  {previewMedia.year && <span> • {previewMedia.year}</span>}
                </div>
                {previewMedia.overview && <p className="t-body-sm" style={{ flex: 1, overflowY: 'auto', maxHeight: '120px' }}>{previewMedia.overview}</p>}
                
                <button 
                  className="btn-primary"
                  onClick={(e) => handleAdd(e, previewMedia)}
                  disabled={previewMedia.in_library || addingIds.has(previewMedia.tmdb_id)}
                  style={{ alignSelf: 'flex-start', marginTop: 'auto' }}
                >
                  {previewMedia.in_library ? 'In Library' : addingIds.has(previewMedia.tmdb_id) ? 'Adding...' : 'Add to Library'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
