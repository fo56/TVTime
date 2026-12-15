/**
 * Keeps something mounted for a short exit animation after it's told to close.
 *
 *   const { mounted, closing } = usePresence(isOpen);
 *   if (!mounted) return null;
 *   return <div className="popover" data-closing={closing}>…</div>;
 *
 * While `closing` is true the CSS plays the `*Out` animation (see components.css);
 * after `duration` ms it unmounts. Reopening during the exit cancels it.
 */
'use client';

import { useEffect, useState } from 'react';

export function usePresence(open: boolean, duration = 200) {
 const [mounted, setMounted] = useState(open);
 const [closing, setClosing] = useState(false);

 // Mounting on open happens during render, so the first frame already has it
 if (open && !mounted) setMounted(true);
 if (open && closing) setClosing(false);
 if (!open && mounted && !closing) setClosing(true);

 useEffect(() => {
  if (!closing) return;
  const id = window.setTimeout(() => {
   setMounted(false);
   setClosing(false);
  }, duration);
  return () => window.clearTimeout(id);
 }, [closing, duration]);

 return { mounted, closing };
}
