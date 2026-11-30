const router = require('express').Router();
const c = require('../../controllers/user/reports.controller');
const { userAuth } = require('../../middleware/auth');
const { exportLimiter } = require('../../middleware/rateLimiter');

router.use(userAuth); // sirf apna data

router.get('/summary', c.summary);
router.get('/export', exportLimiter, c.exportReport);

module.exports = router;