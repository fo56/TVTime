"use client";

import React, { useState, useRef, useEffect } from 'react';
import { Settings, Download, Upload, RefreshCw } from 'lucide-react';
import SettingsMenuItem from './SettingsMenuItem';

export default function SettingsDropdown() {
  const [isOpen, setIsOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleExport = async () => {
    setIsExporting(true);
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
    } catch (error) {
      console.error('Error exporting data:', error);
      alert('Failed to export data. Check network or console.');
    } finally {
      setIsExporting(false);
      setIsOpen(false);
    }
  };

  const handleImportClick = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const resetDb = window.confirm("Do you want to wipe the database clean before importing? \n\nClick OK to reset the DB, or Cancel to merge data.");
    
    setIsImporting(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('reset_db', resetDb ? 'true' : 'false');

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/import`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error('Import failed');
      }

      alert('Import successful! The page will now reload.');
      window.location.reload();
    } catch (error) {
      console.error('Error importing data:', error);
      alert('Failed to import data. Check network or console.');
    } finally {
      setIsImporting(false);
      setIsOpen(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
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
      alert('Background sync started. TMDB metadata will update in the background.');
    } catch (error) {
      console.error('Error starting sync:', error);
      alert('Failed to start sync. Check network or console.');
    } finally {
      setIsSyncing(false);
      setIsOpen(false);
    }
  };
  return (
    <div className="dropdown-container" ref={dropdownRef} style={{ position: 'relative' }}>
      <style>{`
        @keyframes dropdownPopup {
          0% { opacity: 0; transform: translateY(-8px) scale(0.96); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>

      <button 
        className="btn-icon-circular" 
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Settings"
        style={{ 
          transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
          transform: isOpen ? 'rotate(45deg)' : 'rotate(0deg)'
        }}
      >
        <Settings size={18} />
      </button>

      <input 
        type="file" 
        accept=".json" 
        style={{ display: 'none' }} 
        ref={fileInputRef} 
        onChange={handleFileChange} 
      />

      {isOpen && (
        <div style={{ 
          position: 'absolute', 
          top: '100%', 
          right: 0, 
          marginTop: '12px',
          background: 'color-mix(in srgb, var(--colors-canvas) 85%, transparent)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          border: '1px solid var(--colors-hairline)',
          borderRadius: 'var(--rounded-lg)',
          padding: '8px',
          minWidth: '200px',
          boxShadow: '0 20px 40px rgba(0,0,0,0.15), 0 1px 3px rgba(0,0,0,0.05)',
          zIndex: 100,
          animation: 'dropdownPopup 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards',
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
            icon={<RefreshCw size={16} />}
            label={isSyncing ? 'Starting Sync...' : 'Sync TMDB'}
            onClick={handleSyncAll}
            disabled={isSyncing}
          />
        </div>
      )}
    </div>
  );
}
