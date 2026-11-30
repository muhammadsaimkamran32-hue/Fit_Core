
const router = require('express').Router();
const featureGate = require('../../middleware/featureGate');

// Authentication & Profile
router.use('/auth', require('./auth.routes'));
router.use('/profile', require('./profile.routes'));

// Support & Tickets
router.use('/support', require('./support.routes'));
router.use('/tickets', require('./tickets.routes'));

// Reports & Export
router.use('/reports', require('./reports.routes'));
router.use('/export', require('./export.routes'));

// Workouts & AI
router.use('/workouts', require('./workouts.routes'));
router.use('/ai/food', featureGate('aiFoodScanner', 'The AI Food Scanner'), require('./aiFood.routes'));
router.use('/ai/workout', featureGate('aiWorkoutScanner', 'The AI Workout Scanner'), require('./aiWorkout.routes'));

// Nutrition & Foods
router.use('/nutrition', require('./nutrition.routes'));
router.use('/foods', require('./foods.routes'));

// Progress & Goals
router.use('/progress', require('./progress.routes'));
router.use('/goals', require('./goals.routes'));

// Analytics & Dashboard
router.use('/analytics', require('./analytics.routes'));
router.use('/dashboard', require('./dashboard.routes'));

// Search & Preferences
router.use('/search', require('./search.routes'));
router.use('/preferences', require('./preferences.routes'));

// Face Verification & BioScan
router.use('/face', require('./face.routes'));
router.use('/bioscan', require('./bioscan.routes'));

// AI Coach
router.use('/coach', featureGate('aiCoach', 'The AI Coach'), require('./coach.routes'));

// Notifications & Reminders
router.use('/notifications', require('./notifications.routes'));
router.use('/reminders', require('./reminders.routes'));

module.exports = router;
