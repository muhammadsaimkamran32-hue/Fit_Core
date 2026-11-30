const mongoose = require('mongoose');
const { GROUP_KEYS } = require('../config/notificationGroups');

const schema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    category: { type: String, enum: GROUP_KEYS, required: true }, // group
    type: { type: String, required: true, maxlength: 40 }, // goal_achieved, water_goal, reminder, announcement...
    title: { type: String, required: true, trim: true, maxlength: 120 },
    body: { type: String, trim: true, maxlength: 300, default: '' },
    link: { type: String, maxlength: 200, default: '' }, // app ka path jahan "Open" karega
    priority: { type: String, enum: ['normal', 'high'], default: 'normal' },
    readAt: { type: Date, default: null },
    dedupeKey: { type: String }, // ek hi event ki notification do baar na bane
    meta: mongoose.Schema.Types.Mixed,
  },
  { timestamps: true }
);
schema.index({ userId: 1, category: 1, createdAt: -1 });
schema.index({ userId: 1, readAt: 1 });
schema.index({ userId: 1, dedupeKey: 1 }, { unique: true, partialFilterExpression: { dedupeKey: { $type: 'string' } } });
schema.index({ 'meta.announcementId': 1 }, { sparse: true }); // admin announcement read-rate ke liye
schema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 86400 }); // 90 din baad auto delete

module.exports = mongoose.model('Notification', schema);