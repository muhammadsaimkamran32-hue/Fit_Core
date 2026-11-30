const router = require('express').Router();
const c = require('../../controllers/admin/auth.controller');
const v = require('../../validators/admin.validator');
const validate = require('../../middleware/validate');
const { adminAuth } = require('../../middleware/auth');
const { adminAuthLimiter, otpLimiter } = require('../../middleware/rateLimiter');

router.post('/login', adminAuthLimiter, validate(v.login), c.login); // step 1: password -> OTP email
router.post('/verify-otp', otpLimiter, validate(v.verifyOtp), c.verifyOtp); // step 2: code -> session
router.post('/resend-otp', otpLimiter, validate(v.resendOtp), c.resendOtp);
router.get('/me', adminAuth, c.me);
router.post('/logout', adminAuth, c.logout);

module.exports = router;