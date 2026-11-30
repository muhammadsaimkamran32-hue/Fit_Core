const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { ROLE_VALUES } = require('../config/roles');
const { ACCOUNT_STATUS } = require('../config/constants');

const statusEntry = new mongoose.Schema(
  {
    status: String,
    previousStatus: String,
    reason: String,
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    changedByName: String,
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true, minlength: 3, maxlength: 20 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 120 },
    passwordHash: { type: String, required: true, select: false }, // kabhi default query mein nahi aata
    role: { type: String, enum: ROLE_VALUES, default: 'user', index: true },
    status: { type: String, enum: ACCOUNT_STATUS, default: 'active', index: true },
    avatarUrl: { type: String, default: '' },
    location: { type: String, trim: true, maxlength: 80, default: '' },
    dateOfBirth: { type: Date },
    heightCm: { type: Number, min: 50, max: 260 },
    currentWeightKg: { type: Number, min: 20, max: 400 },
    bio: { type: String, trim: true, maxlength: 300, default: '' },
    lastLoginAt: { type: Date },
    passwordChangedAt: { type: Date }, // is se purane login tokens invalid (password change / sign out everywhere)
    statusHistory: { type: [statusEntry], default: [] },
    permissions: { type: mongoose.Schema.Types.Mixed, default: {} }, // admin custom permissions (Phase 8)
    lastEditedBy: { id: mongoose.Schema.Types.ObjectId, name: String, at: Date },
  },
  { timestamps: true }
);

userSchema.methods.comparePassword = function (plain) {
  return bcrypt.compare(plain, this.passwordHash);
};
userSchema.statics.hashPassword = (plain) => bcrypt.hash(plain, 12);

userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.__v;
    delete ret.passwordHash;
    return ret;
  },
});

module.exports = mongoose.model('User', userSchema);