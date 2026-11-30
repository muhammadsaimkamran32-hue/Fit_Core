const mongoose = require('mongoose');
const Notification = require('../models/Notification');
const UserPreference = require('../models/UserPreference');
const User = require('../models/User');
const email = require('./email.service');
const { GROUPS } = require('../config/notificationGroups');

/* ---------- Live connections (Server-Sent Events): ek user ke kai tabs ho sakte hain ---------- */
const clients = new Map(); // userId -> Set(res)

exports.addClient = (userId, res) => {
  const k = String(userId);
  if (!clients.has(k)) clients.set(k, new Set());
  clients.get(k).add(res);
};
exports.removeClient = (userId, res) => {
  const set = clients.get(String(userId));
  if (!set) return;
  set.delete(res);
  if (!set.size) clients.delete(String(userId));
};
exports.onlineCount = () => clients.size; // abhi kitne users connected hain
const send = (userId, event, data) => {
  const set = clients.get(String(userId));
  if (!set) return;
  const msg = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  set.forEach((res) => { try { res.write(msg); } catch { /* connection band ho chuki */ } });
};
exports.send = send;

exports.toJSON = (n) => ({
  id: String(n._id), category: n.category, type: n.type, title: n.title, body: n.body, link: n.link, priority: n.priority,
  read: !!n.readAt, readAt: n.readAt, createdAt: n.createdAt, meta: n.meta,
});

// { total, byCategory: { workouts: 2, ... } }  (sirf unread)
exports.counts = async (userId) => {
  const agg = await Notification.aggregate([{ $match: { userId: new mongoose.Types.ObjectId(String(userId)), readAt: null } }, { $group: { _id: '$category', n: { $sum: 1 } } }]);
  const byCategory = Object.fromEntries(GROUPS.map((g) => [g.key, 0]));
  agg.forEach((a) => { byCategory[a._id] = a.n; });
  return { total: Object.values(byCategory).reduce((a, b) => a + b, 0), byCategory };
};

// Read/clear ke baad saare open tabs ke counts sync
exports.syncCounts = async (userId) => {
  const counts = await exports.counts(userId);
  send(userId, 'counts', counts);
  return counts;
};

// Quiet hours: abhi user ke timezone mein is window ke andar hain?
function inQuietHours(q) {
  if (!q || !q.enabled) return false;
  const tz = q.tz || 'UTC';
  let parts;
  try { parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()); } catch { parts = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()); }
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
  const now = Number(p.hour) * 60 + Number(p.minute);
  const [sh, sm] = q.start.split(':').map(Number);
  const [eh, em] = q.end.split(':').map(Number);
  const s = sh * 60 + sm;
  const e = eh * 60 + em;
  return s <= e ? now >= s && now < e : now >= s || now < e; // raat paar karne wali window (22:00 - 07:00) bhi
}
exports.inQuietHours = inQuietHours;

const liveEvent = async (doc, prefs) => {
  const n = prefs.notifications;
  return {
    notification: exports.toJSON(doc), counts: await exports.counts(doc.userId),
    silent: n.muted.includes(doc.category) || inQuietHours(n.quiet), // muted group ya quiet hours: list mein aayegi, sound/popup nahi
    sound: { enabled: n.sound, volume: n.volume }, popup: n.popup, browserPush: n.browserPush,
  };
};

/* ---------- Naya notification banana + live push ---------- */
exports.create = async (userId, { category, type, title, body = '', link = '', priority = 'normal', dedupeKey, meta } = {}) => {
  let doc;
  try {
    doc = await Notification.create({ userId, category, type, title, body, link, priority, dedupeKey, meta });
  } catch (err) {
    if (err.code === 11000) return null; // same event ki notification pehle ban chuki
    throw err;
  }
  const prefs = await UserPreference.forUser(userId);
  send(userId, 'notification', await liveEvent(doc, prefs));
  // Important notification email par bhi (agar user ne opt-in kiya aur group muted nahi)
  if (prefs.notifications.emailHigh && priority === 'high' && !prefs.notifications.muted.includes(category)) {
    User.findById(userId).then((u) => u && email.sendMail({ to: u.email, ...email.notificationEmail({ name: u.name, title, body, link }) })).catch((e) => console.error('Notification email failed:', e.message));
  }
  return doc;
};

exports.createMany = async (userIds, payload) => {
  let n = 0;
  for (const id of userIds) { if (await exports.create(id, payload)) n += 1; }
  return n;
};

// Bahut saare users ko ek saath (announcements, automated rules). items = [{ userId, payload }]
// Jin users ko ye dedupeKey pehle mil chuki unhe dobara nahi. Return: kitno ko bheji gayi
exports.broadcast = async (items) => {
  if (!items.length) return 0;
  const keys = [...new Set(items.map((i) => i.payload.dedupeKey).filter(Boolean))];
  let skip = new Set();
  if (keys.length) {
    const ex = await Notification.find({ dedupeKey: { $in: keys }, userId: { $in: items.map((i) => i.userId) } }).select('userId dedupeKey');
    skip = new Set(ex.map((x) => `${x.userId}|${x.dedupeKey}`));
  }
  const docs = items.filter((i) => !skip.has(`${i.userId}|${i.payload.dedupeKey}`)).map((i) => ({ userId: i.userId, ...i.payload }));
  if (!docs.length) return 0;
  let inserted = [];
  try { inserted = await Notification.insertMany(docs, { ordered: false }); } catch (err) { inserted = err.insertedDocs || []; if (!err.insertedDocs && !err.writeErrors) throw err; }
  for (const d of inserted) { // sirf jo abhi online hain unhe live push
    if (!clients.has(String(d.userId))) continue;
    try { send(d.userId, 'notification', await liveEvent(d, await UserPreference.forUser(d.userId))); } catch { /* ignore */ }
  }
  return inserted.length;
};