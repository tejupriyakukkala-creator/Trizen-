const multer = require('multer');
const AppError = require('../utils/AppError');
const {
  PHOTO_MIME_TYPES,
  DOCUMENT_MIME_TYPES,
  MAX_PHOTO_BYTES,
  MAX_DOCUMENT_BYTES,
} = require('../utils/fileValidation');

const storage = multer.memoryStorage();

const photoUpload = multer({
  storage,
  limits: { fileSize: MAX_PHOTO_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!PHOTO_MIME_TYPES.has(file.mimetype)) {
      return cb(new AppError('Invalid image format. Allowed: JPG, JPEG, PNG, WEBP.', 400, 'INVALID_FILE_TYPE'));
    }
    return cb(null, true);
  },
}).single('photo');

const documentUpload = multer({
  storage,
  limits: { fileSize: MAX_DOCUMENT_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!DOCUMENT_MIME_TYPES.has(file.mimetype)) {
      return cb(new AppError('Invalid document format. Allowed: PDF, JPG, JPEG, PNG.', 400, 'INVALID_FILE_TYPE'));
    }
    return cb(null, true);
  },
}).single('document');

function wrapMulter(uploadMiddleware) {
  return (req, res, next) => {
    uploadMiddleware(req, res, (err) => {
      if (!err) return next();
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return next(new AppError('Uploaded file exceeds the maximum allowed size.', 400, 'FILE_TOO_LARGE'));
        }
        return next(new AppError(`Upload error: ${err.message}`, 400, 'UPLOAD_ERROR'));
      }
      return next(err);
    });
  };
}

module.exports = {
  handlePhotoUpload: wrapMulter(photoUpload),
  handleDocumentUpload: wrapMulter(documentUpload),
};
