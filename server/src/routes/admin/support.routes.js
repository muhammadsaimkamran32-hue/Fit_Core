const router = require('express').Router();
const c = require('../../controllers/admin/support.controller');
const v = require('../../validators/ticket.validator');
const validate = require('../../middleware/validate');
const requirePermission = require('../../middleware/requirePermission');

const view = requirePermission('support', 'view');
const edit = (label) => requirePermission('support', 'edit', label); // deny hone par audit log mein "Denied" entry

router.get('/summary', view, c.summary);
router.get('/tickets', view, c.list);
router.get('/tickets/:id', view, c.get);
router.post('/tickets/:id/reply', edit('Attempted to reply to ticket'), validate(v.reply), c.reply);
router.patch('/tickets/:id', edit('Attempted to update ticket'), c.update);

router.get('/messages', view, c.messages);
router.patch('/messages/:id', edit('Attempted to update website message'), c.messageStatus);
router.post('/messages/:id/reply', edit('Attempted to reply to website message'), validate(v.reply), c.messageReply);

module.exports = router;