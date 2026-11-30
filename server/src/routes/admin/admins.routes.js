const router = require('express').Router();
const c = require('../../controllers/admin/admins.controller');
const v = require('../../validators/admin.validator');
const validate = require('../../middleware/validate');
const requireRole = require('../../middleware/requireRole');

// Admin Management sirf Owner ke liye (server par check; UI hide karna kaafi nahi)
router.use(requireRole('owner'));

router.get('/', c.list);
router.get('/permissions', c.meta); // '/:id' se pehle
router.post('/invite', validate(v.invite), c.invite);
router.get('/:id', c.getOne);
router.put('/:id', validate(v.updateAdmin), c.update);
router.patch('/:id/status', validate(v.status), c.changeStatus);
router.post('/:id/resend-invite', c.resendInvite);
router.delete('/:id/invite', c.cancelInvite);

module.exports = router;