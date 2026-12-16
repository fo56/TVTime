/**
 * Toasts with an Undo button, for changes that can be taken back (removing a
 * title, removing a list entry, a rating that also marked something watched).
 * Used instead of a confirm dialog when the change is easy to reverse.
 * Doesn't know how to undo anything: the caller passes `onUndo`.
 */
'use client';

import toast from 'react-hot-toast';

const UNDO_TOAST_MS = 6000;

/** Shows `message` with an Undo button for a few seconds. */
export function undoToast(message: string, onUndo: () => void | Promise<void>) {
 toast(t => (
  <span className="toast-undo">
   <span>{message}</span>
   <button
    type="button"
    className="toast-undo-button"
    onClick={() => {
     toast.dismiss(t.id);
     void onUndo();
    }}
   >
    Undo
   </button>
  </span>
 ), { duration: UNDO_TOAST_MS });
}
