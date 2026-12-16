'use client';

/**
 * Dashboard poster panel with two tabs: Watching (a drifting carousel, see
 * WatchingCarousel) and Recently watched (a two-row reel, see RecentReel).
 * Watching opens first when there's anything in it. The API's `upcoming` list
 * is no longer shown.
 * The page fetches both on the server and passes them in; this component
 * only switches between them and opens the usual media modal on click.
 *
 * Does not fetch on its own. When anything changes elsewhere (the global
 * `library-updated` event), it asks Next to re-render the page so every tab
 * picks up the change. Which shows count as "watching" is decided
 * by shows_service.get_dashboard_shows, not here.
 */
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useModalTarget } from '@/hooks/useModalTarget';
import { MediaModal } from '@/components/media/MediaModal';
import WatchingCarousel from './WatchingCarousel';
import RecentReel from './RecentReel';
import type { MediaType } from '@/types/media';

export interface RecentItem {
 type: MediaType;
 id: number;
 title: string;
 poster_path: string | null;
 watched_at: string;
 detail: string; // last episode watched ("S2 E3") or "Movie"
}

export interface ShelfShow {
 id: number;
 title: string;
 poster_path: string | null;
 watched_episode_count?: number | null;
 total_episode_count?: number | null;
}

export interface DashboardShows {
 currently_watching: ShelfShow[];
 upcoming: ShelfShow[];
}

type TabKey = 'recent' | 'watching';

const TABS: { key: TabKey; label: string; empty: string }[] = [
 { key: 'watching', label: 'Watching', empty: 'no shows in progress. start one and it shows up here.' },
 { key: 'recent', label: 'Recently watched', empty: 'nothing yet. mark an episode or movie as watched and it shows up here.' },
];

export default function WatchShelf({ recent, shows }: { recent: RecentItem[]; shows: DashboardShows }) {
 const router = useRouter();
 const modal = useModalTarget<{ id: number; type: MediaType }>();
 const [tab, setTab] = useState<TabKey>(shows.currently_watching.length > 0 ? 'watching' : 'recent');

 useEffect(() => {
  const handleUpdate = () => router.refresh();
  window.addEventListener('library-updated', handleUpdate);
  return () => window.removeEventListener('library-updated', handleUpdate);
 }, [router]);

 const counts: Record<TabKey, number> = {
  recent: recent.length,
  watching: shows.currently_watching.length,
 };
 const current = TABS.find(t => t.key === tab)!;

 return (
  <section className="recent-section" aria-label="Your shows and movies">
   <div className="filter-bar shelf-tabs" role="tablist" aria-label="Dashboard lists">
    {TABS.map(t => (
     <button
      key={t.key}
      id={`shelf-tab-${t.key}`}
      type="button"
      role="tab"
      aria-selected={tab === t.key}
      aria-controls="shelf-panel"
      className={`pricing-tab ${tab === t.key ? 'pricing-tab-selected' : ''}`}
      onClick={() => setTab(t.key)}
     >
      {t.label}
      {t.key !== 'recent' && <span className="shelf-count">{counts[t.key]}</span>}
     </button>
    ))}
   </div>

   <div id="shelf-panel" role="tabpanel" aria-labelledby={`shelf-tab-${tab}`} className="shelf-panel">
    {counts[tab] === 0 ? (
     <p className="t-body muted shelf-empty">{current.empty}</p>
    ) : tab === 'watching' ? (
     <WatchingCarousel shows={shows.currently_watching} onOpen={id => modal.show({ id, type: 'show' })} />
    ) : (
     <RecentReel items={recent} onOpen={item => modal.show({ id: item.id, type: item.type })} />
    )}
   </div>

   {modal.target && (
    <MediaModal isOpen={modal.isOpen} id={modal.target.id} type={modal.target.type} onClose={modal.close} />
   )}
  </section>
 );
}
