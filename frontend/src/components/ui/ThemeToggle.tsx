/**
 * Theme menu in the nav: Light, Dark, or System (follow the device, and
 * keep following it when it changes). The choice is saved in localStorage
 * under "theme"; the inline script in layout.tsx applies it before first
 * paint so there's no flash. Sets `data-theme` on <html>.
 */
'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { MenuButton } from './MenuButton';

type Pref = 'light' | 'dark' | 'system';
const STORAGE_KEY = 'theme';
const CHANGE_EVENT = 'theme-pref-changed';
const DARK_QUERY = '(prefers-color-scheme: dark)';

function readPref(): Pref {
 const v = localStorage.getItem(STORAGE_KEY);
 return v === 'light' || v === 'dark' ? v : 'system';
}

function subscribe(cb: () => void) {
 const mq = window.matchMedia(DARK_QUERY);
 window.addEventListener(CHANGE_EVENT, cb);
 window.addEventListener('storage', cb);
 mq.addEventListener('change', cb);
 return () => {
  window.removeEventListener(CHANGE_EVENT, cb);
  window.removeEventListener('storage', cb);
  mq.removeEventListener('change', cb);
 };
}

// Snapshot is "pref:resolved" so a system change re-renders too
const snapshot = () => `${readPref()}:${window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light'}`;
const serverSnapshot = () => 'system:light';

function applyTheme(pref: Pref) {
 const resolved = pref === 'system' ? (window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light') : pref;
 document.documentElement.setAttribute('data-theme', resolved);
}

const OPTIONS: { pref: Pref; label: string; icon: React.ReactNode }[] = [
 { pref: 'light', label: 'Light', icon: <Sun size={16} /> },
 { pref: 'dark', label: 'Dark', icon: <Moon size={16} /> },
 { pref: 'system', label: 'System', icon: <Monitor size={16} /> },
];

export default function ThemeToggle() {
 const snap = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
 const [pref, systemTheme] = snap.split(':') as [Pref, 'light' | 'dark'];
 const resolved = pref === 'system' ? systemTheme : pref;

 // Keep <html> in step when the device theme changes while on System
 useEffect(() => { applyTheme(pref); }, [pref, systemTheme]);

 const choose = (next: Pref) => {
  const apply = () => {
   if (next === 'system') localStorage.removeItem(STORAGE_KEY);
   else localStorage.setItem(STORAGE_KEY, next);
   applyTheme(next);
   window.dispatchEvent(new Event(CHANGE_EVENT));
  };
  // Cross-fade the page between themes where the browser supports it
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (doc.startViewTransition && !reduceMotion && next !== pref) doc.startViewTransition(apply);
  else apply();
 };

 return (
  <MenuButton
   label={`Theme: ${OPTIONS.find(o => o.pref === pref)?.label}`}
   triggerClassName="btn-icon-circular"
   trigger={<span key={resolved} className="icon-swap" suppressHydrationWarning>{resolved === 'dark' ? <Moon size={16} /> : <Sun size={16} />}</span>}
  >
   {close => OPTIONS.map(o => (
    <button
     key={o.pref}
     type="button"
     role="menuitemradio"
     aria-checked={pref === o.pref}
     tabIndex={-1}
     className="menu-item menu-item-spread"
     onClick={() => { choose(o.pref); close(); }}
    >
     <span className="menu-item-row"><span className="menu-item-icon">{o.icon}</span>{o.label}</span>
     {pref === o.pref && <Check size={14} aria-hidden="true" />}
    </button>
   ))}
  </MenuButton>
 );
}
