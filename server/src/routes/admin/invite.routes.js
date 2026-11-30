const router = require('express').Router();
const c = require('../../controllers/admin/admins.controller');
const v = require('../../validators/admin.validator');
const validate = require('../../middleware/validate');
const { adminAuthLimiter } = require('../../middleware/rateLimiter');

// PUBLIC (login se pehle): invite link kholna aur password set karna
router.post('/accept', adminAuthLimiter, validate(v.acceptInvite), c.acceptInvite);
router.get('/:token', adminAuthLimiter, c.inviteInfo);

module.exports = router;