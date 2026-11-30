const crypto = require('crypto');
const env = require('../config/env');
const AdminOtp = require('../models/AdminOtp');
const email = require('./email.service');

const EXPIRY_MIN = 5; // code 5 minute tak chalta hai
const MAX_ATTEMPTS = 5; // itni galat koshishon ke baad challenge khatam
const RESEND_SECONDS = 30; // resend ke beech kam se kam gap
const MAX_RESENDS = 3;

exports.limits = { EXPIRY_MIN, MAX_ATTEMPTS, RESEND_SECONDS, MAX_RESENDS };

// 6-digit code (crypto se, Math.random se nahi)
exports.generateCode = () => String(crypto.randomInt(0, 1000000)).padStart(6, '0');

// Code ko challenge id ke saath HMAC karte hain: DB leak ho to bhi 6-digit code seedha nahi milta
exports.hashCode = (challengeId, code) => crypto.createHmac('sha256', env.jwtSecret).update(`${challengeId}:${code}`).digest('hex');

exports.matches = (challenge, code) => {
  const a = Buffer.from(exports.hashCode(challenge._id, String(code)));
  const b = Buffer.from(challenge.codeHash);
  return a.length === b.length && crypto.timingSafeEqual(a, b); // timing attack se bachao
};

// "muhammadsaim@gmail.com" => "m***@gmail.com"
exports.maskEmail = (mail) => {
  const [name, domain] = mail.split('@');
  return `${name[0]}${'*'.repeat(Math.min(Math.max(name.length - 1, 2), 6))}@${domain}`;
};

// Naya code bana kar email karta hai. challenge ek AdminOtp document hai (create ya resend dono ke liye)
exports.issue = async (challenge, user) => {
  const code = exports.generateCode();
  challenge.codeHash = exports.hashCode(challenge._id, code);
  challenge.expiresAt = new Date(Date.now() + EXPIRY_MIN * 60000);
  challenge.lastSentAt = new Date();
  await challenge.save();
  const mail = await email.sendMail({ to: user.email, ...email.otpEmail({ name: user.name, code, minutes: EXPIRY_MIN }) });
  return { delivered: mail.delivered, devCode: mail.delivered ? undefined : code };
};

exports.publicInfo = (challenge, user, delivered) => ({
  challengeId: String(challenge._id),
  maskedEmail: exports.maskEmail(user.email),
  expiresInSeconds: Math.max(0, Math.round((challenge.expiresAt - Date.now()) / 1000)),
  resendInSeconds: RESEND_SECONDS,
  delivered,
  devHint: !delivered && !env.isProd ? 'SMTP is not configured, so the code was printed in the server terminal.' : undefined,
});