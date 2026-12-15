/**
 * Main grid view for the Movies library.
 * Composes the filter bar, the dense poster grid, and the modal for viewing details.
 * Delegates the heavy lifting of state management to the useMovies hook.
 */
"use client";

import React, { useState, useEffect, useRef } from 'react';
import { MediaCard } from '@/components/media/MediaCard';
import { MediaModal } from '@/components/media/MediaModal';
import { PosterGridSkeleton } from '@/components/skeletons/Skeletons';
import Dropdown from '@/components/ui/Dropdown';
import { useMovies, FilterStatus, SortOption } from '@/hooks/useMovies';
import { Heart, Repeat } from 'lucide-react';

export default function MoviesPage() {
    const {
        loading, filteredMovies,
        filter, setFilter,
        sort, setSort,
        genreFilter, setGenreFilter, allGenres,
        languageFilter, setLanguageFilter, allLanguages,
        countryFilter, setCountryFilter, allCountries
    } = useMovies();

    const [selectedId, setSelectedId] = useState<number | null>(null);

    const [visibleCount, setVisibleCount] = useState(50);
    const observerTarget = useRef<HTMLDivElement>(null);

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
                    <h1 className="t-display-xl" style={{ marginBottom: 'var(--spacing-xl)' }}>Movies.</h1>

                    <div className="filter-bar" style={{ gap: 'var(--spacing-md)' }}>
                        <div className="tab-scroll" style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            {['All', 'Watched', 'Not Watched', 'Favorites', 'Rewatched'].map(f => (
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
                            <p className="t-eyebrow" style={{ marginBottom: 'var(--spacing-lg)', color: 'var(--colors-text-muted)' }}>Showing {filteredMovies.length} titles</p>

                            <div className="media-grid rise-in">
                                {filteredMovies.slice(0, visibleCount).map(movie => (
                                    <MediaCard
                                        key={movie.id}
                                        title={movie.title}
                                        poster_path={movie.poster_path}
                                        genres={movie.genres}
                                        year={movie.year}
                                        is_favorite={movie.is_favorite}
                                        is_watched={movie.is_watched}
                                        watched_count={movie.watched_count}
                                        type="movie"
                                        onClick={() => setSelectedId(movie.id)}
                                    />
                                ))}
                            </div>

                            <div ref={observerTarget} style={{ height: '50px', width: '100%', marginTop: '20px', display: visibleCount < filteredMovies.length ? 'block' : 'none' }}></div>
                        </>
                    )}
                </div>
            </section>

            <MediaModal
                isOpen={selectedId !== null}
                onClose={() => setSelectedId(null)}
                type="movie"
                id={selectedId}
            />
        </main>
    );
}
