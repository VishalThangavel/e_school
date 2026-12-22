const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const AppError = require('../utils/AppError');

const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeBase = path
      .basename(file.originalname, ext)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 40);
    const rand = crypto.randomBytes(6).toString('hex');
    cb(null, `${Date.now()}-${rand}-${safeBase}${ext}`);
  },
});

const allowedExt = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.txt',
  '.md',
  '.png',
  '.jpg',
  '.jpeg',
  '.mp4',
  '.zip',
]);

const allowedMimePrefixes = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument',
  'application/vnd.ms-powerpoint',
  'text/plain',
  'text/markdown',
  'image/png',
  'image/jpeg',
  'video/mp4',
  'application/zip',
  'application/x-zip-compressed',
  'application/octet-stream', // some browsers/clients send octet-stream for .md/.docx
];

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();

  if (!allowedExt.has(ext)) {
    return cb(new AppError(`Unsupported file extension: ${ext || 'unknown'}`, 400));
  }

  const mimeOk = allowedMimePrefixes.some((prefix) => mime.startsWith(prefix));
  if (!mimeOk) {
    return cb(new AppError(`Unsupported file MIME type: ${mime || 'unknown'}`, 400));
  }

  return cb(null, true);
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 },
});

module.exports = upload;
