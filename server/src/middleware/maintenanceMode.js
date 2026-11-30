const ApiError = require('../utils/ApiError');
const settings = require('../services/settings.service');
const cfg = require('../config/systemSettings');

// /api ke neeche mounted: req.path '/api' ke baad ka hissa hota hai. Admin console, public status aur health hamesha khule.
const OPEN = ['/admin', '/public', '/health'];

module.exports = async (req, res, next) => {
  if (OPEN.some((p) => req.path === p || req.path.startsWith(`${p}/`))) return next();
  try {
    const s = await settings.get();
    if (!cfg.isMaintenanceActive(s)) return next();
    if (s.maintenance.endsAt) res.set('Retry-After', String(Math.max(30, Math.ceil((new Date(s.maintenance.endsAt) - Date.now()) / 1000))));
    return next(new ApiError(503, s.maintenance.message, { code: 'MAINTENANCE' }));
  } catch (err) {
    console.error('Maintenance check failed (site khula chhoda):', err.message); // fail-open: settings DB masla ho to site na rukey
    return next();
  }
};