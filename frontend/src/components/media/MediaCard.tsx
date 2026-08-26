/**
 * Pure presentational component for displaying a movie/show in a grid.
 * Only handles rendering the poster and basic metadata.
 * Does not handle click navigation natively — relies on the parent passing an onClick handler.
 */
import React from 'react';
import { CheckCircle2, MinusCircle, PlayCircle, Heart, Circle, Plus } from 'lucide-react';

export function MediaCard({
    title,
    poster_path,
    genres,
    year,
    onClick,
    onAddClick,
    is_favorite,
    status,
    is_watched,
    watched_count,
    type
}: {
    title: string;
    poster_path: string | null;
    genres: string[];
    year?: number | null;
    onClick: () => void;
    onAddClick?: (e: React.MouseEvent) => void;
    is_favorite?: boolean;
    status?: string | null;
    is_watched?: boolean;
    watched_count?: number;
    type?: 'movie' | 'show';
}) {
    const posterUrl = poster_path ? `https://image.tmdb.org/t/p/w500${poster_path}` : '';

    return (
        <div className="template-card" onClick={onClick} style={{ cursor: 'pointer', position: 'relative' }}>
            <div style={{ position: 'relative' }}>
                {posterUrl ? (
                    <img src={posterUrl} alt={title} className="template-card-img" loading="lazy" />
                ) : (
                    <div className="template-card-img" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--colors-hairline)' }}>
                        <span className="t-caption">No Image</span>
                    </div>
                )}

                {/* Top-Left: Favorite Icon */}
                {is_favorite && (
                    <div style={{ position: 'absolute', top: '8px', left: '8px', filter: 'drop-shadow(0px 2px 4px rgba(0,0,0,0.5))' }}>
                        <Heart size={20} fill="#ff3d8b" color="#ff3d8b" />
                    </div>
                )}

                {/* Top-Right: Status Icon */}
                <div style={{ position: 'absolute', top: '8px', right: '8px', filter: 'drop-shadow(0px 2px 4px rgba(0,0,0,0.5))', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {watched_count && watched_count > 1 ? (
                        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Circle size={24} color="#1ea64a" fill="white" strokeWidth={1.5} />
                            <span style={{ position: 'absolute', fontSize: '12px', fontWeight: 'bold', color: '#1ea64a' }}>x{watched_count}</span>
                        </div>
                    ) : (type === 'movie' && is_watched) || (type === 'show' && status === 'up_to_date') ? (
                        <CheckCircle2 size={24} color="#1ea64a" fill="white" strokeWidth={1.5} />
                    ) : status === 'stopped' ? (
                        <MinusCircle size={24} color="#ff3d8b" fill="white" strokeWidth={1.5} />
                    ) : status === 'continuing' ? (
                        <PlayCircle size={24} color="#3b82f6" fill="white" strokeWidth={1.5} />
                    ) : null}
                </div>

                {/* Bottom-Right: Add Icon */}
                {onAddClick && (
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            onAddClick(e);
                        }}
                        style={{
                            position: 'absolute', bottom: '10px', right: '4px',
                            backgroundColor: '#FFD700', color: '#000',
                            borderRadius: '50%', width: '32px', height: '32px',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            border: 'none', cursor: 'pointer',
                            boxShadow: '0 2px 4px rgba(0,0,0,0.3)', zIndex: 2
                        }}
                    >
                        <Plus size={20} strokeWidth={2.5} color="#000" />
                    </button>
                )}
            </div>
            <div style={{ padding: '12px', display: 'flex', flexDirection: 'column', flexGrow: 1 }}>
                <div className="template-card-meta" style={{ fontSize: '0.85rem', color: 'var(--colors-text-muted)', marginBottom: '4px' }}>
                    {year ? `${year} • ` : ''}{genres?.[0] || 'Unknown'}
                </div>
                <div className="template-card-title" style={{ fontWeight: 600, fontSize: '1.05rem', lineHeight: 1.2 }}>{title}</div>
            </div>
        </div>
    );
}
