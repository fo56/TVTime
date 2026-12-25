/**
 * The one modal shell every dialog in the app uses (details, list, search
 * preview, create list, confirms). It handles what a real dialog needs:
 *
 * - Rendered in a portal on <body>, so a dialog opened from inside another
 *   one stacks on top of it (later in the DOM, same z-index).
 * - A stack of open dialogs: only the top one reacts to Escape, so one press
 *   closes one layer (a confirm, not the show behind it).
 * - Focus moves into the dialog on open, Tab and Shift+Tab stay inside it,
 *   and focus goes back to whatever opened it on close.
 * - Background scroll is locked while any dialog is open, counted, so closing
 *   a stacked dialog doesn't unlock the page under the one still open.
 * - Exit animation through usePresence (`data-closing`, see components.css).
 *
 * It doesn't decide layout: pass `className` / `style` for the card.
 * `outside` renders beside the card, on the scrim (the details view's back /
 * forward arrows); Tab cycles through it too, and a click on it doesn't close.
 * Content that wants to handle Escape itself (an unsaved review, an open menu)
 * calls `e.preventDefault()` in its own keydown handler; the dialog then
 * leaves that press alone.
 */
'use client';

import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { usePresence } from '@/hooks/usePresence';

// Open dialogs, oldest first. Module-level: there is one stack per page.
const openStack: symbol[] = [];
let scrollLocks = 0;

const FOCUSABLE = [
 'a[href]', 'button:not([disabled])', 'textarea:not([disabled])', 'input:not([disabled]):not([type="hidden"])',
 'select:not([disabled])', '[tabindex]:not([tabindex="-1"])',
].join(',');

function lockScroll() {
 if (scrollLocks++ === 0) document.body.style.overflow = 'hidden';
}

function unlockScroll() {
 scrollLocks = Math.max(0, scrollLocks - 1);
 if (scrollLocks === 0) document.body.style.overflow = '';
}

function focusables(root: HTMLElement): HTMLElement[] {
 return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(el => el.offsetParent !== null || el === document.activeElement);
}

export interface DialogProps {
 isOpen: boolean;
 onClose: () => void;
 /** id of the element that names the dialog (its title). */
 labelledBy?: string;
 /** Accessible name when there is no visible title. */
 label?: string;
 /** 'alertdialog' for confirms that need an answer. */
 role?: 'dialog' | 'alertdialog';
 /** Element to focus on open. Default: the first [data-autofocus], else the first focusable, else the card. */
 initialFocus?: React.RefObject<HTMLElement | null>;
 /** Extra class on the card (it always has `modal-card`). */
 className?: string;
 style?: React.CSSProperties;
 /** Extra class on the scrim, e.g. `overlay-scrim-strong` for dialogs on top of dialogs. */
 scrimClassName?: string;
 /** Controls drawn on the scrim, outside the card (e.g. back / forward arrows). */
 outside?: React.ReactNode;
 children: React.ReactNode;
}

export function Dialog({ isOpen, onClose, labelledBy, label, role = 'dialog', initialFocus, className = '', style, scrimClassName = '', outside, children }: DialogProps) {
 const presence = usePresence(isOpen);
 const cardRef = useRef<HTMLDivElement>(null);
 // Tab stays inside the scrim: the card plus anything drawn `outside` it
 const scrimRef = useRef<HTMLDivElement>(null);
 // Latest onClose without re-running the open effect when the parent re-renders
 const onCloseRef = useRef(onClose);
 useEffect(() => { onCloseRef.current = onClose; }, [onClose]);

 useEffect(() => {
  if (!isOpen) return;
  const id = Symbol('dialog');
  openStack.push(id);
  lockScroll();
  const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;

  // Wait a frame so the portal content is in the DOM
  const raf = requestAnimationFrame(() => {
   const card = cardRef.current;
   if (!card || card.contains(document.activeElement)) return;
   const target = initialFocus?.current
    ?? card.querySelector<HTMLElement>('[data-autofocus]')
    ?? focusables(card)[0]
    ?? card;
   target.focus({ preventScroll: true });
  });

  const isTop = () => openStack[openStack.length - 1] === id;

  // On window, so handlers inside the dialog (React's, on the document) run
  // first and can claim Escape with preventDefault.
  const onKey = (e: KeyboardEvent) => {
   if (!isTop()) return;
   if (e.key === 'Escape') {
    if (e.defaultPrevented) return;
    e.preventDefault();
    onCloseRef.current();
    return;
   }
   if (e.key === 'Tab') {
    const card = cardRef.current;
    const root = scrimRef.current ?? card;
    if (!card || !root) return;
    const items = focusables(root);
    if (items.length === 0) { e.preventDefault(); card.focus(); return; }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || !root.contains(active))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (active === last || !root.contains(active))) { e.preventDefault(); first.focus(); }
   }
  };
  window.addEventListener('keydown', onKey);

  return () => {
   cancelAnimationFrame(raf);
   window.removeEventListener('keydown', onKey);
   const i = openStack.indexOf(id);
   if (i !== -1) openStack.splice(i, 1);
   unlockScroll();
   if (opener && opener.isConnected) opener.focus({ preventScroll: true });
  };
 }, [isOpen, initialFocus]);

 if (!presence.mounted || typeof document === 'undefined') return null;

 return createPortal(
  <div
   ref={scrimRef}
   className={`overlay-scrim ${scrimClassName}`}
   data-closing={presence.closing}
   // Only a press that starts and ends on the scrim closes: a text selection
   // dragged out of the card shouldn't
   onMouseDown={e => { (e.currentTarget as HTMLElement).dataset.pressed = e.target === e.currentTarget ? '1' : ''; }}
   onClick={e => {
    const pressed = (e.currentTarget as HTMLElement).dataset.pressed === '1';
    if (pressed && e.target === e.currentTarget) onClose();
   }}
  >
   <div
    ref={cardRef}
    role={role}
    aria-modal="true"
    aria-labelledby={labelledBy}
    aria-label={labelledBy ? undefined : label}
    tabIndex={-1}
    className={`modal-card ${className}`}
    style={style}
   >
    {children}
   </div>
   {outside}
  </div>,
  document.body,
 );
}
