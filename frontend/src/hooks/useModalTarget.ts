/**
 * What a modal is showing, kept separate from whether it's open, so the modal
 * can still render its content while it animates out after closing.
 *
 *   const modal = useModalTarget<{ id: number; type: 'show' | 'movie' }>();
 *   modal.show({ id, type });
 *   {modal.target && <MediaModal isOpen={modal.isOpen} id={modal.target.id} … onClose={modal.close} />}
 */
'use client';

import { useCallback, useState } from 'react';

export function useModalTarget<T>() {
 const [target, setTarget] = useState<T | null>(null);
 const [isOpen, setIsOpen] = useState(false);
 const show = useCallback((t: T) => { setTarget(t); setIsOpen(true); }, []);
 const close = useCallback(() => setIsOpen(false), []);
 return { target, isOpen, show, close };
}
