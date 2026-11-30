const ApiError = require('../utils/ApiError');
const { hasPermission } = require('../config/permissions');
const audit = require('../services/audit.service');

// Server par permission check (sirf UI hide karna kaafi nahi). Deny hone par audit log mein "Denied" entry.
module.exports = (module, level = 'view', deniedLabel) => async (req, _res, next) => {
  if (hasPermission(req.admin, module, level)) return next();
  if (level === 'edit') {
    await audit.log(req, { action: 'permission_denied', label: deniedLabel || 'Attempted restricted action', targetType: module, targetLabel: `${module} (${level})`, result: 'denied' });
  }
  next(new ApiError(403, 'You do not have permission for this action.', { code: 'PERMISSION_DENIED' }));
};