const mongoose = require('mongoose');

// Automated nudge rule (key = ruleDefaults ka key). Defaults pehli baar khud ban jate hain, shuru mein sab OFF
const schema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    enabled: { type: Boolean, default: false },
    time: { type: String, default: '18:00' }, // tz mein HH:mm
    tz: { type: String, default: 'UTC' },
    threshold: { type: Number }, // din (rule ke hisaab se)
    weekday: { type: Number, min: 0, max: 6 }, // weekly rules ke liye (0 = Sunday)
    title: { type: String, trim: true, maxlength: 80 },
    message: { type: String, trim: true, maxlength: 300 },
    lastRunDay: String,
    lastRunAt: Date,
    lastRunCount: { type: Number, default: 0 },
    updatedBy: { id: mongoose.Schema.Types.ObjectId, name: String },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ReminderRule', schema);