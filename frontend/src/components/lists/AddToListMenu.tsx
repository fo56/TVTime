/**
 * "Add to list" menu for the details view and the search preview.
 * Loads the lists only when the menu opens, so opening a title doesn't fetch
 * every list (it used to, on every modal).
 *
 * - With `checked`, lists show a tick and toggle on click (details view).
 * - Without it, picking a list calls onPick and closes (search preview).
 */
'use client';

import React, { useState } from 'react';
import { Check, ChevronDown, ListPlus } from 'lucide-react';
import { MenuButton } from '@/components/ui/MenuButton';
import { api } from '@/utils/api';

export interface ListSummary { id: number; name: string }

interface AddToListMenuProps {
 onPick: (list: ListSummary) => void;
 /** Ids of lists the item is already in; turns the menu into toggles */
 checked?: number[];
 disabled?: boolean;
 /** Trigger look: a small chip (details view) or a full button (preview) */
 variant?: 'chip' | 'button';
 align?: 'left' | 'right';
}

export default function AddToListMenu({ onPick, checked, disabled, variant = 'chip', align = 'left' }: AddToListMenuProps) {
 const [lists, setLists] = useState<ListSummary[] | null>(null);
 const [failed, setFailed] = useState(false);
 const isToggle = checked !== undefined;

 const load = async () => {
  setFailed(false);
  try {
   const data = await api<ListSummary[]>('/lists');
   setLists(data.map(l => ({ id: l.id, name: l.name })));
  } catch {
   setFailed(true);
  }
 };

 return (
  <MenuButton
   label="Add to list"
   align={align}
   placement={variant === 'button' ? 'above' : 'below'}
   triggerClassName={variant === 'chip' ? 'pricing-tab chip-action' : 'btn btn-outline'}
   disabled={disabled}
   onOpen={load}
   trigger={<>
    <ListPlus size={variant === 'chip' ? 14 : 16} aria-hidden="true" />
    <span className="fit-label">Add to list</span>
    {variant === 'button' && <ChevronDown size={14} className="menu-chevron" aria-hidden="true" />}
   </>}
  >
   {close => failed ? (
    <div className="menu-note">Couldn&apos;t load your lists</div>
   ) : lists === null ? (
    <div className="menu-note" role="status">Loading lists…</div>
   ) : lists.length === 0 ? (
    <div className="menu-note">No lists yet. Make one on the Lists page.</div>
   ) : lists.map(list => {
    const on = isToggle && checked.includes(list.id);
    return (
     <button
      key={list.id}
      type="button"
      className="menu-item menu-item-spread"
      role={isToggle ? 'menuitemcheckbox' : 'menuitem'}
      aria-checked={isToggle ? on : undefined}
      tabIndex={-1}
      onClick={() => {
       onPick(list);
       if (!isToggle) close();
      }}
     >
      <span className="truncate">{list.name}</span>
      {isToggle && <span className="menu-check" data-on={on || undefined}><Check size={12} strokeWidth={3} /></span>}
     </button>
    );
   })}
  </MenuButton>
 );
}
