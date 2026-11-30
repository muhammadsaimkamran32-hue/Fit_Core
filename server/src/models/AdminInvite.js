const mongoose = require('mongoose');

// Admin / support agent invite: raw token DB mein nahi, sirf hash (PasswordReset jaisa)
const schema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, index: true },
    expiresAt: { type: Date, required: true },
    invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    invitedByName: String,
  },
  { timestamps: true }
);
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 7 * 86400 }); // expire hone ke 7 din baad record auto delete

module.exports = mongoose.model('AdminInvite', schema);