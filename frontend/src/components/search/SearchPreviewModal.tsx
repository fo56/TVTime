import React, { useState } from 'react';
import { ExternalLink, Plus } from 'lucide-react';
import { SearchResult } from './SearchBar'; 
import { useLists } from '@/hooks/useLists';
import toast from 'react-hot-toast';
import { usePresence } from '@/hooks/usePresence';
import { FadeImage } from '@/components/media/FadeImage';

interface SearchPreviewModalProps {
    /** false plays the exit animation, then unmounts */
    isOpen?: boolean;
    previewMedia: SearchResult;
    onClose: () => void;
    onAdd: (e: React.MouseEvent, result: SearchResult) => void;
    isAdding: boolean;
}

export default function SearchPreviewModal({ isOpen = true, previewMedia, onClose, onAdd, isAdding }: SearchPreviewModalProps) {
    const { lists, addToList } = useLists();
    const [isAddingToList, setIsAddingToList] = useState(false);
    const presence = usePresence(isOpen);
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

    const handleAddToList = async (listId: number) => {
        setIsAddingToList(true);
        const toastId = toast.loading('Adding to list...');
        try {
            let localId = previewMedia.local_id;
            
            // If not in library, add to library first
            if (!previewMedia.in_library || !localId) {
                const addRes = await fetch(`${API_URL}/library/add`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ 
                        tmdb_id: previewMedia.tmdb_id, 
                        media_type: previewMedia.media_type 
                    })
                });
                
                if (!addRes.ok) throw new Error('Failed to add to library');
                
                const addData = await addRes.json();
                if (addData.status !== 'success') throw new Error(addData.message || 'Error adding to library');
                
                localId = addData.local_id;
                
                // Trigger a library update event so the rest of the app knows it was added
                window.dispatchEvent(new Event('library-updated'));
            }
            
            // Now add to the list
            if (localId) {
                const itemType = previewMedia.media_type === 'tv' ? 'show' : 'movie';
                await addToList(listId, itemType, localId);
                toast.success(`Added ${previewMedia.title} to list`, { id: toastId });
            }
        } catch (err: any) {
            console.error(err);
            toast.error(err.message || 'An error occurred', { id: toastId });
        } finally {
            setIsAddingToList(false);
        }
    };

    if (!presence.mounted) return null;

    return (
        <div className="overlay-scrim" data-closing={presence.closing} onClick={onClose}>
            <div className="modal-card hide-scrollbar" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
                <button className="modal-close" onClick={onClose} aria-label="Close">&times;</button>

                <div className="modal-split">
                    <div className="modal-split-left" style={{ display: 'flex', justifyContent: 'center' }}>
                        {previewMedia.poster_path ? (
                            <FadeImage
                                src={`https://image.tmdb.org/t/p/w500${previewMedia.poster_path}`}
                                alt={previewMedia.title}
                                className="template-card-img"
                                style={{ width: '100%', maxWidth: '240px', borderRadius: 'var(--rounded-md)', boxShadow: 'var(--shadow-md)' }}
                            />
                        ) : (
                            <div style={{ width: '100%', maxWidth: '240px', aspectRatio: '2 / 3', backgroundColor: 'var(--colors-surface-soft)', borderRadius: 'var(--rounded-md)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>No Image</div>
                        )}
                    </div>

                    <div className="modal-split-right">
                        <div className="t-eyebrow" style={{ color: 'var(--colors-text-muted)', marginBottom: '8px' }}>
                            {previewMedia.media_type === 'tv' ? 'SHOW' : 'MOVIE'}
                        </div>

                        <h2 className="t-display-md" style={{ marginBottom: 'var(--spacing-md)', paddingRight: '40px' }}>{previewMedia.title}</h2>

                        <div style={{ display: 'flex', gap: '6px', marginBottom: 'var(--spacing-lg)', flexWrap: 'wrap' }}>
                            {previewMedia.year && (
                                <span className="pricing-tab" style={{ cursor: 'default', backgroundColor: 'var(--colors-surface-soft)', fontSize: 'var(--typography-caption)', minHeight: '1.625rem' }}>
                                    {previewMedia.year}
                                </span>
                            )}
                        </div>

                        {previewMedia.overview && (
                            <div style={{ marginBottom: 'var(--spacing-xl)' }}>
                                <h3 className="t-eyebrow" style={{ marginBottom: 'var(--spacing-sm)', color: 'var(--colors-text-muted)' }}>Overview</h3>
                                <p className="t-body" style={{ color: 'var(--colors-text-muted)', lineHeight: '1.6' }}>
                                    {previewMedia.overview}
                                    <a href={`https://www.themoviedb.org/${previewMedia.media_type}/${previewMedia.tmdb_id}`} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--colors-primary)', textDecoration: 'none', marginLeft: '8px', display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 500, fontSize: 'var(--typography-caption)' }}>
                                        TMDB <ExternalLink size={12} />
                                    </a>
                                </p>
                            </div>
                        )}

                        <div style={{ display: 'flex', gap: 'var(--spacing-sm)', marginTop: 'auto', alignItems: 'center', flexWrap: 'wrap' }}>
                            <button
                                className="btn btn-primary"
                                onClick={(e) => onAdd(e, previewMedia)}
                                disabled={previewMedia.in_library || isAdding || isAddingToList}
                            >
                                {previewMedia.in_library ? 'In Library' : isAdding ? 'Adding...' : 'Add to Library'}
                            </button>

                            {lists.length > 0 && (
                                <div style={{ position: 'relative' }}>
                                    <select 
                                        className="btn btn-outline" 
                                        style={{ appearance: 'none', paddingRight: '32px', backgroundColor: 'var(--colors-surface)' }}
                                        onChange={(e) => {
                                            if (e.target.value) {
                                                handleAddToList(Number(e.target.value));
                                                e.target.value = ""; // reset select
                                            }
                                        }}
                                        disabled={isAddingToList || isAdding}
                                    >
                                        <option value="">Add to List...</option>
                                        {lists.map(list => (
                                            <option key={list.id} value={list.id}>{list.name}</option>
                                        ))}
                                    </select>
                                    <div style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', color: 'var(--colors-text-muted)' }}>
                                        <Plus size={16} />
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
