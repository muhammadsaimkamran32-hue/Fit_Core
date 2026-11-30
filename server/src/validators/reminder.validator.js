const { str } = require('../utils/sanitize');
const { TYPE_KEYS } = require('../config/reminderTypes');

exports.reminder = (req) => {
  const b = req.body || {};
  const e = {};
  if (!TYPE_KEYS.includes(b.type)) e.type = 'Choose a reminder type';
  const t = str(b.title);
  if (t.length < 2 || t.length > 60) e.title = 'Title must be 2 to 60 characters';
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(str(b.time))) e.time = 'Choose a valid time';
  if (!Array.isArray(b.days) || !b.days.length || b.days.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) e.days = 'Choose at least one day';
  if (str(b.message).length > 120) e.message = 'Message is too long (max 120)';
  return e;
};