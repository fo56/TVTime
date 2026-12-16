/**
 * Every confirm in the app ("Remove Severance?", "Unwatch or rewatch?",
 * "Merge or replace?") goes through here, so they all look and behave the
 * same: a solid card on a darker scrim, the title names the thing, Cancel
 * first and the action last, red only on the button that destroys something.
 *
 *   if (await confirmAction({ title: `Delete list "${name}"?`, confirmLabel: 'Delete', tone: 'danger' })) …
 *   const pick = await chooseAction({ title, actions: [{ key: 'unwatch', … }, { key: 'rewatch', … }] });
 *
 * `<ConfirmHost />` is mounted once in the root layout and shows one request
 * at a time; Escape, Cancel and a scrim click all answer null / false.
 * Doesn't run the action itself; the caller does that with the answer.
 */
'use client';

import React, { useEffect, useId, useState } from 'react';
import { Dialog } from './Dialog';

export type ActionTone = 'primary' | 'secondary' | 'danger';

export interface ConfirmActionButton {
 key: string;
 label: string;
 tone?: ActionTone;
}

export interface ChooseOptions {
 title: string;
 message?: React.ReactNode;
 /** Shown left to right after Cancel; put the main action last. */
 actions: ConfirmActionButton[];
 cancelLabel?: string;
}

interface Request extends ChooseOptions {
 resolve: (key: string | null) => void;
}

// One pending request at a time; a new one answers the old one with null.
let current: Request | null = null;
const listeners = new Set<(r: Request | null) => void>();

function publish(r: Request | null) {
 current = r;
 listeners.forEach(l => l(r));
}

/** Asks the person to pick one of several actions. Resolves to its key, or null for Cancel. */
export function chooseAction(opts: ChooseOptions): Promise<string | null> {
 return new Promise(resolve => {
  current?.resolve(null);
  publish({ ...opts, resolve });
 });
}

/** Yes/no confirm. Resolves true only when the person presses the action button. */
export async function confirmAction(opts: { title: string; message?: React.ReactNode; confirmLabel: string; tone?: ActionTone; cancelLabel?: string }): Promise<boolean> {
 const key = await chooseAction({
  title: opts.title,
  message: opts.message,
  cancelLabel: opts.cancelLabel,
  actions: [{ key: 'confirm', label: opts.confirmLabel, tone: opts.tone ?? 'primary' }],
 });
 return key === 'confirm';
}

const TONE_CLASS: Record<ActionTone, string> = {
 primary: 'btn btn-primary',
 secondary: 'btn btn-outline',
 danger: 'btn btn-danger',
};

/** Renders the pending confirm. Mount once, in the root layout. */
export function ConfirmHost() {
 const [request, setRequest] = useState<Request | null>(current);
 // Kept through the exit animation after the request is answered
 const [shown, setShown] = useState<Request | null>(current);
 const titleId = useId();

 useEffect(() => {
  listeners.add(setRequest);
  return () => { listeners.delete(setRequest); };
 }, []);

 if (request && request !== shown) setShown(request);

 const answer = (key: string | null) => {
  if (!request) return;
  request.resolve(key);
  publish(null);
 };

 return (
  <Dialog
   isOpen={request !== null}
   onClose={() => answer(null)}
   role="alertdialog"
   labelledBy={titleId}
   className="confirm-card"
   scrimClassName="overlay-scrim-strong"
  >
   {shown && (
    <>
     <h2 id={titleId} className="t-headline confirm-title">{shown.title}</h2>
     {shown.message && <div className="t-body confirm-message">{shown.message}</div>}
     <div className="confirm-actions">
      <button type="button" className="btn btn-outline" onClick={() => answer(null)} data-autofocus>
       {shown.cancelLabel ?? 'Cancel'}
      </button>
      {shown.actions.map(a => (
       <button key={a.key} type="button" className={TONE_CLASS[a.tone ?? 'primary']} onClick={() => answer(a.key)}>
        {a.label}
       </button>
      ))}
     </div>
    </>
   )}
  </Dialog>
 );
}
