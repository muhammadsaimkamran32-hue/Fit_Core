const mongoose = require('mongoose');

const schema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, index: true }, // raw token DB mein nahi, sirf hash
    expiresAt: { type: Date, required: true },
    usedAt: Date,
  },
  { timestamps: true }
);
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 3600 }); // purane records auto delete

module.exports = mongoose.model('PasswordReset', schema);const { str, isEmail, usernameIssue, passwordIssue } = require('../utils/sanitize');

exports.register = (req) => {
  const b = req.body || {};
  const e = {};
  const name = str(b.name);
  const username = str(b.username).toLowerCase();
  if (name.length < 2 || name.length > 60) e.name = 'Full name must be 2 to 60 characters';
  const u = usernameIssue(username);
  if (u) e.username = u;
  if (!isEmail(str(b.email).toLowerCase())) e.email = 'Enter a valid email address';
  const p = passwordIssue(b.password);
  if (p) e.password = p;
  else if (b.password !== b.confirmPassword) e.confirmPassword = 'Passwords do not match';
  return e;
};

exports.login = (req) => {
  const b = req.body || {};
  const e = {};
  if (!str(b.identifier)) e.identifier = 'Username or email is required';
  if (!b.password) e.password = 'Password is required';
  return e;
};

exports.forgot = (req) => (isEmail(str(req.body?.email).toLowerCase()) ? {} : { email: 'Enter a valid email address' });

exports.reset = (req) => {
  const b = req.body || {};
  const e = {};
  if (!str(b.token)) e.token = 'Reset link is invalid';
  const p = passwordIssue(b.password);
  if (p) e.password = p;
  else if (b.password !== b.confirmPassword) e.confirmPassword = 'Passwords do not match';
  return e;
};