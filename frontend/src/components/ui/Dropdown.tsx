/**
 * Single-choice picker for filters and sort (Genre, Language, Sort…).
 * Built on MenuButton, so it opens, closes and takes keys like every other
 * menu. Doesn't own the value: see the page hooks.
 */
'use client';

import React from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { MenuButton } from './MenuButton';

interface DropdownProps {
 value: string;
 options: readonly string[];
 onChange: (val: string) => void;
 prefix?: string;
 /** Shown instead of the text when a FitRow is too narrow for labels. */
 icon?: React.ReactNode;
 /** Accessible name / tooltip, e.g. "Genre". */
 label?: string;
}

export default function Dropdown({ value, options, onChange, prefix, icon, label }: DropdownProps) {
 const displayValue = prefix ? `${prefix}: ${value}` : value;
 return (
  <MenuButton
   role="listbox"
   label={label ? `${label}: ${value}` : displayValue}
   // A filter set to anything but its first (default) option keeps its text in icon mode
   active={value !== options[0]}
   trigger={<>
    {icon && <span className="fit-icon fit-icon-inline">{icon}</span>}
    <span className="fit-label">{displayValue}</span>
    <ChevronDown size={14} className="menu-chevron" aria-hidden="true" />
   </>}
  >
   {close => options.map(opt => (
    <button
     key={opt}
     type="button"
     className="menu-item menu-item-spread"
     role="option"
     aria-selected={opt === value}
     tabIndex={-1}
     onClick={() => { onChange(opt); close(); }}
    >
     {opt}
     {opt === value && <Check size={14} aria-hidden="true" />}
    </button>
   ))}
  </MenuButton>
 );
}
