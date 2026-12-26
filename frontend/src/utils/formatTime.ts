export function formatTime(minutes: number): string {
 if (!minutes) return "0 minutes";

 const unit = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
 
 const MINS_IN_HOUR = 60;
 const MINS_IN_DAY = MINS_IN_HOUR * 24;
 const MINS_IN_MONTH = MINS_IN_DAY * 30;
 const MINS_IN_YEAR = MINS_IN_DAY * 365;

 const years = Math.floor(minutes / MINS_IN_YEAR);
 let remainder = minutes % MINS_IN_YEAR;
 
 const months = Math.floor(remainder / MINS_IN_MONTH);
 remainder = remainder % MINS_IN_MONTH;
 
 const days = Math.floor(remainder / MINS_IN_DAY);
 remainder = remainder % MINS_IN_DAY;
 
 const hours = Math.floor(remainder / MINS_IN_HOUR);
 const mins = remainder % MINS_IN_HOUR;

 const parts = [];
 if (years > 0) parts.push(unit(years, 'year'));
 if (months > 0) parts.push(unit(months, 'month'));
 if (days > 0) parts.push(unit(days, 'day'));
 if (hours > 0) parts.push(unit(hours, 'hour'));
 if (mins > 0 || parts.length === 0) parts.push(unit(mins, 'minute'));
 
 return parts.join(' ');
}

/**
 * Compact duration for tiles, chart axes and tooltips, where formatTime's
 * "2 days 4 hours 20 minutes" is too long: "45m", "3h 20m", "128h".
 * Past 100 hours the minutes are noise, so they're dropped.
 */
export function formatHours(minutes: number): string {
 if (!minutes) return '0h';
 const MINS_IN_HOUR = 60;
 const DROP_MINUTES_AFTER_HOURS = 100;
 const hours = Math.floor(minutes / MINS_IN_HOUR);
 const mins = Math.round(minutes % MINS_IN_HOUR);
 if (hours === 0) return `${mins}m`;
 if (hours >= DROP_MINUTES_AFTER_HOURS || mins === 0) return `${hours.toLocaleString()}h`;
 return `${hours}h ${mins}m`;
}

/**
 * Watch time in whole days and hours only, the one format the dashboard uses:
 * "125 days 4 hours", "3 hours", "0 hours". Rounded to the nearest hour.
 */
export function formatDaysHours(minutes: number): string {
 const totalHours = Math.round((minutes || 0) / 60);
 const days = Math.floor(totalHours / 24);
 const hours = totalHours % 24;
 const unit = (n: number, word: string) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;
 if (days === 0) return unit(hours, 'hour');
 return hours === 0 ? unit(days, 'day') : `${unit(days, 'day')} ${unit(hours, 'hour')}`;
}
