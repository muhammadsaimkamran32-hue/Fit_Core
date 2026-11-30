const mongoose = require('mongoose');

// Undo ho sakne wali automatic action (status change, enable/disable, edit...). Undo ke liye zaroori purani values `prev` mein
const actionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    kind: { type: String, required: true }, // user_status | bulk_status | user_edit | toggle | ticket | rule | food_edit
    label: { type: String, default: '' },
    refs: { type: [String], default: [] },
    prev: { type: mongoose.Schema.Types.Mixed },
    undone: { type: Boolean, default: false },
  },
  { _id: false }
);

// Chat ke cards. type = confirm card ho to payload yahin (DB mein) rehta hai, browser se kabhi wapas nahi aata
// state: pending -> running -> done | failed | cancelled
const cardSchema = new mongoose.Schema(
  {
    id: { type: String },
    type: { type: String, required: true },
    data: { type: mongoose.Schema.Types.Mixed },
    state: { type: String },
    payload: { type: mongoose.Schema.Types.Mixed },
    resultText: { type: String },
  },
  { _id: false }
);

// Admin Helper ki history: har admin ki sirf apni. 90 din baad khud delete (TTL)
const schema = new mongoose.Schema(
  {
    adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    text: { type: String, default: '', maxlength: 6000 },
    actions: { type: [actionSchema], default: [] },
    cards: { type: [cardSchema], default: [] },
    createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 90 },
  },
  { versionKey: false }
);
schema.index({ adminId: 1, createdAt: -1 });

schema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.adminId;
    // payload sirf server ke liye: browser ko nahi bhejte
    if (Array.isArray(ret.cards)) ret.cards = ret.cards.map(({ payload, ...c }) => c);
    return ret;
  },
});

module.exports = mongoose.model('AdminHelperMessage', schema);