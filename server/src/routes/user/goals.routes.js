const router = require('express').Router();
const c = require('../../controllers/user/goals.controller');
const v = require('../../validators/goal.validator');
const validate = require('../../middleware/validate');
const { userAuth } = require('../../middleware/auth');

router.use(userAuth);

router.get('/', c.list);
router.post('/', validate(v.goal), c.create);
router.delete('/:id', c.remove);

module.exports = router;