const router = require('express').Router();
const c = require('../../controllers/admin/nutrition.controller');
const v = require('../../validators/nutrition.validator');
const validate = require('../../middleware/validate');
const requirePermission = require('../../middleware/requirePermission');

const view = requirePermission('nutrition', 'view');
const edit = (label) => requirePermission('nutrition', 'edit', label); // deny hone par audit log mein "Denied" entry

router.get('/summary', view, c.summary);

router.get('/categories', view, c.listCategories);
router.post('/categories', edit('Attempted to create food category'), validate(v.category), c.createCategory);
router.put('/categories/:id', edit('Attempted to edit food category'), c.updateCategory);

router.get('/foods', view, c.listFoods);
router.post('/foods', edit('Attempted to add food item'), validate(v.food), c.createFood);
router.get('/foods/:id', view, c.getFood);
router.put('/foods/:id', edit('Attempted to edit food item'), validate(v.food), c.updateFood);
router.patch('/foods/:id/status', edit('Attempted to change food status'), c.setFoodStatus);

module.exports = router;