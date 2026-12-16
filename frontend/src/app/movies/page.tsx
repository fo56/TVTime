/**
 * Movies page. The page itself lives in components/library/LibraryPage.tsx,
 * shared with the other library page; this file only picks the kind.
 * Suspense is needed because the page reads its filters from the URL.
 */
import { Suspense } from 'react';
import type { Metadata } from 'next';
import LibraryPage from '@/components/library/LibraryPage';
import { PosterGridSkeleton } from '@/components/skeletons/Skeletons';

export const metadata: Metadata = { title: 'Movies' };

export default function MoviesPage() {
 return (
  <Suspense fallback={<main><section className="container section-gap page-top"><PosterGridSkeleton count={24} /></section></main>}>
   <LibraryPage kind="movie" />
  </Suspense>
 );
}
