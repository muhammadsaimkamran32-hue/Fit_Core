// server/src/models/FaceChallenge.js
// Server ka banaya hua random liveness challenge. Ek baar use hota hai aur jaldi expire ho jata hai.
const mongoose = require('mongoose');

const STEPS = ['blink', 'turn_left', 'turn_right', 'look_up'];

const schema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    purpose: { type: String, enum: ['enroll', 'verify'], required: true },
    nonce: { type: String, required: true, unique: true },
    steps: { type: [{ type: String, enum: STEPS }], required: true },
    used: { type: Boolean, default: false },
    usedAt: { type: Date },
    // MongoDB expiresAt ke baad document khud delete kar deta hai (thori der lag sakti hai,
    // isliye code mein bhi expiresAt check hoga)
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  },
  { timestamps: true }
);
schema.index({ userId: 1, purpose: 1 });

const FaceChallenge = mongoose.model('FaceChallenge', schema);
FaceChallenge.STEPS = STEPS;
module.exports = FaceChallenge;