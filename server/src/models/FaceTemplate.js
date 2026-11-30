// server/src/models/FaceTemplate.js
// Har user ka encrypted face template. Raw photo kabhi store nahi hoti.
const mongoose = require('mongoose');

const schema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    // Encrypted embeddings. select:false => normal queries mein kabhi load nahi hota,
    // sirf verify ke waqt .select('+enc') se manga jata hai.
    enc: {
      type: { iv: String, tag: String, data: String },
      select: false,
      _id: false,
    },
    modelVersion: { type: String, required: true }, // e.g. human-3.3.6 (model badle to re-enroll chahiye)
    embeddingSize: { type: Number, required: true },
    sampleCount: { type: Number, required: true },
    consentAt: { type: Date, required: true },
    consentVersion: { type: String, required: true },
    enrolledAt: { type: Date, default: Date.now },
    lastVerifiedAt: { type: Date },
    // Lockout: baar baar fail hone par temporary band
    failedAttempts: { type: Number, default: 0 },
    lastFailureAt: { type: Date },
    lockedUntil: { type: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.model('FaceTemplate', schema);
