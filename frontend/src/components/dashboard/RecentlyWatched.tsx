'use client';

/**
 * Dashboard grid of the most recently watched shows and movies (one tile per
 * title, newest first), fed by GET /api/dashboard/recent from the server-rendered
 * dashboard page. Clicking a tile opens the usual media detail modal.
 *
 * Does not fetch on its own: the page fetches on the server. When anything
 * changes elsewhere (the global `library-updated` event, e.g. marking an episode
 * watched in the modal opened from here), it asks Next to re-render the page so
 * the grid picks up the new order.
 */
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MediaModal } from '@/components/media/MediaModal';
import { formatRelativeTime } from '@/utils/formatRelativeTime';

const TMDB_POSTER_BASE = 'https://image.tmdb.org/t/p/w342';
// Sized so the default 12 tiles fill two even rows of six beside the stats
// column on a laptop screen, without pushing the second row below the fold.
const MIN_TILE_WIDTH = '130px';

export interface RecentItem {
 type: 'show' | 'movie';
 id: number;
 title: string;
 poster_path: string | null;
 watched_at: string;
 detail: string; // last episode watched ("S2 E3") or "Movie"
}

export default function RecentlyWatched({ items }: { items: RecentItem[] }) {
 const router = useRouter();
 const [selected, setSelected] = useState<{ id: number; type: 'show' | 'movie' } | null>(null);

 useEffect(() => {
  const handleUpdate = () => router.refresh();
  window.addEventListener('library-updated', handleUpdate);
  return () => window.removeEventListener('library-updated', handleUpdate);
 }, [router]);

 return (
  <section style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-lg)' }}>
   <h2 className="t-headline" style={{ margin: 0 }}>Recently Watched</h2>

   {items.length === 0 ? (
    <p className="t-body" style={{ color: 'var(--colors-text-muted)', margin: 0 }}>
     nothing yet. mark an episode or movie as watched and it shows up here.
    </p>
   ) : (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${MIN_TILE_WIDTH}, 1fr))`, gap: 'var(--spacing-lg)' }}>
     {items.map(item => (
      <button
       key={`${item.type}-${item.id}`}
       className="template-card"
       onClick={() => setSelected({ id: item.id, type: item.type })}
       title={item.title}
       style={{ border: 'none', textAlign: 'left', overflow: 'hidden', font: 'inherit', color: 'inherit' }}
      >
       {item.poster_path ? (
        // eslint-disable-next-line @next/next/no-img-element -- TMDB posters, same as MediaCard
        <img src={`${TMDB_POSTER_BASE}${item.poster_path}`} alt={item.title} className="template-card-img" loading="lazy" style={{ display: 'block' }} />
       ) : (
        <div className="template-card-img" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
         <span className="t-caption">No Image</span>
        </div>
       )}
       <div style={{ padding: 'var(--spacing-sm) var(--spacing-md) var(--spacing-md)' }}>
        <div className="t-body-sm" style={{ fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
         {item.title}
        </div>
        {/* Relative time is computed on the server and again in the browser; a
            minute's drift between the two is expected, not a real mismatch. */}
        <div className="t-caption" style={{ color: 'var(--colors-text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} suppressHydrationWarning>
         {item.detail} · {formatRelativeTime(item.watched_at)}
        </div>
       </div>
      </button>
     ))}
    </div>
   )}

   {selected && (
    <MediaModal isOpen={true} id={selected.id} type={selected.type} onClose={() => setSelected(null)} />
   )}
  </section>
 );
}
