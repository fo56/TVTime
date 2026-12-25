/**
 * The Shows and Movies pages: status tabs, genre / language / country / sort
 * pickers, the badge legend and the poster grid (loaded 50 at
 * a time as you scroll). The open title lives in the URL (?open=123), so
 * Back closes it, on phones too. The details view's arrows step through the
 * grid as filtered and sorted (replacing ?open, so Back still closes).
 * Data and filter rules come from useLibrary; this file is layout only.
 */
'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowUpDown, CheckCircle2, Circle, Globe, Heart, Languages, LayoutGrid, MinusCircle, PlayCircle, Repeat, Tag } from 'lucide-react';
import { MediaCard } from '@/components/media/MediaCard';
import { MediaModal } from '@/components/media/MediaModal';
import { BadgeLegend } from '@/components/media/StatusBadge';
import { PosterGridSkeleton } from '@/components/skeletons/Skeletons';
import Dropdown from '@/components/ui/Dropdown';
import FitRow from '@/components/ui/FitRow';
import { LibraryKind, useLibrary } from '@/hooks/useLibrary';
import { Show, TitleRef } from '@/types/media';
import { SORT_OPTIONS } from '@/utils/labels';

const PAGE_SIZE = 50;

const TAB_ICONS: Record<string, React.ReactNode> = {
 All: <LayoutGrid size={14} className="fit-icon" />,
 Watching: <PlayCircle size={14} className="fit-icon" />,
 'Up to date': <CheckCircle2 size={14} className="fit-icon" />,
 'Not started': <Circle size={14} className="fit-icon" />,
 Stopped: <MinusCircle size={14} className="fit-icon" />,
 Watched: <CheckCircle2 size={14} className="fit-icon" />,
 Watchlist: <Circle size={14} className="fit-icon" />,
};

/** Opens a title by adding ?open=<id> as a new history entry, so Back closes it. */
function openInUrl(id: number) {
 const params = new URLSearchParams(window.location.search);
 params.set('open', String(id));
 window.history.pushState({ tvtimeModal: true }, '', `?${params.toString()}`);
}

/** Steps to another title in place: replaces ?open, so Back still closes the view. */
function switchInUrl(id: number) {
 const params = new URLSearchParams(window.location.search);
 params.set('open', String(id));
 // A fresh state object: Next leaves alone (doesn't sync useSearchParams for)
 // a state that carries its own keys. tvtimeModal is kept so close steps Back.
 const tvtimeModal = Boolean((window.history.state as { tvtimeModal?: boolean } | null)?.tvtimeModal);
 window.history.replaceState({ tvtimeModal }, '', `?${params.toString()}`);
}

/** Closes the title: steps Back if we opened it, otherwise just drops the param. */
function closeInUrl() {
 if ((window.history.state as { tvtimeModal?: boolean } | null)?.tvtimeModal) {
  window.history.back();
  return;
 }
 const params = new URLSearchParams(window.location.search);
 params.delete('open');
 const qs = params.toString();
 window.history.replaceState(null, '', qs ? `?${qs}` : window.location.pathname);
}

export default function LibraryPage({ kind }: { kind: LibraryKind }) {
 const lib = useLibrary(kind);
 const { filters, setFilter } = lib;
 const searchParams = useSearchParams();
 const openParam = Number(searchParams.get('open'));
 const openId = Number.isFinite(openParam) && openParam > 0 ? openParam : null;
 // Kept through the modal's exit animation after ?open is gone
 const [lastOpenId, setLastOpenId] = useState<number | null>(openId);
 if (openId !== null && openId !== lastOpenId) setLastOpenId(openId);

 // Grow 50 at a time; a new filter starts again at 50 (reset during render, no effect)
 const signature = JSON.stringify(filters);
 const [paging, setPaging] = useState({ signature, count: PAGE_SIZE });
 if (paging.signature !== signature) setPaging({ signature, count: PAGE_SIZE });
 const visible = paging.count;

 const sentinel = useRef<HTMLDivElement>(null);
 useEffect(() => {
  const el = sentinel.current;
  if (!el) return;
  const observer = new IntersectionObserver(entries => {
   if (entries[0].isIntersecting) setPaging(p => ({ ...p, count: p.count + PAGE_SIZE }));
  }, { rootMargin: '200px' });
  observer.observe(el);
  return () => observer.disconnect();
 }, [lib.loading]);

 // What the details view's arrows step through: the whole filtered grid, not just the loaded part
 const sequence = useMemo<TitleRef[]>(() => lib.filtered.map(item => ({ id: item.id, type: kind, title: item.title })), [lib.filtered, kind]);

 const noun = kind === 'show' ? 'shows' : 'movies';
 const count = lib.filtered.length;

 return (
  <main>
   <section className="container section-gap page-top">
    <div className="page-header">
     <h1 className="t-display-xl">{kind === 'show' ? 'Shows.' : 'Movies.'}</h1>
    </div>

    <div className="filter-bar filter-bar-split">
     <FitRow className="filter-group">
      {lib.statusTabs.map(f => (
       <button
        key={f}
        type="button"
        className={`pricing-tab ${filters.status === f ? 'pricing-tab-selected' : ''}`}
        onClick={() => setFilter('status', f)}
        title={f}
        aria-pressed={filters.status === f}
       >
        {f === 'Favorites' ? <><Heart size={14} fill={filters.status === f ? 'currentColor' : 'none'} aria-hidden="true" /><span className="fit-label">{f}</span></>
         : f === 'Rewatched' ? <><Repeat size={14} aria-hidden="true" /><span className="fit-label">{f}</span></>
         : <>{TAB_ICONS[f]}<span className="fit-label">{f}</span></>}
       </button>
      ))}
     </FitRow>

     <FitRow className="filter-group filter-group-end" justify="end">
      <Dropdown value={filters.genre} options={lib.allGenres} icon={<Tag size={14} />} label="Genre" onChange={v => setFilter('genre', v)} />
      <Dropdown value={filters.lang} options={lib.allLanguages} icon={<Languages size={14} />} label="Language" onChange={v => setFilter('lang', v)} />
      <Dropdown value={filters.country} options={lib.allCountries} icon={<Globe size={14} />} label="Country" onChange={v => setFilter('country', v)} />
      <Dropdown value={filters.sort} options={SORT_OPTIONS} onChange={v => setFilter('sort', v)} prefix="Sort" icon={<ArrowUpDown size={14} />} label="Sort" />
     </FitRow>
    </div>

    {lib.loading ? (
     <>
      <span className="skeleton skeleton-text library-count-skeleton" aria-hidden="true" />
      <PosterGridSkeleton count={24} />
     </>
    ) : lib.error ? (
     <div className="empty-state" role="alert">
      <div className="t-headline">Couldn&apos;t load your {noun}</div>
      <p>{lib.error}</p>
     </div>
    ) : lib.total === 0 ? (
     <div className="empty-state">
      <div className="t-headline">No {noun} yet</div>
      <p>Search above to add some, or import your TVTime data from settings.</p>
     </div>
    ) : count === 0 ? (
     <div className="empty-state">
      <div className="t-headline">No {noun} match</div>
      <p>Nothing matches these filters.</p>
      <button type="button" className="btn btn-outline" onClick={lib.clearFilters}>Clear filters</button>
     </div>
    ) : (
     <>
      <div className="library-meta">
       <p className="t-eyebrow muted" aria-live="polite">{count === 1 ? `1 ${kind}` : `${count} ${noun}`}{lib.isFiltered ? ` of ${lib.total}` : ''}</p>
       <BadgeLegend type={kind} />
      </div>
      <div className="media-grid rise-in">
       {lib.filtered.slice(0, visible).map(item => (
        <MediaCard
         key={item.id}
         title={item.title}
         poster_path={item.poster_path}
         genres={item.genres}
         year={item.year}
         is_favorite={item.is_favorite}
         status={kind === 'show' ? (item as Show).status : undefined}
         is_watched={kind === 'movie' ? 'is_watched' in item && item.is_watched : undefined}
         watched_count={item.watched_count}
         type={kind}
         has_review={item.has_review}
         onClick={() => openInUrl(item.id)}
        />
       ))}
      </div>
      {visible < count && <div ref={sentinel} className="grid-sentinel" aria-hidden="true" />}
     </>
    )}
   </section>

   {lastOpenId !== null && (
    <MediaModal isOpen={openId !== null} onClose={closeInUrl} type={kind} id={lastOpenId} sequence={sequence} onNavigate={t => switchInUrl(t.id)} />
   )}
  </main>
 );
}
