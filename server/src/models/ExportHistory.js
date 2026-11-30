// server/src/models/ExportHistory.js
// User ne kab kaunsa export download kiya (sirf record, file ka data nahi).
const mongoose = require('mongoose');

const schema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    format: { type: String, enum: ['pdf', 'docx', 'xlsx', 'csv', 'json'], required: true },
    sections: { type: [String], default: [] },
    rangeFrom: { type: String, default: '' }, // 'YYYY-MM-DD' ya khali (poora data)
    rangeTo: { type: String, default: '' },
    rows: { type: Number, default: 0 },
    bytes: { type: Number, default: 0 },
  },
  { timestamps: true }
);
schema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('ExportHistory', schema);