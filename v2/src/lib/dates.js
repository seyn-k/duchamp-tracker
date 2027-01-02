// Dates in the data are calendar days, so they are read and shown in UTC.
export const formatDate = iso =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso));

export function timeAgo(iso) {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso)) / 6e4));
  const say = (n, unit) => new Intl.RelativeTimeFormat('en-GB').format(-n, unit);
  return min < 60 ? say(min, 'minute') : min < 2880 ? say(Math.floor(min / 60), 'hour') : say(Math.floor(min / 1440), 'day');
}
