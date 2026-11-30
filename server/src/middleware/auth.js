    const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { verifyToken } = require('../services/token.service');
const { USER_COOKIE, ADMIN_COOKIE } = require('../config/constants');
const { STAFF_ROLES } = require('../config/roles');

async function loadAccount(req, cookieName, area) {
  
  const token = req.cookies?.[cookieName];
  if (!token) throw new ApiError(401, 'Please sign in to continue.', { code: 'AUTH_REQUIRED' });
  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    throw new ApiError(401, 'Your session has expired. Please sign in again.', { code: 'SESSION_EXPIRED' });
  }
  if (payload.area !== area) throw new ApiError(401, 'Invalid session.', { code: 'AUTH_REQUIRED' });
  const user = await User.findById(payload.sub);
  if (!user) throw new ApiError(401, 'Account not found.', { code: 'AUTH_REQUIRED' });
  // Har request par status check => suspend hote hi user turant bahar
  if (user.status !== 'active') {
    throw new ApiError(403, `Your account is ${user.status}. Please contact support.`, { code: `ACCOUNT_${user.status.toUpperCase()}` });
  }
    // Password change / "sign out everywhere" ke baad purane tokens reject
  if (user.passwordChangedAt && payload.iat < Math.floor(user.passwordChangedAt.getTime() / 1000)) {
    throw new ApiError(401, 'Your password was changed. Please sign in again.', { code: 'SESSION_EXPIRED' });
  }
  return user;
}

exports.userAuth = asyncHandler(async (req, _res, next) => {
  const user = await loadAccount(req, USER_COOKIE, 'user');
  if (user.role !== 'user') throw new ApiError(403, 'Staff accounts use the Owner Console.', { code: 'WRONG_AREA' });
  req.user = user;
  next();
});

exports.adminAuth = asyncHandler(async (req, _res, next) => {
  const user = await loadAccount(req, ADMIN_COOKIE, 'admin');
  if (!STAFF_ROLES.includes(user.role)) throw new ApiError(403, 'Access denied.', { code: 'FORBIDDEN' });
  req.admin = user;
  next();
});