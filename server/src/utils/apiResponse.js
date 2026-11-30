// Har success response ka same shape: { success, message, data }
exports.ok = (res, data = null, message = 'OK', status = 200) =>
  res.status(status).json({ success: true, message, data });