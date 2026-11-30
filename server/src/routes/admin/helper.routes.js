const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const c = require('../../controllers/admin/helper.controller');

// Har AI message par quota lagta hai => admin ke hisaab se limit (IP se nahi)
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => String(req.admin?._id || 'anon'),
  message: { success: false, message: 'You are sending messages too fast. Please wait a few minutes.', code: 'RATE_LIMITED' },
});

// adminAuth admin/index.js mein pehle se laga hai (req.admin tayyar)
router.get('/history', c.history);
router.post('/message', limiter, c.message);
router.post('/quick', c.quick);
router.post('/confirm', c.confirm);
router.post('/undo', c.undo);
router.delete('/history', c.clear);

module.exports = router;