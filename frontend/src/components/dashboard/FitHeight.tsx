'use client';

/**
 * Keeps its children inside its own height without a scrollbar: when the
 * content is taller than the box (a short laptop screen), it scales the
 * content down just enough to fit, never below MIN_SCALE. Used for the
 * dashboard stats column, which must not scroll.
 */
import React, { useLayoutEffect, useRef } from 'react';

const MIN_SCALE = 0.8;

export default function FitHeight({ children, className, style }: {
 children: React.ReactNode;
 className?: string;
 style?: React.CSSProperties;
}) {
 const outerRef = useRef<HTMLDivElement>(null);
 const innerRef = useRef<HTMLDivElement>(null);

 useLayoutEffect(() => {
  const outer = outerRef.current;
  const inner = innerRef.current;
  if (!outer || !inner) return;

  const fit = () => {
   inner.style.zoom = '';
   const available = outer.clientHeight;
   const needed = inner.scrollHeight;
   // Only when the outer box has a fixed height (wide screens); on phones it
   // grows with its content and nothing is scaled.
   if (getComputedStyle(outer).overflowY !== 'hidden' || needed <= available) return;
   inner.style.zoom = String(Math.max(MIN_SCALE, Math.floor((available / needed) * 1000) / 1000));
  };

  fit();
  const ro = new ResizeObserver(fit);
  ro.observe(outer);
  document.fonts?.ready.then(fit);
  window.addEventListener('resize', fit);
  return () => {
   ro.disconnect();
   window.removeEventListener('resize', fit);
  };
 }, []);

 return (
  <div ref={outerRef} className={className} style={style}>
   <div ref={innerRef} style={{ display: 'flex', flexDirection: 'column', gap: 'inherit' }}>
    {children}
   </div>
  </div>
 );
}
