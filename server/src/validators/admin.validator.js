const { str, isEmail, usernameIssue, passwordIssue } = require('../utils/sanitize');

const STATUSES = ['active', 'suspended', 'deactivated'];
const reasonIssue = (r) =>
  str(r).length < 5 ? 'Reason is required (at least 5 characters)' : str(r).length > 300 ? 'Reason is too long (max 300)' : null;

exports.login = (req) => {
  const b = req.body || {};
  const e = {};
  if (!str(b.identifier)) e.identifier = 'Email or username is required';
  if (!b.password) e.password = 'Password is required';
  return e;
};

// Account status badalna: reason zaroori (audit log ke liye)
exports.status = (req) => {
  const e = {};
  if (!STATUSES.includes(req.body?.status)) e.status = 'Choose a valid status';
  const r = reasonIssue(req.body?.reason);
  if (r) e.reason = r;
  return e;
};

exports.editUser = (req) => {
  const b = req.body || {};
  const e = {};
  if (str(b.name).length < 2 || str(b.name).length > 60) e.name = 'Full name must be 2 to 60 characters';
  const u = usernameIssue(str(b.username).toLowerCase());
  if (u && !/reserved/.test(u)) e.username = u;
  if (!isEmail(str(b.email).toLowerCase())) e.email = 'Enter a valid email address';
  if (b.status && !STATUSES.includes(b.status) && b.status !== 'pending') e.status = 'Choose a valid status';
  const r = reasonIssue(b.reason);
  if (r) e.reason = r;
  return e;
};



// OTP step
exports.verifyOtp = (req) => {
  const b = req.body || {};
  const e = {};
  if (!str(b.challengeId)) e.challengeId = 'Session expired. Please sign in again.';
  if (!/^\d{6}$/.test(str(b.code))) e.code = 'Enter the 6-digit code';
  return e;
};

exports.resendOtp = (req) => (str(req.body?.challengeId) ? {} : { challengeId: 'Session expired. Please sign in again.' });



const ASSIGNABLE_ROLES = ['admin', 'support_agent'];

// Owner naya admin / support agent invite kare
exports.invite = (req) => {
  const b = req.body || {};
  const e = {};
  if (str(b.name).length < 2 || str(b.name).length > 60) e.name = 'Full name must be 2 to 60 characters';
  if (!isEmail(str(b.email).toLowerCase())) e.email = 'Enter a valid email address';
  if (!ASSIGNABLE_ROLES.includes(b.role)) e.role = 'Choose Admin or Support Agent';
  if (b.permissions !== undefined && (typeof b.permissions !== 'object' || b.permissions === null)) e.permissions = 'Invalid permissions';
  return e;
};

// Role / permissions badalna: reason zaroori (audit log ke liye)
exports.updateAdmin = (req) => {
  const b = req.body || {};
  const e = {};
  if (b.role !== undefined && !ASSIGNABLE_ROLES.includes(b.role)) e.role = 'Choose Admin or Support Agent';
  if (b.permissions !== undefined && (typeof b.permissions !== 'object' || b.permissions === null)) e.permissions = 'Invalid permissions';
  const r = reasonIssue(b.reason);
  if (r) e.reason = r;
  return e;
};

// Invite accept: naya password set karna
exports.acceptInvite = (req) => {
  const b = req.body || {};
  const e = {};
  if (!str(b.token)) e.token = 'Invite link is invalid';
  const p = passwordIssue(b.password);
  if (p) e.password = p;
  else if (b.password !== b.confirmPassword) e.confirmPassword = 'Passwords do not match';
  return e;
};



// My Account: profile
exports.accountProfile = (req) => {
  const n = str(req.body?.name);
  return n.length < 2 || n.length > 60 ? { name: 'Full name must be 2 to 60 characters' } : {};
};

// My Account: password change
exports.changePassword = (req) => {
  const b = req.body || {};
  const e = {};
  if (!b.currentPassword) e.currentPassword = 'Enter your current password';
  const p = passwordIssue(b.newPassword);
  if (p) e.newPassword = p;
  else if (b.newPassword !== b.confirmPassword) e.confirmPassword = 'Passwords do not match';
  return e;
};