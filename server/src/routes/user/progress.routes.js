const router = require('express').Router();
const c = require('../../controllers/user/progress.controller');
const v = require('../../validators/progress.validator');
const validate = require('../../middleware/validate');
const { userAuth } = require('../../middleware/auth');

router.use(userAuth); // saare progress routes login mangte hain, aur sirf apna data

router.get('/summary', c.summary);
router.get('/records', c.listRecords);
router.post('/records', validate(v.record), c.createRecord);
router.delete('/records/:id', c.deleteRecord);
router.get('/prs', c.listPrs);
router.post('/prs', validate(v.pr), c.createPr);
router.delete('/prs/:id', c.deletePr);

module.exports = router;