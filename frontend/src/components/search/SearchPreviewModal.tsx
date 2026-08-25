import React from 'react';
import { SearchResult } from './SearchBar'; // We'll export the interface from SearchBar or create a shared types file.

interface SearchPreviewModalProps {
    previewMedia: SearchResult;
    onClose: () => void;
    onAdd: (e: React.MouseEvent, result: SearchResult) => void;
    isAdding: boolean;
}

export default function SearchPreviewModal({ previewMedia, onClose, onAdd, isAdding }: SearchPreviewModalProps) {
    return (
        <div className="overlay-scrim" onClick={onClose}>
            <div className="modal-card hide-scrollbar" onClick={e => e.stopPropagation()}>
                <button className="modal-close" onClick={onClose}>&times;</button>

                <div className="modal-split">
                    <div className="modal-split-left" style={{ display: 'flex', justifyContent: 'center' }}>
                        {previewMedia.poster_path ? (
                            <img
                                src={`https://image.tmdb.org/t/p/w500${previewMedia.poster_path}`}
                                alt={previewMedia.title}
                                style={{ width: '100%', maxWidth: '280px', aspectRatio: '2 / 3', borderRadius: 'var(--rounded-md)', objectFit: 'cover', boxShadow: '0 10px 30px rgba(0,0,0,0.15)' }}
                            />
                        ) : (
                            <div style={{ width: '100%', maxWidth: '280px', aspectRatio: '2 / 3', backgroundColor: 'var(--colors-surface-soft)', borderRadius: 'var(--rounded-md)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>No Image</div>
                        )}
                    </div>

                    <div className="modal-split-right">
                        <div className="t-eyebrow" style={{ color: 'var(--colors-primary)', marginBottom: '12px' }}>
                            {previewMedia.media_type === 'tv' ? 'SHOW' : 'MOVIE'}
                        </div>

                        <h2 className="t-headline" style={{ marginBottom: '20px', fontSize: '2rem' }}>{previewMedia.title}</h2>

                        <div style={{ display: 'flex', gap: '12px', marginBottom: '24px', flexWrap: 'wrap' }}>
                            {previewMedia.year && (
                                <span className="pricing-tab" style={{ cursor: 'default', backgroundColor: 'var(--colors-surface-soft)', fontSize: '0.8rem', padding: '6px 12px' }}>
                                    {previewMedia.year}
                                </span>
                            )}
                        </div>

                        {previewMedia.overview && (
                            <div style={{ marginBottom: '40px' }}>
                                <h3 className="t-eyebrow" style={{ marginBottom: '16px' }}>Overview</h3>
                                <p className="t-body" style={{ color: 'var(--colors-text-muted)', lineHeight: '1.6' }}>{previewMedia.overview}</p>
                            </div>
                        )}

                        <div style={{ display: 'flex', gap: '12px', marginTop: 'auto' }}>
                            <button
                                className="btn btn-primary"
                                onClick={(e) => onAdd(e, previewMedia)}
                                disabled={previewMedia.in_library || isAdding}
                            >
                                {previewMedia.in_library ? 'In Library' : isAdding ? 'Adding...' : 'Add to Library'}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
