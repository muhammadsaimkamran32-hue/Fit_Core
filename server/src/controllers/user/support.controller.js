const SupportRequest = require('../../models/SupportRequest');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/apiResponse');
const { str } = require('../../utils/sanitize');

// POST /api/support/contact  (public landing page form)
exports.createContact = asyncHandler(async (req, res) => {
  await SupportRequest.create({
    type: 'contact',
    name: str(req.body.name),
    email: str(req.body.email).toLowerCase(),
    topic: str(req.body.topic) || 'General Support',
    message: str(req.body.message),
  });
  ok(res, null, 'Message sent. We will get back to you soon.', 201);
});