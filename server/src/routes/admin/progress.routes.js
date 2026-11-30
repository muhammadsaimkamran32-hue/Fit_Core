
const router = require('express').Router();
const c = require('../../controllers/admin/progress.controller');
const requirePermission = require('../../middleware/requirePermission');

// Sirf aggregate stats: individual measurements/records ka koi endpoint hai hi nahi (privacy by design)
router.get('/summary', requirePermission('dashboard', 'view'), c.summary);

module.exports = router;