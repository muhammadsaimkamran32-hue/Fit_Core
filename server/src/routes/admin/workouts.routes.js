const router = require('express').Router();
const c = require('../../controllers/admin/workouts.controller');
const v = require('../../validators/workout.validator');
const validate = require('../../middleware/validate');
const requirePermission = require('../../middleware/requirePermission');
const { uploadExerciseImage } = require('../../middleware/upload');

const view = requirePermission('workouts', 'view');
const edit = (label) => requirePermission('workouts', 'edit', label); // deny hone par audit log mein "Denied" entry

router.get('/summary', view, c.summary);

router.get('/categories', view, c.listCategories);
router.post('/categories', edit('Attempted to create category'), validate(v.category), c.createCategory);
router.put('/categories/:id', edit('Attempted to edit category'), c.updateCategory);

router.get('/exercises', view, c.listExercises);
router.post('/exercises', edit('Attempted to add exercise'), validate(v.exercise), c.createExercise);
router.get('/exercises/:id', view, c.getExercise);
router.put('/exercises/:id', edit('Attempted to edit exercise'), validate(v.exercise), c.updateExercise);
router.patch('/exercises/:id/status', edit('Attempted to change exercise status'), c.setExerciseStatus);
router.post('/exercises/:id/image', edit('Attempted to upload exercise image'), uploadExerciseImage, c.uploadExerciseImage);

router.get('/plans', view, c.listPlans);
router.post('/plans', edit('Attempted to create plan'), validate(v.plan), c.createPlan);
router.get('/plans/:id', view, c.getPlan);
router.put('/plans/:id', edit('Attempted to edit plan'), validate(v.plan), c.updatePlan);
router.patch('/plans/:id/status', edit('Attempted to change plan status'), c.setPlanStatus);

module.exports = router;