// server/src/services/face.service.js
// Face recognition + liveness ka core (Human library). Final faisla yahin, server par hota hai.
// Is file mein: Human loader, frame analysis, random challenge, liveness check, match, lockout helpers.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const FaceChallenge = require('../models/FaceChallenge');

// ---------------------------------------------------------------- settings
// Jin values ko apne camera par calibrate karna padega unka comment "CALIBRATE" hai.
const CFG = {
  consentVersion: '2026-11-v1',
  challengeTtlMs: 90 * 1000,
  maxFrames: 80,
  minValidFrames: 8,
  maxFrameBytes: 200 * 1024,
  maxFrameSide: 960,
  // detection
  minFaceScore: 0.8,
  minFaceRatio: 0.18, // face ki chaudai / frame ki chaudai (bohot door/chhota chehra reject)
  // enrollment
  enrollSamples: 4,
  enrollMinSamples: 3,
  verifySamples: 3,
  // match
  matchThreshold: env.faceMatchThreshold, // CALIBRATE (.env: FACE_MATCH_THRESHOLD)
  antispoofMin: env.faceAntispoofMin, //    CALIBRATE (.env: FACE_ANTISPOOF_MIN)
  // lockout
  maxFailures: 5,
  lockMs: 15 * 60 * 1000,
  // liveness (radians / ratios)
  startMaxRad: 0.35, // shuru mein chehra kamera ki taraf ho
  frontalRad: 0.15, // embedding ke liye frame shuru ke pose se itna hi hila ho
  turnRad: 0.3, //     CALIBRATE: turn ke liye kitna yaw badalna chahiye
  pitchRad: 0.2, //    CALIBRATE: look_up ke liye pitch change
  yawLeftSign: -1, //  CALIBRATED (asli debug data): apne left turn par yaw NEGATIVE aata hai
  pitchUpSign: 1, //   CALIBRATE: agar "look up" ulta lage to -1 karo
  blinkRatio: 0.7, //  ear < 70% of open => aankh band
  openRatio: 0.85, //  ear >= 85% of open => aankh khuli
  maxBlinkFrames: 6, // isse zyada der band rahe to blink nahi (band aankhon wali photo)
  earWindow: 8, //     blink ke liye aankh ka 'khuli' level aas paas ke itne frames se nikalta hai (sar ghumne se ear badalta hai)
  maxJumpRad: 0.9, //  do frames ke beech itna bada jhatka = unnatural
};

const log = (...a) => env.faceDebug && console.log('[face]', ...a);

// ---------------------------------------------------------------- Human loader
// Node ka built-in fetch file:// support nahi karta; Human models file:// se load karta hai.
let fetchPatched = false;
const installFileFetch = () => {
  if (fetchPatched) return;
  fetchPatched = true;
  const nativeFetch = global.fetch;
  global.fetch = async (input, init) => {
    const u = typeof input === 'string' ? input : (input && input.url) || String(input);
    if (u.startsWith('file://')) {
      let p = decodeURIComponent(u.slice(7));
      if (/^\/[A-Za-z]:/.test(p)) p = p.slice(1); // file:///C:/... (Windows)
      try {
        const buf = await fs.promises.readFile(path.resolve(p));
        const type = p.endsWith('.json') ? 'application/json' : 'application/octet-stream';
        return new Response(buf, { status: 200, headers: { 'content-type': type } });
      } catch {
        return new Response('not found', { status: 404 });
      }
    }
    return nativeFetch(input, init);
  };
};

const rel = (p) => path.relative(process.cwd(), p).split(path.sep).join('/');
const NM = path.join(__dirname, '..', '..', 'node_modules');

let humanPromise = null;
const getHuman = () => {
  if (!humanPromise) {
    humanPromise = (async () => {
      installFileFetch();
      require('@tensorflow/tfjs');
      require('@tensorflow/tfjs-backend-wasm');
      const mod = require(path.join(NM, '@vladmandic', 'human', 'dist', 'human.node-wasm.js'));
      const Human = mod.Human || mod.default || mod;
      const human = new Human({
        backend: 'wasm',
        debug: false,
        cacheSensitivity: 0, // har request alag hai, purana result reuse nahi hona chahiye
        modelBasePath: `file://${rel(path.join(NM, '@vladmandic', 'human', 'models'))}/`,
        wasmPath: `${rel(path.join(NM, '@tensorflow', 'tfjs-backend-wasm', 'dist'))}/`,
        face: {
          enabled: true,
          detector: { rotation: false, maxDetected: 2 },
          mesh: { enabled: true },
          iris: { enabled: true },
          description: { enabled: true }, // embedding
          antispoof: { enabled: true },
          liveness: { enabled: true },
          emotion: { enabled: false },
        },
        body: { enabled: false },
        hand: { enabled: false },
        object: { enabled: false },
        gesture: { enabled: false },
      });
      await human.load();
      await human.init();
      return human;
    })().catch((err) => {
      humanPromise = null; // agli request dobara try kare
      console.error('Face engine failed to load:', err.message);
      throw new ApiError(503, 'Face verification is temporarily unavailable.', { code: 'FACE_ENGINE_UNAVAILABLE' });
    });
  }
  return humanPromise;
};
exports.getHuman = getHuman;
exports.modelVersion = async () => `human-${(await getHuman()).version}`;

// Human ek hi instance hai, isliye requests ek ek karke chalti hain
let chain = Promise.resolve();
const serial = (fn) => {
  const run = chain.then(() => fn());
  chain = run.catch(() => {});
  return run;
};

// Similarity (0..1). Human ka apna match function, taake threshold uske scale par ho.
exports.getSimFn = async () => {
  const human = await getHuman();
  const fn = (human.match && human.match.similarity) || human.similarity;
  return (a, b) => fn.call(human.match || human, a, b);
};

// ---------------------------------------------------------------- frame analysis
const EYE_L = [33, 160, 158, 133, 153, 144];
const EYE_R = [362, 385, 387, 263, 373, 380];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const eyeRatio = (m, i) => (dist(m[i[1]], m[i[5]]) + dist(m[i[2]], m[i[4]])) / (2 * dist(m[i[0]], m[i[3]]));
const earOf = (mesh) => {
  if (!Array.isArray(mesh) || mesh.length < 468) return null;
  const v = (eyeRatio(mesh, EYE_L) + eyeRatio(mesh, EYE_R)) / 2;
  return Number.isFinite(v) ? v : null;
};

// Ek JPEG frame -> metrics. full=true par embedding + antispoof bhi (mehnga), warna sirf pose/ear.
exports.analyzeFrame = (buf, { full = false } = {}) =>
  serial(async () => {
    const human = await getHuman();
    const jpeg = require('jpeg-js');
    let raw;
    try {
      raw = jpeg.decode(buf, { useTArray: true, formatAsRGBA: false, maxMemoryUsageInMB: 64 });
    } catch {
      throw new ApiError(400, 'One of the camera frames was invalid.', { code: 'BAD_FRAME' });
    }
    if (raw.width > CFG.maxFrameSide || raw.height > CFG.maxFrameSide) {
      throw new ApiError(400, 'Camera frame is too large.', { code: 'BAD_FRAME' });
    }
    const tensor = human.tf.tensor3d(raw.data, [raw.height, raw.width, 3], 'int32');
    let res;
    try {
      res = await human.detect(tensor, {
        face: {
          iris: { enabled: false },
          emotion: { enabled: false },
          description: { enabled: full },
          antispoof: { enabled: full },
          liveness: { enabled: full },
        },
      });
    } finally {
      human.tf.dispose(tensor);
    }
    const faces = res.face || [];
    const f = faces[0];
    if (!f) return { faces: 0 };
    const angle = (f.rotation && f.rotation.angle) || {};
    const box = f.box || [0, 0, 0, 0];
    return {
      faces: faces.length,
      score: f.score ?? 0,
      faceRatio: box[2] / raw.width,
      yaw: angle.yaw ?? null,
      pitch: angle.pitch ?? null,
      roll: angle.roll ?? null,
      ear: earOf(f.mesh),
      embedding: full && f.embedding ? Array.from(f.embedding, (x) => Math.round(x * 1e6) / 1e6) : undefined,
      real: f.real ?? null, // antispoof (0..1)
      live: f.live ?? null, // Human ka liveness (akela bharosemand nahi, sirf log)
    };
  });

// ---------------------------------------------------------------- small math helpers
const median = (a) => {
  if (!a.length) return NaN;
  const s = [...a].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const percentile = (a, p) => {
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1)))];
};
exports._median = median;

// ---------------------------------------------------------------- challenge (server-issued, ek baar ka)
const pick = (arr) => arr[crypto.randomInt(arr.length)];
const shuffle = (a) => {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
};
// Kam az kam ek step head-movement ka (sirf blink par bharosa nahi)
exports.makeSteps = (count) => {
  const first = pick(['turn_left', 'turn_right', 'look_up']);
  const rest = shuffle(FaceChallenge.STEPS.filter((s) => s !== first)).slice(0, count - 1);
  return shuffle([first, ...rest]);
};

exports.createChallenge = async (userId, purpose) => {
  await FaceChallenge.deleteMany({ userId, purpose, used: false });
  const doc = await FaceChallenge.create({
    userId,
    purpose,
    nonce: crypto.randomBytes(16).toString('hex'),
    steps: exports.makeSteps(2), // 2 steps: kam az kam ek head-movement, baqi random
    expiresAt: new Date(Date.now() + CFG.challengeTtlMs),
  });
  return { nonce: doc.nonce, steps: doc.steps, expiresAt: doc.expiresAt, ttlMs: CFG.challengeTtlMs };
};

// Atomic: ek challenge sirf ek baar use ho sakta hai (replay aur duplicate request band)
exports.consumeChallenge = async (userId, purpose, nonce) => {
  const doc = await FaceChallenge.findOneAndUpdate(
    { userId, purpose, nonce: String(nonce || ''), used: false, expiresAt: { $gt: new Date() } },
    { $set: { used: true, usedAt: new Date() } },
    { returnDocument: 'after' }
  );
  if (!doc) {
    throw new ApiError(400, 'This verification session expired or was already used. Please start again.', { code: 'CHALLENGE_INVALID' });
  }
  return doc;
};

// ---------------------------------------------------------------- frames input
exports.parseFrames = (frames) => {
  const bad = (msg = 'Invalid camera frames.') => new ApiError(400, msg, { code: 'BAD_FRAMES' });
  if (!Array.isArray(frames) || frames.length < CFG.minValidFrames || frames.length > CFG.maxFrames) throw bad('Not enough camera frames received.');
  return frames.map((s) => {
    if (typeof s !== 'string') throw bad();
    const buf = Buffer.from(s.replace(/^data:image\/jpeg;base64,/, ''), 'base64');
    if (buf.length < 1000 || buf.length > CFG.maxFrameBytes || buf[0] !== 0xff || buf[1] !== 0xd8) throw bad();
    return buf;
  });
};

// ---------------------------------------------------------------- liveness (pure: metrics -> pass/fail)
const goodFrame = (f, cfg) =>
  f.faces === 1 && f.score >= cfg.minFaceScore && f.yaw != null && f.pitch != null && f.faceRatio >= cfg.minFaceRatio;

const baseline = (valid) => {
  const start = valid.slice(0, 3);
  return { yaw0: median(start.map((f) => f.yaw)), pitch0: median(start.map((f) => f.pitch)) };
};

exports.evaluateLiveness = (frames, steps, cfg = CFG) => {
  const fail = (code, reason) => ({ passed: false, code, reason });
  if (!Array.isArray(frames) || frames.length < cfg.minValidFrames) return fail('FACE_NOT_DETECTED', 'Not enough frames received.');
  if (frames.filter((f) => f.faces > 1).length > frames.length * 0.1) return fail('LIVENESS_FAILED', 'More than one face in view.');

  const valid = frames.filter((f) => goodFrame(f, cfg));
  if (valid.length < Math.max(cfg.minValidFrames, Math.ceil(frames.length * 0.6))) {
    return fail('FACE_NOT_DETECTED', 'Face was not clearly visible.');
  }
  const { yaw0, pitch0 } = baseline(valid);
  if (Math.abs(yaw0) > cfg.startMaxRad || Math.abs(pitch0) > cfg.startMaxRad) {
    return fail('LIVENESS_FAILED', 'Face was not looking at the camera at the start.');
  }
  for (let i = 1; i < valid.length; i++) {
    if (Math.abs(valid[i].yaw - valid[i - 1].yaw) > cfg.maxJumpRad) return fail('LIVENESS_FAILED', 'Unnatural movement detected.');
  }

  // Aankh ka ratio (ear) sar ke angle se badalta hai (turned sar par zyada), isliye "khuli aankh" ka level
  // poori sequence se nahi, aas paas ke frames se nikalte hain.
  const hasEar = valid.filter((f) => f.ear != null && f.ear > 0).length >= 4;
  const localOpen = (i) => {
    const w = [];
    for (let k = Math.max(0, i - cfg.earWindow); k <= Math.min(valid.length - 1, i + cfg.earWindow); k++) {
      if (valid[k].ear != null && valid[k].ear > 0) w.push(valid[k].ear);
    }
    return w.length >= 4 ? percentile(w, 0.8) : null;
  };
  const findBlink = (from) => {
    for (let i = Math.max(from, 1); i < valid.length; i++) {
      const e = valid[i].ear;
      const open = localOpen(i);
      if (e == null || open == null || e >= cfg.blinkRatio * open) continue; // aankh band nahi
      // blink achanak hota hai: pichle 2 frames mein se koi khuli ho (sar ghumne se dheere dheere girta ear blink nahi)
      const sudden = [1, 2].some((d) => i - d >= 0 && valid[i - d].ear != null && valid[i - d].ear >= cfg.openRatio * open);
      if (!sudden) continue;
      let j = i;
      while (j < valid.length && valid[j].ear != null && valid[j].ear < cfg.openRatio * open) j++;
      if (j - i <= cfg.maxBlinkFrames && j < valid.length) return j; // aankh dobara khuli = asli blink
      i = j; // der tak band rahi ya dobara khuli nahi
    }
    return -1;
  };
  const findAxis = (from, key, base, sign, thr) => {
    for (let i = from; i < valid.length; i++) if ((valid[i][key] - base) * sign >= thr) return i + 1;
    return -1;
  };

  let cursor = 0;
  for (const step of steps) {
    let next = -1;
    if (step === 'blink') {
      if (!hasEar) return fail('LIVENESS_FAILED', 'Could not read eye state.');
      next = findBlink(cursor);
    } else if (step === 'turn_left') next = findAxis(cursor, 'yaw', yaw0, cfg.yawLeftSign, cfg.turnRad);
    else if (step === 'turn_right') next = findAxis(cursor, 'yaw', yaw0, -cfg.yawLeftSign, cfg.turnRad);
    else if (step === 'look_up') next = findAxis(cursor, 'pitch', pitch0, cfg.pitchUpSign, cfg.pitchRad);
    if (next < 0) return fail('LIVENESS_FAILED', `Step "${step}" was not completed in order.`);
    cursor = next;
  }
  return { passed: true, code: 'OK', details: { yaw0, pitch0, validFrames: valid.length } };
};

// Embedding ke liye seedhe (shuru ke pose jaise) frames chunta hai, poori sequence mein phaile hue
exports.pickFrontalFrames = (frames, n, cfg = CFG) => {
  const valid = frames.filter((f) => goodFrame(f, cfg));
  if (!valid.length) return [];
  const { yaw0, pitch0 } = baseline(valid);
  const fr = valid.filter((f) => Math.abs(f.yaw - yaw0) < cfg.frontalRad && Math.abs(f.pitch - pitch0) < cfg.frontalRad);
  if (fr.length <= n) return fr.map((f) => f.i);
  const out = [];
  for (let k = 0; k < n; k++) out.push(fr[n === 1 ? fr.length >> 1 : Math.round((k * (fr.length - 1)) / (n - 1))].i);
  return [...new Set(out)];
};

exports.evaluateAntispoof = (fullFrames, cfg = CFG) => {
  const vals = fullFrames.map((f) => f.real).filter((v) => typeof v === 'number');
  if (!vals.length) return { passed: false, score: null };
  const score = median(vals);
  return { passed: score >= cfg.antispoofMin, score };
};

// ---------------------------------------------------------------- match (pure; simFn bahar se aata hai)
exports.decideMatch = (probes, templates, simFn, threshold = CFG.matchThreshold) => {
  const perProbe = probes.map((p) => Math.max(...templates.map((t) => simFn(p, t))));
  const score = median(perProbe);
  return { matched: score >= threshold, score, perProbe };
};

// Enrollment ke saare samples ek hi insaan ke hon
exports.enrollConsistency = (embs, simFn, threshold = CFG.matchThreshold) => {
  let min = 1;
  for (let a = 0; a < embs.length; a++) for (let b = a + 1; b < embs.length; b++) min = Math.min(min, simFn(embs[a], embs[b]));
  return { ok: min >= threshold, min };
};

// ---------------------------------------------------------------- lockout (template document par)
exports.isLocked = (tpl, now = new Date()) => !!(tpl.lockedUntil && tpl.lockedUntil > now);
exports.registerFailure = (tpl, now = new Date()) => {
  if (tpl.lastFailureAt && now - tpl.lastFailureAt > CFG.lockMs) tpl.failedAttempts = 0; // purani failures maaf
  tpl.failedAttempts = (tpl.failedAttempts || 0) + 1;
  tpl.lastFailureAt = now;
  if (tpl.failedAttempts >= CFG.maxFailures) {
    tpl.lockedUntil = new Date(now.getTime() + CFG.lockMs);
    tpl.failedAttempts = 0;
  }
};
exports.registerSuccess = (tpl, now = new Date()) => {
  tpl.failedAttempts = 0;
  tpl.lockedUntil = undefined;
  tpl.lastVerifiedAt = now;
};

// ---------------------------------------------------------------- ek poori koshish (frames -> result)
// Controller yahi call karta hai. Frames kabhi disk par nahi likhe jate, sirf memory mein.
exports.runAttempt = async (buffers, steps, { samples }) => {
  const metrics = [];
  for (let i = 0; i < buffers.length; i++) metrics.push({ i, ...(await exports.analyzeFrame(buffers[i], { full: false })) });

  const live = exports.evaluateLiveness(metrics, steps);
  log('liveness', live, metrics.map((m) => ({ i: m.i, yaw: m.yaw?.toFixed(2), pitch: m.pitch?.toFixed(2), ear: m.ear?.toFixed(3) })));
  if (!live.passed) return { ok: false, code: live.code, reason: live.reason, metrics };

  const picks = exports.pickFrontalFrames(metrics, samples);
  if (picks.length < Math.min(2, samples)) return { ok: false, code: 'FACE_NOT_DETECTED', reason: 'No clear front-facing frames.', metrics };

  const full = [];
  for (const i of picks) full.push({ i, ...(await exports.analyzeFrame(buffers[i], { full: true })) });
  const embeddings = full.map((f) => f.embedding).filter(Boolean);
  if (embeddings.length < Math.min(2, samples)) return { ok: false, code: 'FACE_NOT_DETECTED', reason: 'Could not read facial features.', metrics };

  const spoof = exports.evaluateAntispoof(full);
  log('antispoof', spoof, 'live(Human):', full.map((f) => f.live));
  if (!spoof.passed) return { ok: false, code: 'LIVENESS_FAILED', reason: 'Presentation check failed.', metrics, spoof };

  return { ok: true, embeddings, spoof, live, metrics };
};

exports.CFG = CFG;