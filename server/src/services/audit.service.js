const AuditLog = require('../models/AuditLog');
const { AUDIT_ACTIONS } = require('../config/constants');

// Har admin action yahan se log hota hai. actor default = req.admin
exports.log = async (req, { action, label, targetType, targetId, targetLabel, result = 'success', reason, meta, actor } = {}) => {
  try {
    const who = actor || req.admin;
    if (!who) return;
    await AuditLog.create({
      adminId: who._id,
      adminName: who.name,
      adminRole: who.role,
      action,
      actionLabel: label || AUDIT_ACTIONS[action] || action,
      targetType,
      targetId: targetId ? String(targetId) : undefined,
      targetLabel,
      result,
      reason,
      meta,
      ip: req.ip,
    });
  } catch (err) {
    console.error('Audit log write failed:', err.message); // audit fail hone se main request nahi rukti
  }
};