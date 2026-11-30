const router = require('express').Router();
const c = require('../../controllers/user/nutrition.controller');
const v = require('../../validators/nutrition.validator');
const validate = require('../../middleware/validate');
const { userAuth } = require('../../middleware/auth');

router.use(userAuth); // saare nutrition routes login mangte hain, aur sirf apna data

router.get('/day', c.day);
router.get('/trend', c.trend);
router.get('/recent', c.recent);
router.get('/foods', c.searchFoods);
router.post('/entries', validate(v.entry), c.createEntry);
router.post('/entries/copy-day', validate(v.copyDay), c.copyDay); // '/entries/:id/...' se pehle
router.post('/entries/:id/repeat', validate(v.repeat), c.repeatEntry);
router.delete('/entries/:id', c.deleteEntry);
router.put('/water', validate(v.water), c.setWater);
router.get('/targets', c.getTargets);
router.put('/targets', validate(v.targets), c.setTargets);

module.exports = router;