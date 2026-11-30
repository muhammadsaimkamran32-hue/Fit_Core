const fs = require('fs');
const ApiError = require('../utils/ApiError');

// validator function (req) => { field: 'message' }. Errors aayen to 422 + uploaded file cleanup
module.exports = (validator) => (req, _res, next) => {
  const errors = validator(req) || {};
  if (Object.keys(errors).length) {
    if (req.file?.path) fs.unlink(req.file.path, () => {});
    return next(new ApiError(422, Object.values(errors)[0], { code: 'VALIDATION_ERROR', errors }));
  }
  next();
};