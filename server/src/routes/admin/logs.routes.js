const router = require('express').Router();
const c = require('../../controllers/admin/logs.controller');
const requirePermission = require('../../middleware/requirePermission');

router.use(requirePermission('activityLogs', 'view'));
router.get('/', c.list);
router.get('/filters', c.filters);
router.get('/export', c.exportCsv);
// Jaan-boojh kar koi PUT/PATCH/DELETE route nahi: audit logs read-only hain

module.exports = router;