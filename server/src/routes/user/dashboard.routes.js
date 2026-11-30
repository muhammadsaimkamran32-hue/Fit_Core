const router = require('express').Router();
const c = require('../../controllers/user/dashboard.controller');
const { userAuth } = require('../../middleware/auth');

router.get('/summary', userAuth, c.summary);

module.exports = router;