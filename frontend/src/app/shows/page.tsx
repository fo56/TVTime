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
import FitRow from '@/components/ui/FitRow';
import { useShows, FilterStatus, SortOption } from '@/hooks/useShows';
import { Heart, Repeat, LayoutGrid, PlayCircle, CheckCircle2, Circle, MinusCircle, Tag, Languages, Globe, ArrowUpDown } from 'lucide-react';

const FILTER_ICONS: Record<string, React.ReactNode> = {
    'All': <LayoutGrid size={14} className="fit-icon" />,
    'Watching': <PlayCircle size={14} className="fit-icon" />,
    'Up to Date': <CheckCircle2 size={14} className="fit-icon" />,
    "Haven't Started": <Circle size={14} className="fit-icon" />,
    'Stopped': <MinusCircle size={14} className="fit-icon" />,
};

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

                    <div className="filter-bar filter-bar-split">
                        <FitRow className="filter-group">
                            {['All', 'Watching', 'Up to Date', 'Haven\'t Started', 'Stopped', 'Favorites', 'Rewatched'].map(f => (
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
