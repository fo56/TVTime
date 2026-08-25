/**
 * Global application layout.
 * Provides the top navigation bar, search bar, theme toggle, and base HTML structure.
 * Includes a blocking script in <head> to prevent theme flickering on load.
 */
import type { Metadata } from "next";
import "./globals.css";
import Link from "next/link";
import ThemeToggle from "@/components/ui/ThemeToggle";
import SearchBar from "@/components/search/SearchBar";
import SettingsDropdown from "@/components/settings/SettingsDropdown";
import { Toaster } from 'react-hot-toast';

export const metadata: Metadata = {
 title: "TVTime Export Library",
 description: "A beautiful interface for your TVTime data",
};

export default function RootLayout({
 children,
}: Readonly<{
 children: React.ReactNode;
}>) {
 return (
  <html lang="en" suppressHydrationWarning>
   <head>
   </head>
   <body>
    <script dangerouslySetInnerHTML={{ __html: `
     (function() {
      try {
       var stored = localStorage.getItem('theme');
       if (stored === 'dark' || stored === 'light') {
        document.documentElement.setAttribute('data-theme', stored);
       } else if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
        document.documentElement.setAttribute('data-theme', 'dark');
       } else {
        document.documentElement.setAttribute('data-theme', 'light');
       }
      } catch (e) {}
     })();
    `}} />
    <Toaster 
     position="bottom-center"
     toastOptions={{
      style: {
       background: 'var(--colors-surface)',
       color: 'var(--colors-ink)',
       border: '1px solid var(--colors-hairline)',
       borderRadius: 'var(--rounded-md)',
       fontFamily: 'var(--font-sans)',
      }
     }}
    />
    <nav className="top-nav">
     <div style={{ flex: 1, display: 'flex', minWidth: '150px' }}>
      <Link href="/" className="top-nav-logo">
       TV Time
      </Link>
     </div>
     
     <div style={{ flex: 2, display: 'flex', justifyContent: 'center' }}>
      <SearchBar />
     </div>

     <div style={{ flex: 1, display: 'flex', gap: 'var(--spacing-xs)', alignItems: 'center', minWidth: '150px', justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
      <Link href="/movies" className="nav-link">Movies</Link>
      <Link href="/shows" className="nav-link">Shows</Link>
      <Link href="/lists" className="nav-link">Lists</Link>
      <ThemeToggle />
      <SettingsDropdown />
     </div>
    </nav>
    {children}
   </body>
  </html>
 );
}
