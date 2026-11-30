
const router = require('express').Router();
const { adminAuth } = require('../../middleware/auth');

// Admin Authentication
router.use('/auth', require('./auth.routes'));
router.use('/invite', require('./invite.routes')); // public: invite accept (adminAuth se pehle)

// All routes below this middleware require admin authentication
router.use(adminAuth);

// Dashboard & Management
router.use('/dashboard', require('./dashboard.routes'));
router.use('/users', require('./users.routes'));
router.use('/workouts', require('./workouts.routes'));
router.use('/nutrition', require('./nutrition.routes'));
router.use('/progress', require('./progress.routes'));

// Analytics & AI Activity
router.use('/analytics', require('./analytics.routes'));
router.use('/ai-activity', require('./aiActivity.routes'));

// Notifications & Reminders
router.use('/notifications', require('./notifications.routes'));
router.use('/reminders', require('./reminders.routes'));

// Support
router.use('/support', require('./support.routes'));
// Admin Helper (AI chatbot)
router.use('/helper', require('./helper.routes'));

// Activity Logs
router.use('/activity', require('./logs.routes'));
// Admin Management (Owner only)
router.use('/admins', require('./admins.routes'));
router.use('/account', require('./account.routes')); // har staff apna account
router.use('/settings', require('./settings.routes')); // Owner only

module.exports = router;
