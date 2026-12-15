/**
 * Thin progress bar at the top of the window while the next page loads.
 *
 * The App Router has no navigation events, so this starts on a click on any
 * internal link (or back/forward) and finishes when the pathname changes.
 * Fast navigations never show it: it only appears after a short delay.
 */
'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

const SHOW_AFTER_MS = 120;

export default function RouteProgress() {
 const pathname = usePathname();
 const searchParams = useSearchParams();
 const [progress, setProgress] = useState(0); // 0 = hidden, 0..1 = loading, 1 = finishing
 const [visible, setVisible] = useState(false);
 const timers = useRef<number[]>([]);
 const active = useRef(false);

 const clearTimers = () => {
  timers.current.forEach(id => window.clearTimeout(id));
  timers.current = [];
 };

 useEffect(() => {
  const start = () => {
   if (active.current) return;
   active.current = true;
   clearTimers();
   timers.current.push(window.setTimeout(() => {
    setVisible(true);
    setProgress(0.25);
    // Creep towards the end without reaching it until the page arrives
    const creep = (p: number) => {
     timers.current.push(window.setTimeout(() => {
      const next = p + (0.9 - p) * 0.2;
      setProgress(next);
      creep(next);
     }, 400));
    };
    creep(0.25);
   }, SHOW_AFTER_MS));
  };

  const onClick = (e: MouseEvent) => {
   if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
   const anchor = (e.target as Element | null)?.closest?.('a');
   if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return;
   const url = new URL(anchor.href, window.location.href);
   if (url.origin !== window.location.origin) return;
   if (url.pathname === window.location.pathname && url.search === window.location.search) return;
   start();
  };

  document.addEventListener('click', onClick, true);
  window.addEventListener('popstate', start);
  return () => {
   document.removeEventListener('click', onClick, true);
   window.removeEventListener('popstate', start);
  };
 }, []);

 // The new page rendered: finish the bar and fade it out
 useEffect(() => {
  if (!active.current) return;
  active.current = false;
  clearTimers();
  setProgress(1);
  timers.current.push(window.setTimeout(() => setVisible(false), 250));
  timers.current.push(window.setTimeout(() => setProgress(0), 600));
 }, [pathname, searchParams]);

 useEffect(() => clearTimers, []);

 return (
  <div
   className="route-progress"
   aria-hidden="true"
   style={{
    transform: `scaleX(${progress})`,
    opacity: visible ? 1 : 0,
    transition: progress === 0 ? 'none' : undefined,
   }}
  />
 );
}
