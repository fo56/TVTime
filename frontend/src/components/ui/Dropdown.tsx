/**
 * Reusable dropdown selector component used for filtering/sorting.
 * Manages its own open/close state and click-outside handling.
 * Does not manage the actual filter state — see useMovies/useShows.
 */
'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { usePresence } from '@/hooks/usePresence';

interface DropdownProps {
 value: string;
 options: string[];
 onChange: (val: string) => void;
 prefix?: string;
}

export default function Dropdown({ value, options, onChange, prefix }: DropdownProps) {
 const [isOpen, setIsOpen] = useState(false);
 const ref = useRef<HTMLDivElement>(null);
 const menu = usePresence(isOpen, 120);

 useEffect(() => {
  function handleClickOutside(event: MouseEvent) {
   if (ref.current && !ref.current.contains(event.target as Node)) {
    setIsOpen(false);
   }
  }
  function handleKey(event: KeyboardEvent) {
   if (event.key === 'Escape') setIsOpen(false);
  }
  document.addEventListener("mousedown", handleClickOutside);
  document.addEventListener("keydown", handleKey);
  return () => {
   document.removeEventListener("mousedown", handleClickOutside);
   document.removeEventListener("keydown", handleKey);
  };
 }, []);

 const displayValue = prefix ? `${prefix}: ${value}` : value;

 return (
  <div ref={ref} style={{ position: 'relative', display: 'inline-block' }}>
   <button 
    className="pricing-tab" 
    onClick={() => setIsOpen(!isOpen)}
    aria-haspopup="listbox"
    aria-expanded={isOpen}
   >
    <span>{displayValue}</span>
    <ChevronDown size={14} style={{ transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform var(--duration-base) var(--ease-out)', opacity: 0.6 }} />
   </button>

   {menu.mounted && (
    <div
     className="hide-scrollbar popover"
     data-closing={menu.closing}
     role="listbox"
     style={{
      position: 'absolute',
      top: '100%',
      right: 0,
      marginTop: '6px',
      backgroundColor: 'var(--colors-canvas)',
      border: '1px solid var(--colors-hairline)',
      borderRadius: 'var(--rounded-md)',
      boxShadow: 'var(--shadow-lg)',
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
