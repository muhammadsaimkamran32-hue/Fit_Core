const Reminder = require('../models/Reminder');
const User = require('../models/User');
const WorkoutSession = require('../models/WorkoutSession');
const WaterLog = require('../models/WaterLog');
const ProgressRecord = require('../models/ProgressRecord');
const NutritionEntry = require('../models/NutritionEntry');
const UserPreference = require('../models/UserPreference');
const notifications = require('./notification.service');
const email = require('./email.service');
const { TYPES } = require('../config/reminderTypes');
const { dayRange, safeTz } = require('../utils/dates');

const WINDOW_MIN = 15; // server thodi der band rahe to bhi itni der tak late fire kar deta hai
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// "Abhi" kisi timezone mein: din, minute-of-day, weekday
function localParts(date, tz) {
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' });
  const p = Object.fromEntries(fmt.formatToParts(date).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute), weekday: WEEKDAYS.indexOf(p.weekday) };
}

// Real-world logic: agar kaam pehle hi ho chuka hai to reminder bhejna bekaar hai
async function alreadyDone(r, day) {
  const [start, end] = dayRange(day, r.tz);
  if (r.type === 'workout') return !!(await WorkoutSession.exists({ userId: r.userId, status: 'completed', date: { $gte: start, $lt: end } }));
  if (r.type === 'weigh_in') return !!(await ProgressRecord.exists({ userId: r.userId, metric: 'weight', date: { $gte: start, $lt: end } }));
  if (r.type === 'water') {
    const [w, prefs] = await Promise.all([WaterLog.findOne({ userId: r.userId, day }), UserPreference.forUser(r.userId)]);
    return !!w && w.glasses >= prefs.nutritionTargets.water;
  }
  if (r.type === 'meal') return !!(await NutritionEntry.exists({ userId: r.userId, eatenAt: { $gte: new Date(Date.now() - 45 * 60000) } })); // abhi abhi khana log kiya
  return false;
}

// Notification (aur chahe to email) bhejta hai
exports.deliver = async (r, { day, test = false } = {}) => {
  const meta = TYPES[r.type];
  const body = r.message || meta.message;
  const n = await notifications.create(r.userId, {
    category: meta.category, type: test ? 'reminder_test' : 'reminder', link: meta.link, priority: 'normal',
    title: test ? `Test: ${r.title}` : r.title, body, dedupeKey: test ? undefined : `rem:${r._id}:${day}`, meta: { reminderId: String(r._id) },
  });
  if (n && r.emailToo && !test) {
    const user = await User.findById(r.userId);
    if (user) await email.sendMail({ to: user.email, ...email.reminderEmail({ name: user.name, title: r.title, message: body, time: r.time }) }).catch((e) => console.error('Reminder email failed:', e.message));
  }
  return n;
};

// Har 30 second chalta hai: jo reminders abhi due hain unhe fire karta hai
exports.tick = async () => {
  const list = await Reminder.find({ enabled: true });
  const now = new Date();
  for (const r of list) {
    const lp = localParts(now, safeTz(r.tz));
    if (!r.days.includes(lp.weekday) || r.lastFiredDay === lp.day) continue;
    const [h, m] = r.time.split(':').map(Number);
    const diff = lp.minutes - (h * 60 + m);
    if (diff < 0 || diff > WINDOW_MIN) continue;
    // atomic claim: kai server instances hon to bhi ek hi baar fire
    const claim = await Reminder.updateOne({ _id: r._id, lastFiredDay: { $ne: lp.day } }, { $set: { lastFiredDay: lp.day, lastFiredAt: now } });
    if (claim.modifiedCount !== 1) continue;
    try {
      if (await alreadyDone(r, lp.day)) continue;
      await exports.deliver(r, { day: lp.day });
    } catch (err) { console.error('Reminder delivery failed:', err.message); }
  }
};