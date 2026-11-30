// server/src/validators/face.validator.js
const { CFG } = require('../services/face.service');

const nonceOk = (v) => /^[a-f0-9]{32}$/.test(String(v || ''));
const hasPassword = (v) => typeof v === 'string' && v.length > 0 && v.length <= 200;

exports.challenge = (req) => {
  const e = {};
  if (!['enroll', 'verify'].includes(req.body?.purpose)) e.purpose = 'Invalid request.';
  return e;
};

exports.enroll = (req) => {
  const b = req.body || {};
  const e = {};
  if (!nonceOk(b.nonce)) e.nonce = 'Invalid verification session. Please start again.';
  if (!Array.isArray(b.frames)) e.frames = 'Camera frames are required.';
  if (b.consent !== true) e.consent = 'Please accept the consent to continue.';
  else if (b.consentVersion !== CFG.consentVersion) e.consent = 'The consent text has changed. Please reload the page.';
  if (!hasPassword(b.password)) e.password = 'Password is required.';
  return e;
};

exports.verify = (req) => {
  const b = req.body || {};
  const e = {};
  if (!nonceOk(b.nonce)) e.nonce = 'Invalid verification session. Please start again.';
  if (!Array.isArray(b.frames)) e.frames = 'Camera frames are required.';
  return e;
};

exports.remove = (req) => (hasPassword(req.body?.password) ? {} : { password: 'Password is required.' });