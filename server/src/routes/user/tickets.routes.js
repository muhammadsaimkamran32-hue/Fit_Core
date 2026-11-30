const router = require('express').Router();
const c = require('../../controllers/user/tickets.controller');
const v = require('../../validators/ticket.validator');
const validate = require('../../middleware/validate');
const { userAuth } = require('../../middleware/auth');
const { ticketLimiter } = require('../../middleware/rateLimiter');

router.use(userAuth); // sirf apne tickets

router.get('/', c.list);
router.post('/', ticketLimiter, validate(v.create), c.create);
router.get('/:id', c.get);
router.post('/:id/messages', ticketLimiter, validate(v.reply), c.reply);
router.patch('/:id/status', c.setStatus);

module.exports = router;