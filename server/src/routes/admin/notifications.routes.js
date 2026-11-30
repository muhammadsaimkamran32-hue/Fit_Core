const router = require('express').Router();
const c = require('../../controllers/admin/notifications.controller');
const v = require('../../validators/adminNotify.validator');
const validate = require('../../middleware/validate');
const requirePermission = require('../../middleware/requirePermission');

const view = requirePermission('notifications', 'view');
const edit = (label) => requirePermission('notifications', 'edit', label); // deny hone par audit log mein "Denied" entry

router.get('/summary', view, c.summary);
router.get('/audience', view, c.audience);
router.get('/', view, c.list);
router.post('/', edit('Attempted to send announcement'), validate(v.announcement), c.send);

module.exports = router;