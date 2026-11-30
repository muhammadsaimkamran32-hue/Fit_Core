export const CATEGORIES = [['account', 'Account'], ['workouts', 'Workouts'], ['nutrition', 'Nutrition'], ['progress', 'Progress & goals'], ['technical', 'Technical issue'], ['feedback', 'Feedback'], ['other', 'Other']];
export const STATUS = {
  open: { label: 'Open', variant: 'info' },
  in_progress: { label: 'In progress', variant: 'warning' },
  waiting: { label: 'Waiting for you', variant: 'warning' },
  resolved: { label: 'Resolved', variant: 'success' },
  closed: { label: 'Closed', variant: 'neutral' },
};
export const ADMIN_STATUS_LABEL = { ...Object.fromEntries(Object.entries(STATUS).map(([k, v]) => [k, v.label])), open: 'New', waiting: 'Waiting for customer' };
export const PRIORITY = { low: { label: 'Low', variant: 'neutral' }, normal: { label: 'Normal', variant: 'info' }, high: { label: 'High', variant: 'danger' } };
export const catLabel = (k) => CATEGORIES.find(([v]) => v === k)?.[1] || k;

export const FAQ = [
  ['How do I log a workout?', 'Open Workouts, fill in the Log a Workout form and save. A future date saves it as Planned, and you can tick it off once done.'],
  ['How are my goals tracked?', 'Goals update automatically from your progress entries, personal records and workouts. When you reach the target, the goal is marked Achieved and you get a notification.'],
  ['Why did I not get a reminder?', 'We skip a reminder if you already did the task (for example a workout already logged today). Also check that the reminder is switched on, and that quiet hours or a muted group is not hiding the alert.'],
  ['Can I change my calorie and macro targets?', 'Yes. On the Nutrition page choose Edit targets to set calories, protein, carbs, fat and water.'],
  ['How do I download my data?', 'Go to Reports, pick a date range and download a PDF or CSV for workouts, nutrition, progress or a full summary.'],
  ['Who can see my profile and records?', 'Only you see your workouts, meals and progress. If you turn on Public profile in Settings, other users can find your name, username and photo in search, nothing else.'],
  ['I forgot my password.', 'Use Forgot password on the sign-in page. We email you a link that works for 30 minutes. If you are signed in you can also change it in Settings.'],
  ['How quickly will support reply?', 'We usually reply within one working day. You get a notification and an email as soon as we do.'],
];