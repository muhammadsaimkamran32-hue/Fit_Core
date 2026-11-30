const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const c = require('../../controllers/user/coach.controller');
const { userAuth } = require('../../middleware/auth');

// Har AI message par paisa/quota lagta hai => user ke hisaab se limit (IP se nahi)
const coachLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 40,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => String(req.user?._id || 'anon'),
  message: { success: false, message: 'You are sending messages too fast. Please wait a few minutes.', code: 'RATE_LIMITED' },
});

router.use(userAuth); // login zaroori, aur sirf apna data

router.get('/history', c.history);
router.post('/message', coachLimiter, c.message);
router.get('/day', c.day); //                     AI ke baghair: kisi din ka record
router.post('/workout/save', c.saveWorkout); //   workout card confirm
router.post('/undo-save', c.undoSave); //         card se save hui entries wapas
router.post('/undo', c.undo);
router.delete('/history', c.clear);

module.exports = router;