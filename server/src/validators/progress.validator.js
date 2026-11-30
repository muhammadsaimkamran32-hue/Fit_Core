const { str } = require('../utils/sanitize');
const { METRICS, PR_KINDS } = require('../config/metrics');

const validDate = (v) => { const d = new Date(v); return !Number.isNaN(d.getTime()) && d.getTime() <= Date.now() + 86400000 && d.getTime() > Date.now() - 20 * 365 * 86400000; };

exports.record = (req) => {
  const b = req.body || {};
  const e = {};
  const m = METRICS[b.metric];
  if (!m) e.metric = 'Choose a metric';
  const v = Number(b.value);
  if (b.value === '' || b.value == null || Number.isNaN(v)) e.value = 'Enter a value';
  else if (m && (v < m.min || v > m.max)) e.value = `${m.label} must be ${m.min} to ${m.max} ${m.unit}`;
  if (!validDate(b.date)) e.date = 'Choose a valid date';
  if (str(b.note).length > 100) e.note = 'Note is too long (max 100)';
  return e;
};

exports.pr = (req) => {
  const b = req.body || {};
  const e = {};
  const n = str(b.name);
  if (n.length < 2 || n.length > 40) e.name = 'Name must be 2 to 40 characters';
  const k = PR_KINDS[b.kind];
  if (!k) e.kind = 'Choose a type';
  const v = Number(b.value);
  if (b.value === '' || b.value == null || Number.isNaN(v) || v <= 0) e.value = 'Enter a value';
  else if (k && v > k.max) e.value = 'Value is too large';
  if (!validDate(b.date)) e.date = 'Choose a valid date';
  if (str(b.note).length > 100) e.note = 'Note is too long (max 100)';
  return e;
};