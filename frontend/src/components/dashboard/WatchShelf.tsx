'use client';

/**
 * Dashboard poster panel: the Recently watched reel (see RecentReel), with no
 * tabs. The page fetches GET /api/dashboard/recent on the server and passes
 * it in; this component opens the usual media modal on click.
 *
 * Does not fetch on its own. When anything changes elsewhere (the global
 * `library-updated` event), it asks Next to re-render the page so the reel
 * picks up the change.
 */
import React, { useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useModalTarget } from '@/hooks/useModalTarget';
import { MediaModal } from '@/components/media/MediaModal';
import RecentReel from './RecentReel';
import type { MediaType, TitleRef } from '@/types/media';

export interface RecentItem {
 type: MediaType;
 id: number;
 title: string;
 poster_path: string | null;
 watched_at: string;
 detail: string; // last episode watched ("S2 E3") or "Movie"
}

export default function WatchShelf({ recent }: { recent: RecentItem[] }) {
 const router = useRouter();
 const modal = useModalTarget<{ id: number; type: MediaType }>();
 // The details view's arrows step through the reel, newest first
 const sequence = useMemo<TitleRef[]>(() => recent.map(r => ({ id: r.id, type: r.type, title: r.title })), [recent]);

 useEffect(() => {
  const handleUpdate = () => router.refresh();
  window.addEventListener('library-updated', handleUpdate);
  return () => window.removeEventListener('library-updated', handleUpdate);
 }, [router]);

 return (
  <section className="recent-section" aria-label="Recently watched">
   <div className="shelf-panel">
    {recent.length === 0 ? (
     <p className="t-body muted shelf-empty">nothing yet. mark an episode or movie as watched and it shows up here.</p>
    ) : (
     <RecentReel items={recent} onOpen={item => modal.show({ id: item.id, type: item.type })} />
    )}
   </div>

   {modal.target && (
    <MediaModal isOpen={modal.isOpen} id={modal.target.id} type={modal.target.type} onClose={modal.close} sequence={sequence} onNavigate={modal.show} />
   )}
  </section>
 );
}
