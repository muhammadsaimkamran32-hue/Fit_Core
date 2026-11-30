
const rateLimit = require('express-rate-limit');

const make = (windowMs, limit, message) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message, code: 'RATE_LIMITED' },
  });

exports.apiLimiter = make(
  60 * 1000,
  300,
  'Too many requests. Please slow down.'
);

exports.authLimiter = make(
  15 * 60 * 1000,
  30,
  'Too many attempts. Please try again in a few minutes.'
);

exports.adminAuthLimiter = make(
  15 * 60 * 1000,
  10,
  'Too many sign-in attempts. Try again in 15 minutes.'
);

exports.otpLimiter = make(
  15 * 60 * 1000,
  30,
  'Too many code attempts. Try again in 15 minutes.'
);

exports.contactLimiter = make(
  60 * 60 * 1000,
  10,
  'Too many messages. Please try again later.'
);

// Face verification rate limiter - existing functionality preserved
exports.faceLimiter = make(
  15 * 60 * 1000,
  20,
  'Too many face verification attempts. Please try again later.'
);

// Export rate limiter - updated according to new development
exports.exportLimiter = make(
  60 * 60 * 1000,
  30,
  'Too many report downloads. Please try again in a while.'
);

// Ticket rate limiter - new development
exports.ticketLimiter = make(
  60 * 60 * 1000,
  60,
  'Too many support messages. Please slow down.'
);
