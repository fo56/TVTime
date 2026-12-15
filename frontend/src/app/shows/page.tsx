/**
 * Main grid view for the TV Shows library.
 * Composes the filter bar, the dense poster grid, and the modal for viewing details.
 * Delegates the heavy lifting of state management to the useShows hook.
 */
"use client";

import React, { useEffect, useState, useMemo } from 'react';
import { MediaCard } from '@/components/media/MediaCard';
import { MediaModal } from '@/components/media/MediaModal';
import { PosterGridSkeleton } from '@/components/skeletons/Skeletons';
import Dropdown from '@/components/ui/Dropdown';
import { useShows, FilterStatus, SortOption } from '@/hooks/useShows';
import { Heart, Repeat } from 'lucide-react';

export default function ShowsPage() {
    const {
        loading, filteredShows,
        filter, setFilter,
        sort, setSort,
        genreFilter, setGenreFilter, allGenres,
        languageFilter, setLanguageFilter, allLanguages,
        countryFilter, setCountryFilter, allCountries
    } = useShows();

    const [selectedId, setSelectedId] = useState<number | null>(null);

    const [visibleCount, setVisibleCount] = useState(50);
    const observerTarget = React.useRef<HTMLDivElement>(null);

    useEffect(() => {
        setVisibleCount(50);
    }, [filter, sort, genreFilter, languageFilter, countryFilter]);

    useEffect(() => {
        const observer = new IntersectionObserver(
            entries => {
                if (entries[0].isIntersecting) {
                    setVisibleCount(prev => prev + 50);
                }
            },
            { rootMargin: '200px' }
        );
        if (observerTarget.current) observer.observe(observerTarget.current);
        return () => observer.disconnect();
    }, [loading]);

    return (
        <main>
            <section className="container section-gap" style={{ marginTop: 'var(--spacing-lg)' }}>
                <div style={{ minHeight: '80vh' }}>
                    <h1 className="t-display-xl" style={{ marginBottom: 'var(--spacing-xl)' }}>Shows.</h1>

                    <div className="filter-bar" style={{ gap: 'var(--spacing-md)' }}>
                        <div className="tab-scroll" style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            {['All', 'Watching', 'Up to Date', 'Haven\'t Started', 'Stopped', 'Favorites', 'Rewatched'].map(f => (
                                <button
                                    key={f}
                                    className={`pricing-tab ${filter === f ? 'pricing-tab-selected' : ''}`}
                                    onClick={() => setFilter(f as FilterStatus)}
                                    title={f}
                                    aria-pressed={filter === f}
                                    style={(f === 'Favorites' || f === 'Rewatched') ? { padding: '0 10px' } : undefined}
                                >
                                    {f === 'Favorites' ? <Heart size={14} fill={filter === f ? 'currentColor' : 'none'} /> : f === 'Rewatched' ? <Repeat size={14} /> : f}
                                </button>
                            ))}
                        </div>

                        <div style={{ flex: 1 }}></div>

                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            <Dropdown
                                value={genreFilter}
                                options={allGenres}
                                onChange={setGenreFilter}
                            />

                            <Dropdown
                                value={languageFilter}
                                options={allLanguages}
                                onChange={setLanguageFilter}
                            />

                            <Dropdown
                                value={countryFilter}
                                options={allCountries}
                                onChange={setCountryFilter}
                            />

                            <Dropdown
                                value={sort}
                                options={['Recent Activity', 'A-Z', 'Year (Newest)', 'Year (Oldest)']}
                                onChange={(val) => setSort(val as SortOption)}
                                prefix="Sort"
                            />
                        </div>
                    </div>

                    {loading ? (
                        <>
                            <span className="skeleton skeleton-text" style={{ width: 120, marginBottom: 'var(--spacing-lg)', height: 12 }} aria-hidden="true" />
                            <PosterGridSkeleton count={24} />
                        </>
                    ) : (
                        <>
                            <p className="t-eyebrow" style={{ marginBottom: 'var(--spacing-lg)', color: 'var(--colors-text-muted)' }}>Showing {filteredShows.length} titles</p>

                            {/* Denser grid using responsive media-grid class */}
                            <div className="media-grid rise-in">
                                {filteredShows.slice(0, visibleCount).map(show => (
                                    <MediaCard
                                        key={show.id}
                                        title={show.title}
                                        poster_path={show.poster_path}
                                        genres={show.genres}
                                        is_favorite={show.is_favorite}
                                        status={show.status}
                                        watched_count={show.watched_count}
                                        type="show"
                                        onClick={() => setSelectedId(show.id)}
                                    />
                                ))}
                            </div>

                            <div ref={observerTarget} style={{ height: '50px', width: '100%', marginTop: '20px', display: visibleCount < filteredShows.length ? 'block' : 'none' }}></div>
                        </>
                    )}
                </div>
            </section>

            <MediaModal
                isOpen={selectedId !== null}
                onClose={() => setSelectedId(null)}
                type="show"
                id={selectedId}
            />
        </main>
    );
}
