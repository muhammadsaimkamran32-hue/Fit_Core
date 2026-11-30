// Progress metrics (server ke config/metrics.js ke mutabiq)
export const METRICS = {
  weight: { label: 'Weight', unit: 'kg' }, bodyFat: { label: 'Body fat', unit: '%' }, chest: { label: 'Chest', unit: 'cm' },
  waist: { label: 'Waist', unit: 'cm' }, hips: { label: 'Hips', unit: 'cm' }, biceps: { label: 'Biceps', unit: 'cm' },
  thighs: { label: 'Thighs', unit: 'cm' }, distance: { label: 'Distance', unit: 'km' },
};
export const MEASURE_KEYS = ['chest', 'waist', 'hips', 'biceps', 'thighs'];
export const PR_KINDS = [['weight', 'Weight (kg)'], ['reps', 'Reps'], ['distance', 'Distance (km)'], ['time', 'Time (mm:ss)']];
export const PR_NAMES = ['Bench Press', 'Squat', 'Deadlift', 'Overhead Press', 'Pull-Ups', '5K Run', '10K Run'];

// 1475 => "24:35", 3730 => "1:02:10"
export const fmtTime = (s) => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.round(s % 60);
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
};
// "24:35" ya "1:02:10" => seconds (galat format par NaN)
export const parseTime = (str) => {
  const p = String(str).trim().split(':').map(Number);
  if (p.some((n) => Number.isNaN(n) || n < 0) || p.length < 2 || p.length > 3) return NaN;
  return p.length === 2 ? p[0] * 60 + p[1] : p[0] * 3600 + p[1] * 60 + p[2];
};
export const fmtValue = (v, kind, unit) => (kind === 'time' ? fmtTime(v) : `${v} ${unit}`);
// +2.5 => "+2.5 kg", -42 time => "−0:42"
export const fmtChange = (v, kind, unit) => {
  if (v === null || v === undefined) return null;
  const sign = v > 0 ? '+' : v < 0 ? '−' : '';
  return `${sign}${kind === 'time' ? fmtTime(Math.abs(v)) : `${Math.abs(v)}${unit ? ` ${unit}` : ''}`}`;
};
export const goalValue = (g, v) => (g.type === 'workout_frequency' ? `${v}` : g.type === 'performance' ? fmtValue(v, g.prKind, g.unit) : `${Math.round(v * 10) / 10} ${g.unit}`);