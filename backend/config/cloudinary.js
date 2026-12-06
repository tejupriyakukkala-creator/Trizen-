const { v2: cloudinary } = require('cloudinary');
const crypto = require('crypto');
const axios = require('axios');
const AppError = require('../utils/AppError');

let isConfigured = false;

function hasValidCloudinaryConfig() {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    return false;
  }
  if (
    CLOUDINARY_CLOUD_NAME.startsWith('your_') ||
    CLOUDINARY_API_KEY.startsWith('your_') ||
    CLOUDINARY_API_SECRET.startsWith('your_')
  ) {
    return false;
  }
  return true;
}

function configureCloudinary() {
  if (!hasValidCloudinaryConfig()) {
    isConfigured = false;
    return false;
  }

  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });

  isConfigured = true;
  return true;
}

function ensureConfigured() {
  if (!isConfigured && !configureCloudinary()) {
    throw new AppError(
      'Cloudinary is not configured. Please set valid CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in backend/.env.',
      503,
      'CLOUDINARY_NOT_CONFIGURED'
    );
  }
}

function uploadBufferToCloudinary(buffer, options) {
  ensureConfigured();

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(options, (error, result) => {
      if (error) {
        return reject(new AppError(`Cloud media upload failed: ${error.message}`, 502, 'CLOUDINARY_UPLOAD_ERROR'));
      }
      return resolve(result);
    });

    uploadStream.end(buffer);
  });
}

async function uploadProfilePhoto(buffer, userId) {
  const uniqueId = `provider_${userId}_${crypto.randomUUID()}`;
  const result = await uploadBufferToCloudinary(buffer, {
    folder: 'servicehub/profile-photos',
    public_id: uniqueId,
    resource_type: 'image',
    type: 'upload',
    overwrite: false,
    transformation: [
      { width: 512, height: 512, crop: 'fill', gravity: 'face' },
      { quality: 'auto:good', fetch_format: 'auto' },
    ],
  });

  return {
    url: result.secure_url,
    publicId: result.public_id,
  };
}

async function uploadVerificationDocument(buffer, { providerId, docType, mimeType }) {
  const isPdf = mimeType === 'application/pdf';
  const resourceType = isPdf ? 'raw' : 'image';
  const uniqueId = `${docType}_${crypto.randomUUID()}`;

  const result = await uploadBufferToCloudinary(buffer, {
    folder: `servicehub/verification-docs/${providerId}`,
    public_id: uniqueId,
    resource_type: resourceType,
    type: 'authenticated',
    access_mode: 'authenticated',
    overwrite: false,
  });

  return {
    publicId: result.public_id,
    resourceType: result.resource_type || resourceType,
    deliveryType: result.type || 'authenticated',
    format: result.format || (isPdf ? 'pdf' : undefined),
  };
}

async function deleteCloudinaryAsset(publicId, { resourceType = 'image', type = 'upload' } = {}) {
  if (!publicId) return null;
  if (!isConfigured && !configureCloudinary()) return null;

  try {
    return await cloudinary.uploader.destroy(publicId, {
      resource_type: resourceType,
      type,
      invalidate: true,
    });
  } catch (err) {
    console.warn(`[cloudinary] Failed to delete asset ${publicId}:`, err.message);
    return null;
  }
}

function getSignedPrivateDocumentUrl(doc) {
  ensureConfigured();
  const expiresAt = Math.floor(Date.now() / 1000) + 120; // 2-minute short-lived signature

  if (doc.resourceType === 'raw') {
    return cloudinary.utils.private_download_url(doc.cloudinaryPublicId, doc.format || 'pdf', {
      resource_type: 'raw',
      type: doc.deliveryType || 'authenticated',
      expires_at: expiresAt,
    });
  }

  return cloudinary.url(doc.cloudinaryPublicId, {
    resource_type: doc.resourceType || 'image',
    type: doc.deliveryType || 'authenticated',
    sign_url: true,
    secure: true,
    expires_at: expiresAt,
  });
}

async function fetchDocumentStream(doc) {
  const signedUrl = getSignedPrivateDocumentUrl(doc);
  const response = await axios.get(signedUrl, {
    responseType: 'stream',
    timeout: 20000,
  });
  return response.data;
}

module.exports = {
  cloudinary,
  configureCloudinary,
  hasValidCloudinaryConfig,
  uploadProfilePhoto,
  uploadVerificationDocument,
  deleteCloudinaryAsset,
  getSignedPrivateDocumentUrl,
  fetchDocumentStream,
};
