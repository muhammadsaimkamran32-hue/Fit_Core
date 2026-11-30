const mongoose = require('mongoose');

// Landing page "Contact" form isi mein save hota hai. Phase 7 mein full support queue banega.
const schema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    type: { type: String, enum: ['contact', 'request', 'complaint', 'feedback'], default: 'contact' },
    name: { type: String, trim: true, maxlength: 60 },
    email: { type: String, trim: true, lowercase: true, maxlength: 120 },
    topic: { type: String, trim: true, maxlength: 60 },
    subject: { type: String, trim: true, maxlength: 120 },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    status: { type: String, enum: ['new', 'in_progress', 'resolved'], default: 'new', index: true },
    resolutionNote: { type: String, trim: true, maxlength: 1000 },
    resolvedAt: { type: Date },
    resolvedBy: { id: mongoose.Schema.Types.ObjectId, name: String },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SupportRequest', schema);