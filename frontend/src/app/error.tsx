'use client'; // error boundaries must be client components

/**
 * Root error boundary — the fallback UI when a page throws while rendering.
 *
 * Why it exists: the dashboard is a server component that fetches the api while
 * rendering. If the api is unreachable (still running migrations right after
 * launch, restarting, or stopped), the fetch throws, and without this file the
 * production build only shows Next's generic "This page couldn't load" with an
 * opaque minified React error (#441). This replaces that with a plain message
 * and a retry button.
 *
 * NOTE: in this Next version the recovery prop is `retry` (older versions called
 * it `reset`) — see node_modules/next/dist/docs/.../file-conventions/error.md.
 * Does NOT handle errors in the root layout itself (that would need global-error.tsx).
 */
import { useEffect } from 'react';

export default function Error({
 error,
 retry,
}: {
 error: Error & { digest?: string };
 retry: () => void;
}) {
 useEffect(() => {
  // Keep the real error in the browser console for debugging; the UI stays simple.
  console.error(error);
 }, [error]);

 return (
  <div style={{
   display: 'flex',
   flexDirection: 'column',
   alignItems: 'center',
   justifyContent: 'center',
   gap: 'var(--spacing-lg)',
   minHeight: 'calc(100dvh - var(--nav-height))',
   padding: 'var(--spacing-xxl)',
   textAlign: 'center',
  }}>
   <h2 style={{ fontSize: 'var(--typography-headline)', color: 'var(--colors-ink)' }}>
    couldn&apos;t reach the api
   </h2>
   <p style={{ fontSize: 'var(--typography-body)', color: 'var(--colors-text-muted)', maxWidth: '28rem' }}>
    it might still be starting up — give it a few seconds. if this keeps happening,
    check that the containers are running (<code style={{ fontFamily: 'var(--font-mono)' }}>docker compose ps</code>).
   </p>
   <button className="btn btn-primary" onClick={() => retry()}>
    try again
   </button>
  </div>
 );
}
