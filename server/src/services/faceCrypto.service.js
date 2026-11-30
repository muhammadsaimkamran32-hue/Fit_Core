// server/src/services/faceCrypto.service.js
// Face template (embeddings) ko AES-256-GCM se encrypt/decrypt karta hai.
// Key sirf server/.env ke FACE_ENC_KEY se aati hai, DB mein kabhi nahi.
const crypto = require('crypto');
const { faceEncKey } = require('../config/env');
const ApiError = require('../utils/ApiError');

const ALGO = 'aes-256-gcm';

const getKey = () => {
  if (!/^[0-9a-fA-F]{64}$/.test(faceEncKey || '')) {
    throw new ApiError(500, 'Face verification is not configured on the server.', { code: 'FACE_NOT_CONFIGURED' });
  }
  return Buffer.from(faceEncKey, 'hex');
};

// embeddings = [[...1024 numbers], [...], ...]  ->  { iv, tag, data } (base64)
// userId AAD mein bandha hai: template kisi aur user ke document mein copy karo to decrypt fail ho jayega.
exports.encryptTemplate = (embeddings, userId) => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, getKey(), iv);
  cipher.setAAD(Buffer.from(String(userId)));
  const plain = Buffer.from(JSON.stringify(embeddings), 'utf8');
  const data = Buffer.concat([cipher.update(plain), cipher.final()]);
  return {
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    data: data.toString('base64'),
  };
};

exports.decryptTemplate = (enc, userId) => {
  try {
    const decipher = crypto.createDecipheriv(ALGO, getKey(), Buffer.from(enc.iv, 'base64'));
    decipher.setAAD(Buffer.from(String(userId)));
    decipher.setAuthTag(Buffer.from(enc.tag, 'base64'));
    const plain = Buffer.concat([decipher.update(Buffer.from(enc.data, 'base64')), decipher.final()]);
    return JSON.parse(plain.toString('utf8'));
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(500, 'Stored face data could not be read. Please re-enroll your face.', { code: 'FACE_TEMPLATE_INVALID' });
  }
};