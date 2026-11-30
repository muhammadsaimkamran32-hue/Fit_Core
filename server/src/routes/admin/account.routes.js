const router = require('express').Router();
const c = require('../../controllers/admin/account.controller');
const v = require('../../validators/admin.validator');
const validate = require('../../middleware/validate');
const { uploadAvatar } = require('../../middleware/upload');
const { adminAuthLimiter } = require('../../middleware/rateLimiter');

// Har staff member apna account (permission module nahi chahiye; sirf adminAuth)
router.get('/', c.get);
router.put('/profile', validate(v.accountProfile), c.updateProfile);
router.post('/avatar', uploadAvatar, c.uploadAvatar);
router.delete('/avatar', c.removeAvatar);
router.put('/password', adminAuthLimiter, validate(v.changePassword), c.changePassword); // limiter: current password brute-force se bachao
router.post('/sign-out-everywhere', c.signOutEverywhere);

module.exports = router;