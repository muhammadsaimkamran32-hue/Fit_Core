const router = require('express').Router();
const c = require('../../controllers/user/notifications.controller');
const v = require('../../validators/notification.validator');
const validate = require('../../middleware/validate');
const { userAuth } = require('../../middleware/auth');

router.use(userAuth); // sirf apni notifications

router.get('/stream', c.stream); // '/:id' se pehle
router.get('/groups', c.groups);
router.get('/settings', c.getSettings);
router.put('/settings', validate(v.settings), c.setSettings);
router.post('/read-all', c.readAll);
router.get('/', c.list);
router.delete('/', c.clear);
router.patch('/:id/read', c.setRead);
router.delete('/:id', c.remove);

module.exports = router;