const router = require('express').Router();
const c = require('../../controllers/admin/aiActivity.controller');
const requirePermission = require('../../middleware/requirePermission');

router.get('/', requirePermission('dashboard', 'view'), c.get);

module.exports = router;// server/src/routes/admin/aiActivity.routes.js
