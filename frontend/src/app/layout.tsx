/**
 * Global application layout.
 * Provides the top navigation bar, search bar, theme toggle, route progress bar, and base HTML structure.
 * Each page is wrapped by app/template.tsx, which plays the page-enter animation.
 * Includes a blocking script in <head> to prevent theme flickering on load.
 */
import type { Metadata } from "next";
import "./globals.css";
import Link from "next/link";
import ThemeToggle from "@/components/ui/ThemeToggle";
import SearchBar from "@/components/search/SearchBar";
import SettingsDropdown from "@/components/settings/SettingsDropdown";
import NavLinks from "@/components/nav/NavLinks";
import RouteProgress from "@/components/nav/RouteProgress";
import { Suspense } from "react";
import { Toaster } from 'react-hot-toast';
import { ConfirmHost } from "@/components/ui/ConfirmDialog";

export const metadata: Metadata = {
 // Pages set their own title ("Shows"); the template adds the app name
 title: { default: "TVTime", template: "%s · TVTime" },
 description: "Your own TV and movie tracker",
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
       fontSize: 'var(--typography-body-sm)',
       boxShadow: 'var(--shadow-md)',
      },
      success: { iconTheme: { primary: 'var(--accent-green-ink)', secondary: 'var(--accent-green)' } },
      error: { iconTheme: { primary: 'var(--accent-red-ink)', secondary: 'var(--accent-red)' } },
     }}
    />
    <Suspense fallback={null}>
     <RouteProgress />
    </Suspense>
    <nav className="top-nav" suppressHydrationWarning>
     <div className="nav-left">
      <Link href="/" className="top-nav-logo">
       TV Time
      </Link>
     </div>
     
     <div className="nav-center">
      <SearchBar />
     </div>

     <div className="nav-right">
      <NavLinks />
      <ThemeToggle />
      <SettingsDropdown />
     </div>
    </nav>
    {children}
    <ConfirmHost />
   </body>
  </html>
 );
}
