// server/src/middleware/requireBioVerified.js
// userAuth ke BAAD lagta hai. Face verification ke baghair (ya kisi aur user ki verification se) aage nahi jane deta.
const ApiError = require('../utils/ApiError');
const bio = require('../services/bioSession.service');

module.exports = (req, _res, next) => {
  const p = bio.read(req);
  if (!p || p.sub !== String(req.user._id)) {
    return next(new ApiError(403, 'Face verification is required to view this data.', { code: 'BIO_REQUIRED' }));
  }
  next();
};