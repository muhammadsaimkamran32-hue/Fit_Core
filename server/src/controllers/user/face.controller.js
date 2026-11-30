// server/src/controllers/user/face.controller.js
// Face enrollment + verification. Verified hone par chhoti-umar ki ft_bio cookie milti hai (BioScan ke liye).
const FaceTemplate = require('../../models/FaceTemplate');
const FaceChallenge = require('../../models/FaceChallenge');
const User = require('../../models/User');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const env = require('../../config/env');
const face = require('../../services/face.service');
const { decryptTemplate, encryptTemplate } = require('../../services/faceCrypto.service');
const bio = require('../../services/bioSession.service');

const MSG = {
  FACE_NOT_DETECTED: 'We could not see your face clearly. Please try again in good light, facing the camera.',
  LIVENESS_FAILED: 'Liveness verification failed. Please try again and follow the on-screen steps.',
  VERIFICATION_FAILED: 'Verification could not be completed. Please try again.',
  FACE_MISMATCH: 'The detected face does not match your registered account.',
};

// Attempt ka natija (VERIFIED/mismatch/...) HTTP 200 ke saath data.result mein jata hai.
// 4xx/5xx sirf protocol ke masle hain (galat password, expired session, lockout, validation).
const outcome = (res, result, message, extra = {}) => ok(res, { result, ...extra }, message);
const debugInfo = (attempt, steps) =>
  env.faceDebug
    ? { debug: { steps, reason: attempt.reason, spoof: attempt.spoof, frames: (attempt.metrics || []).map((m) => ({ i: m.i, yaw: m.yaw, pitch: m.pitch, ear: m.ear, faces: m.faces })) } }
    : {};

// Ek user ki ek waqt mein ek hi enroll/verify request (duplicate requests band)
const busy = new Set();
const exclusive = async (userId, fn) => {
  const key = String(userId);
  if (busy.has(key)) throw new ApiError(429, 'Another face request is already in progress.', { code: 'IN_PROGRESS' });
  busy.add(key);
  try {
    return await fn();
  } finally {
    busy.delete(key);
  }
};

const requirePassword = async (userId, password) => {
  const u = await User.findById(userId).select('+passwordHash');
  if (!u || !(await u.comparePassword(password))) throw new ApiError(403, 'Incorrect password.', { code: 'BAD_PASSWORD' });
};

// POST /api/face/confirm-password  { password }
// Camera kholne se PEHLE password check, taake galat password ka pata scan ke baad na chale
exports.confirmPassword = asyncHandler(async (req, res) => {
  await requirePassword(req.user._id, req.body.password);
  ok(res, { confirmed: true });
});

// GET /api/face/status  -> enrolled hai ya nahi (template kabhi wapas nahi jata)
exports.status = asyncHandler(async (req, res) => {
  const t = await FaceTemplate.findOne({ userId: req.user._id });
  ok(res, {
    enrolled: !!t,
    enrolledAt: t?.enrolledAt || null,
    lockedUntil: t && face.isLocked(t) ? t.lockedUntil : null,
    consentVersion: face.CFG.consentVersion,
  });
});

// POST /api/face/challenge  { purpose: 'enroll' | 'verify' }
exports.challenge = asyncHandler(async (req, res) => {
  const { purpose } = req.body;
  if (purpose === 'verify') {
    const t = await FaceTemplate.findOne({ userId: req.user._id });
    if (!t) throw new ApiError(409, 'Please register your face first.', { code: 'NOT_ENROLLED' });
    if (face.isLocked(t)) throw new ApiError(423, 'Too many failed attempts. Please try again later.', { code: 'FACE_LOCKED', errors: { lockedUntil: t.lockedUntil } });
  }
  ok(res, await face.createChallenge(req.user._id, purpose), 'Challenge created');
});

// POST /api/face/enroll  { nonce, frames[], consent:true, consentVersion, password }
exports.enroll = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  // Natija lock ke ANDAR banta hai, jawab lock chhodne ke BAAD jata hai (race nahi)
  const r = await exclusive(userId, async () => {
    await requirePassword(userId, req.body.password);
    const buffers = face.parseFrames(req.body.frames);
    const ch = await face.consumeChallenge(userId, 'enroll', req.body.nonce);

    const attempt = await face.runAttempt(buffers, ch.steps, { samples: face.CFG.enrollSamples });
    if (!attempt.ok) return { result: attempt.code, message: MSG[attempt.code], extra: debugInfo(attempt, ch.steps) };

    const { embeddings } = attempt;
    if (embeddings.length < face.CFG.enrollMinSamples) {
      return { result: 'FACE_NOT_DETECTED', message: MSG.FACE_NOT_DETECTED, extra: debugInfo({ ...attempt, reason: 'Too few clear samples.' }, ch.steps) };
    }
    const simFn = await face.getSimFn();
    const consistency = face.enrollConsistency(embeddings, simFn);
    if (!consistency.ok) {
      return {
        result: 'VERIFICATION_FAILED',
        message: MSG.VERIFICATION_FAILED,
        extra: debugInfo({ ...attempt, reason: `Samples inconsistent (min similarity ${consistency.min.toFixed(2)}).` }, ch.steps),
      };
    }

    const now = new Date();
    await FaceTemplate.findOneAndUpdate(
      { userId },
      {
        $set: {
          enc: encryptTemplate(embeddings, userId),
          modelVersion: await face.modelVersion(),
          embeddingSize: embeddings[0].length,
          sampleCount: embeddings.length,
          consentAt: now,
          consentVersion: req.body.consentVersion,
          enrolledAt: now,
          failedAttempts: 0,
        },
        $unset: { lockedUntil: 1, lastFailureAt: 1, lastVerifiedAt: 1 },
      },
      { upsert: true, returnDocument: 'after' }
    );
    return { result: 'ENROLLED', message: 'Your face has been registered.', extra: {} };
  });
  outcome(res, r.result, r.message, r.extra);
});

// POST /api/face/verify  { nonce, frames[] }
// Match hamesha logged-in user (JWT) ke apne template se hota hai, kisi aur ke face se nahi.
exports.verify = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const r = await exclusive(userId, async () => {
    const t = await FaceTemplate.findOne({ userId }).select('+enc');
    if (!t) throw new ApiError(409, 'Please register your face first.', { code: 'NOT_ENROLLED' });
    if (face.isLocked(t)) {
      throw new ApiError(423, 'Too many failed attempts. Please try again later.', { code: 'FACE_LOCKED', errors: { lockedUntil: t.lockedUntil } });
    }
    const buffers = face.parseFrames(req.body.frames);
    const ch = await face.consumeChallenge(userId, 'verify', req.body.nonce);
    const lockInfo = () => (face.isLocked(t) ? { lockedUntil: t.lockedUntil } : {});

    const attempt = await face.runAttempt(buffers, ch.steps, { samples: face.CFG.verifySamples });
    if (!attempt.ok) {
      // Chehra na dikhna lockout mein nahi ginte; liveness fail ginte hain
      if (attempt.code === 'LIVENESS_FAILED') { face.registerFailure(t); await t.save(); }
      return { result: attempt.code, message: MSG[attempt.code], extra: { ...debugInfo(attempt, ch.steps), ...lockInfo() } };
    }

    if (t.modelVersion !== (await face.modelVersion())) {
      throw new ApiError(409, 'Your registered face data is from an older version. Please register your face again.', { code: 'FACE_REENROLL_REQUIRED' });
    }
    const templates = decryptTemplate(t.enc, userId);
    const m = face.decideMatch(attempt.embeddings, templates, await face.getSimFn());
    const note = { ...attempt, reason: `match score ${m.score.toFixed(3)} (needs >= ${face.CFG.matchThreshold})` };

    if (!m.matched) {
      face.registerFailure(t);
      await t.save();
      return { result: 'FACE_MISMATCH', message: MSG.FACE_MISMATCH, extra: { ...debugInfo(note, ch.steps), ...lockInfo() } };
    }
    face.registerSuccess(t);
    await t.save();
    bio.issue(res, req.user); // ab BioScan data khulega (10 min)
    return { result: 'VERIFIED', message: 'Identity verified.', extra: debugInfo(note, ch.steps) };
  });
  outcome(res, r.result, r.message, r.extra);
});

// DELETE /api/face/remove  { password }  -> face data hamesha ke liye delete
exports.remove = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  await requirePassword(userId, req.body.password);
  const r = await FaceTemplate.deleteOne({ userId });
  await FaceChallenge.deleteMany({ userId });
  if (!r.deletedCount) throw new ApiError(404, 'No face data is registered.', { code: 'NOT_ENROLLED' });
  bio.clear(res);
  ok(res, null, 'Your face data has been deleted.');
});