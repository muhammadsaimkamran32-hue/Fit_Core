const router = require('express').Router();
const c = require('../../controllers/user/aiWorkout.controller');
const v = require('../../validators/aiScan.validator');
const validate = require('../../middleware/validate');
const { userAuth } = require('../../middleware/auth');

router.use(userAuth);
router.post('/confirm', validate(v.confirmWorkout), c.confirm);

module.exports = router;