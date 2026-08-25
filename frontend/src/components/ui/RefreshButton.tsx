/**
 * A utility button used to trigger a backend task that retries failed TMDB syncs.
 * Used primarily during initial ingest if some API calls fail.
 * Does not handle fetching the data itself.
 */
"use client";

import toast from 'react-hot-toast';
import React, { useState } from 'react';
import { RefreshCw, CheckCircle2, XCircle } from 'lucide-react';

export default function RefreshButton() {
    const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
    const [message, setMessage] = useState('');

    const handleRefresh = async () => {
        if (status === 'loading') return;
        setStatus('loading');
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/library/refresh-failed`, {
                method: 'POST'
            });
            const data = await res.json();
            if (data.status === 'success' || data.status === 'partial_success') {
                setStatus('success');
                const count = (data.movies_synced || 0) + (data.shows_synced || 0);
                setMessage(`Synced ${count}`);
                if (count > 0) {
                    window.dispatchEvent(new Event('library-updated'));
                }
            } else {
                setStatus('error');
            }
        } catch (err) {
            console.error(err); toast.error(err instanceof Error ? err.message : typeof err === "string" ? err : "An error occurred");
            setStatus('error');
        }

        setTimeout(() => {
            setStatus('idle');
            setMessage('');
        }, 4000);
    };

    return (
        <button
            onClick={handleRefresh}
            disabled={status === 'loading'}
            className="pricing-tab"
            style={{ padding: '6px 12px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', cursor: status === 'loading' ? 'wait' : 'pointer', whiteSpace: 'nowrap' }}
            title="Refresh failed metadata syncs for Loading titles"
        >
            {status === 'loading' && <RefreshCw size={16} className="spin-icon" />}
            {status === 'loading' && 'Syncing...'}
            {status === 'success' && <CheckCircle2 size={16} />}
            {status === 'success' && message}
            {status === 'error' && <XCircle size={16} />}
            {status === 'error' && 'Failed'}
            {status === 'idle' && <RefreshCw size={16} />}
            {status === 'idle' && 'Sync'}
        </button>
    );
}
