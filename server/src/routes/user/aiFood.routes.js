const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const c = require('../../controllers/user/aiFood.controller');
const v = require('../../validators/aiScan.validator');
const validate = require('../../middleware/validate');
const { userAuth } = require('../../middleware/auth');

router.use(userAuth); // login zaroori, aur sirf apna data

// AI API ka kharcha bachane ke liye: har user ke 30 scans / 10 minute
const analyzeLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => String(req.user._id),
  message: { success: false, message: 'Too many scans. Please wait a few minutes.', code: 'RATE_LIMITED' },
});

router.post('/analyze', analyzeLimiter, validate(v.analyze), c.analyze);
router.post('/confirm', validate(v.confirmFood), c.confirm);

module.exports = router;