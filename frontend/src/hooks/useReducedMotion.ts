/**
 * True when the person asked their system for less motion
 * (prefers-reduced-motion: reduce). Follows the setting live if it changes.
 * Server render assumes motion is fine; the browser corrects it on hydrate.
 */
'use client';

import { useSyncExternalStore } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

function subscribe(onChange: () => void) {
 const mq = window.matchMedia(QUERY);
 mq.addEventListener('change', onChange);
 return () => mq.removeEventListener('change', onChange);
}

export function useReducedMotion(): boolean {
 return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
}
