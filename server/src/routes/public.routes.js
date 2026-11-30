const router = require('express').Router();
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/apiResponse');
const settings = require('../services/settings.service');
const cfg = require('../config/systemSettings');

// PUBLIC: login se pehle bhi (maintenance screen, banner, sign-up status). Koi private data nahi.
router.get('/settings', asyncHandler(async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  ok(res, cfg.publicView(await settings.get()));
}));

module.exports = router;