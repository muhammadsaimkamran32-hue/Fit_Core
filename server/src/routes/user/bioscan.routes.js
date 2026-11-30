// server/src/routes/user/bioscan.routes.js
const router = require('express').Router();
const c = require('../../controllers/user/bioscan.controller');
const { userAuth } = require('../../middleware/auth');
const requireBioVerified = require('../../middleware/requireBioVerified');

router.use(userAuth);
router.get('/session', c.session); //                          verified hai ya nahi (data nahi deta)
router.get('/today', requireBioVerified, c.today); //            sirf face verification ke baad
router.delete('/session', c.endSession); //                     BioScan lock karo

module.exports = router;