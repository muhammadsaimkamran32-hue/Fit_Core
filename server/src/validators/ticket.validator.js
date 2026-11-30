const { str } = require('../utils/sanitize');
const { CATEGORY_KEYS, PRIORITIES } = require('../config/support');

exports.create = (req) => {
  const b = req.body || {};
  const e = {};
  const s = str(b.subject);
  if (s.length < 3 || s.length > 100) e.subject = 'Subject must be 3 to 100 characters';
  if (!CATEGORY_KEYS.includes(b.category)) e.category = 'Choose a category';
  if (!PRIORITIES.includes(b.priority || 'normal')) e.priority = 'Choose a priority';
  const m = str(b.body);
  if (m.length < 10 || m.length > 2000) e.body = 'Please describe the issue in 10 to 2000 characters';
  return e;
};

exports.reply = (req) => {
  const m = str(req.body?.body);
  return m.length < 1 || m.length > 2000 ? { body: 'Message must be 1 to 2000 characters' } : {};
};