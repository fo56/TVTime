'use client';

/**
 * Dashboard poster panel with three tabs: Watching (a drifting carousel, see
 * WatchingCarousel), Recently watched (GET /api/dashboard/recent) and
 * Upcoming (GET /api/shows/dashboard). Watching opens first when there's
 * anything in it, so the dashboard greets you with what you're in the middle of.
 * The page fetches all three on the server and passes them in; this component
 * only switches between them and opens the usual media modal on click.
 *
 * Does not fetch on its own. When anything changes elsewhere (the global
 * `library-updated` event), it asks Next to re-render the page so every tab
 * picks up the change. Which shows count as "watching" or "upcoming" is decided
 * by shows_service.get_dashboard_shows, not here.
 */
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useModalTarget } from '@/hooks/useModalTarget';
import { MediaModal } from '@/components/media/MediaModal';
import { PosterTile } from '@/components/media/PosterTile';
import WatchingCarousel from './WatchingCarousel';
import { formatRelativeTime } from '@/utils/formatRelativeTime';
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

type TabKey = 'recent' | 'watching' | 'upcoming';

const TABS: { key: TabKey; label: string; empty: string }[] = [
 { key: 'watching', label: 'Watching', empty: 'no shows in progress. start one and it shows up here.' },
 { key: 'recent', label: 'Recently watched', empty: 'nothing yet. mark an episode or movie as watched and it shows up here.' },
 { key: 'upcoming', label: 'Upcoming', empty: 'nothing to wait for. shows you are caught up on with new episodes coming show up here.' },
];

function progressCaption(show: ShelfShow): string {
 const watched = show.watched_episode_count ?? 0;
 const total = show.total_episode_count ?? 0;
 return total > 0 ? `${watched} / ${total} episodes` : 'Show';
}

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
  upcoming: shows.upcoming.length,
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
     <div className="recent-scroll">
      <div className="shelf-grid">
       {tab === 'recent'
        ? recent.map(item => (
         <PosterTile
          key={`${item.type}-${item.id}`}
          title={item.title}
          poster_path={item.poster_path}
          onClick={() => modal.show({ id: item.id, type: item.type })}
          // Relative time is computed on the server and again in the browser; a
          // minute's drift between the two is expected, not a real mismatch.
          captionSuppressHydrationWarning
          caption={<>{item.detail} · {formatRelativeTime(item.watched_at)}</>}
         />
        ))
        : shows.upcoming.map(show => (
         <PosterTile
          key={show.id}
          title={show.title}
          poster_path={show.poster_path}
          onClick={() => modal.show({ id: show.id, type: 'show' })}
          caption={progressCaption(show)}
         />
        ))}
      </div>
     </div>
    )}
   </div>

   {modal.target && (
    <MediaModal isOpen={modal.isOpen} id={modal.target.id} type={modal.target.type} onClose={modal.close} />
   )}
  </section>
 );
}
