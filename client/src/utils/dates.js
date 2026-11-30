import { TIMEZONE } from '../config/env';

const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' });
// 'YYYY-MM-DD' (user ke apne timezone ka aaj)
export const todayKey = () => fmt.format(new Date());
// key se n din aage/peeche
export const shiftDay = (key, n) => fmt.format(new Date(new Date(`${key}T12:00:00Z`).getTime() + n * 86400000));
export const dayLabel = (key) => {
  if (key === todayKey()) return 'Today';
  if (key === shiftDay(todayKey(), -1)) return 'Yesterday';
  return new Date(`${key}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
};
// Din + "HH:mm" => ISO (browser ke local time mein)
export const toIso = (key, time) => new Date(`${key}T${time}:00`).toISOString();
export const nowTime = () => new Date().toTimeString().slice(0, 5);
export const defaultMeal = () => { const h = new Date().getHours(); return h < 11 ? 'breakfast' : h < 16 ? 'lunch' : h < 21 ? 'dinner' : 'snack'; };