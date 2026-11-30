const mongoose = require('mongoose');

// Singleton document (key: 'global'). data = { general, maintenance, registration, banner, features }
const schema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: 'global' },
    data: { type: mongoose.Schema.Types.Mixed, default: {} },
    version: { type: Number, default: 0 },
    updatedBy: { id: mongoose.Schema.Types.ObjectId, name: String, at: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SystemSetting', schema);