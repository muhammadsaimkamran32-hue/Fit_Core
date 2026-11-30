const router = require('express').Router();
const c = require('../../controllers/user/analytics.controller');
const { userAuth } = require('../../middleware/auth');

router.get('/', userAuth, c.get); // sirf logged-in user ka apna analytics

module.exports = router;