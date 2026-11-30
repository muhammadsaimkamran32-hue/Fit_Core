// Reminder type => notification group, link aur default message (real-world: reminder usi group mein jata hai jis cheez ka hai)
const TYPES = {
  workout: { label: 'Workout', category: 'workouts', link: '/workouts', message: 'Time for your workout. Let us get moving!' },
  meal: { label: 'Meal', category: 'nutrition', link: '/nutrition', message: 'Time to eat. Remember to log your meal.' },
  water: { label: 'Water', category: 'nutrition', link: '/nutrition', message: 'Drink a glass of water and log it.' },
  weigh_in: { label: 'Weigh-in', category: 'progress', link: '/progress', message: 'Time for your weigh-in. Log your weight.' },
  goal: { label: 'Goal check', category: 'progress', link: '/progress', message: 'Check in on your goals and see your progress.' },
  custom: { label: 'Custom', category: 'reminders', link: '/reminders', message: 'You asked us to remind you.' },
};
module.exports = { TYPES, TYPE_KEYS: Object.keys(TYPES) };