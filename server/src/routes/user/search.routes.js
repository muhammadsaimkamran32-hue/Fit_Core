const router = require('express').Router();
const c = require('../../controllers/user/search.controller');
const { userAuth } = require('../../middleware/auth');

router.get('/', userAuth, c.search);

module.exports = router;