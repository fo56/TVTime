/**
 * Web app manifest (served by Next.js at /manifest.webmanifest).
 * This is what lets Chrome/Edge offer "Install TVTime" — once installed, the app
 * gets its own desktop/start-menu/dock icon and opens in its own window with no
 * browser chrome, so it feels like a native app.
 * Does NOT register a service worker: there is no offline mode, the docker
 * containers still need to be running for the app to load.
 */
import type { MetadataRoute } from 'next';

// NOTE: colors mirror docs/design.md (light-mode canvas / primary). The manifest
// can't read CSS variables, so these are the only hardcoded colors in the app.
const CANVAS_COLOR = '#ffffff';
const PRIMARY_COLOR = '#000000';

export default function manifest(): MetadataRoute.Manifest {
 return {
  name: 'TVTime',
  short_name: 'TVTime',
  description: 'Your personal TV & movie tracker',
  start_url: '/',
  display: 'standalone',
  background_color: CANVAS_COLOR,
  theme_color: PRIMARY_COLOR,
  icons: [
   // TODO: placeholder "TV" icons — swap for a real logo once there is one.
   { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
   { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
   { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
 };
}
