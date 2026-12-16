/**
 * Date-only strings from the API ("2013-01-07": air dates, release dates).
 *
 * `new Date('2013-01-07')` is read as UTC midnight, so anywhere west of UTC
 * it lands on the evening before and shows one day early. These helpers read
 * the year, month and day as a local date instead.
 * Not for timestamps with a time part (watched_at etc.): those are real
 * instants and `new Date(...)` is right for them.
 */

/** "2013-01-07" → a Date at local midnight that day, or null if it doesn't parse. */
export function parseDateOnly(value: string | null | undefined): Date | null {
 if (!value) return null;
 const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
 if (!m) return null;
 return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

/** "Jan 7, 2013" in the reader's locale, or null. */
export function formatDateOnly(value: string | null | undefined, opts: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short', day: 'numeric' }): string | null {
 const d = parseDateOnly(value);
 return d ? d.toLocaleDateString(undefined, opts) : null;
}

/** Year of a date-only string, or null. */
export function yearOf(value: string | null | undefined): number | null {
 const d = parseDateOnly(value);
 return d ? d.getFullYear() : null;
}
