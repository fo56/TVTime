/**
 * Progress of the full TMDB sync ("Sync library", and the one an import
 * starts by itself). Polls GET /library/sync-status while a sync runs and
 * says when it finishes (toast + `library-updated`, so posters appear).
 * Doesn't start a sync: call `start` for that.
 */
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { api, errorMessage, notifyLibraryUpdated } from '@/utils/api';

export interface SyncStatus {
 running: boolean;
 done: number;
 total: number;
 failed: number;
}

const POLL_MS = 2000;
// The sync starts as a background task right after the request returns;
// give it this long to show up as running before deciding it never ran
const START_GRACE_POLLS = 3;

export function useSyncStatus() {
 const [status, setStatus] = useState<SyncStatus | null>(null);
 const [watching, setWatching] = useState(false);
 const seenRunning = useRef(false);
 const graceLeft = useRef(0);

 // Check once on load: a sync started from another tab, or by an import before the reload
 useEffect(() => {
  api<SyncStatus>('/library/sync-status')
   .then(s => { setStatus(s); if (s.running) { seenRunning.current = true; setWatching(true); } })
   .catch(() => { /* settings still work without progress */ });
 }, []);

 useEffect(() => {
  if (!watching) return;
  const timer = setInterval(async () => {
   try {
    const s = await api<SyncStatus>('/library/sync-status');
    setStatus(s);
    if (s.running) { seenRunning.current = true; return; }
    if (!seenRunning.current && graceLeft.current-- > 0) return;
    setWatching(false);
    if (seenRunning.current) {
     notifyLibraryUpdated();
     toast.success(s.failed > 0 ? `Library synced. ${s.failed} of ${s.total} titles failed; try again later.` : `Library synced (${s.total} titles)`);
    }
   } catch {
    setWatching(false);
   }
  }, POLL_MS);
  return () => clearInterval(timer);
 }, [watching]);

 /** Starts watching a sync that was just started elsewhere (e.g. by an import). */
 const watch = useCallback(() => {
  seenRunning.current = false;
  graceLeft.current = START_GRACE_POLLS;
  setWatching(true);
 }, []);

 const start = useCallback(async () => {
  try {
   await api('/library/sync-all', { method: 'POST' });
   toast('Syncing your library from TMDB. Progress shows in settings.');
   watch();
  } catch (err) {
   toast.error(errorMessage(err, "Couldn't start the sync"));
  }
 }, [watch]);

 const running = watching || !!status?.running;
 return { status, running, start, watch };
}
