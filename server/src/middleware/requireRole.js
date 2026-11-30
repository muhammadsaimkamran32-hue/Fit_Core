const ApiError = require('../utils/ApiError');
const audit = require('../services/audit.service');

// Sirf specific role(s) ke liye route (jaise Owner-only). Deny hone par audit log mein "Denied" entry.
module.exports = (...roles) => async (req, _res, next) => {
  if (roles.includes(req.admin?.role)) return next();
  await audit.log(req, { action: 'permission_denied', label: 'Attempted Owner-only action', targetType: 'admins', targetLabel: `${req.method} ${req.originalUrl}`, result: 'denied' });
  next(new ApiError(403, 'Only the Owner can do this.', { code: 'OWNER_ONLY' }));
};