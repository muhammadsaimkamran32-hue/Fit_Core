const router = require('express').Router();
const c = require('../../controllers/admin/users.controller');
const v = require('../../validators/admin.validator');
const validate = require('../../middleware/validate');
const requirePermission = require('../../middleware/requirePermission');

router.get('/', requirePermission('users', 'view'), c.list);
router.get('/export', requirePermission('users', 'view'), c.exportCsv); // '/:id' se pehle (warna "export" id ban jata)
router.get('/:id', requirePermission('users', 'view'), c.getOne);
router.patch('/:id/status', requirePermission('accountStatus', 'edit', 'Attempted account status change'), validate(v.status), c.changeStatus);
router.put('/:id', requirePermission('users', 'edit', 'Attempted user edit'), validate(v.editUser), c.update);
router.delete('/:id/photo', requirePermission('users', 'edit', 'Attempted photo removal'), c.removePhoto);

module.exports = router;