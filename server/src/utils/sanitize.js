const { RESERVED_USERNAMES } = require('../config/constants');

exports.str = (v) => (typeof v === 'string' ? v.trim() : '');
exports.escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
exports.isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) && v.length <= 120;
exports.usernameIssue = (v) => {
  if (!v) return 'Username is required';
  if (v.length < 3 || v.length > 20) return 'Username must be 3 to 20 characters';
  if (!/^[a-z0-9_.]+$/.test(v)) return 'Use only lowercase letters, numbers, dot and underscore';
  if (RESERVED_USERNAMES.includes(v)) return 'This username is reserved';
  return null;
};
exports.passwordIssue = (v) => {
  if (!v) return 'Password is required';
  if (v.length < 8) return 'Password must be at least 8 characters';
  if (v.length > 64) return 'Password is too long';
  if (!/[a-z]/.test(v) || !/[A-Z]/.test(v) || !/\d/.test(v)) return 'Use upper case, lower case and a number';
  return null;
};
exports.csvCell = (v) => {
  let s = v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@]/.test(s)) s = `'${s}`; // CSV formula injection se bachao
  return `"${s.replace(/"/g, '""')}"`;
};