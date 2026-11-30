const router = require('express').Router();
const c = require('../../controllers/user/profile.controller');
const v = require('../../validators/profile.validator');
const validate = require('../../middleware/validate');
const { uploadAvatar } = require('../../middleware/upload');
const { userAuth } = require('../../middleware/auth');

router.use(userAuth); // is file ke saare routes login mangte hain
router.get('/', c.getProfile);
router.put('/', validate(v.update), c.updateProfile);
router.post('/avatar', uploadAvatar, c.uploadAvatar);
router.delete('/avatar', c.removeAvatar);

module.exports = router;