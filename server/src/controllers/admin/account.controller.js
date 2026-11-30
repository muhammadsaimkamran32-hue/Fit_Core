const User = require('../../models/User');
const AuditLog = require('../../models/AuditLog');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { str } = require('../../utils/sanitize');
const { removeUpload } = require('../../utils/fileHelpers');
const token = require('../../services/token.service');
const audit = require('../../services/audit.service');
const { ADMIN_COOKIE } = require('../../config/constants');
const { effectivePermissions } = require('../../config/permissions');

// My Account (Owner / Admin / Support Agent apna hi account): profile + security
const serialize = (user) => ({ ...user.toJSON(), permissions: effectivePermissions(user) });
const SECURITY_ACTIONS = ['admin_login', 'admin_login_failed', 'admin_otp_failed', 'admin_logout', 'account_password_changed', 'account_password_failed', 'account_sessions_revoked'];
const sec = () => new Date(Math.floor(Date.now() / 1000) * 1000); // JWT iat seconds mein hota hai
const reissue = (res, user) => token.setAuthCookie(res, ADMIN_COOKIE, token.signToken(user, 'admin', '8h'));

// GET /api/admin/account
exports.get = asyncHandler(async (req, res) => {
  const recent = await AuditLog.find({ adminId: req.admin._id, action: { $in: SECURITY_ACTIONS } }).sort({ createdAt: -1 }).limit(10).select('actionLabel result targetLabel ip createdAt');
  ok(res, {
    user: serialize(req.admin),
    security: {
      lastLoginAt: req.admin.lastLoginAt || null,
      passwordChangedAt: req.admin.passwordChangedAt || null,
      recent: recent.map((r) => ({ id: String(r._id), label: r.actionLabel, result: r.result, detail: r.targetLabel || '', ip: r.ip || '', at: r.createdAt })),
    },
  });
});

// PUT /api/admin/account/profile  { name }
exports.updateProfile = asyncHandler(async (req, res) => {
  const name = str(req.body.name);
  if (name === req.admin.name) throw new ApiError(400, 'No changes to save.', { code: 'NO_CHANGE' });
  const before = req.admin.name;
  req.admin.name = name;
  await req.admin.save();
  await audit.log(req, { action: 'account_profile_updated', targetType: 'account', targetLabel: 'Own profile', meta: { name: { from: before, to: name } } });
  ok(res, { user: serialize(req.admin) }, 'Profile updated');
});

// POST /api/admin/account/avatar  (multipart: avatar)
exports.uploadAvatar = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(422, 'Choose a PNG or JPG image.', { code: 'VALIDATION_ERROR', errors: { avatar: 'Choose a PNG or JPG image' } });
  removeUpload(req.admin.avatarUrl); // purani photo disk se delete
  req.admin.avatarUrl = `/uploads/avatars/${req.file.filename}`;
  await req.admin.save();
  await audit.log(req, { action: 'account_avatar_changed', targetType: 'account', targetLabel: 'Profile photo updated' });
  ok(res, { user: serialize(req.admin) }, 'Photo updated');
});

// DELETE /api/admin/account/avatar
exports.removeAvatar = asyncHandler(async (req, res) => {
  removeUpload(req.admin.avatarUrl);
  req.admin.avatarUrl = '';
  await req.admin.save();
  await audit.log(req, { action: 'account_avatar_changed', targetType: 'account', targetLabel: 'Profile photo removed' });
  ok(res, { user: serialize(req.admin) }, 'Photo removed');
});

// PUT /api/admin/account/password  { currentPassword, newPassword, confirmPassword }
exports.changePassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.admin._id).select('+passwordHash');
  if (!(await user.comparePassword(String(req.body.currentPassword || '')))) {
    await audit.log(req, { action: 'account_password_failed', result: 'failed', targetType: 'account', targetLabel: 'Wrong current password' });
    throw new ApiError(422, 'Your current password is incorrect.', { code: 'WRONG_PASSWORD', errors: { currentPassword: 'Your current password is incorrect' } });
  }
  if (await user.comparePassword(String(req.body.newPassword))) {
    throw new ApiError(422, 'Choose a password you have not used just now.', { code: 'VALIDATION_ERROR', errors: { newPassword: 'New password must be different from the current one' } });
  }
  user.passwordHash = await User.hashPassword(req.body.newPassword);
  user.passwordChangedAt = sec(); // purane tokens (doosre devices) ab auth.js mein reject honge
  await user.save();
  reissue(res, user); // yeh device signed in rehta hai
  await audit.log(req, { action: 'account_password_changed', targetType: 'account', targetLabel: 'Password changed' });
  ok(res, { passwordChangedAt: user.passwordChangedAt }, 'Password changed. Other devices were signed out.');
});

// POST /api/admin/account/sign-out-everywhere
exports.signOutEverywhere = asyncHandler(async (req, res) => {
  req.admin.passwordChangedAt = sec();
  await req.admin.save();
  reissue(res, req.admin);
  await audit.log(req, { action: 'account_sessions_revoked', targetType: 'account', targetLabel: 'Signed out of all other devices' });
  ok(res, { passwordChangedAt: req.admin.passwordChangedAt }, 'Signed out of all other devices');
});