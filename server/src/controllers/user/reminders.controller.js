const mongoose = require('mongoose');
const Reminder = require('../../models/Reminder');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { str } = require('../../utils/sanitize');
const { safeTz } = require('../../utils/dates');
const { TYPES } = require('../../config/reminderTypes');
const scheduler = require('../../services/reminderScheduler.service');

const MAX = 20;
const notFound = () => new ApiError(404, 'Reminder not found.', { code: 'NOT_FOUND' });
const json = (r) => ({ id: String(r._id), type: r.type, typeLabel: TYPES[r.type].label, category: TYPES[r.type].category, title: r.title, message: r.message, time: r.time, days: r.days, tz: r.tz, enabled: r.enabled, emailToo: r.emailToo, lastFiredAt: r.lastFiredAt });
const fields = (b) => ({ type: b.type, title: str(b.title), message: str(b.message), time: str(b.time), days: [...new Set(b.days)].sort(), tz: safeTz(b.tz || 'UTC'), emailToo: !!b.emailToo });
const own = async (req) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw notFound();
  const r = await Reminder.findOne({ _id: req.params.id, userId: req.user._id }); // sirf apna
  if (!r) throw notFound();
  return r;
};

exports.list = asyncHandler(async (req, res) => {
  const items = await Reminder.find({ userId: req.user._id }).sort({ time: 1, createdAt: 1 });
  ok(res, { items: items.map(json), max: MAX });
});

exports.create = asyncHandler(async (req, res) => {
  if ((await Reminder.countDocuments({ userId: req.user._id })) >= MAX) throw new ApiError(400, `You can have up to ${MAX} reminders.`, { code: 'LIMIT' });
  const r = await Reminder.create({ ...fields(req.body), userId: req.user._id });
  ok(res, { reminder: json(r) }, 'Reminder created', 201);
});

exports.update = asyncHandler(async (req, res) => {
  const r = await own(req);
  Object.assign(r, fields(req.body), { lastFiredDay: undefined }); // time badla to aaj dobara fire ho sakta hai
  await r.save();
  ok(res, { reminder: json(r) }, 'Reminder updated');
});

exports.toggle = asyncHandler(async (req, res) => {
  const r = await own(req);
  r.enabled = typeof req.body.enabled === 'boolean' ? req.body.enabled : !r.enabled;
  await r.save();
  ok(res, { reminder: json(r) }, r.enabled ? 'Reminder on' : 'Reminder off');
});

exports.remove = asyncHandler(async (req, res) => {
  const r = await own(req);
  await r.deleteOne();
  ok(res, null, 'Reminder deleted');
});

// "Send test": abhi ek notification bhejta hai (sound + popup check karne ke liye)
exports.test = asyncHandler(async (req, res) => {
  const r = await own(req);
  await scheduler.deliver(r, { test: true });
  ok(res, null, 'Test notification sent');
});