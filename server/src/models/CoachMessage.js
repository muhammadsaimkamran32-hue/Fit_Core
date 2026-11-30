const mongoose = require('mongoose');

// Undo ho sakne wali ek automatic action (entry add, water, progress...). Undo ke liye zaroori ids yahin rehte hain
const actionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    kind: { type: String, required: true }, // nutrition | workout | routine | water | progress | goal | targets | deleted
    label: { type: String, default: '' },
    refs: { type: [String], default: [] },
    prev: { type: mongoose.Schema.Types.Mixed },
    undone: { type: Boolean, default: false },
  },
  { _id: false }
);

// Chat ke andar dikhne wale structured cards (day report, food options, workout options, plan, meal review)
// saved = user ne card se save kar diya (reload par dobara save na ho sake)
const cardSchema = new mongoose.Schema(
  {
    id: { type: String },
    type: { type: String, required: true },
    data: { type: mongoose.Schema.Types.Mixed },
    saved: { type: mongoose.Schema.Types.Mixed },
  },
  { _id: false }
);

// Chatbot ki history (sirf us user ki apni). 90 din baad khud delete (TTL)
const schema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    text: { type: String, default: '', maxlength: 6000 },
    actions: { type: [actionSchema], default: [] },
    cards: { type: [cardSchema], default: [] },
    createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 90 },
  },
  { versionKey: false }
);
schema.index({ userId: 1, createdAt: -1 });

schema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.userId;
    return ret;
  },
});

module.exports = mongoose.model('CoachMessage', schema);