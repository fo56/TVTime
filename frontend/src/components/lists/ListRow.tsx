import React from 'react';
import { ListDetail } from '@/hooks/useLists';
import { MediaCard } from '@/components/media/MediaCard';
import toast from 'react-hot-toast';

interface ListRowProps {
    list: ListDetail;
    onItemClick: (id: number, type: 'show' | 'movie') => void;
    onViewAll: (list: ListDetail) => void;
    colorClass?: string;
}
export function ListRow({ list, onItemClick, onViewAll }: ListRowProps) {
    if (!list.items || list.items.length === 0) return null;

    const displayItems = list.items.slice(0, 10);
    const hasMore = list.total_items > 10;

    const handleDirectAdd = async (title: string, type: 'show' | 'movie', tmdbId?: number) => {
        try {
            const toastId = toast.loading(`Adding ${title}...`);
            let matchTmdbId = tmdbId;
            let matchType = type;

            if (!matchTmdbId) {
                const searchRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api'}/library/search?q=${encodeURIComponent(title)}`);
                const searchData = await searchRes.json();
                if (searchData.results && searchData.results.length > 0) {
                    const match = searchData.results.find((r: any) => r.media_type === (type === 'show' ? 'tv' : 'movie')) || searchData.results[0];
                    matchTmdbId = match.tmdb_id;
                    matchType = match.media_type === 'tv' ? 'show' : match.media_type;
                } else {
                    toast.error('Could not find item on TMDB', { id: toastId });
                    return;
                }
            }

            const addRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api'}/library/add`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ tmdb_id: matchTmdbId, media_type: matchType === 'show' ? 'tv' : 'movie' })
            });
            const addData = await addRes.json();
            if (addData.status === 'success') {
                toast.success(`Added ${title} to library`, { id: toastId });
                window.dispatchEvent(new Event('library-updated'));
            } else {
                toast.error(`Failed to add: ${addData.message}`, { id: toastId });
            }
        } catch (err) {
            console.error(err);
            toast.dismiss();
            toast.error('An error occurred while adding');
        }
    };

    return (
        <div>
            <div
                className="hide-scrollbar"
                style={{
                    display: 'flex',
                    gap: 'var(--spacing-md)',
                    overflowX: 'auto',
                    padding: '4px 2px 8px',
                    scrollSnapType: 'x proximity',
                    scrollBehavior: 'smooth'
                }}
            >
                {displayItems.map((item, idx) => {
                    const media = item.item_type === 'show' ? item.show : item.movie;

                    return (
                        <div key={`${item.id}-${idx}`} style={{ flex: '0 0 140px', width: '140px', minWidth: 0, scrollSnapAlign: 'start' }}>
                            <MediaCard
                                title={media ? media.title : item.external_title}
                                poster_path={media ? media.poster_path : null}
                                genres={media ? media.genres : []}
                                year={media ? media.year : undefined}
                                is_favorite={media ? media.is_favorite : false}
                                status={item.item_type === 'show' && media ? media.status : undefined}
                                is_watched={item.item_type === 'movie' && media ? media.is_watched : undefined}
                                type={item.item_type as 'show' | 'movie'}
                                onClick={() => {
                                    if (media) {
                                        onItemClick(media.id, item.item_type as 'show' | 'movie');
                                    } else {
                                        window.dispatchEvent(new CustomEvent('open-search', { detail: { query: item.external_title } }));
                                    }
                                }}
                                onAddClick={!media || media.is_removed ? (e) => {
                                    e.stopPropagation();
                                    handleDirectAdd(media ? media.title : item.external_title, item.item_type as 'show' | 'movie', media?.tmdb_id);
                                } : undefined}
                            />
                        </div>
                    );
                })}
                {hasMore && (
                    <div
                        style={{
                            flex: '0 0 140px',
                            aspectRatio: '2 / 3',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            borderRadius: 'var(--rounded-md)',
                            backgroundColor: 'var(--colors-surface)',
                            border: '1px solid var(--colors-hairline)'
                        }}
                        onClick={() => onViewAll(list)}
                        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onViewAll(list); } }}
                        role="button"
                        tabIndex={0}
                        className="card-hover"
                    >
                        <div style={{ textAlign: 'center', padding: 'var(--spacing-lg)' }}>
                            <div style={{ fontSize: '1.25rem', marginBottom: '4px' }}>&rarr;</div>
                            <div className="t-body-sm" style={{ fontWeight: 600 }}>View All</div>
                            <div className="t-caption" style={{ color: 'var(--colors-text-muted)' }}>
                                +{list.total_items - 10} more
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
