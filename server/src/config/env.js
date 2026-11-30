const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env'), quiet: true });

const required = ['MONGO_URI', 'JWT_SECRET'];
const missing = required.filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`❌ Missing .env values: ${missing.join(', ')}  (server/.env check karo)`);
  process.exit(1);
}

module.exports = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT) || 5000,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  mongoUri: process.env.MONGO_URI,
  jwtSecret: process.env.JWT_SECRET,
  faceEncKey: process.env.FACE_ENC_KEY || '',
  faceMatchThreshold: Number(process.env.FACE_MATCH_THRESHOLD) || 0.6,
  faceAntispoofMin: Number(process.env.FACE_ANTISPOOF_MIN ?? 0.25),
  faceDebug: process.env.FACE_DEBUG === '1' && process.env.NODE_ENV !== 'production',
  smtp: {
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 465,
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.MAIL_FROM || 'FitTrack <no-reply@fittrack.app>',
  },
  owner: {
    name: process.env.OWNER_NAME || 'Owner',
    username: (process.env.OWNER_USERNAME || 'owner').toLowerCase(),
    email: (process.env.OWNER_EMAIL || '').toLowerCase(),
    password: process.env.OWNER_PASSWORD || '',
  },
};