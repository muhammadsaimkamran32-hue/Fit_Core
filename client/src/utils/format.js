export const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('') || '?';
export const formatDate = (d, opts = { month: 'short', day: 'numeric', year: 'numeric' }) => (d ? new Date(d).toLocaleDateString('en-US', opts) : '-');
export const formatShort = (d) => formatDate(d, { month: 'short', day: 'numeric' });
export const formatDateTime = (d) => (d ? new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '-');
export const timeAgo = (d) => {
  if (!d) return '-';
  const s = Math.floor((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 172800) return 'Yesterday';
  return formatShort(d);
};
// "Today, 9:12 AM" ya "Nov 8, 9:12 AM"
export const lastLogin = (d) => {
  if (!d) return 'Never';
  const date = new Date(d);
  return date.toDateString() === new Date().toDateString() ? `Today, ${date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}` : formatDateTime(d);
};
export const number = (n) => (n ?? 0).toLocaleString('en-US');