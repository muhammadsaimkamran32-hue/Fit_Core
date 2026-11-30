const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const ApiError = require('../utils/ApiError');
const { UPLOAD_ROOT } = require('../utils/fileHelpers');

// Random file name (user ka original naam kabhi disk par nahi jata)
const storage = (dir) =>
  multer.diskStorage({
    destination: path.join(UPLOAD_ROOT, dir),
    filename: (_req, file, cb) => cb(null, `${crypto.randomBytes(16).toString('hex')}${file.mimetype === 'image/png' ? '.png' : '.jpg'}`),
  });

const imageFilter = (_req, file, cb) =>
  ['image/png', 'image/jpeg'].includes(file.mimetype)
    ? cb(null, true)
    : cb(new ApiError(415, 'Only PNG or JPG images are allowed.', { code: 'BAD_FILE_TYPE' }));

const limits = { fileSize: 2 * 1024 * 1024, files: 1 };

exports.uploadAvatar = multer({ storage: storage('avatars'), limits, fileFilter: imageFilter }).single('avatar');
exports.uploadExerciseImage = multer({ storage: storage('exercises'), limits, fileFilter: imageFilter }).single('image');