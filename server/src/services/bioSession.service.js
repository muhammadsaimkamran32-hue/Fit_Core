// server/src/services/bioSession.service.js
// Face verification ke baad ek chhoti-umar ki "ft_bio" cookie (10 min). Iske baghair BioScan data nahi milta.
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { setAuthCookie, clearAuthCookie } = require('./token.service');

const COOKIE = 'ft_bio';
const TTL_MIN = 10;
const AUDIENCE = 'bioscan'; // login token (ft_token) is cookie ke tor par kaam nahi karta, aur ulta

exports.COOKIE = COOKIE;

exports.issue = (res, user) => {
  const token = jwt.sign({ sub: String(user._id), typ: 'bio' }, env.jwtSecret, { expiresIn: `${TTL_MIN}m`, audience: AUDIENCE });
  setAuthCookie(res, COOKIE, token, { persistent: true, maxAgeMs: TTL_MIN * 60 * 1000 });
};

// Valid bio cookie ka payload, warna null
exports.read = (req) => {
  const t = req.cookies && req.cookies[COOKIE];
  if (!t) return null;
  try {
    const p = jwt.verify(t, env.jwtSecret, { audience: AUDIENCE });
    return p.typ === 'bio' ? p : null;
  } catch {
    return null;
  }
};

exports.clear = (res) => clearAuthCookie(res, COOKIE);