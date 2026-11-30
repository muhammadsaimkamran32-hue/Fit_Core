const mongoose = require('mongoose');
const User = require('../../models/User');
const AdminOtp = require('../../models/AdminOtp');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { str } = require('../../utils/sanitize');
const token = require('../../services/token.service');
const audit = require('../../services/audit.service');
const otp = require('../../services/otp.service');
const { ADMIN_COOKIE } = require('../../config/constants');
const { STAFF_ROLES } = require('../../config/roles');
const { effectivePermissions } = require('../../config/permissions');

const serialize = (user) => ({ ...user.toJSON(), permissions: effectivePermissions(user) });
const { MAX_ATTEMPTS, MAX_RESENDS, RESEND_SECONDS } = otp.limits;
const expired = () => new ApiError(410, 'This code has expired. Please sign in again.', { code: 'OTP_EXPIRED' });

async function loadChallenge(id) {
  if (!mongoose.isValidObjectId(id)) throw expired();
  const c = await AdminOtp.findById(id);
  if (!c || c.expiresAt < new Date()) throw expired();
  const user = await User.findById(c.userId);
  if (!user || user.status !== 'active' || !STAFF_ROLES.includes(user.role)) { await c.deleteOne(); throw expired(); }
  return { c, user };
}

// STEP 1: POST /api/admin/auth/login  -> password sahi ho to email par OTP, abhi session NAHI
exports.login = asyncHandler(async (req, res) => {
  const identifier = str(req.body.identifier).toLowerCase();
  const user = await User.findOne({ $or: [{ email: identifier }, { username: identifier }] }).select('+passwordHash');
  const staff = user && STAFF_ROLES.includes(user.role);
  const valid = staff && (await user.comparePassword(req.body.password));

  if (!valid) {
    if (staff) await audit.log(req, { actor: user, action: 'admin_login_failed', result: 'failed', targetType: 'auth', targetLabel: 'Wrong password' });
    throw new ApiError(401, 'Invalid credentials.', { code: 'INVALID_CREDENTIALS' });
  }
  if (user.status !== 'active') {
    await audit.log(req, { actor: user, action: 'admin_login_failed', result: 'denied', targetType: 'auth', targetLabel: `Account ${user.status}` });
    throw new ApiError(403, `This account is ${user.status}.`, { code: `ACCOUNT_${user.status.toUpperCase()}` });
  }

  await AdminOtp.deleteMany({ userId: user._id }); // purane challenges invalid
  const c = new AdminOtp({ userId: user._id, codeHash: 'pending', expiresAt: new Date(), ip: req.ip });
  await c.save();
  let sent;
  try { sent = await otp.issue(c, user); } catch (err) { await c.deleteOne(); throw err; }
  ok(res, otp.publicInfo(c, user, sent.delivered), 'Verification code sent');
});

// STEP 2: POST /api/admin/auth/verify-otp  { challengeId, code }
exports.verifyOtp = asyncHandler(async (req, res) => {
  const { c, user } = await loadChallenge(req.body.challengeId);
  if (c.attempts >= MAX_ATTEMPTS) { await c.deleteOne(); throw new ApiError(429, 'Too many wrong codes. Please sign in again.', { code: 'OTP_LOCKED' }); }

  if (!otp.matches(c, str(req.body.code))) {
    c.attempts += 1;
    await audit.log(req, { actor: user, action: 'admin_otp_failed', result: 'failed', targetType: 'auth', targetLabel: `Wrong code (${c.attempts}/${MAX_ATTEMPTS})` });
    if (c.attempts >= MAX_ATTEMPTS) { await c.deleteOne(); throw new ApiError(429, 'Too many wrong codes. Please sign in again.', { code: 'OTP_LOCKED' }); }
    await c.save();
    throw new ApiError(401, `Incorrect code. ${MAX_ATTEMPTS - c.attempts} attempt${MAX_ATTEMPTS - c.attempts === 1 ? '' : 's'} left.`, { code: 'OTP_INVALID', errors: { code: 'Incorrect code' } });
  }

  await c.deleteOne(); // code ek hi baar chalta hai
  user.lastLoginAt = new Date();
  await user.save();
  token.setAuthCookie(res, ADMIN_COOKIE, token.signToken(user, 'admin', '8h')); // session cookie
  await audit.log(req, { actor: user, action: 'admin_login', targetType: 'auth', targetLabel: 'Owner Console (OTP verified)' });
  ok(res, { user: serialize(user) }, 'Signed in');
});

// POST /api/admin/auth/resend-otp  { challengeId }
exports.resendOtp = asyncHandler(async (req, res) => {
  const { c, user } = await loadChallenge(req.body.challengeId);
  const wait = RESEND_SECONDS - Math.floor((Date.now() - c.lastSentAt) / 1000);
  if (wait > 0) throw new ApiError(429, `Please wait ${wait}s before requesting a new code.`, { code: 'OTP_COOLDOWN' });
  if (c.resendCount >= MAX_RESENDS) { await c.deleteOne(); throw new ApiError(429, 'Too many new codes requested. Please sign in again.', { code: 'OTP_LOCKED' }); }
  c.resendCount += 1;
  const sent = await otp.issue(c, user);
  ok(res, otp.publicInfo(c, user, sent.delivered), 'A new code has been sent');
});

exports.me = (req, res) => ok(res, { user: serialize(req.admin) });

exports.logout = asyncHandler(async (req, res) => {
  await audit.log(req, { action: 'admin_logout', targetType: 'auth', targetLabel: 'Owner Console' });
  token.clearAuthCookie(res, ADMIN_COOKIE);
  ok(res, null, 'Signed out');
});