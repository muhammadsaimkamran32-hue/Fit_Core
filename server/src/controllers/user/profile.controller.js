const User = require('../../models/User');
const WorkoutSession = require('../../models/WorkoutSession');
const ProgressRecord = require('../../models/ProgressRecord');
const PersonalRecord = require('../../models/PersonalRecord');
const Goal = require('../../models/Goal');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { str } = require('../../utils/sanitize');
const { removeUpload } = require('../../utils/fileHelpers');

// Profile card ke counts: sab asli collections se
const stats = async (user) => {
  const [workoutsLogged, records, prs, goalsAchieved] = await Promise.all([
    WorkoutSession.countDocuments({ userId: user._id, status: 'completed' }),
    ProgressRecord.countDocuments({ userId: user._id }),
    PersonalRecord.countDocuments({ userId: user._id }),
    Goal.countDocuments({ userId: user._id, status: 'achieved' }),
  ]);
  return { workoutsLogged, progressRecords: records + prs, goalsAchieved, memberSince: user.createdAt };
};

// GET /api/profile
exports.getProfile = asyncHandler(async (req, res) => ok(res, { user: req.user, stats: await stats(req.user) }));

// PUT /api/profile
exports.updateProfile = asyncHandler(async (req, res) => {
  const b = req.body;
  const mail = str(b.email).toLowerCase();
  // Email kisi aur ka na ho
  if (mail !== req.user.email && (await User.exists({ email: mail, _id: { $ne: req.user._id } }))) {
    throw new ApiError(409, 'This email is already in use.', { code: 'DUPLICATE', errors: { email: 'This email is already in use.' } });
  }
  const u = req.user; // username change nahi hota
  u.name = str(b.name);
  u.email = mail;
  u.location = str(b.location);
  u.bio = str(b.bio);
  u.dateOfBirth = b.dateOfBirth ? new Date(b.dateOfBirth) : undefined;
  u.heightCm = b.heightCm === '' || b.heightCm == null ? undefined : Number(b.heightCm);
  u.currentWeightKg = b.currentWeightKg === '' || b.currentWeightKg == null ? undefined : Number(b.currentWeightKg);
  await u.save();
  ok(res, { user: u, stats: await stats(u) }, 'Profile updated');
});

// POST /api/profile/avatar
exports.uploadAvatar = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'Please choose a PNG or JPG image.', { code: 'NO_FILE' });
  removeUpload(req.user.avatarUrl); // purani photo disk se delete
  req.user.avatarUrl = `/uploads/avatars/${req.file.filename}`;
  await req.user.save();
  ok(res, { user: req.user }, 'Photo updated');
});

// DELETE /api/profile/avatar
exports.removeAvatar = asyncHandler(async (req, res) => {
  removeUpload(req.user.avatarUrl);
  req.user.avatarUrl = '';
  await req.user.save();
  ok(res, { user: req.user }, 'Photo removed');
});