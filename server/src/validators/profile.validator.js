const { str, isEmail } = require('../utils/sanitize');

exports.update = (req) => {
  const b = req.body || {};
  const e = {};
  const name = str(b.name);
  if (name.length < 2 || name.length > 60) e.name = 'Full name must be 2 to 60 characters';
  if (!isEmail(str(b.email).toLowerCase())) e.email = 'Enter a valid email address';
  if (str(b.location).length > 80) e.location = 'Location is too long (max 80)';
  if (str(b.bio).length > 300) e.bio = 'About me is too long (max 300)';
  if (b.dateOfBirth) {
    const d = new Date(b.dateOfBirth);
    const age = (Date.now() - d.getTime()) / (365.25 * 86400000);
    if (Number.isNaN(d.getTime()) || age < 13 || age > 110) e.dateOfBirth = 'Enter a valid date of birth (13+ years)';
  }
  const num = (v, min, max, key, label) => {
    if (v === '' || v === null || v === undefined) return;
    const n = Number(v);
    if (Number.isNaN(n) || n < min || n > max) e[key] = `${label} must be between ${min} and ${max}`;
  };
  num(b.heightCm, 50, 260, 'heightCm', 'Height');
  num(b.currentWeightKg, 20, 400, 'currentWeightKg', 'Weight');
  return e;
};