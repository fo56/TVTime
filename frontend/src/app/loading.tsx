/**
 * Shown while the dashboard's data is fetched on the server, so navigating
 * home shows the page's shape right away instead of nothing.
 */
import { PosterGridSkeleton, SkeletonBlock } from '@/components/skeletons/Skeletons';

function StatBlockSkeleton() {
 return (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
   <div style={{ display: 'flex', justifyContent: 'space-between' }}>
    <SkeletonBlock style={{ height: 20, width: 80 }} />
    <SkeletonBlock style={{ height: 20, width: 40 }} />
   </div>
   <SkeletonBlock style={{ height: 8, width: '100%', borderRadius: 'var(--rounded-pill)', marginTop: 8 }} />
   {[70, 60, 50, 65].map((w, i) => <SkeletonBlock key={i} className="skeleton-text" style={{ width: `${w}%` }} />)}
   <SkeletonBlock style={{ height: 18, width: '55%', marginTop: 12 }} />
   <SkeletonBlock style={{ height: 8, width: '100%', borderRadius: 'var(--rounded-pill)', marginTop: 8 }} />
  </div>
 );
}

export default function DashboardLoading() {
 return (
  <div className="dashboard-layout" role="status" aria-label="Loading dashboard">
   <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-xxl)' }}>
    <StatBlockSkeleton />
    <StatBlockSkeleton />
   </div>
   <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-xxl)', minWidth: 0 }}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-md)' }}>
     <SkeletonBlock style={{ height: 'var(--typography-hero)', width: 'min(520px, 90%)' }} />
     <SkeletonBlock className="skeleton-text" style={{ width: 'min(420px, 80%)', height: 14 }} />
     <div style={{ display: 'flex', gap: 'var(--spacing-sm)', marginTop: 'var(--spacing-md)' }}>
      <SkeletonBlock style={{ height: 36, width: 120, borderRadius: 'var(--rounded-pill)' }} />
      <SkeletonBlock style={{ height: 36, width: 120, borderRadius: 'var(--rounded-pill)' }} />
     </div>
    </div>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-lg)' }}>
     <SkeletonBlock style={{ height: 20, width: 160 }} />
     <PosterGridSkeleton
      count={12}
      className=""
      style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(clamp(96px, 26vw, 130px), 1fr))', gap: 'var(--spacing-lg) var(--spacing-md)' }}
     />
    </div>
   </div>
  </div>
 );
}
