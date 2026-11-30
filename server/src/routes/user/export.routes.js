// server/src/routes/user/export.routes.js
const router = require('express').Router();
const c = require('../../controllers/user/export.controller');
const { userAuth } = require('../../middleware/auth');
const { exportLimiter } = require('../../middleware/rateLimiter');

router.use(userAuth);
router.get('/preview', c.preview);
router.get('/history', c.history);
router.post('/', exportLimiter, c.create);

module.exports = router;  