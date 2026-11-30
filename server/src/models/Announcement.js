 const mongoose = require('mongoose');

// Admin ka bheja hua announcement (history + stats ke liye)
const schema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 80 },
    body: { type: String, required: true, trim: true, maxlength: 300 },
    audience: { type: String, required: true },
    link: { type: String, default: '' },
    priority: { type: String, enum: ['normal', 'high'], default: 'normal' },
    recipients: { type: Number, default: 0 },
    sentBy: { id: mongoose.Schema.Types.ObjectId, name: String },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Announcement', schema);