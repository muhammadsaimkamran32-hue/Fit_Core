// System settings: defaults, validation, merge, diff, maintenance logic. Sab pure functions (DB nahi) => test karna aasaan.
const LEVELS = ['info', 'success', 'warning', 'danger'];
const FEATURES = { aiCoach: 'AI Coach', aiFoodScanner: 'AI Food Scanner', aiWorkoutScanner: 'AI Workout Scanner' };

const DEFAULTS = {
  general: { appName: 'FitTrack', supportEmail: '' },
  maintenance: {
    enabled: false,
    title: "We'll be right back",
    message: 'FitTrack is down for a short maintenance. Your data is safe and we will be back soon.',
    startsAt: null,
    endsAt: null,
  },
  registration: { open: true, message: 'New sign-ups are paused for now. Please check back soon.' },
  banner: { enabled: false, level: 'info', text: '', link: '', linkLabel: '', dismissible: true, expiresAt: null },
  features: Object.fromEntries(Object.keys(FEATURES).map((k) => [k, true])),
};
const SECTIONS = Object.keys(DEFAULTS);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const clone = (o) => JSON.parse(JSON.stringify(o));
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

// DB mein jo hai + DEFAULTS => hamesha poora object (naye fields aane par purane documents bhi chalte hain)
function merge(stored) {
  const out = clone(DEFAULTS);
  if (!stored || typeof stored !== 'object') return out;
  SECTIONS.forEach((s) => {
    if (stored[s] && typeof stored[s] === 'object') Object.keys(out[s]).forEach((k) => { if (stored[s][k] !== undefined) out[s][k] = stored[s][k]; });
  });
  return out;
}

function parseDate(v) {
  if (v === null || v === '' || v === undefined) return { value: null };
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? { bad: true } : { value: d.toISOString() };
}

// input = { section: { key: value } } (partial). Sirf known sections / keys qubool, baqi ignore.
// Returns { errors: { 'section.key': msg }, value: poora naya settings object }
function validate(input = {}, current = DEFAULTS, now = new Date()) {
  const errors = {};
  const next = clone(merge(current));
  const set = (s, k, v) => { next[s][k] = v; };
  const has = (o, k) => o && typeof o === 'object' && k in o;

  const g = input.general;
  if (has(g, 'appName')) { const v = text(g.appName, 30); if (v.length < 2) errors['general.appName'] = 'App name must be 2 to 30 characters'; else set('general', 'appName', v); }
  if (has(g, 'supportEmail')) { const v = text(g.supportEmail, 120).toLowerCase(); if (v && !EMAIL.test(v)) errors['general.supportEmail'] = 'Enter a valid email address'; else set('general', 'supportEmail', v); }

  const m = input.maintenance;
  if (has(m, 'enabled')) set('maintenance', 'enabled', m.enabled === true);
  if (has(m, 'title')) { const v = text(m.title, 80); if (v.length < 3) errors['maintenance.title'] = 'Title must be at least 3 characters'; else set('maintenance', 'title', v); }
  if (has(m, 'message')) { const v = text(m.message, 400); if (v.length < 5) errors['maintenance.message'] = 'Message must be at least 5 characters'; else set('maintenance', 'message', v); }
  ['startsAt', 'endsAt'].forEach((k) => {
    if (!has(m, k)) return;
    const r = parseDate(m[k]);
    if (r.bad) errors[`maintenance.${k}`] = 'Enter a valid date and time'; else set('maintenance', k, r.value);
  });
  if (m) { // cross-field checks sirf tab jab maintenance section bheja gaya ho
    const t = next.maintenance;
    if (t.startsAt && t.endsAt && new Date(t.endsAt) <= new Date(t.startsAt)) errors['maintenance.endsAt'] = 'End time must be after the start time';
    else if (t.enabled && t.endsAt && new Date(t.endsAt) <= now) errors['maintenance.endsAt'] = 'End time is already in the past';
  }

  const r = input.registration;
  if (has(r, 'open')) set('registration', 'open', r.open === true);
  if (has(r, 'message')) { const v = text(r.message, 200); if (v.length < 5) errors['registration.message'] = 'Message must be at least 5 characters'; else set('registration', 'message', v); }

  const b = input.banner;
  if (has(b, 'enabled')) set('banner', 'enabled', b.enabled === true);
  if (has(b, 'level')) { if (!LEVELS.includes(b.level)) errors['banner.level'] = 'Choose a valid style'; else set('banner', 'level', b.level); }
  if (has(b, 'text')) set('banner', 'text', text(b.text, 200));
  if (has(b, 'link')) { const v = text(b.link, 300); if (v && !/^(\/|https:\/\/)/.test(v)) errors['banner.link'] = 'Link must start with / or https://'; else set('banner', 'link', v); }
  if (has(b, 'linkLabel')) set('banner', 'linkLabel', text(b.linkLabel, 24));
  if (has(b, 'dismissible')) set('banner', 'dismissible', b.dismissible === true);
  if (has(b, 'expiresAt')) { const d = parseDate(b.expiresAt); if (d.bad) errors['banner.expiresAt'] = 'Enter a valid date and time'; else set('banner', 'expiresAt', d.value); }
  if (b) {
    const t = next.banner;
    if (t.enabled && t.text.length < 3) errors['banner.text'] = 'Write the announcement text (at least 3 characters)';
    if (t.enabled && t.link && !t.linkLabel) next.banner.linkLabel = 'Learn more';
    if (t.enabled && t.expiresAt && new Date(t.expiresAt) <= now) errors['banner.expiresAt'] = 'Expiry is already in the past';
  }

  const f = input.features;
  Object.keys(FEATURES).forEach((k) => { if (has(f, k)) set('features', k, f[k] === true); });

  return { errors, value: next };
}

// before/after => [{ path, from, to }] (audit log + "kuch badla ya nahi" check)
function diff(before, after) {
  const out = [];
  SECTIONS.forEach((s) => Object.keys(DEFAULTS[s]).forEach((k) => {
    const a = before?.[s]?.[k];
    const b = after?.[s]?.[k];
    if (JSON.stringify(a) !== JSON.stringify(b)) out.push({ path: `${s}.${k}`, from: a, to: b });
  }));
  return out;
}

// Risky changes ke liye reason zaroori: maintenance on/off, sign-ups band, koi feature band
const riskyChanges = (changes) => changes.filter((c) => c.path === 'maintenance.enabled' || (c.path === 'registration.open' && c.to === false) || (c.path.startsWith('features.') && c.to === false));

const isMaintenanceActive = (s, now = new Date()) => {
  const m = s.maintenance;
  if (!m.enabled) return false;
  if (m.startsAt && new Date(m.startsAt) > now) return false; // scheduled, abhi shuru nahi
  if (m.endsAt && new Date(m.endsAt) <= now) return false; // end time guzar gaya => khud khul jata hai
  return true;
};
const isMaintenanceUpcoming = (s, now = new Date()) => !!(s.maintenance.enabled && s.maintenance.startsAt && new Date(s.maintenance.startsAt) > now);
const isBannerActive = (s, now = new Date()) => !!(s.banner.enabled && s.banner.text && (!s.banner.expiresAt || new Date(s.banner.expiresAt) > now));

// Login se pehle bhi dikhne wala (public) hissa: koi private cheez nahi
function publicView(s, now = new Date()) {
  const m = s.maintenance;
  return {
    serverTime: now.toISOString(),
    general: { appName: s.general.appName, supportEmail: s.general.supportEmail },
    maintenance: { active: isMaintenanceActive(s, now), upcoming: isMaintenanceUpcoming(s, now), title: m.title, message: m.message, startsAt: m.startsAt, endsAt: m.endsAt },
    registration: { open: s.registration.open, message: s.registration.message },
    banner: isBannerActive(s, now) ? { ...s.banner, id: `${s.banner.level}:${s.banner.text}:${s.banner.expiresAt || ''}` } : null,
    features: s.features,
  };
}

module.exports = { LEVELS, FEATURES, DEFAULTS, SECTIONS, merge, validate, diff, riskyChanges, isMaintenanceActive, isMaintenanceUpcoming, isBannerActive, publicView, clone };