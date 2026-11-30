const ApiError = require('../utils/ApiError');
const settings = require('../services/settings.service');

// Owner ne System Settings mein feature band kiya ho to route 403 FEATURE_DISABLED deta hai
module.exports = (flag, label) => async (_req, _res, next) => {
  try {
    const s = await settings.get();
    if (s.features[flag] === false) return next(new ApiError(403, `${label} is temporarily turned off by the administrator.`, { code: 'FEATURE_DISABLED' }));
  } catch (err) {
    console.error('Feature check failed (feature khula chhoda):', err.message);
  }
  return next();
};