export function formatTime(minutes: number): string {
 if (!minutes) return "0 minutes";
 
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
 if (years > 0) parts.push(`${years} years`);
 if (months > 0) parts.push(`${months} months`);
 if (days > 0) parts.push(`${days} days`);
 if (hours > 0) parts.push(`${hours} hours`);
 if (mins > 0 || parts.length === 0) parts.push(`${mins} minutes`);
 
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
