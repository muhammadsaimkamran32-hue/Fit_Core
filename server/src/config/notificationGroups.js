// Notification groups: har notification apne purpose ke group mein jati hai (ek mixed list nahi)
const GROUPS = [
  { key: 'workouts', label: 'Workouts' },
  { key: 'nutrition', label: 'Nutrition' },
  { key: 'progress', label: 'Goals & Progress' },
  { key: 'reminders', label: 'Reminders' },
  { key: 'system', label: 'Account & System' },
  { key: 'support', label: 'Support' },
];
module.exports = { GROUPS, GROUP_KEYS: GROUPS.map((g) => g.key) };