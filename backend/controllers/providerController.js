const Provider = require('../models/Provider');
const Application = require('../models/Application');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { runInTransaction } = require('../utils/transaction');
const { validateUploadedFile } = require('../utils/fileValidation');
const {
  uploadProfilePhoto,
  uploadVerificationDocument,
  deleteCloudinaryAsset,
  fetchDocumentStream,
} = require('../config/cloudinary');
const {
  calculateProfileCompletion,
  validateSubmissionReadiness,
} = require('../utils/profileCompletion');
const { createNotification, notifyAdmins } = require('../services/notificationService');
const { sendSubmissionEmail } = require('../services/emailService');

function formatProviderDocuments(documents = [], basePath = '/api/providers/documents') {
  return documents.map((doc) => ({
    _id: doc._id,
    docType: doc.docType,
    originalName: doc.originalName,
    mimeType: doc.mimeType,
    size: doc.size,
    uploadedAt: doc.uploadedAt,
    viewUrl: `${basePath}/${doc._id}`,
  }));
}

function sanitizeHistoryForProvider(history = []) {
  return history.map((entry) => ({
    _id: entry._id,
    action: entry.action,
    statusFrom: entry.statusFrom,
    statusTo: entry.statusTo,
    reviewerName: entry.reviewerName,
    remarks: entry.remarks,
    timestamp: entry.timestamp,
  }));
}

async function loadProviderBundle(userId) {
  let provider = await Provider.findOne({ userId });
  if (!provider) {
    provider = await Provider.create({ userId });
  }

  let application = await Application.findOne({ providerId: provider._id });
  if (!application) {
    application = await Application.create({
      providerId: provider._id,
      userId,
      status: 'Draft',
    });
  }

  return { provider, application };
}

const getProfile = asyncHandler(async (req, res) => {
  const { provider, application } = await loadProviderBundle(req.user._id);
  const completion = calculateProfileCompletion(req.user, provider, application);

  if (provider.profileCompletion !== completion) {
    provider.profileCompletion = completion;
    await provider.save();
  }

  const readiness = validateSubmissionReadiness(req.user, provider, application);

  res.status(200).json({
    success: true,
    data: {
      user: req.user.toSafeJSON(),
      provider: {
        ...provider.toObject(),
        profilePhoto: { url: provider.profilePhoto?.url || '' },
      },
      application: {
        _id: application._id,
        status: application.status,
        submittedAt: application.submittedAt,
        resubmittedAt: application.resubmittedAt,
        reviewedAt: application.reviewedAt,
        reviewRemarks: application.reviewRemarks,
        documents: formatProviderDocuments(application.documents),
        reviewHistory: sanitizeHistoryForProvider(application.reviewHistory),
        createdAt: application.createdAt,
        updatedAt: application.updatedAt,
      },
      completion,
      readiness,
    },
  });
});

const updateProfile = asyncHandler(async (req, res) => {
  const payload = req.validatedBody;
  const { provider, application } = await loadProviderBundle(req.user._id);

  if (application.status === 'Pending' || application.status === 'Under Review') {
    throw new AppError(
      'Your application is currently under review and cannot be modified until review completes.',
      409,
      'APPLICATION_LOCKED'
    );
  }

  const isApproved = application.status === 'Approved';

  await runInTransaction(async (session) => {
    const opts = session ? { session } : {};

    if (!isApproved) {
      if (payload.name !== undefined) req.user.name = payload.name;
      if (payload.phone !== undefined) req.user.phone = payload.phone;
      if (payload.dateOfBirth !== undefined) {
        provider.dateOfBirth = payload.dateOfBirth ? new Date(payload.dateOfBirth) : null;
      }
      if (payload.businessName !== undefined) provider.businessName = payload.businessName;
      if (payload.professionalTitle !== undefined) provider.professionalTitle = payload.professionalTitle;
      if (payload.serviceCategories !== undefined) provider.serviceCategories = payload.serviceCategories;
      if (payload.subcategories !== undefined) provider.subcategories = payload.subcategories;
      if (payload.qualifications !== undefined) provider.qualifications = payload.qualifications;
      if (payload.certifications !== undefined) provider.certifications = payload.certifications;
      if (payload.location !== undefined) {
        provider.location = {
          ...(provider.location?.toObject ? provider.location.toObject() : provider.location || {}),
          ...payload.location,
        };
      }
    } else if (payload.location?.serviceRadiusKm !== undefined) {
      // Approved providers may adjust non-sensitive service radius
      provider.location.serviceRadiusKm = payload.location.serviceRadiusKm;
    }

    // Non-sensitive profile attributes editable in Draft, Rejected, and Approved states
    if (payload.biography !== undefined) provider.biography = payload.biography;
    if (payload.skills !== undefined) provider.skills = payload.skills;
    if (payload.services !== undefined) provider.services = payload.services;
    if (payload.pricing !== undefined) {
      provider.pricing = {
        ...(provider.pricing?.toObject ? provider.pricing.toObject() : provider.pricing || {}),
        ...payload.pricing,
      };
    }
    if (payload.availability !== undefined) {
      provider.availability = {
        ...(provider.availability?.toObject ? provider.availability.toObject() : provider.availability || {}),
        ...payload.availability,
      };
    }
    if (payload.experience !== undefined) {
      provider.experience = {
        ...(provider.experience?.toObject ? provider.experience.toObject() : provider.experience || {}),
        ...(isApproved ? { summary: payload.experience.summary ?? provider.experience.summary } : payload.experience),
      };
    }

    await req.user.save(opts);
    provider.profileCompletion = calculateProfileCompletion(req.user, provider, application);
    await provider.save(opts);
  });

  const readiness = validateSubmissionReadiness(req.user, provider, application);

  res.status(200).json({
    success: true,
    message: isApproved
      ? 'Public profile preferences updated.'
      : 'Onboarding details saved successfully.',
    data: {
      user: req.user.toSafeJSON(),
      provider: {
        ...provider.toObject(),
        profilePhoto: { url: provider.profilePhoto?.url || '' },
      },
      completion: provider.profileCompletion,
      readiness,
    },
  });
});

const uploadPhoto = asyncHandler(async (req, res) => {
  validateUploadedFile(req.file, 'photo');
  const { provider, application } = await loadProviderBundle(req.user._id);

  if (application.status === 'Pending' || application.status === 'Under Review') {
    throw new AppError('Profile photo cannot be changed while your application is under review.', 409, 'APPLICATION_LOCKED');
  }

  const uploaded = await uploadProfilePhoto(req.file.buffer, req.user._id.toString());
  const oldPublicId = provider.profilePhoto?.publicId;

  provider.profilePhoto = {
    url: uploaded.url,
    publicId: uploaded.publicId,
  };
  provider.profileCompletion = calculateProfileCompletion(req.user, provider, application);
  await provider.save();

  if (oldPublicId) {
    await deleteCloudinaryAsset(oldPublicId, { resourceType: 'image', type: 'upload' });
  }

  res.status(200).json({
    success: true,
    message: 'Profile photo uploaded successfully.',
    data: {
      profilePhoto: { url: provider.profilePhoto.url },
      completion: provider.profileCompletion,
    },
  });
});

const uploadDocument = asyncHandler(async (req, res) => {
  const { docType } = req.validatedBody;
  validateUploadedFile(req.file, 'document');

  const { provider, application } = await loadProviderBundle(req.user._id);

  if (application.status === 'Pending' || application.status === 'Under Review') {
    throw new AppError(
      'Documents cannot be uploaded while your application is pending or under review.',
      409,
      'APPLICATION_LOCKED'
    );
  }
  if (application.status === 'Approved') {
    throw new AppError(
      'Approved applications cannot modify verified documents directly. Contact support for re-verification.',
      409,
      'APPLICATION_APPROVED_LOCKED'
    );
  }

  const uploaded = await uploadVerificationDocument(req.file.buffer, {
    providerId: provider._id.toString(),
    docType,
    mimeType: req.file.mimetype,
  });

  application.documents.push({
    docType,
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    size: req.file.size,
    cloudinaryPublicId: uploaded.publicId,
    resourceType: uploaded.resourceType,
    deliveryType: uploaded.deliveryType,
    format: uploaded.format || '',
    uploadedAt: new Date(),
  });

  await application.save();

  provider.profileCompletion = calculateProfileCompletion(req.user, provider, application);
  await provider.save();

  const addedDoc = application.documents[application.documents.length - 1];

  res.status(201).json({
    success: true,
    message: 'Verification document uploaded securely.',
    data: {
      document: formatProviderDocuments([addedDoc])[0],
      documents: formatProviderDocuments(application.documents),
      completion: provider.profileCompletion,
    },
  });
});

const viewOwnDocument = asyncHandler(async (req, res) => {
  const { documentId } = req.params;
  const application = await Application.findOne({ userId: req.user._id });

  if (!application) {
    throw new AppError('Application not found.', 404, 'APPLICATION_NOT_FOUND');
  }

  const doc = application.documents.id(documentId);
  if (!doc) {
    throw new AppError('Document not found.', 404, 'DOCUMENT_NOT_FOUND');
  }

  const stream = await fetchDocumentStream(doc);
  const disposition = req.query.download === '1' ? 'attachment' : 'inline';

  res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream');
  res.setHeader(
    'Content-Disposition',
    `${disposition}; filename="${encodeURIComponent(doc.originalName)}"`
  );
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  stream.pipe(res);
});

const deleteDocument = asyncHandler(async (req, res) => {
  const { documentId } = req.params;
  const { provider, application } = await loadProviderBundle(req.user._id);

  if (application.status === 'Pending' || application.status === 'Under Review') {
    throw new AppError(
      'Documents cannot be removed while your application is pending or under review.',
      409,
      'APPLICATION_LOCKED'
    );
  }
  if (application.status === 'Approved') {
    throw new AppError('Verified documents on an approved account cannot be deleted.', 409, 'APPLICATION_APPROVED_LOCKED');
  }

  const doc = application.documents.id(documentId);
  if (!doc) {
    throw new AppError('Document not found.', 404, 'DOCUMENT_NOT_FOUND');
  }

  const publicId = doc.cloudinaryPublicId;
  const resourceType = doc.resourceType;
  const deliveryType = doc.deliveryType;

  doc.deleteOne();
  await application.save();

  provider.profileCompletion = calculateProfileCompletion(req.user, provider, application);
  await provider.save();

  await deleteCloudinaryAsset(publicId, { resourceType, type: deliveryType });

  res.status(200).json({
    success: true,
    message: 'Document removed successfully.',
    data: {
      documents: formatProviderDocuments(application.documents),
      completion: provider.profileCompletion,
    },
  });
});

const submitApplication = asyncHandler(async (req, res) => {
  const { provider, application } = await loadProviderBundle(req.user._id);

  if (application.status !== 'Draft') {
    throw new AppError(
      `Only draft applications can be submitted. Current status: ${application.status}.`,
      409,
      'INVALID_STATUS_TRANSITION'
    );
  }

  const readiness = validateSubmissionReadiness(req.user, provider, application);
  if (!readiness.isReady) {
    throw new AppError(
      `Please complete all mandatory fields and documents before submitting: ${readiness.missing.join(', ')}.`,
      400,
      'INCOMPLETE_APPLICATION',
      { missing: readiness.missing }
    );
  }

  await runInTransaction(async (session) => {
    const opts = session ? { session } : {};
    const now = new Date();

    application.status = 'Pending';
    application.submittedAt = now;
    application.reviewRemarks = '';
    application.reviewHistory.push({
      action: 'submitted',
      statusFrom: 'Draft',
      statusTo: 'Pending',
      reviewedBy: req.user._id,
      reviewerName: req.user.name,
      remarks: 'Application submitted for administrator verification.',
      timestamp: now,
    });
    await application.save(opts);

    provider.profileCompletion = calculateProfileCompletion(req.user, provider, application);
    await provider.save(opts);

    await createNotification(
      {
        userId: req.user._id,
        title: 'Application Submitted',
        message:
          'Your ServiceHub provider application has been submitted and is awaiting administrator review.',
        type: 'application_update',
        metadata: { applicationId: application._id, status: 'Pending' },
      },
      session
    );

    await notifyAdmins(
      {
        title: 'New Provider Application Submitted',
        message: `${provider.businessName || req.user.name} submitted a new application for review.`,
        type: 'application_update',
        metadata: { applicationId: application._id, status: 'Pending' },
      },
      session
    );
  });

  sendSubmissionEmail(req.user, false).catch(() => {});

  res.status(200).json({
    success: true,
    message: 'Application submitted successfully for verification.',
    data: {
      status: application.status,
      submittedAt: application.submittedAt,
    },
  });
});

const resubmitApplication = asyncHandler(async (req, res) => {
  const { provider, application } = await loadProviderBundle(req.user._id);

  if (application.status !== 'Rejected') {
    throw new AppError(
      `Only rejected applications can be resubmitted. Current status: ${application.status}.`,
      409,
      'INVALID_STATUS_TRANSITION'
    );
  }

  const readiness = validateSubmissionReadiness(req.user, provider, application);
  if (!readiness.isReady) {
    throw new AppError(
      `Please complete all mandatory fields and documents before resubmitting: ${readiness.missing.join(', ')}.`,
      400,
      'INCOMPLETE_APPLICATION',
      { missing: readiness.missing }
    );
  }

  await runInTransaction(async (session) => {
    const opts = session ? { session } : {};
    const now = new Date();

    application.status = 'Pending';
    application.resubmittedAt = now;
    application.reviewHistory.push({
      action: 'resubmitted',
      statusFrom: 'Rejected',
      statusTo: 'Pending',
      reviewedBy: req.user._id,
      reviewerName: req.user.name,
      remarks: 'Application updated and resubmitted for verification.',
      timestamp: now,
    });
    await application.save(opts);

    provider.profileCompletion = calculateProfileCompletion(req.user, provider, application);
    await provider.save(opts);

    await createNotification(
      {
        userId: req.user._id,
        title: 'Application Resubmitted',
        message: 'Your updated application has been resubmitted and is now pending review.',
        type: 'application_update',
        metadata: { applicationId: application._id, status: 'Pending' },
      },
      session
    );

    await notifyAdmins(
      {
        title: 'Provider Application Resubmitted',
        message: `${provider.businessName || req.user.name} updated and resubmitted their application.`,
        type: 'application_update',
        metadata: { applicationId: application._id, status: 'Pending' },
      },
      session
    );
  });

  sendSubmissionEmail(req.user, true).catch(() => {});

  res.status(200).json({
    success: true,
    message: 'Application resubmitted successfully.',
    data: {
      status: application.status,
      resubmittedAt: application.resubmittedAt,
    },
  });
});

const getStatus = asyncHandler(async (req, res) => {
  const { provider, application } = await loadProviderBundle(req.user._id);
  const completion = calculateProfileCompletion(req.user, provider, application);
  const readiness = validateSubmissionReadiness(req.user, provider, application);

  res.status(200).json({
    success: true,
    data: {
      status: application.status,
      completion,
      readiness,
      submittedAt: application.submittedAt,
      resubmittedAt: application.resubmittedAt,
      reviewedAt: application.reviewedAt,
      reviewRemarks: application.reviewRemarks,
      reviewHistory: sanitizeHistoryForProvider(application.reviewHistory),
    },
  });
});

module.exports = {
  getProfile,
  updateProfile,
  uploadPhoto,
  uploadDocument,
  viewOwnDocument,
  deleteDocument,
  submitApplication,
  resubmitApplication,
  getStatus,
};
