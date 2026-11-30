const router = require('express').Router();
const c = require('../../controllers/user/support.controller');
const v = require('../../validators/support.validator');
const validate = require('../../middleware/validate');
const { contactLimiter } = require('../../middleware/rateLimiter');

router.post('/contact', contactLimiter, validate(v.contact), c.createContact);

module.exports = router;