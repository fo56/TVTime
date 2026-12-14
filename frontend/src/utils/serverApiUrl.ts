/**
 * Base API URL for fetches that run on the Next.js *server* (server components).
 *
 * Why this exists: NEXT_PUBLIC_API_URL is the address the *browser* uses
 * (http://localhost:8000/api). Inside docker, "localhost" in the web container
 * is the web container itself, not the api — so server-side fetches need the
 * docker-network address instead, passed in at runtime as API_INTERNAL_URL
 * (see docker-compose.yml). Outside docker it is unset and we fall back to the
 * public URL, so `npm run dev` keeps working unchanged.
 *
 * Do NOT import this in client components — API_INTERNAL_URL is not exposed to
 * the browser and wouldn't be reachable from there anyway.
 */
export const SERVER_API_URL =
 process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL;
