const router = require('express').Router();
const c = require('../../controllers/user/reminders.controller');
const v = require('../../validators/reminder.validator');
const validate = require('../../middleware/validate');
const { userAuth } = require('../../middleware/auth');

router.use(userAuth);

router.get('/', c.list);
router.post('/', validate(v.reminder), c.create);
router.put('/:id', validate(v.reminder), c.update);
router.patch('/:id/toggle', c.toggle);
router.post('/:id/test', c.test);
router.delete('/:id', c.remove);

module.exports = router;