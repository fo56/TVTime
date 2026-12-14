/**
 * Formats a past timestamp as a short relative phrase ("just now", "3 days ago",
 * "2 yr. ago") using the browser's Intl.RelativeTimeFormat, so wording follows
 * the user's locale. Does not handle future dates (watch history is always past).
 */

// Largest unit first: the first unit the elapsed time reaches is the one shown.
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
 ['year', 365 * 24 * 60 * 60],
 ['month', 30 * 24 * 60 * 60],
 ['week', 7 * 24 * 60 * 60],
 ['day', 24 * 60 * 60],
 ['hour', 60 * 60],
 ['minute', 60],
];

// 'short' style ("3 min. ago", "2 yr. ago") so it fits on one line under small poster tiles
const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto', style: 'short' });

export function formatRelativeTime(isoDate: string, now: Date = new Date()): string {
 const elapsedSeconds = Math.max(0, (now.getTime() - new Date(isoDate).getTime()) / 1000);
 for (const [unit, secondsInUnit] of UNITS) {
  if (elapsedSeconds >= secondsInUnit) {
   return formatter.format(-Math.floor(elapsedSeconds / secondsInUnit), unit);
  }
 }
 return 'just now';
}
