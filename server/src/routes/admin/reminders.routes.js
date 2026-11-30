const router = require('express').Router();
const c = require('../../controllers/admin/reminders.controller');
const v = require('../../validators/adminNotify.validator');
const validate = require('../../middleware/validate');
const requirePermission = require('../../middleware/requirePermission');

const view = requirePermission('notifications', 'view');
const edit = (label) => requirePermission('notifications', 'edit', label);

router.get('/rules', view, c.list);
router.put('/rules/:key', edit('Attempted to edit reminder rule'), validate(v.rule), c.update);
router.get('/rules/:key/preview', view, c.preview);
router.post('/rules/:key/run', edit('Attempted to run reminder rule'), c.runNow);

module.exports = router;