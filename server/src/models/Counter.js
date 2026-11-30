const mongoose = require('mongoose');

// Auto-increment ids (EX-0001 jaise codes) ke liye
const Counter = mongoose.model('Counter', new mongoose.Schema({ _id: String, seq: { type: Number, default: 0 } }));
Counter.next = async (key) => (await Counter.findByIdAndUpdate(key, { $inc: { seq: 1 } }, { returnDocument: 'after', upsert: true })).seq;

module.exports = Counter;