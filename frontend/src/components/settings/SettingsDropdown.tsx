/**
 * Settings menu in the nav: Export, Import and Sync library.
 * Import asks Merge (the safe default) or Replace (wipes the library, with a
 * second confirm); a successful import starts a sync by itself. Sync shows
 * "x / y" progress while it runs.
 * Doesn't sync or import anything itself: the API does (routers/export.py,
 * services/library_service.py).
 */
"use client";

import React, { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Download, RefreshCw, Settings, Upload } from 'lucide-react';
import SettingsMenuItem from './SettingsMenuItem';
import { MenuButton } from '@/components/ui/MenuButton';
import { chooseAction, confirmAction } from '@/components/ui/ConfirmDialog';
import { useSyncStatus } from '@/hooks/useSyncStatus';
import { API_URL, api, errorMessage } from '@/utils/api';
import { SYNC_LIBRARY_LABEL } from '@/utils/labels';

const RELOAD_AFTER_IMPORT_MS = 1200;

export default function SettingsDropdown() {
 const [isExporting, setIsExporting] = useState(false);
 const [isImporting, setIsImporting] = useState(false);
 const fileInputRef = useRef<HTMLInputElement>(null);
 const sync = useSyncStatus();

 const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
  const file = event.target.files?.[0];
  if (fileInputRef.current) fileInputRef.current.value = '';
  if (!file) return;

  const choice = await chooseAction({
   title: `Import ${file.name}?`,
   message: 'Merge adds what’s in the file to your library and keeps everything you have. Replace deletes your whole library first.',
   actions: [
    { key: 'replace', label: 'Replace library…', tone: 'danger' },
    { key: 'merge', label: 'Merge', tone: 'primary' },
   ],
  });
  if (!choice) return;
  if (choice === 'replace') {
   const sure = await confirmAction({
    title: 'Delete your whole library?',
    message: 'Every show, movie, list, rating and watch is deleted before the import. Reviews and genres are kept for titles the file brings back, if the file has none of its own. This can’t be undone. Export first if you might want it back.',
    confirmLabel: 'Delete and import',
    tone: 'danger',
   });
   if (!sure) return;
  }
  await runImport(file, choice === 'replace');
 };

 const runImport = async (file: File, resetDb: boolean) => {
  setIsImporting(true);
  const toastId = toast.loading('Importing…');
  try {
   const form = new FormData();
   form.append('file', file);
   form.append('reset_db', resetDb ? 'true' : 'false');
   await api('/import', { form });
   toast.success('Imported. Syncing details from TMDB next. Reloading…', { id: toastId });
   // The reloaded page picks the running sync up from /library/sync-status
   setTimeout(() => window.location.reload(), RELOAD_AFTER_IMPORT_MS);
  } catch (err) {
   toast.error(errorMessage(err, 'Import failed'), { id: toastId });
  } finally {
   setIsImporting(false);
  }
 };

 const handleExport = async () => {
  setIsExporting(true);
  const toastId = toast.loading('Exporting…');
  try {
   const response = await fetch(`${API_URL}/export`);
   if (!response.ok) throw new Error(`Export failed (${response.status})`);
   const disposition = response.headers.get('Content-Disposition');
   const filename = disposition?.includes('filename=') ? disposition.split('filename=')[1].replace(/"/g, '') : 'tvtime-backup.json';
   const url = window.URL.createObjectURL(await response.blob());
   const a = document.createElement('a');
   a.href = url;
   a.download = filename;
   document.body.appendChild(a);
   a.click();
   window.URL.revokeObjectURL(url);
   a.remove();
   toast.success('Exported', { id: toastId });
  } catch (err) {
   toast.error(errorMessage(err, 'Export failed'), { id: toastId });
  } finally {
   setIsExporting(false);
  }
 };

 const s = sync.status;
 const syncDetail = sync.running && s && s.total > 0 ? `${s.done} / ${s.total} synced` : sync.running ? 'Starting…' : undefined;

 return (
  <>
   <MenuButton
    label="Settings"
    triggerClassName="btn-icon-circular settings-trigger"
    trigger={<Settings size={17} className="settings-icon" />}
   >
    {close => (
     <>
      <SettingsMenuItem icon={<Download size={16} />} label={isExporting ? 'Exporting…' : 'Export'} onClick={() => { close(); void handleExport(); }} disabled={isExporting} />
      <SettingsMenuItem icon={<Upload size={16} />} label={isImporting ? 'Importing…' : 'Import'} onClick={() => { close(); fileInputRef.current?.click(); }} disabled={isImporting} />
      <SettingsMenuItem
       icon={<RefreshCw size={16} className={sync.running ? 'spin-icon' : undefined} />}
       label={sync.running ? 'Syncing library' : SYNC_LIBRARY_LABEL}
       detail={syncDetail}
       onClick={() => { void sync.start(); }}
       disabled={sync.running}
      />
     </>
    )}
   </MenuButton>
   <input type="file" accept=".json,.zip" hidden ref={fileInputRef} onChange={handleFileChange} aria-label="Choose a TVTime export to import" />
  </>
 );
}
