/**
 * Create or rename a list. Stays open with the typed text when the save
 * fails, and won't save a name that's only spaces.
 * The save itself is passed in (useLists' createList / updateList).
 */
'use client';

import React, { useId, useState } from 'react';
import { Dialog } from '@/components/ui/Dialog';

interface ListFormDialogProps {
 isOpen: boolean;
 /** The list being renamed, or null to create one. */
 editing: { name: string; description?: string | null } | null;
 onClose: () => void;
 onSave: (name: string, description: string) => Promise<void>;
}

export function ListFormDialog({ isOpen, editing, onClose, onSave }: ListFormDialogProps) {
 const id = useId();
 const [name, setName] = useState('');
 const [description, setDescription] = useState('');
 const [error, setError] = useState<string | null>(null);
 const [saving, setSaving] = useState(false);

 // Fill the form each time it opens (set during render: no flash of old values)
 const [openedFor, setOpenedFor] = useState<object | null>(null);
 const openKey = isOpen ? (editing ?? CREATE_KEY) : null;
 if (openKey !== openedFor) {
  setOpenedFor(openKey);
  if (openKey) {
   setName(editing?.name ?? '');
   setDescription(editing?.description ?? '');
   setError(null);
  }
 }

 const submit = async (e: React.FormEvent) => {
  e.preventDefault();
  if (!name.trim()) {
   setError('Give the list a name.');
   return;
  }
  setSaving(true);
  try {
   await onSave(name.trim(), description.trim());
   onClose();
  } catch {
   // useLists already showed why; keep the form open with what was typed
  } finally {
   setSaving(false);
  }
 };

 return (
  <Dialog isOpen={isOpen} onClose={onClose} labelledBy={`${id}-title`} className="dialog-narrow">
   <h2 id={`${id}-title`} className="t-headline dialog-title">{editing ? 'Rename list' : 'New list'}</h2>
   <form onSubmit={submit} noValidate>
    <div className="field">
     <label htmlFor={`${id}-name`} className="t-eyebrow field-label">Name</label>
     <input
      id={`${id}-name`}
      className="input"
      value={name}
      onChange={e => { setName(e.target.value); setError(null); }}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${id}-error` : undefined}
      data-autofocus
     />
     {error && <span id={`${id}-error`} className="field-error">{error}</span>}
    </div>
    <div className="field">
     <label htmlFor={`${id}-desc`} className="t-eyebrow field-label">Description (optional)</label>
     <textarea id={`${id}-desc`} className="input input-multiline" value={description} onChange={e => setDescription(e.target.value)} />
    </div>
    <div className="dialog-actions">
     <button type="button" onClick={onClose} className="btn btn-outline">Cancel</button>
     <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save' : 'Create list'}</button>
    </div>
   </form>
  </Dialog>
 );
}

// Stands for "create" in the open check above (editing is null then)
const CREATE_KEY = {};
