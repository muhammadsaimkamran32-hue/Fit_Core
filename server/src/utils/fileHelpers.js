const fs = require('fs');
const path = require('path');
const UPLOAD_ROOT = path.join(__dirname, '..', '..', 'uploads');

// '/uploads/avatars/x.png' ko safely delete karta hai (path traversal block)
exports.removeUpload = (publicUrl) => {
  if (!publicUrl || !publicUrl.startsWith('/uploads/')) return;
  const full = path.join(UPLOAD_ROOT, publicUrl.replace('/uploads/', ''));
  if (full.startsWith(UPLOAD_ROOT) && fs.existsSync(full)) fs.unlink(full, () => {});
};
exports.UPLOAD_ROOT = UPLOAD_ROOT;