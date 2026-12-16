/**
 * The one way the browser talks to the API: builds the URL, sends JSON, and
 * turns every failure (network, non-2xx status, `{status: "error"}` body) into
 * a thrown ApiError, so callers can't forget to check and a failed save never
 * looks like a click that did nothing.
 *
 * Does not show toasts or touch React state; callers decide what to do with
 * the error (see `errorMessage` for the text to show).
 *
 * Server components use SERVER_API_URL (utils/serverApiUrl.ts) instead.
 */

export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

export class ApiError extends Error {
 status: number;
 constructor(message: string, status: number) {
  super(message);
  this.name = 'ApiError';
  this.status = status;
 }
}

interface ApiOptions {
 method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
 /** Sent as JSON. */
 json?: unknown;
 /** Sent as multipart form data (file uploads). */
 form?: FormData;
 signal?: AbortSignal;
}

/** Pulls a readable message out of FastAPI's `detail` (string or validation list). */
function messageFrom(data: unknown, fallback: string): string {
 if (data && typeof data === 'object') {
  const d = data as { detail?: unknown; message?: unknown };
  if (typeof d.detail === 'string') return d.detail;
  if (Array.isArray(d.detail) && d.detail.length > 0) {
   const first = d.detail[0] as { msg?: unknown };
   if (typeof first?.msg === 'string') return first.msg;
  }
  if (typeof d.message === 'string') return d.message;
 }
 return fallback;
}

/**
 * Calls `${API_URL}${path}` and returns the parsed JSON body.
 * Throws ApiError on a network failure, a non-2xx status, or a body whose
 * `status` is "error". AbortError from `signal` is re-thrown untouched.
 */
export async function api<T = unknown>(path: string, opts: ApiOptions = {}): Promise<T> {
 const { method = opts.json !== undefined || opts.form ? 'POST' : 'GET', json, form, signal } = opts;
 let res: Response;
 try {
  res = await fetch(`${API_URL}${path}`, {
   method,
   signal,
   headers: json !== undefined ? { 'Content-Type': 'application/json' } : undefined,
   body: json !== undefined ? JSON.stringify(json) : form,
  });
 } catch (err) {
  if (err instanceof DOMException && err.name === 'AbortError') throw err;
  throw new ApiError("Can't reach the TVTime server. Is it running?", 0);
 }

 const text = await res.text();
 let data: unknown = null;
 if (text) {
  try { data = JSON.parse(text); } catch { data = text; }
 }

 if (!res.ok) throw new ApiError(messageFrom(data, `Request failed (${res.status})`), res.status);
 if (data && typeof data === 'object' && (data as { status?: unknown }).status === 'error') {
  throw new ApiError(messageFrom(data, 'Something went wrong'), res.status);
 }
 return data as T;
}

/** The text to show a person for any thrown value. */
export function errorMessage(err: unknown, fallback = 'Something went wrong'): string {
 if (err instanceof Error && err.message) return err.message;
 if (typeof err === 'string' && err) return err;
 return fallback;
}

/** True for the error a fetch throws when its AbortSignal fires. */
export function isAbort(err: unknown): boolean {
 return err instanceof DOMException && err.name === 'AbortError';
}

/** Tells every data hook to re-fetch. Fire after any change to the library. */
export function notifyLibraryUpdated() {
 window.dispatchEvent(new Event('library-updated'));
}
