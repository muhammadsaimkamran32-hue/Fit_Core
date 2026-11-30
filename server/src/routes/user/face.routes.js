// server/src/routes/user/face.routes.js
const router = require('express').Router();
const express = require('express');
const c = require('../../controllers/user/face.controller');
const v = require('../../validators/face.validator');
const validate = require('../../middleware/validate');
const { userAuth } = require('../../middleware/auth');
const { faceLimiter } = require('../../middleware/rateLimiter');

router.use(userAuth); // pehle login check, phir bari body (frames) parse hoti hai
router.use(express.json({ limit: '6mb' })); // global parser /api/face ke liye skip hota hai (app.js dekho)

router.get('/status', c.status);
router.post('/confirm-password', faceLimiter, validate(v.remove), c.confirmPassword); // v.remove = sirf password check karta hai
router.post('/challenge', faceLimiter, validate(v.challenge), c.challenge);
router.post('/enroll', faceLimiter, validate(v.enroll), c.enroll);
router.post('/verify', faceLimiter, validate(v.verify), c.verify);
router.delete('/remove', faceLimiter, validate(v.remove), c.remove);

module.exports = router;