/**
 * Pure presentational component for displaying a movie/show in a grid.
 * Only handles rendering the poster and basic metadata.
 * Does not handle click navigation natively — relies on the parent passing an onClick handler.
 */
import React from 'react';
import { CheckCircle2, MinusCircle, PlayCircle, Heart, Circle, Plus } from 'lucide-react';
import { FadeImage } from './FadeImage';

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
        <div
            className="template-card"
            onClick={onClick}
            onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } }}
            role="button"
            tabIndex={0}
            aria-label={title}
            style={{ position: 'relative' }}
        >
            <div className="poster-frame">
                {posterUrl ? (
                    <FadeImage src={posterUrl} alt={title} className="template-card-img" loading="lazy" />
                ) : (
                    <div className="template-card-img" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <span className="t-caption">No Image</span>
                    </div>
                )}

                {/* Top-Left: Favorite Icon */}
                {is_favorite && (
                    <div className="card-badge" style={{ left: '6px' }}>
                        <Heart size={18} fill="var(--accent-pink)" color="var(--accent-pink-ink)" strokeWidth={1.5} />
                    </div>
                )}

                {/* Top-Right: Status Icon */}
                <div className="card-badge" style={{ right: '6px' }}>
                    {watched_count && watched_count > 1 ? (
                        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Circle size={22} color="var(--accent-green-ink)" fill="var(--accent-green)" strokeWidth={1.5} />
                            <span style={{ position: 'absolute', fontSize: '10px', fontWeight: 'bold', color: 'var(--accent-green-ink)' }}>x{watched_count}</span>
                        </div>
                    ) : (type === 'movie' && is_watched) || (type === 'show' && status === 'up_to_date') ? (
                        <CheckCircle2 size={22} color="var(--accent-green-ink)" fill="var(--accent-green)" strokeWidth={1.5} />
                    ) : status === 'stopped' ? (
                        <MinusCircle size={22} color="var(--accent-red-ink)" fill="var(--accent-red)" strokeWidth={1.5} />
                    ) : status === 'continuing' ? (
                        <PlayCircle size={22} color="var(--accent-blue-ink)" fill="var(--accent-blue)" strokeWidth={1.5} />
                    ) : null}
                </div>

                {/* Bottom-Right: Add Icon */}
                {onAddClick && (
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            onAddClick(e);
                        }}
                        aria-label={`Add ${title} to a list`}
                        className="btn-icon-circular"
                        style={{
                            position: 'absolute', bottom: '8px', right: '6px',
                            backgroundColor: 'var(--accent-yellow)', color: 'var(--accent-yellow-ink)',
                            borderRadius: '50%', width: '28px', height: '28px',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            border: 'none', cursor: 'pointer',
                            boxShadow: '0 2px 4px rgba(0,0,0,0.3)', zIndex: 2
                        }}
                    >
                        <Plus size={16} strokeWidth={2.5} color="var(--accent-yellow-ink)" />
                    </button>
                )}
            </div>
            <div className="template-card-body">
                <div className="template-card-title" title={title}>{title}</div>
                <div className="template-card-meta">
                    {year ? `${year} · ` : ''}{genres?.[0] || 'Unknown'}
                </div>
            </div>
        </div>
    );
}
