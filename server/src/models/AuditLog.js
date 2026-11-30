const mongoose = require('mongoose');

const auditSchema = new mongoose.Schema(
  {
    adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    adminName: { type: String, required: true },
    adminRole: String,
    action: { type: String, required: true, index: true }, // key (AUDIT_ACTIONS)
    actionLabel: { type: String, required: true },
    targetType: String,
    targetId: String,
    targetLabel: String,
    result: { type: String, enum: ['success', 'denied', 'failed'], default: 'success' },
    reason: String,
    meta: mongoose.Schema.Types.Mixed,
    ip: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);
auditSchema.index({ createdAt: -1 });

// Read-only: logs edit ya delete nahi ho sakte
const block = () => {
  throw new Error('Audit logs are read-only');
};
['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'deleteOne', 'deleteMany', 'findOneAndDelete'].forEach((op) =>
  auditSchema.pre(op, block)
);
auditSchema.pre('save', function () {
  if (!this.isNew) block();
});

module.exports = mongoose.model('AuditLog', auditSchema);