'use client';

/**
 * A collectible-style card for the dashboard stats column: two faces, flipped
 * in 3D by a click anywhere on the card or by its flip button (the keyboard
 * and screen-reader way in). While it's waiting it gives a small wobble every
 * few seconds so it reads as something you can pick up; hovering, focusing or
 * flipping it stops the wobble, and reduced motion turns the wobble off and
 * the flip into an instant swap (globals.css).
 *
 * Purely presentational: the parent passes both faces already filled in.
 * The face that's turned away is `inert`, so it can't be focused or read.
 */
import React, { useState } from 'react';
import { RefreshCw } from 'lucide-react';

interface FlipCardProps {
 /** Card name, e.g. "Shows"; used in the flip button's label. */
 label: string;
 /** Small serial in the corner, e.g. "01", for the trading-card feel. */
 serial: string;
 /** Pastel accent token for the card's top edge, e.g. 'var(--accent-blue)'. */
 accent: string;
 front: React.ReactNode;
 back: React.ReactNode;
 /** What the other side shows, for the hint line: "time spent", "counts". */
 frontHint: string;
 backHint: string;
 /** Offsets this card's wobble so two cards don't move in step. */
 wobbleDelay?: string;
}

export default function FlipCard({ label, serial, accent, front, back, frontHint, backHint, wobbleDelay }: FlipCardProps) {
 const [flipped, setFlipped] = useState(false);
 const flip = () => setFlipped(f => !f);

 const face = (side: 'front' | 'back', content: React.ReactNode, hint: string) => {
  const showing = (side === 'back') === flipped;
  return (
   <div className={`flip-card-face flip-card-${side}`} inert={!showing} aria-hidden={!showing || undefined}>
    <div className="flip-card-top">
     <span className="t-eyebrow muted">{label}</span>
     <span className="t-eyebrow muted flip-card-serial">No. {serial}{side === 'back' ? 'B' : 'A'}</span>
    </div>
    <div className="flip-card-content">{content}</div>
    <div className="t-caption muted flip-card-hint" aria-hidden="true">
     <RefreshCw size={12} /> flip for {hint}
    </div>
   </div>
  );
 };

 return (
  <section
   className={`flip-card ${flipped ? 'is-flipped' : ''}`}
   style={{ '--flip-card-accent': accent, '--flip-card-wobble-delay': wobbleDelay } as React.CSSProperties}
   aria-label={`${label} card`}
   // Mouse and touch: the whole card flips. Keyboard users get the button below.
   onClick={flip}
  >
   <div className="flip-card-inner">
    {face('front', front, frontHint)}
    {face('back', back, backHint)}
   </div>
   <button
    type="button"
    className="flip-card-button"
    aria-pressed={flipped}
    aria-label={`Flip ${label} card to ${flipped ? backHint : frontHint}`}
    // The section's click already flips; don't flip twice
    onClick={e => { e.stopPropagation(); flip(); }}
   >
    <RefreshCw size={14} />
   </button>
  </section>
 );
}
