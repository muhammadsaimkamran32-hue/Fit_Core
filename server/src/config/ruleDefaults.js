// Automated reminder rules: owner inhe on/off aur edit kar sakta hai. {name} {workouts} {minutes} {goal} {days} placeholders
module.exports = {
  inactive_nudge: {
    label: 'Inactive user nudge', description: 'Gently re-engage users who have not signed in for a while. Sent at most once every 14 days per user.',
    unit: 'days without sign-in', threshold: 7, time: '18:00', category: 'system', link: '/dashboard',
    title: 'We miss you, {name}', message: 'It has been a while. A quick 20 minute workout is a great way to restart.',
  },
  weekly_summary: {
    label: 'Weekly summary', description: 'A personal summary of each user\'s last 7 days, sent once a week.',
    weekday: 0, time: '19:00', category: 'progress', link: '/analytics',
    title: 'Your week in review', message: 'Last 7 days: {workouts} workouts and {minutes} active minutes. Keep going, {name}!',
  },
  profile_incomplete: {
    label: 'Complete your profile', description: 'One-time reminder for users whose profile is still incomplete after signing up.',
    unit: 'days after sign-up', threshold: 3, time: '12:00', category: 'system', link: '/profile',
    title: 'Finish setting up your profile', message: 'Add your photo, height and weight so FitTrack can personalise your progress.',
  },
  goal_deadline: {
    label: 'Goal deadline reminder', description: 'Warns users when an active goal is close to its deadline. Once per goal.',
    unit: 'days before deadline', threshold: 3, time: '09:00', category: 'progress', link: '/progress',
    title: 'Goal deadline in {days} days', message: '"{goal}" is due soon. A little push now can get you there.',
  },
};