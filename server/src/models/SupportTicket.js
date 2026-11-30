const mongoose = require('mongoose');
const { CATEGORY_KEYS, STATUS_KEYS, PRIORITIES } = require('../config/support');

const message = new mongoose.Schema(
  {
    from: { type: String, enum: ['user', 'staff'], required: true },
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    authorName: { type: String, maxlength: 60 },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
    internal: { type: Boolean, default: false }, // staff ka private note: user ko kabhi nahi dikhta
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const schema = new mongoose.Schema(
  {
    code: { type: String, unique: true }, // SUP-0001
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    subject: { type: String, required: true, trim: true, maxlength: 100 },
    category: { type: String, enum: CATEGORY_KEYS, default: 'other' },
    priority: { type: String, enum: PRIORITIES, default: 'normal' },
    status: { type: String, enum: STATUS_KEYS, default: 'open', index: true },
    messages: [message],
    lastMessageAt: { type: Date, default: Date.now, index: true },
    lastReplyBy: { type: String, enum: ['user', 'staff'], default: 'user' },
    userSeenAt: { type: Date }, // user ne thread kab dekha (unread dot ke liye)
    firstResponseAt: { type: Date }, // staff ka pehla public jawab
    assignedTo: { id: mongoose.Schema.Types.ObjectId, name: String },
    resolvedAt: { type: Date },
    closedAt: { type: Date },
    resolutionNote: { type: String, trim: true, maxlength: 1000 },
    resolvedBy: { id: mongoose.Schema.Types.ObjectId, name: String },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SupportTicket', schema);