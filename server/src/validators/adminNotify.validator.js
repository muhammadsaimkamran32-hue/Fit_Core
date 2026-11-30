const { str } = require('../utils/sanitize');

const AUDIENCES = ['all', 'inactive', 'new', 'no_workout'];
const LINKS = ['', '/dashboard', '/workouts', '/nutrition', '/progress', '/analytics', '/reminders'];
const hhmm = (v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v || '');
exports.AUDIENCES = AUDIENCES;

exports.announcement = (req) => {
  const b = req.body || {};
  const e = {};
  const t = str(b.title);
  if (t.length < 2 || t.length > 80) e.title = 'Title must be 2 to 80 characters';
  const m = str(b.body);
  if (m.length < 2 || m.length > 300) e.body = 'Message must be 2 to 300 characters';
  if (!AUDIENCES.includes(b.audience)) e.audience = 'Choose an audience';
  if (!['normal', 'high'].includes(b.priority)) e.priority = 'Choose a priority';
  if (!LINKS.includes(b.link || '')) e.link = 'Choose a valid page';
  return e;
};

exports.rule = (req) => {
  const b = req.body || {};
  const e = {};
  if (typeof b.enabled !== 'boolean') e.enabled = 'Invalid value';
  if (!hhmm(b.time)) e.time = 'Choose a valid time';
  const t = str(b.title);
  if (t.length < 2 || t.length > 80) e.title = 'Title must be 2 to 80 characters';
  const m = str(b.message);
  if (m.length < 2 || m.length > 300) e.message = 'Message must be 2 to 300 characters';
  if (b.threshold !== undefined && !(Number.isInteger(Number(b.threshold)) && Number(b.threshold) >= 1 && Number(b.threshold) <= 60)) e.threshold = 'Must be 1 to 60';
  if (b.weekday !== undefined && !(Number.isInteger(Number(b.weekday)) && Number(b.weekday) >= 0 && Number(b.weekday) <= 6)) e.weekday = 'Choose a day';
  return e;
};