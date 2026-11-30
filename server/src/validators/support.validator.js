const { str, isEmail } = require('../utils/sanitize');

exports.contact = (req) => {
  const b = req.body || {};
  const e = {};
  if (str(b.name).length < 2) e.name = 'Please enter your name';
  if (!isEmail(str(b.email).toLowerCase())) e.email = 'Enter a valid email address';
  if (str(b.message).length < 10) e.message = 'Message must be at least 10 characters';
  if (str(b.message).length > 2000) e.message = 'Message is too long (max 2000)';
  return e;
}; 