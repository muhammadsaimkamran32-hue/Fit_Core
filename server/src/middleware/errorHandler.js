const multer = require('multer');
const env = require('../config/env');

// Saare errors ek jagah se same JSON shape mein
module.exports = (err, _req, res, _next) => {
  let status = err.status || 500;
  let message = err.message || 'Something went wrong';
  let errors = err.errors;
  const code = err.code;

  if (err instanceof multer.MulterError) {
    status = 413;
    message = err.code === 'LIMIT_FILE_SIZE' ? 'Image is too large (max 2 MB).' : 'Upload failed.';
  } else if (err.code === 11000) {
    status = 409;
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    message = `${field === 'email' ? 'Email' : field === 'username' ? 'Username' : 'Value'} is already in use.`;
    errors = { [field]: message };
  } else if (err.name === 'CastError') {
    status = 400;
    message = 'Invalid id.';
  } else if (err.name === 'ValidationError' && err.errors) {
    status = 422;
    errors = Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, v.message]));
    message = Object.values(errors)[0];
  }

  if (status >= 500) console.error('💥', err);
  res.status(status).json({
    success: false,
    message: status >= 500 && env.isProd ? 'Internal server error' : message,
    code,
    errors,
  });
};