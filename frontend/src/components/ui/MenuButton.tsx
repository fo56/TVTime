/**
 * A button that opens a small popover menu: filter dropdowns, Add to list,
 * the show status menu, settings. One place for the open/close animation,
 * click-outside, keyboard (useMenuKeys: arrows, Home/End, Escape, Tab) and
 * placement, so every menu in the app opens and closes the same way.
 *
 * The menu's items are `.menu-item` buttons passed as children; a function
 * child receives `close` for items that should close the menu.
 */
'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { usePresence } from '@/hooks/usePresence';
import { useMenuKeys } from '@/hooks/useMenuKeys';

interface MenuButtonProps {
 /** What the trigger shows. */
 trigger: React.ReactNode | ((open: boolean) => React.ReactNode);
 triggerClassName?: string;
 /** Accessible name and tooltip of the trigger. */
 label: string;
 /** 'listbox' for single-choice pickers (filters), 'menu' for actions. */
 role?: 'menu' | 'listbox';
 align?: 'left' | 'right';
 /** Opens upwards (for buttons near the bottom of a dialog). */
 placement?: 'below' | 'above';
 disabled?: boolean;
 /** Called once each time the menu opens (e.g. to load its items). */
 onOpen?: () => void;
 /** Marks the trigger as "set" (a filter that isn't on its default). */
 active?: boolean;
 menuClassName?: string;
 children: React.ReactNode | ((close: () => void) => React.ReactNode);
}

export function MenuButton({ trigger, triggerClassName = 'pricing-tab', label, role = 'menu', align = 'right', placement = 'below', disabled, onOpen, active, menuClassName = '', children }: MenuButtonProps) {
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

 const open = () => {
  if (!isOpen) onOpen?.();
  setIsOpen(o => !o);
 };

 return (
  <div ref={wrapRef} className="menu-wrap">
   <button
    ref={triggerRef}
    type="button"
    className={triggerClassName}
    onClick={open}
    onKeyDown={e => {
     if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !isOpen) {
      e.preventDefault();
      open();
     }
    }}
    disabled={disabled}
    aria-haspopup={role}
    aria-expanded={isOpen}
    aria-label={label}
    title={label}
    data-active={active || undefined}
    data-open={isOpen || undefined}
   >
    {typeof trigger === 'function' ? trigger(isOpen) : trigger}
   </button>

   {menu.mounted && (
    <div
     ref={menuRef}
     role={role}
     aria-label={label}
     className={`popover menu-popover hide-scrollbar ${menuClassName}`}
     data-closing={menu.closing}
     data-align={align}
     data-placement={placement}
    >
     {typeof children === 'function' ? children(close) : children}
    </div>
   )}
  </div>
 );
}
