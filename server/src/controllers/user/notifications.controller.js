const mongoose = require('mongoose');
const Notification = require('../../models/Notification');
const UserPreference = require('../../models/UserPreference');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { getPage, pageMeta } = require('../../utils/pagination');
const svc = require('../../services/notification.service');
const { safeTz } = require('../../utils/dates');
const { GROUPS, GROUP_KEYS } = require('../../config/notificationGroups');

const notFound = () => new ApiError(404, 'Notification not found.', { code: 'NOT_FOUND' });
const idOk = (id) => mongoose.isValidObjectId(id);

// Naye user ko pehli baar welcome (do alag groups mein, taake groups ka kaam saaf dikhe)
async function ensureWelcome(user) {
  const prefs = await UserPreference.forUser(user._id);
  if (prefs.welcomeSent) return;
  prefs.welcomeSent = true;
  await prefs.save();
  await svc.create(user._id, { category: 'system', type: 'welcome', title: 'Welcome to FitTrack', body: 'Your account is ready. Log a workout, track your meals and set a goal to get started.', link: '/dashboard', dedupeKey: 'welcome' });
  await svc.create(user._id, { category: 'reminders', type: 'reminder_tip', title: 'Set your first reminder', body: 'Reminders nudge you at the right time for workouts, meals, water and weigh-ins.', link: '/reminders', dedupeKey: 'welcome-reminders' });
}

// GET /api/notifications/groups  -> har group ka unread + total
exports.groups = asyncHandler(async (req, res) => {
  await ensureWelcome(req.user);
  const agg = await Notification.aggregate([{ $match: { userId: req.user._id } }, { $group: { _id: '$category', total: { $sum: 1 }, unread: { $sum: { $cond: [{ $eq: ['$readAt', null] }, 1, 0] } } } }]);
  const m = Object.fromEntries(agg.map((a) => [a._id, a]));
  const groups = GROUPS.map((g) => ({ ...g, total: m[g.key]?.total || 0, unread: m[g.key]?.unread || 0 }));
  ok(res, { groups, totalUnread: groups.reduce((a, g) => a + g.unread, 0) });
});

// GET /api/notifications?group=&status=all|unread&page=&limit=&focus=<id>
exports.list = asyncHandler(async (req, res) => {
  let { page, limit, skip } = getPage(req.query, 15);
  let group = GROUP_KEYS.includes(req.query.group) ? req.query.group : null;
  let status = req.query.status === 'unread' ? 'unread' : 'all';
  const filter = () => ({ userId: req.user._id, ...(group ? { category: group } : {}), ...(status === 'unread' ? { readAt: null } : {}) });

  // Popup/bell se click: usi notification ke group aur page par le jao
  let focus = null;
  if (idOk(req.query.focus)) {
    const f = await Notification.findOne({ _id: req.query.focus, userId: req.user._id });
    if (f) {
      focus = String(f._id);
      group = f.category;
      status = 'all';
      const ahead = await Notification.countDocuments({ ...filter(), createdAt: { $gt: f.createdAt } });
      page = Math.floor(ahead / limit) + 1;
      skip = (page - 1) * limit;
    }
  }
  const f = filter();
  const [items, total] = await Promise.all([Notification.find(f).sort({ createdAt: -1 }).skip(skip).limit(limit), Notification.countDocuments(f)]);
  ok(res, { items: items.map(svc.toJSON), pagination: pageMeta(page, limit, total), group: group || 'all', status, focus });
});

// PATCH /api/notifications/:id/read  { read: true|false }
exports.setRead = asyncHandler(async (req, res) => {
  if (!idOk(req.params.id)) throw notFound();
  const read = req.body.read !== false;
  const n = await Notification.findOneAndUpdate({ _id: req.params.id, userId: req.user._id }, { readAt: read ? new Date() : null }, { returnDocument: 'after' }); // sirf apni
  if (!n) throw notFound();
  ok(res, { notification: svc.toJSON(n), counts: await svc.syncCounts(req.user._id) });
});

// POST /api/notifications/read-all  { group? }
exports.readAll = asyncHandler(async (req, res) => {
  const f = { userId: req.user._id, readAt: null };
  if (GROUP_KEYS.includes(req.body.group)) f.category = req.body.group;
  const r = await Notification.updateMany(f, { readAt: new Date() });
  ok(res, { updated: r.modifiedCount, counts: await svc.syncCounts(req.user._id) }, 'Marked as read');
});

// DELETE /api/notifications/:id
exports.remove = asyncHandler(async (req, res) => {
  if (!idOk(req.params.id)) throw notFound();
  const n = await Notification.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
  if (!n) throw notFound();
  ok(res, { counts: await svc.syncCounts(req.user._id) }, 'Notification deleted');
});

// DELETE /api/notifications?group=&scope=read|all  (clear)
exports.clear = asyncHandler(async (req, res) => {
  const f = { userId: req.user._id };
  if (GROUP_KEYS.includes(req.query.group)) f.category = req.query.group;
  if (req.query.scope !== 'all') f.readAt = { $ne: null }; // default: sirf read wali
  const r = await Notification.deleteMany(f);
  ok(res, { deleted: r.deletedCount, counts: await svc.syncCounts(req.user._id) }, r.deletedCount ? 'Cleared' : 'Nothing to clear');
});


// GET/PUT /api/notifications/settings
const settingsJson = (p) => ({
  sound: p.notifications.sound, volume: p.notifications.volume, popup: p.notifications.popup, browserPush: p.notifications.browserPush, muted: p.notifications.muted, emailHigh: p.notifications.emailHigh,
  quiet: { enabled: p.notifications.quiet.enabled, start: p.notifications.quiet.start, end: p.notifications.quiet.end, tz: p.notifications.quiet.tz },
});
exports.getSettings = asyncHandler(async (req, res) => ok(res, { settings: settingsJson(await UserPreference.forUser(req.user._id)) }));
exports.setSettings = asyncHandler(async (req, res) => {
  const p = await UserPreference.forUser(req.user._id);
  const b = req.body;
  p.notifications = {
    sound: b.sound, volume: Number(b.volume), popup: b.popup, browserPush: b.browserPush, muted: [...new Set(b.muted)], emailHigh: b.emailHigh,
    quiet: { enabled: b.quiet.enabled, start: b.quiet.start, end: b.quiet.end, tz: safeTz(b.quiet.tz || 'UTC') },
  };
  await p.save();
  ok(res, { settings: settingsJson(p) }, 'Notification settings saved');
});

// GET /api/notifications/stream  (Server-Sent Events: naya notification turant push)
exports.stream = (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.flushHeaders();
  res.write('retry: 4000\n\n');
  svc.addClient(req.user._id, res);
  svc.counts(req.user._id).then((c) => res.write(`event: counts\ndata: ${JSON.stringify(c)}\n\n`)).catch(() => {});
  const hb = setInterval(() => res.write(': ping\n\n'), 25000); // connection zinda rakhne ke liye
  req.on('close', () => { clearInterval(hb); svc.removeClient(req.user._id, res); });
};