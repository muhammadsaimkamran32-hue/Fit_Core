const router = require('express').Router();
const c = require('../../controllers/user/preferences.controller');
const { userAuth } = require('../../middleware/auth');
const { authLimiter } = require('../../middleware/rateLimiter');

router.use(userAuth);
router.get('/privacy', c.getPrivacy);
router.put('/privacy', c.setPrivacy);
router.get('/display', c.getDisplay);
router.put('/display', c.setDisplay);
router.put('/password', authLimiter, c.changePassword); // brute-force se bachao

module.exports = router;