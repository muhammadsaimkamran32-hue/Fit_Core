const mongoose = require('mongoose');

// Admin/Owner sign-in ka OTP challenge. Plain code kabhi save nahi hota, sirf HMAC hash
const schema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    codeHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    attempts: { type: Number, default: 0 }, // galat koshishein
    resendCount: { type: Number, default: 0 },
    lastSentAt: { type: Date, default: Date.now },
    ip: String,
  },
  { timestamps: true }
);
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 3600 }); // purane challenges auto delete

module.exports = mongoose.model('AdminOtp', schema);