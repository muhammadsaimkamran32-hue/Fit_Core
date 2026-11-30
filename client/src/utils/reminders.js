export const TYPES = {
  workout: { label: 'Workout', title: 'Workout time' },
  meal: { label: 'Meal', title: 'Log your meal' },
  water: { label: 'Water', title: 'Drink water' },
  weigh_in: { label: 'Weigh-in', title: 'Weekly weigh-in' },
  goal: { label: 'Goal check', title: 'Goal check-in' },
  custom: { label: 'Custom', title: '' },
};
export const DAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
export const WEEKDAYS = [1, 2, 3, 4, 5];
export const WEEKENDS = [0, 6];

// Quick-add templates
export const TEMPLATES = [
  { type: 'water', title: 'Drink water', time: '10:00', days: ALL_DAYS },
  { type: 'workout', title: 'Workout time', time: '18:00', days: WEEKDAYS },
  { type: 'meal', title: 'Log lunch', time: '13:30', days: ALL_DAYS },
  { type: 'weigh_in', title: 'Weekly weigh-in', time: '07:30', days: [1] },
  { type: 'goal', title: 'Weekly goal check', time: '20:00', days: [0] },
];

// "18:00" => "6:00 PM"
export const fmt12 = (t) => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };

// Agla kab bajega: "Today at 6:00 PM" / "Tomorrow at ..." / "Mon at ..."
export const nextLabel = (time, days) => {
  const [h, m] = time.split(':').map(Number);
  const now = new Date();
  for (let i = 0; i < 8; i += 1) {
    const d = new Date(now); d.setDate(now.getDate() + i); d.setHours(h, m, 0, 0);
    if (d > now && days.includes(d.getDay())) return `${i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : DAY_NAMES[d.getDay()]} at ${fmt12(time)}`;
  }
  return '-';
};
export const daysLabel = (days) => (days.length === 7 ? 'Every day' : days.length === 5 && WEEKDAYS.every((d) => days.includes(d)) ? 'Weekdays' : days.length === 2 && WEEKENDS.every((d) => days.includes(d)) ? 'Weekends' : days.map((d) => DAY_NAMES[d]).join(', '));