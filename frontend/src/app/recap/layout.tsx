/**
 * Gives the Recap page its browser tab title. The page is a client component,
 * which can't export metadata itself.
 */
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Recap' };

export default function RecapLayout({ children }: { children: React.ReactNode }) {
 return children;
}
