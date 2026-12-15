"use client";

import React, { useState, useRef, useEffect } from 'react';
import { Settings, Download, Upload, RefreshCw } from 'lucide-react';
import { confirmAlert } from 'react-confirm-alert';
import 'react-confirm-alert/src/react-confirm-alert.css';
import toast from 'react-hot-toast';
import SettingsMenuItem from './SettingsMenuItem';
import { usePresence } from '@/hooks/usePresence';

export default function SettingsDropdown() {
 const [isOpen, setIsOpen] = useState(false);
 const [isExporting, setIsExporting] = useState(false);
 const [isImporting, setIsImporting] = useState(false);
 const [isSyncing, setIsSyncing] = useState(false);
 const dropdownRef = useRef<HTMLDivElement>(null);
 const fileInputRef = useRef<HTMLInputElement>(null);
 const menu = usePresence(isOpen, 120);

 useEffect(() => {
  const handleClickOutside = (event: MouseEvent) => {
   if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
    setIsOpen(false);
   }
  };
  const handleKey = (event: KeyboardEvent) => {
   if (event.key === 'Escape') setIsOpen(false);
  };
  document.addEventListener('mousedown', handleClickOutside);
  document.addEventListener('keydown', handleKey);
  return () => {
   document.removeEventListener('mousedown', handleClickOutside);
   document.removeEventListener('keydown', handleKey);
  };
 }, []);

 const handleImportClick = () => {
  if (fileInputRef.current) {
   fileInputRef.current.click();
  }
 };

 const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
  const file = event.target.files?.[0];
  if (!file) return;

  confirmAlert({
   customUI: ({ onClose }) => {
    return (
     <div className="react-confirm-alert-body">
      <h1 className="t-headline">Import Data</h1>
      <p className="t-body" style={{ marginTop: '16px', color: 'var(--colors-text-muted)' }}>
       Do you want to wipe the database clean before importing?
      </p>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '16px', marginTop: '32px' }}>
       <button 
        className="btn btn-secondary" 
        onClick={() => {
         onClose();
         processImport(file, false);
        }}
       >
        Merge Data
       </button>
       <button 
        className="btn btn-primary" 
        onClick={() => {
         onClose();
         processImport(file, true);
        }}
       >
        Reset DB
       </button>
      </div>
     </div>
    );
   }
  });
 };

 const processImport = async (file: File, resetDb: boolean) => {
  setIsImporting(true);
  const toastId = toast.loading('Importing data...');
  try {
   const formData = new FormData();
   formData.append('file', file);
   formData.append('reset_db', resetDb ? 'true' : 'false');

   const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/import`, {
    method: 'POST',
    body: formData,
   });

   if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(`Import failed: ${errorData.detail || response.statusText}`);
   }

   toast.success('Import successful! Reloading...', { id: toastId });
   setTimeout(() => window.location.reload(), 1500);
  } catch (error: any) {
   console.error('Error importing data:', error);
   
   toast.error(error.message || 'Failed to import data. Check network or console.', { id: toastId });
  } finally {
   setIsImporting(false);
   setIsOpen(false);
   if (fileInputRef.current) {
    fileInputRef.current.value = '';
   }
  }
 };

 const handleExport = async () => {
  setIsExporting(true);
  const toastId = toast.loading('Exporting data...');
  try {
   const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/export`, {
    method: 'GET',
   });
   
   if (!response.ok) {
    throw new Error('Export failed');
   }

   const contentDisposition = response.headers.get('Content-Disposition');
   let filename = `tvtime-backup.json`;
   if (contentDisposition && contentDisposition.indexOf('filename=') !== -1) {
    filename = contentDisposition.split('filename=')[1].replace(/"/g, '');
   }

   const blob = await response.blob();
   const url = window.URL.createObjectURL(blob);
   const a = document.createElement('a');
   a.href = url;
   a.download = filename;
   document.body.appendChild(a);
   a.click();
   window.URL.revokeObjectURL(url);
   a.remove();
   toast.success('Export successful', { id: toastId });
  } catch (error) {
   console.error('Error exporting data:', error);
   
   toast.error('Failed to export data. Check network or console.', { id: toastId });
  } finally {
   setIsExporting(false);
   setIsOpen(false);
  }
 };

 const handleSyncAll = async () => {
  setIsSyncing(true);
  try {
   const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/library/sync-all`, {
    method: 'POST',
   });
   if (!response.ok) {
    throw new Error('Sync failed');
   }
   toast.success('Background sync started.');
  } catch (error) {
   console.error('Error starting sync:', error);
   
   toast.error('Failed to start sync. Check network or console.');
  } finally {
   setIsSyncing(false);
   setIsOpen(false);
  }
 };
 return (
  <div className="dropdown-container" ref={dropdownRef} style={{ position: 'relative' }}>
   <button 
    className="btn-icon-circular" 
    onClick={() => setIsOpen(!isOpen)}
    aria-label="Settings"
    aria-expanded={isOpen}
    style={{ backgroundColor: isOpen ? 'var(--colors-surface-soft)' : undefined }}
   >
    <Settings size={17} style={{ transition: 'transform var(--duration-slow) var(--ease-out)', transform: isOpen ? 'rotate(60deg)' : 'none' }} />
   </button>

   <input 
    type="file" 
    accept=".json,.zip" 
    style={{ display: 'none' }} 
    ref={fileInputRef} 
    onChange={handleFileChange} 
   />

   {menu.mounted && (
    <div className="popover" data-closing={menu.closing} style={{ 
     position: 'absolute', 
     top: '100%', 
     right: 0, 
     marginTop: '8px',
     background: 'color-mix(in srgb, var(--colors-canvas) 88%, transparent)',
     backdropFilter: 'blur(16px)',
     WebkitBackdropFilter: 'blur(16px)',
     border: '1px solid var(--colors-hairline)',
     borderRadius: 'var(--rounded-md)',
     padding: 'var(--spacing-xs)',
     minWidth: '180px',
     boxShadow: 'var(--shadow-lg)',
     zIndex: 100,
     transformOrigin: 'top right'
    }}>
     <SettingsMenuItem 
      icon={<Upload size={16} />}
      label={isExporting ? 'Exporting...' : 'Export'}
      onClick={handleExport}
      disabled={isExporting}
     />
     <SettingsMenuItem 
      icon={<Download size={16} />}
      label={isImporting ? 'Importing...' : 'Import'}
      onClick={handleImportClick}
      disabled={isImporting}
     />
     <SettingsMenuItem 
      icon={<RefreshCw size={16} className={isSyncing ? 'spin-icon' : undefined} />}
      label={isSyncing ? 'Starting Sync...' : 'Sync TMDB'}
      onClick={handleSyncAll}
      disabled={isSyncing}
     />
    </div>
   )}
  </div>
 );
}
