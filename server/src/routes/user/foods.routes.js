const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const c = require('../../controllers/user/foods.controller');
const { userAuth } = require('../../middleware/auth');

// Online search external API use karta hai => user ke hisaab se limit
const searchLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => String(req.user?._id || 'anon'),
  message: { success: false, message: 'Too many food searches. Please wait a few minutes.', code: 'RATE_LIMITED' },
});

router.use(userAuth); // login zaroori, aur sirf apna data

router.get('/search', searchLimiter, c.search);
router.post('/log', c.log);
router.post('/log-batch', c.logBatch);

module.exports = router;