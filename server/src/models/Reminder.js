const mongoose = require('mongoose');
const { TYPE_KEYS } = require('../config/reminderTypes');

const schema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: TYPE_KEYS, required: true },
    title: { type: String, required: true, trim: true, maxlength: 60 },
    message: { type: String, trim: true, maxlength: 120, default: '' },
    time: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ }, // "HH:mm" (user ke apne timezone mein)
    days: [{ type: Number, min: 0, max: 6 }], // 0 = Sunday ... 6 = Saturday
    tz: { type: String, default: 'UTC' },
    enabled: { type: Boolean, default: true, index: true },
    emailToo: { type: Boolean, default: false }, // in-app ke saath email bhi
    lastFiredDay: { type: String }, // 'YYYY-MM-DD' (din mein ek hi baar fire)
    lastFiredAt: { type: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Reminder', schema);