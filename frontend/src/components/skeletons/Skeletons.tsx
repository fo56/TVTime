/**
 * Loading placeholders shaped like the content they stand in for, so the page
 * doesn't jump when data arrives. Styling lives in components.css (.skeleton).
 */
import React from 'react';

export function SkeletonBlock({ style, className = '' }: { style?: React.CSSProperties; className?: string }) {
 return <span className={`skeleton ${className}`} style={style} aria-hidden="true" />;
}

/** One poster card: poster, a meta line and a title line. */
export function PosterCardSkeleton() {
 return (
  <div aria-hidden="true">
   <SkeletonBlock style={{ aspectRatio: '2 / 3', width: '100%', borderRadius: 'var(--rounded-md)' }} />
   <div style={{ padding: 'var(--spacing-sm) 2px 0', display: 'flex', flexDirection: 'column', gap: 6 }}>
    <SkeletonBlock className="skeleton-text" style={{ width: '45%' }} />
    <SkeletonBlock className="skeleton-text" style={{ width: '80%' }} />
   </div>
  </div>
 );
}

/** A poster grid; uses the same grid as the real one so columns line up. */
export function PosterGridSkeleton({ count = 18, className = 'media-grid', style }: { count?: number; className?: string; style?: React.CSSProperties }) {
 return (
  <div className={className} style={style} role="status" aria-label="Loading">
   {Array.from({ length: count }, (_, i) => <PosterCardSkeleton key={i} />)}
  </div>
 );
}

/** Media detail modal body: poster on the left, text lines on the right. */
export function ModalSkeleton() {
 return (
  <div role="status" aria-label="Loading details" style={{ display: 'flex', gap: 'var(--spacing-xl)', padding: 'var(--spacing-xl)', width: '100%', flexWrap: 'wrap' }}>
   <SkeletonBlock style={{ width: 200, aspectRatio: '2 / 3', borderRadius: 'var(--rounded-md)', flexShrink: 0 }} />
   <div style={{ flex: 1, minWidth: 220, display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 8 }}>
    <SkeletonBlock style={{ height: 28, width: '60%' }} />
    <div style={{ display: 'flex', gap: 8 }}>
     {[64, 80, 56].map((w, i) => <SkeletonBlock key={i} style={{ height: 24, width: w, borderRadius: 'var(--rounded-pill)' }} />)}
    </div>
    <SkeletonBlock className="skeleton-text" style={{ width: '95%', marginTop: 12 }} />
    <SkeletonBlock className="skeleton-text" style={{ width: '90%' }} />
    <SkeletonBlock className="skeleton-text" style={{ width: '70%' }} />
   </div>
  </div>
 );
}
