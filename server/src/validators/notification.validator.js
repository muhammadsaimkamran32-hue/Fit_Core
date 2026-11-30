const { GROUP_KEYS } = require('../config/notificationGroups');

const hhmm = (v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v || '');

exports.settings = (req) => {
  const b = req.body || {};
  const e = {};
  if (typeof b.sound !== 'boolean') e.sound = 'Invalid value';
  if (typeof b.popup !== 'boolean') e.popup = 'Invalid value';
  if (typeof b.browserPush !== 'boolean') e.browserPush = 'Invalid value';
  if (typeof b.emailHigh !== 'boolean') e.emailHigh = 'Invalid value';
  if (!(Number(b.volume) >= 0 && Number(b.volume) <= 1)) e.volume = 'Volume must be between 0 and 1';
  if (!Array.isArray(b.muted) || b.muted.some((m) => !GROUP_KEYS.includes(m))) e.muted = 'Invalid group';
  const q = b.quiet;
  if (!q || typeof q.enabled !== 'boolean' || !hhmm(q.start) || !hhmm(q.end)) e.quiet = 'Choose valid quiet hours';
  return e;
};