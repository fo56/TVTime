/**
 * Gives the Lists page its browser tab title. The page is a client component,
 * which can't export metadata itself.
 */
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Lists' };

export default function ListsLayout({ children }: { children: React.ReactNode }) {
 return children;
}
