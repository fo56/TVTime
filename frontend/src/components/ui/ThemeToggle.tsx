/**
 * Navigation button that toggles between light and dark themes.
 * Persists user preference to localStorage and updates the DOM `data-theme` attribute.
 */
'use client';

import { useEffect, useState } from 'react';

export default function ThemeToggle() {
 const [theme, setTheme] = useState<'light' | 'dark'>('light');

 useEffect(() => {
  // Check initial theme from localStorage or system preference
  const stored = localStorage.getItem('theme');
  if (stored === 'dark' || stored === 'light') {
   setTheme(stored);
   document.documentElement.setAttribute('data-theme', stored);
  } else if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
   setTheme('dark');
   document.documentElement.setAttribute('data-theme', 'dark');
  } else {
   document.documentElement.setAttribute('data-theme', 'light');
  }
 }, []);

 const toggleTheme = () => {
  const nextTheme = theme === 'light' ? 'dark' : 'light';
  const apply = () => {
   setTheme(nextTheme);
   localStorage.setItem('theme', nextTheme);
   document.documentElement.setAttribute('data-theme', nextTheme);
  };
  // Cross-fade the whole page between themes where the browser supports it,
  // instead of every color snapping at once
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (doc.startViewTransition && !reduceMotion) doc.startViewTransition(apply);
  else apply();
 };

 return (
  <button 
   onClick={toggleTheme} 
   className="btn-icon-circular" 
   aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
   title={theme === 'light' ? 'Dark theme' : 'Light theme'}
  >
   <span key={theme} className="icon-swap">
   {theme === 'light' ? (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>
   ) : (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>
   )}
   </span>
  </button>
 );
}
