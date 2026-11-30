const User = require('../../models/User');
const WorkoutSession = require('../../models/WorkoutSession');
const Notification = require('../../models/Notification');
const Announcement = require('../../models/Announcement');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { str } = require('../../utils/sanitize');
const { getPage, pageMeta } = require('../../utils/pagination');
const audit = require('../../services/audit.service');
const notifications = require('../../services/notification.service');
const { AUDIENCES } = require('../../validators/adminNotify.validator');

const DAY = 86400000;
const LABELS = { all: 'All active users', inactive: 'Inactive for 7+ days', new: 'New users (last 7 days)', no_workout: 'No workout logged yet' };
const base = { role: 'user', status: 'active' };

// Audience ke user ids (sirf active normal users)
async function audienceIds(key) {
  if (key === 'all') return User.find(base).distinct('_id');
  if (key === 'new') return User.find({ ...base, createdAt: { $gte: new Date(Date.now() - 7 * DAY) } }).distinct('_id');
  if (key === 'inactive') { const c = new Date(Date.now() - 7 * DAY); return User.find({ ...base, createdAt: { $lt: c }, $or: [{ lastLoginAt: null }, { lastLoginAt: { $lt: c } }] }).distinct('_id'); }
  const done = await WorkoutSession.distinct('userId', { status: 'completed' }); // no_workout
  return User.find({ ...base, _id: { $nin: done } }).distinct('_id');
}

const readStats = async (ids) => {
  if (!ids.length) return {};
  const agg = await Notification.aggregate([{ $match: { 'meta.announcementId': { $in: ids } } }, { $group: { _id: '$meta.announcementId', total: { $sum: 1 }, read: { $sum: { $cond: [{ $ne: ['$readAt', null] }, 1, 0] } } } }]);
  return Object.fromEntries(agg.map((a) => [a._id, a]));
};

// GET /api/admin/notifications/summary
exports.summary = asyncHandler(async (_req, res) => {
  const since = new Date(Date.now() - 30 * DAY);
  const recent = await Announcement.find({ createdAt: { $gte: since } }).select('recipients');
  const st = await readStats(recent.map((a) => String(a._id)));
  const total = Object.values(st).reduce((a, s) => a + s.total, 0);
  const read = Object.values(st).reduce((a, s) => a + s.read, 0);
  ok(res, { announcements: recent.length, reached: recent.reduce((a, x) => a + x.recipients, 0), readRate: total ? Math.round((read / total) * 100) : null, online: notifications.onlineCount() });
});

// GET /api/admin/notifications/audience?audience=
exports.audience = asyncHandler(async (req, res) => {
  if (!AUDIENCES.includes(req.query.audience)) throw new ApiError(422, 'Choose an audience.', { code: 'VALIDATION_ERROR' });
  ok(res, { count: (await audienceIds(req.query.audience)).length, label: LABELS[req.query.audience] });
});

// GET /api/admin/notifications?page=
exports.list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPage(req.query, 8);
  const [items, total] = await Promise.all([Announcement.find().sort({ createdAt: -1 }).skip(skip).limit(limit), Announcement.countDocuments()]);
  const st = await readStats(items.map((a) => String(a._id)));
  ok(res, {
    items: items.map((a) => ({ id: String(a._id), title: a.title, body: a.body, audience: a.audience, audienceLabel: LABELS[a.audience] || a.audience, priority: a.priority, recipients: a.recipients, readRate: st[String(a._id)]?.total ? Math.round((st[String(a._id)].read / st[String(a._id)].total) * 100) : 0, sentBy: a.sentBy?.name, createdAt: a.createdAt })),
    pagination: pageMeta(page, limit, total),
  });
});

// POST /api/admin/notifications  -> announcement sab audience ko, "Account & System" group mein
exports.send = asyncHandler(async (req, res) => {
  const b = req.body;
  if ((await Announcement.countDocuments({ createdAt: { $gte: new Date(Date.now() - 3600000) } })) >= 10) throw new ApiError(429, 'Too many announcements in the last hour. Please wait a bit.', { code: 'RATE_LIMITED' });
  const ids = await audienceIds(b.audience);
  if (!ids.length) throw new ApiError(422, 'No users match this audience right now.', { code: 'EMPTY_AUDIENCE', errors: { audience: 'No users match this audience right now.' } });

  const a = await Announcement.create({ title: str(b.title), body: str(b.body), audience: b.audience, link: b.link || '', priority: b.priority, sentBy: { id: req.admin._id, name: req.admin.name } });
  const payload = { category: 'system', type: 'announcement', title: a.title, body: a.body, link: a.link, priority: a.priority, dedupeKey: `ann:${a._id}`, meta: { announcementId: String(a._id) } };
  const sent = await notifications.broadcast(ids.map((userId) => ({ userId, payload })));
  a.recipients = sent;
  await a.save();
  await audit.log(req, { action: 'announcement_sent', targetType: 'announcement', targetId: a._id, targetLabel: a.title, meta: { audience: b.audience, recipients: sent } });
  ok(res, { id: String(a._id), recipients: sent }, `Sent to ${sent} user${sent === 1 ? '' : 's'}`, 201);
});