export const pad = (n) => String(n).padStart(2, '0');
export const clone = (o) => JSON.parse(JSON.stringify(o));

// ISO => <input type="datetime-local"> value (local time)
export const toLocalInput = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export const fromLocalInput = (v) => {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

export const fmtDateTime = (iso) => (iso ? new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '-');
export const duration = (s) => {
  const d = Math.floor(s / 86400); const h = Math.floor((s % 86400) / 3600); const m = Math.floor((s % 3600) / 60);
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`;
};

export const SECTION_KEYS = ['general', 'maintenance', 'registration', 'banner', 'features'];
export const SECTION_LABEL = { general: 'General', maintenance: 'Maintenance', registration: 'Access', banner: 'Announcement', features: 'Features' };
export const TAB_OF_SECTION = { general: 'general', maintenance: 'maintenance', registration: 'access', banner: 'announcement', features: 'features' };
export const sectionChanged = (a, b, key) => JSON.stringify(a?.[key]) !== JSON.stringify(b?.[key]);

export const isMaintenanceLive = (m, now = Date.now()) => !!m.enabled && (!m.startsAt || new Date(m.startsAt) <= now) && (!m.endsAt || new Date(m.endsAt) > now);

// Jin badlavon ke liye reason chahiye (server ke riskyChanges jaisa)
export function riskyList(before, after, labels = {}) {
  const out = [];
  if (before.maintenance.enabled !== after.maintenance.enabled) out.push(after.maintenance.enabled ? 'Turn maintenance mode ON (users will see the maintenance page)' : 'Turn maintenance mode OFF');
  if (before.registration.open && !after.registration.open) out.push('Close new sign-ups');
  Object.keys(after.features).forEach((k) => { if (before.features[k] && !after.features[k]) out.push(`Turn off ${labels[k] || k}`); });
  return out;
}