/**
 * A row of tags, chips, tabs or buttons that always stays on one line with
 * every item visible: no wrapping, no scrolling, no "+N" overflow.
 *
 * When the items don't fit at their normal size, the row steps them down
 * (tighter padding, then slightly smaller text, then icon mode: items that
 * carry a .fit-icon show only the icon unless selected/active; see .fit-row
 * in components.css) only as far as the current width needs, and goes back
 * up when there's room again. Re-measured whenever the row or its items resize.
 *
 * Only the items themselves are measured: a menu that opens from an item
 * (position: absolute, e.g. the status menu) floats over the page and must not
 * count, or opening it would shrink the whole row under the pointer.
 *
 *   <FitRow>{genres.map(g => <span key={g} className="pricing-tab">{g}</span>)}</FitRow>
 */
'use client';

import React, { useEffect, useLayoutEffect, useRef } from 'react';

const MAX_DENSITY = 4;

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

interface FitRowProps {
 children: React.ReactNode;
 gap?: number;
 className?: string;
 style?: React.CSSProperties;
 /** Push the items to the end of the row (e.g. dropdowns on the right). */
 justify?: 'start' | 'end';
}

export default function FitRow({ children, gap = 6, className = '', style, justify = 'start' }: FitRowProps) {
 const outerRef = useRef<HTMLDivElement>(null);
 const innerRef = useRef<HTMLDivElement>(null);

 useIsoLayoutEffect(() => {
  const outer = outerRef.current, inner = innerRef.current;
  if (!outer || !inner) return;
  let frame = 0;
  // Width of the items alone. The inner row is width: max-content, so its own
  // box ignores absolutely positioned popovers; scrollWidth would include them.
  // offsetWidth (not getBoundingClientRect) so the modal's open animation,
  // a scale transform, doesn't skew the measurement.
  const itemsWidth = () => inner.offsetWidth;
  // Density lives on the DOM node, not in React state, so fitting never re-renders the items
  const fit = () => {
   const available = outer.clientWidth;
   if (available === 0) return;
   inner.style.zoom = '';
   let d = 0;
   for (; d <= MAX_DENSITY; d++) {
    inner.dataset.density = String(d);
    if (itemsWidth() <= available + 0.5) break;
   }
   // Narrower than even the tightest step (very small phones): scale the row
   // down just enough to fit rather than hide or wrap anything.
   if (d > MAX_DENSITY) {
    inner.dataset.density = String(MAX_DENSITY);
    inner.style.zoom = String(Math.max(0.6, available / itemsWidth()));
   }
  };
  const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(fit); };
  fit();
  const ro = new ResizeObserver(schedule);
  ro.observe(outer);
  // Items change size when their text changes (e.g. a dropdown's selected value)
  const mo = new MutationObserver(schedule);
  mo.observe(inner, { childList: true, subtree: true, characterData: true });
  document.fonts?.ready.then(schedule).catch(() => {});
  return () => { cancelAnimationFrame(frame); ro.disconnect(); mo.disconnect(); };
 }, []);

 return (
  <div ref={outerRef} className={className} style={{ minWidth: 0, display: 'flex', justifyContent: justify === 'end' ? 'flex-end' : 'flex-start', ...style }}>
   <div ref={innerRef} className="fit-row" data-density="0" style={{ display: 'flex', alignItems: 'center', gap, flexWrap: 'nowrap', width: 'max-content', whiteSpace: 'nowrap' }}>
    {children}
   </div>
  </div>
 );
}
