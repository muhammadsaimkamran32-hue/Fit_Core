const User = require('../../models/User');
const PasswordReset = require('../../models/PasswordReset');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { str, usernameIssue } = require('../../utils/sanitize');
const { removeUpload } = require('../../utils/fileHelpers');
const token = require('../../services/token.service');
const email = require('../../services/email.service');
const env = require('../../config/env');
const settingsService = require('../../services/settings.service');
const { USER_COOKIE } = require('../../config/constants');

const DAY = 86400000;

// JWT banao + httpOnly cookie mein rakho. remember=true => 30 din, warna browser band hote hi khatam
function startSession(res, user, remember) {
  const days = remember ? 30 : 1;
  const jwt = token.signToken(user, 'user', `${days}d`);
  token.setAuthCookie(res, USER_COOKIE, jwt, { persistent: remember, maxAgeMs: days * DAY });
}

// POST /api/auth/register
exports.register = asyncHandler(async (req, res) => {
    const sys = await settingsService.get();
  if (!sys.registration.open) {
    if (req.file) removeUpload(`/uploads/avatars/${req.file.filename}`);
    throw new ApiError(403, sys.registration.message, { code: 'REGISTRATION_CLOSED' });
  }
  const name = str(req.body.name);
  const username = str(req.body.username).toLowerCase();
  const mail = str(req.body.email).toLowerCase();

  const [uTaken, eTaken] = await Promise.all([User.exists({ username }), User.exists({ email: mail })]);
  if (uTaken || eTaken) {
    if (req.file) removeUpload(`/uploads/avatars/${req.file.filename}`);
    const errors = {};
    if (uTaken) errors.username = 'This username is already taken';
    if (eTaken) errors.email = 'An account with this email already exists';
    throw new ApiError(409, Object.values(errors)[0], { code: 'DUPLICATE', errors });
  }

  const user = await User.create({
    name,
    username,
    email: mail,
    passwordHash: await User.hashPassword(req.body.password),
    role: 'user',
    status: 'active',
    avatarUrl: req.file ? `/uploads/avatars/${req.file.filename}` : '',
    lastLoginAt: new Date(),
    statusHistory: [{ status: 'active', reason: 'Account created', at: new Date() }],
  });
  startSession(res, user, false);
  ok(res, { user }, 'Account created', 201);
});

// GET /api/auth/username-available?username=
exports.usernameAvailable = asyncHandler(async (req, res) => {
  const username = str(req.query.username).toLowerCase();
  const issue = usernameIssue(username);
  if (issue) return ok(res, { available: false, message: issue });
  const taken = await User.exists({ username });
  ok(res, { available: !taken, message: taken ? 'Username is already taken' : 'Username is available' });
});

// POST /api/auth/login
exports.login = asyncHandler(async (req, res) => {
  const identifier = str(req.body.identifier).toLowerCase();
  const user = await User.findOne({ $or: [{ username: identifier }, { email: identifier }] }).select('+passwordHash');
  const valid = user && (await user.comparePassword(req.body.password));
  if (!valid) throw new ApiError(401, 'Invalid username or password.', { code: 'INVALID_CREDENTIALS' });
  if (user.role !== 'user') throw new ApiError(403, 'This account signs in through the Owner Console.', { code: 'WRONG_AREA' });
  if (user.status !== 'active') {
    throw new ApiError(403, `Your account is ${user.status}. Please contact support.`, { code: `ACCOUNT_${user.status.toUpperCase()}` });
  }

  user.lastLoginAt = new Date();
  await user.save();
  startSession(res, user, !!req.body.remember);
  ok(res, { user }, 'Signed in');
});

// POST /api/auth/logout
exports.logout = (_req, res) => {
  token.clearAuthCookie(res, USER_COOKIE);
  ok(res, null, 'Signed out');
};

// GET /api/auth/me
exports.me = (req, res) => ok(res, { user: req.user });

// POST /api/auth/forgot-password  (hamesha same response => email enumeration nahi)
// POST /api/auth/forgot-password  (hamesha same response => email enumeration nahi)
exports.forgotPassword = asyncHandler(async (req, res) => {
  const mail = str(req.body.email).toLowerCase();
  const user = await User.findOne({ email: mail, role: 'user', status: 'active' });
  if (user) {
    await PasswordReset.deleteMany({ userId: user._id }); // purane links invalid
    const raw = token.randomToken();
    await PasswordReset.create({ userId: user._id, tokenHash: token.sha256(raw), expiresAt: new Date(Date.now() + 30 * 60000) });
    const link = `${env.clientUrl}/reset-password?token=${raw}`;
    try {
      await email.sendMail({ to: user.email, ...email.resetPasswordEmail({ name: user.name, link, minutes: 30 }) });
    } catch (err) {
      console.error('Reset email failed:', err.message);
    }
  } else if (!env.isProd) {
    // Sirf development: terminal mein wajah dikhata hai (client ko jawab phir bhi same jata hai)
    console.log(`ℹ️  [DEV] forgot-password: "${mail}" ka koi active user is database mein nahi hai.`);
  }
  ok(res, null, 'If an account exists for this email, a reset link has been sent.');
});

// POST /api/auth/reset-password
exports.resetPassword = asyncHandler(async (req, res) => {
  const record = await PasswordReset.findOne({ tokenHash: token.sha256(str(req.body.token)), usedAt: null, expiresAt: { $gt: new Date() } });
  if (!record) throw new ApiError(400, 'This reset link is invalid or has expired.', { code: 'INVALID_TOKEN' });
  const user = await User.findById(record.userId);
  if (!user) throw new ApiError(400, 'This reset link is invalid or has expired.', { code: 'INVALID_TOKEN' });
  user.passwordHash = await User.hashPassword(req.body.password);
  await user.save();
  record.usedAt = new Date(); // link sirf ek baar chalta hai
  await record.save();
  ok(res, null, 'Password updated. You can sign in now.');
});