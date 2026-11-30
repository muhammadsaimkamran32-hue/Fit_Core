// Progress metrics (sab metric units mein; Phase 6 mein units setting se convert hongi)
const METRICS = {
  weight: { label: 'Weight', unit: 'kg', min: 20, max: 400 },
  bodyFat: { label: 'Body fat', unit: '%', min: 2, max: 70 },
  chest: { label: 'Chest', unit: 'cm', min: 30, max: 250 },
  waist: { label: 'Waist', unit: 'cm', min: 30, max: 250 },
  hips: { label: 'Hips', unit: 'cm', min: 30, max: 250 },
  biceps: { label: 'Biceps', unit: 'cm', min: 10, max: 100 },
  thighs: { label: 'Thighs', unit: 'cm', min: 20, max: 150 },
  distance: { label: 'Distance', unit: 'km', min: 0.1, max: 500 },
};
const MEASUREMENTS = ['chest', 'waist', 'hips', 'biceps', 'thighs'];
// Personal record types: time mein kam behtar, baaki mein zyada behtar
const PR_KINDS = {
  weight: { unit: 'kg', better: 'higher', max: 1000 },
  reps: { unit: 'reps', better: 'higher', max: 10000 },
  distance: { unit: 'km', better: 'higher', max: 1000 },
  time: { unit: 'time', better: 'lower', max: 172800 }, // seconds
};
const GOAL_TYPES = ['weight', 'measurement', 'performance', 'workout_frequency'];

module.exports = { METRICS, MEASUREMENTS, PR_KINDS, GOAL_TYPES };