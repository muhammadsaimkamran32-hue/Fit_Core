const router = require('express').Router();
const c = require('../../controllers/admin/settings.controller');
const requireRole = require('../../middleware/requireRole');

// System Settings sirf Owner ke liye (server par check)
router.use(requireRole('owner'));

router.get('/', c.get);
router.put('/', c.update);
router.post('/reset', c.reset);
router.get('/status', c.status);

module.exports = router;