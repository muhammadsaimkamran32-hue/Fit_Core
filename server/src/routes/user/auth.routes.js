const router = require('express').Router();
const c = require('../../controllers/user/auth.controller');
const v = require('../../validators/auth.validator');
const validate = require('../../middleware/validate');
const { uploadAvatar } = require('../../middleware/upload');
const { userAuth } = require('../../middleware/auth');
const { authLimiter } = require('../../middleware/rateLimiter');

router.post('/register', authLimiter, uploadAvatar, validate(v.register), c.register);
router.get('/username-available', c.usernameAvailable);
router.post('/login', authLimiter, validate(v.login), c.login);
router.post('/logout', c.logout);
router.get('/me', userAuth, c.me);
router.post('/forgot-password', authLimiter, validate(v.forgot), c.forgotPassword);
router.post('/reset-password', authLimiter, validate(v.reset), c.resetPassword);

module.exports = router;