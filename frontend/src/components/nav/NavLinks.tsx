/**
 * Top-nav page links. On wide screens the current page sits on a pill that
 * slides between links as you navigate; on phones the links fold into a menu
 * button (CSS in components.css decides which one shows).
 */
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { usePresence } from '@/hooks/usePresence';

const LINKS = [
 // Shows before Movies, the same order as the dashboard and everywhere else
 { href: '/shows', label: 'Shows' },
 { href: '/movies', label: 'Movies' },
 { href: '/lists', label: 'Lists' },
 { href: '/recap', label: 'Recap' },
];

function isActive(pathname: string, href: string) {
 return pathname === href || pathname.startsWith(`${href}/`);
}

// useLayoutEffect warns during server render; the effect only matters in the browser
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export default function NavLinks() {
 const pathname = usePathname();
 const containerRef = useRef<HTMLDivElement>(null);
 const [pill, setPill] = useState<{ x: number; width: number; visible: boolean; animate: boolean }>({ x: 0, width: 0, visible: false, animate: false });

 const [menuOpen, setMenuOpen] = useState(false);
 const menu = usePresence(menuOpen, 120);
 const menuRef = useRef<HTMLDivElement>(null);

 // Move the pill under the active link (and keep it there when fonts load or the window resizes)
 useIsoLayoutEffect(() => {
  const container = containerRef.current;
  if (!container) return;
  const place = () => {
   const active = container.querySelector<HTMLElement>('[aria-current="page"]');
   setPill(prev => active
    ? { x: active.offsetLeft, width: active.offsetWidth, visible: true, animate: prev.visible }
    : { ...prev, visible: false, animate: true });
  };
  place();
  const observer = new ResizeObserver(place);
  observer.observe(container);
  return () => observer.disconnect();
 }, [pathname]);

 // Close the phone menu on navigation (checked during render), outside click, or Escape
 const [menuPath, setMenuPath] = useState(pathname);
 if (menuPath !== pathname) {
  setMenuPath(pathname);
  setMenuOpen(false);
 }
 useEffect(() => {
  if (!menuOpen) return;
  const onDown = (e: MouseEvent) => {
   if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
  };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false); };
  document.addEventListener('mousedown', onDown);
  document.addEventListener('keydown', onKey);
  return () => {
   document.removeEventListener('mousedown', onDown);
   document.removeEventListener('keydown', onKey);
  };
 }, [menuOpen]);

 return (
  <>
   <div className="nav-links" ref={containerRef}>
    <span
     className="nav-indicator"
     aria-hidden="true"
     style={{
      width: pill.width,
      transform: `translateX(${pill.x}px)`,
      opacity: pill.visible ? 1 : 0,
      transition: pill.animate ? undefined : 'none',
     }}
    />
    {LINKS.map(link => (
     <Link
      key={link.href}
      href={link.href}
      className="nav-link"
      aria-current={isActive(pathname, link.href) ? 'page' : undefined}
     >
      {link.label}
     </Link>
    ))}
   </div>

   <div ref={menuRef} className="nav-menu-button">
    <button
     className="btn-icon-circular"
     aria-label={menuOpen ? 'Close menu' : 'Open menu'}
     aria-expanded={menuOpen}
     onClick={() => setMenuOpen(o => !o)}
    >
     {menuOpen ? <X size={18} /> : <Menu size={18} />}
    </button>
    {menu.mounted && (
     <nav className="nav-sheet popover" data-closing={menu.closing} aria-label="Pages">
      {LINKS.map(link => (
       <Link
        key={link.href}
        href={link.href}
        className="nav-link"
        aria-current={isActive(pathname, link.href) ? 'page' : undefined}
       >
        {link.label}
       </Link>
      ))}
     </nav>
    )}
   </div>
  </>
 );
}
