const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const env = require('../config/env');

// area = 'user' | 'admin' -> user ka token admin area mein kaam nahi karta (aur ulta)
exports.signToken = (user, area, expiresIn) =>
  jwt.sign({ sub: String(user._id), role: user.role, area }, env.jwtSecret, { expiresIn });

exports.verifyToken = (token) => jwt.verify(token, env.jwtSecret);

// persistent=true => cookie browser band hone ke baad bhi rehti hai (Keep me signed in)
exports.setAuthCookie = (res, name, token, { persistent = false, maxAgeMs } = {}) => {
  res.cookie(name, token, {
    httpOnly: true, // JavaScript se readable nahi => XSS se token chori nahi hota
    sameSite: 'lax',
    secure: env.isProd,
    path: '/',
    ...(persistent ? { maxAge: maxAgeMs } : {}),
  });
};
exports.clearAuthCookie = (res, name) =>
  res.clearCookie(name, { httpOnly: true, sameSite: 'lax', secure: env.isProd, path: '/' });

exports.randomToken = () => crypto.randomBytes(32).toString('hex');
exports.sha256 = (v) => crypto.createHash('sha256').update(v).digest('hex');