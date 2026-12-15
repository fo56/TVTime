'use client';

/**
 * "Add to list" button with a popover of the user's lists, used in the
 * details view and the search preview in place of a native <select>.
 *
 * - `checked` lists show a tick and toggle on click (details view).
 * - Without `checked`, picking a list calls onPick and closes (search preview).
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ListPlus } from 'lucide-react';
import { usePresence } from '@/hooks/usePresence';
import { useMenuKeys } from '@/hooks/useMenuKeys';

interface AddToListMenuProps {
 lists: { id: number; name: string }[];
 onPick: (listId: number) => void;
 /** Ids of lists the item is already in; turns the menu into toggles */
 checked?: number[];
 disabled?: boolean;
 /** Trigger look: a small chip (details view) or a full button (preview) */
 variant?: 'chip' | 'button';
 align?: 'left' | 'right';
}

export default function AddToListMenu({ lists, onPick, checked, disabled, variant = 'chip', align = 'left' }: AddToListMenuProps) {
 const [isOpen, setIsOpen] = useState(false);
 const menu = usePresence(isOpen, 120);
 const wrapRef = useRef<HTMLDivElement>(null);
 const triggerRef = useRef<HTMLButtonElement>(null);
 const menuRef = useRef<HTMLDivElement>(null);
 const close = useCallback(() => setIsOpen(false), []);
 useMenuKeys(isOpen, menuRef, triggerRef, close);

 useEffect(() => {
  if (!isOpen) return;
  const onDown = (e: MouseEvent) => {
   if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setIsOpen(false);
  };
  document.addEventListener('mousedown', onDown);
  return () => document.removeEventListener('mousedown', onDown);
 }, [isOpen]);

 const isToggle = checked !== undefined;

 return (
  <div ref={wrapRef} style={{ position: 'relative' }}>
   <button
    ref={triggerRef}
    type="button"
    className={variant === 'chip' ? 'pricing-tab chip-action' : 'btn btn-secondary'}
    onClick={() => setIsOpen(o => !o)}
    disabled={disabled}
    aria-haspopup="menu"
    aria-expanded={isOpen}
    title="Add to list"
   >
    <ListPlus size={variant === 'chip' ? 14 : 16} />
    <span className="fit-label">Add to List</span>
    {variant === 'button' && (
     <ChevronDown size={14} style={{ opacity: 0.6, transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform var(--duration-base) var(--ease-out)' }} />
    )}
   </button>

   {menu.mounted && (
    <div
     ref={menuRef}
     role="menu"
     className="hide-scrollbar popover"
     data-closing={menu.closing}
     style={{
      position: 'absolute',
      [align === 'left' ? 'left' : 'right']: 0,
      ...(variant === 'button' ? { bottom: '100%', marginBottom: '6px' } : { top: '100%', marginTop: '6px' }),
      minWidth: 200,
      maxHeight: 280,
      overflowY: 'auto',
      padding: 'var(--spacing-xs)',
      borderRadius: 'var(--rounded-md)',
      zIndex: 50,
      display: 'flex',
      flexDirection: 'column',
      gap: 1,
      transformOrigin: `${variant === 'button' ? 'bottom' : 'top'} ${align}`,
     }}
    >
     {lists.length === 0 ? (
      <div className="t-body-sm" style={{ padding: 'var(--spacing-sm)', color: 'var(--colors-text-muted)' }}>No lists yet</div>
     ) : lists.map(list => {
      const on = isToggle && checked!.includes(list.id);
      return (
       <button
        key={list.id}
        type="button"
        className="menu-item"
        role={isToggle ? 'menuitemcheckbox' : 'menuitem'}
        aria-checked={isToggle ? on : undefined}
        tabIndex={-1}
        style={{ justifyContent: 'space-between' }}
        onClick={() => {
         onPick(list.id);
         if (!isToggle) setIsOpen(false);
        }}
       >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{list.name}</span>
        {isToggle && (
         <span className="menu-check" data-on={on || undefined}><Check size={12} strokeWidth={3} /></span>
        )}
       </button>
      );
     })}
    </div>
   )}
  </div>
 );
}
