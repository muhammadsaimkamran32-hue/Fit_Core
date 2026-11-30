// Support tickets: categories, statuses, priorities
const CATEGORIES = { account: 'Account', workouts: 'Workouts', nutrition: 'Nutrition', progress: 'Progress & goals', technical: 'Technical issue', feedback: 'Feedback', other: 'Other' };
const STATUSES = { open: 'Open', in_progress: 'In progress', waiting: 'Waiting for you', resolved: 'Resolved', closed: 'Closed' };
const ACTIVE = ['open', 'in_progress', 'waiting'];
const PRIORITIES = ['low', 'normal', 'high'];
module.exports = { CATEGORIES, CATEGORY_KEYS: Object.keys(CATEGORIES), STATUSES, STATUS_KEYS: Object.keys(STATUSES), ACTIVE, PRIORITIES };