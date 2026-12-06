const AppError = require('./AppError');

const PHOTO_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const DOCUMENT_MIME_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/jpg', 'image/png']);

const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024; // 10 MB

function matchesMagicBytes(buffer, mimeType) {
  if (!buffer || buffer.length < 4) return false;

  // PDF: %PDF
  if (mimeType === 'application/pdf') {
    return buffer.subarray(0, 4).toString('ascii') === '%PDF';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (mimeType === 'image/png') {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }

  // JPEG: FF D8 FF
  if (mimeType === 'image/jpeg' || mimeType === 'image/jpg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }

  // WEBP: RIFF....WEBP
  if (mimeType === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }

  return false;
}

function validateUploadedFile(file, kind) {
  if (!file || !file.buffer) {
    throw new AppError('No file provided.', 400, 'FILE_REQUIRED');
  }

  const allowedMimes = kind === 'photo' ? PHOTO_MIME_TYPES : DOCUMENT_MIME_TYPES;
  const maxBytes = kind === 'photo' ? MAX_PHOTO_BYTES : MAX_DOCUMENT_BYTES;
  const maxLabel = kind === 'photo' ? '5 MB' : '10 MB';

  if (!allowedMimes.has(file.mimetype)) {
    throw new AppError(
      kind === 'photo'
        ? 'Invalid image format. Allowed formats: JPG, JPEG, PNG, WEBP.'
        : 'Invalid document format. Allowed formats: PDF, JPG, JPEG, PNG.',
      400,
      'INVALID_FILE_TYPE'
    );
  }

  if (file.size > maxBytes) {
    throw new AppError(`File exceeds the maximum allowed size of ${maxLabel}.`, 400, 'FILE_TOO_LARGE');
  }

  if (!matchesMagicBytes(file.buffer, file.mimetype)) {
    throw new AppError(
      'File signature does not match the declared file type.',
      400,
      'INVALID_FILE_SIGNATURE'
    );
  }
}

module.exports = {
  PHOTO_MIME_TYPES,
  DOCUMENT_MIME_TYPES,
  MAX_PHOTO_BYTES,
  MAX_DOCUMENT_BYTES,
  validateUploadedFile,
};
