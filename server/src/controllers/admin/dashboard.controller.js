const User = require('../../models/User');
const AuditLog = require('../../models/AuditLog');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { safeTz, dayKeys } = require('../../utils/dates');

const pct = (cur, prev) => (prev === 0 ? null : Math.round(((cur - prev) / prev) * 1000) / 10);

// GET /api/admin/dashboard/summary?tz=Asia/Karachi  -> sab kuch database se live calculate
exports.summary = asyncHandler(async (req, res) => {
  const tz = safeTz(req.query.tz || 'UTC');
  const now = Date.now();
  const d1 = new Date(now - 86400000);
  const d7 = new Date(now - 7 * 86400000);
  const d14 = new Date(now - 14 * 86400000);
  const d30 = new Date(now - 31 * 86400000);
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const base = { role: 'user' };

  const [statusAgg, new7, prev7, newMonth, regAgg, recentUsers, recentActivity, actions24] = await Promise.all([
    User.aggregate([{ $match: base }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    User.countDocuments({ ...base, createdAt: { $gte: d7 } }),
    User.countDocuments({ ...base, createdAt: { $gte: d14, $lt: d7 } }),
    User.countDocuments({ ...base, createdAt: { $gte: monthStart } }),
    User.aggregate([
      { $match: { ...base, createdAt: { $gte: d30 } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: tz } }, n: { $sum: 1 } } },
    ]),
    User.find(base).sort({ createdAt: -1 }).limit(5).select('name username status createdAt avatarUrl'),
    AuditLog.find().sort({ createdAt: -1 }).limit(5),
    AuditLog.countDocuments({ createdAt: { $gte: d1 } }),
  ]);

  const byStatus = { active: 0, pending: 0, suspended: 0, deactivated: 0 };
  statusAgg.forEach((s) => (byStatus[s._id] = s.n));
  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);
  const regMap = Object.fromEntries(regAgg.map((r) => [r._id, r.n]));
  const reg30 = dayKeys(30, tz).map((d) => ({ date: d, count: regMap[d] || 0 })); // khali din 0 se bhare

  ok(res, {
    totals: { total, ...byStatus, activePercent: total ? Math.round((byStatus.active / total) * 100) : 0 },
    registrations: { last7: new7, previous7: prev7, changePercent: pct(new7, prev7), thisMonth: newMonth },
    adminActionsToday: actions24,
    registrationsDaily7: reg30.slice(-7),
    registrationsDaily30: reg30,
    recentUsers,
    recentActivity,
  });
});