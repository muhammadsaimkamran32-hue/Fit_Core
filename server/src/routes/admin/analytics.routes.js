const router = require('express').Router();
const c = require('../../controllers/admin/analytics.controller');
const requirePermission = require('../../middleware/requirePermission');

// Sirf aggregate numbers; export bhi aggregate hi hai
router.get('/', requirePermission('dashboard', 'view'), c.get);
router.get('/export', requirePermission('dashboard', 'view'), c.exportReport);

module.exports = router;