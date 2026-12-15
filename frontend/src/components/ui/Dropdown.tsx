/**
 * Reusable dropdown selector component used for filtering/sorting.
 * Manages its own open/close state and click-outside handling.
 * Does not manage the actual filter state — see useMovies/useShows.
 */
'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { usePresence } from '@/hooks/usePresence';
import { useMenuKeys } from '@/hooks/useMenuKeys';

interface DropdownProps {
 value: string;
 options: string[];
 onChange: (val: string) => void;
 prefix?: string;
 /** Shown instead of the text when a FitRow is too narrow for labels. */
 icon?: React.ReactNode;
 /** Accessible name / tooltip, e.g. "Genre". */
 label?: string;
}

export default function Dropdown({ value, options, onChange, prefix, icon, label }: DropdownProps) {
 const [isOpen, setIsOpen] = useState(false);
 const ref = useRef<HTMLDivElement>(null);
 const menu = usePresence(isOpen, 120);
 const triggerRef = useRef<HTMLButtonElement>(null);
 const listRef = useRef<HTMLDivElement>(null);
 const close = useCallback(() => setIsOpen(false), []);
 useMenuKeys(isOpen, listRef, triggerRef, close);

 useEffect(() => {
  function handleClickOutside(event: MouseEvent) {
   if (ref.current && !ref.current.contains(event.target as Node)) {
    setIsOpen(false);
   }
  }
  document.addEventListener("mousedown", handleClickOutside);
  return () => document.removeEventListener("mousedown", handleClickOutside);
 }, []);

 const displayValue = prefix ? `${prefix}: ${value}` : value;

 return (
  <div ref={ref} style={{ position: 'relative', display: 'inline-block' }}>
   <button 
    ref={triggerRef}
    className="pricing-tab" 
    onClick={() => setIsOpen(!isOpen)}
    onKeyDown={(e) => {
     if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !isOpen) {
      e.preventDefault();
      setIsOpen(true);
     }
    }}
    aria-haspopup="listbox"
    aria-expanded={isOpen}
    aria-label={label ? `${label}: ${value}` : undefined}
    title={label ? `${label}: ${value}` : undefined}
    // "active" = filtering by something other than the first (default) option:
    // in icon mode an active dropdown keeps its text so the filter stays visible
    data-active={value !== options[0] ? 'true' : undefined}
   >
    {icon && <span className="fit-icon" style={{ display: 'inline-flex' }}>{icon}</span>}
    <span className="fit-label">{displayValue}</span>
    <ChevronDown size={14} style={{ transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform var(--duration-base) var(--ease-out)', opacity: 0.6 }} />
   </button>

   {menu.mounted && (
    <div
     ref={listRef}
     className="hide-scrollbar popover"
     data-closing={menu.closing}
     role="listbox"
     style={{
      position: 'absolute',
      top: '100%',
      right: 0,
      marginTop: '6px',
      borderRadius: 'var(--rounded-md)',
      zIndex: 1000,
      minWidth: '100%',
      maxHeight: '300px',
      overflowY: 'auto',
      padding: 'var(--spacing-xs)',
      display: 'flex',
      flexDirection: 'column',
      gap: '1px',
      transformOrigin: 'top right'
     }}>
     {options.map(opt => (
      <button
       key={opt}
       className="menu-item"
       role="option"
       aria-selected={opt === value}
       tabIndex={-1}
       style={{ justifyContent: 'space-between' }}
       onClick={() => {
        onChange(opt);
        setIsOpen(false);
       }}
      >
       {opt}
       {opt === value && <Check size={14} />}
      </button>
     ))}
    </div>
   )}
  </div>
 );
}
