const router = require('express').Router();
const c = require('../../controllers/admin/dashboard.controller');
const requirePermission = require('../../middleware/requirePermission');

router.get('/summary', requirePermission('dashboard', 'view'), c.summary);

module.exports = router;