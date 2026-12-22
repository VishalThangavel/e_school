const path = require('path');
const fs = require('fs');
const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const AppError = require('../utils/AppError');

const router = express.Router();
const uploadDir = path.resolve(__dirname, '..', 'uploads');

// GET /api/files/:filename - Authenticated file download with path-traversal protection
router.get('/:filename', protect, (req, res, next) => {
  const safeName = path.basename(req.params.filename || '');
  if (!safeName || safeName !== req.params.filename) {
    return next(new AppError('Invalid file path.', 400));
  }

  const resolved = path.resolve(uploadDir, safeName);
  if (!resolved.startsWith(uploadDir + path.sep)) {
    return next(new AppError('Access denied.', 403));
  }

  if (!fs.existsSync(resolved)) {
    return next(new AppError('Requested file was not found.', 404));
  }

  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.download(resolved, safeName);
});

module.exports = router;
