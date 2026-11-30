const router = require('express').Router();
const c = require('../../controllers/user/workouts.controller');
const v = require('../../validators/workout.validator');
const validate = require('../../middleware/validate');
const { userAuth } = require('../../middleware/auth');

router.use(userAuth); // saare workout routes login mangte hain, aur sirf apna data

router.get('/meta', c.meta);
router.get('/exercises', c.searchExercises);

router.get('/routines', c.listRoutines);
router.post('/routines', validate(v.routine), c.createRoutine);
router.post('/routines/from-plan/:planId', c.adoptPlan);
router.get('/routines/:id', c.getRoutine);
router.put('/routines/:id', validate(v.routine), c.updateRoutine);
router.delete('/routines/:id', c.deleteRoutine);

router.get('/sessions', c.listSessions);
router.get('/sessions/summary', c.sessionSummary);
router.post('/sessions', validate(v.session), c.createSession);
router.patch('/sessions/:id/complete', c.completeSession);
router.delete('/sessions/:id', c.deleteSession);

module.exports = router;