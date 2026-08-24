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
