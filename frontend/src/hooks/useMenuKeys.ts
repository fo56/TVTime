/**
 * Keyboard support for a popover menu, so custom dropdowns work like native
 * ones: on open, focus moves to the selected (or first) item; ArrowUp/Down,
 * Home and End move between items; Escape closes and returns focus to the
 * button that opened it; Tab closes.
 *
 * Items are the menu's `.menu-item` elements.
 */
'use client';

import { RefObject, useEffect } from 'react';

const ITEM = '.menu-item:not(:disabled):not([aria-disabled="true"])';

export function useMenuKeys(
 open: boolean,
 menuRef: RefObject<HTMLElement | null>,
 triggerRef: RefObject<HTMLElement | null>,
 close: () => void,
) {
 useEffect(() => {
  if (!open) return;
  const menu = menuRef.current;
  if (!menu) return;

  const items = () => Array.from(menu.querySelectorAll<HTMLElement>(ITEM));
  // Only move focus into the menu when it was opened from the keyboard or the
  // trigger has focus; this keeps mouse users' focus where it was.
  if (document.activeElement === triggerRef.current) {
   const all = items();
   const start = all.find(el => el.getAttribute('aria-selected') === 'true' || el.getAttribute('aria-checked') === 'true') ?? all[0];
   start?.focus({ preventScroll: true });
  }

  const onKey = (e: KeyboardEvent) => {
   const all = items();
   const i = all.indexOf(document.activeElement as HTMLElement);
   let next: HTMLElement | undefined;
   switch (e.key) {
    case 'ArrowDown': next = all[(i + 1) % all.length]; break;
    case 'ArrowUp': next = all[(i - 1 + all.length) % all.length]; break;
    case 'Home': next = all[0]; break;
    case 'End': next = all[all.length - 1]; break;
    case 'Escape':
     e.preventDefault();
     close();
     triggerRef.current?.focus();
     return;
    case 'Tab':
     close();
     return;
    default:
     return;
   }
   e.preventDefault();
   next?.focus();
  };

  // Listen on the document while open: focus may still be on the trigger
  document.addEventListener('keydown', onKey);
  return () => document.removeEventListener('keydown', onKey);
 }, [open, menuRef, triggerRef, close]);
}
