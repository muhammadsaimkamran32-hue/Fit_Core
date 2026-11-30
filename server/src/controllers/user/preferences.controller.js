const User = require('../../models/User');
const UserPreference = require('../../models/UserPreference');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { passwordIssue } = require('../../utils/sanitize');
const notifications = require('../../services/notification.service');

// GET /api/preferences/privacy
exports.getPrivacy = asyncHandler(async (req, res) => ok(res, { publicProfile: (await UserPreference.forUser(req.user._id)).publicProfile }));

// PUT /api/preferences/privacy  { publicProfile: true|false }
exports.setPrivacy = asyncHandler(async (req, res) => {
  if (typeof req.body.publicProfile !== 'boolean') throw new ApiError(422, 'Invalid value.', { code: 'VALIDATION_ERROR' });
  const p = await UserPreference.forUser(req.user._id);
  p.publicProfile = req.body.publicProfile;
  await p.save();
  ok(res, { publicProfile: p.publicProfile }, p.publicProfile ? 'Your profile is now searchable' : 'Your profile is now hidden from search');
});

// PUT /api/preferences/password  { currentPassword, newPassword }
exports.changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const fail = (field, msg) => new ApiError(422, msg, { code: 'VALIDATION_ERROR', errors: { [field]: msg } });
  if (!currentPassword) throw fail('currentPassword', 'Enter your current password');
  const issue = passwordIssue(newPassword);
  if (issue) throw fail('newPassword', issue);
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!(await user.comparePassword(currentPassword))) throw fail('currentPassword', 'Current password is incorrect');
  if (await user.comparePassword(newPassword)) throw fail('newPassword', 'Choose a password different from your current one');
  user.passwordHash = await User.hashPassword(newPassword);
  await user.save();
  // Security alert (real-world: password badalne par hamesha batate hain)
  notifications.create(user._id, { category: 'system', type: 'password_changed', priority: 'high', title: 'Your password was changed', body: 'If this was not you, reset your password right away and contact support.', link: '/settings' }).catch(() => {});
  ok(res, null, 'Password updated');
});



// ---------- Display preferences (Module 12): units + theme ----------
const UNIT_SYSTEMS = ['metric', 'imperial'];
const THEMES = ['dark', 'light', 'system'];
const display = (p) => ({ units: p.units, theme: p.theme });

// GET /api/preferences/display
exports.getDisplay = asyncHandler(async (req, res) => ok(res, display(await UserPreference.forUser(req.user._id))));

// PUT /api/preferences/display  { units?: 'metric'|'imperial', theme?: 'dark'|'light'|'system' }
exports.setDisplay = asyncHandler(async (req, res) => {
  const { units, theme } = req.body || {};
  const fail = (field, msg) => new ApiError(422, msg, { code: 'VALIDATION_ERROR', errors: { [field]: msg } });
  if (units === undefined && theme === undefined) throw new ApiError(422, 'Nothing to update.', { code: 'VALIDATION_ERROR' });
  if (units !== undefined && !UNIT_SYSTEMS.includes(units)) throw fail('units', 'Choose metric or imperial units.');
  if (theme !== undefined && !THEMES.includes(theme)) throw fail('theme', 'Choose dark, light or system theme.');
  const p = await UserPreference.forUser(req.user._id);
  if (units !== undefined) p.units = units;
  if (theme !== undefined) p.theme = theme;
  await p.save();
  ok(res, display(p), 'Display settings saved');
});