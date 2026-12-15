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
import FitRow from '@/components/ui/FitRow';
import { useMovies, FilterStatus, SortOption } from '@/hooks/useMovies';
import { Heart, Repeat, LayoutGrid, PlayCircle, CheckCircle2, Circle, MinusCircle, Tag, Languages, Globe, ArrowUpDown } from 'lucide-react';

const FILTER_ICONS: Record<string, React.ReactNode> = {
    'All': <LayoutGrid size={14} className="fit-icon" />,
    'Watched': <CheckCircle2 size={14} className="fit-icon" />,
    'Not Watched': <Circle size={14} className="fit-icon" />,
};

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

                    <div className="filter-bar filter-bar-split">
                        <FitRow className="filter-group">
                            {['All', 'Watched', 'Not Watched', 'Favorites', 'Rewatched'].map(f => (
                                <button
                                    key={f}
                                    className={`pricing-tab ${filter === f ? 'pricing-tab-selected' : ''}`}
                                    onClick={() => setFilter(f as FilterStatus)}
                                    title={f}
                                    aria-pressed={filter === f}
                                >
                                    {f === 'Favorites' ? <Heart size={14} fill={filter === f ? 'currentColor' : 'none'} /> : f === 'Rewatched' ? <Repeat size={14} /> : (
                                        // On narrow screens the row switches to icons, keeping the selected tab's label
                                        <>{FILTER_ICONS[f]}<span className="fit-label">{f}</span></>
                                    )}
                                </button>
                            ))}
                        </FitRow>

                        <FitRow className="filter-group filter-group-end" justify="end">
                            <Dropdown
                                value={genreFilter}
                                options={allGenres}
                                icon={<Tag size={14} />}
                                label="Genre"
                                onChange={setGenreFilter}
                            />

                            <Dropdown
                                value={languageFilter}
                                options={allLanguages}
                                icon={<Languages size={14} />}
                                label="Language"
                                onChange={setLanguageFilter}
                            />

                            <Dropdown
                                value={countryFilter}
                                options={allCountries}
                                icon={<Globe size={14} />}
                                label="Country"
                                onChange={setCountryFilter}
                            />

                            <Dropdown
                                value={sort}
                                options={['Recent Activity', 'A-Z', 'Year (Newest)', 'Year (Oldest)']}
                                onChange={(val) => setSort(val as SortOption)}
                                prefix="Sort"
                                icon={<ArrowUpDown size={14} />}
                                label="Sort"
                            />
                        </FitRow>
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
