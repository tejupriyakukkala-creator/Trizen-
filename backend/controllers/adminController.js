const mongoose = require('mongoose');
const Provider = require('../models/Provider');
const Application = require('../models/Application');
const Category = require('../models/Category');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { runInTransaction } = require('../utils/transaction');
const { fetchDocumentStream } = require('../config/cloudinary');
const { validateSubmissionReadiness } = require('../utils/profileCompletion');
const { createNotification } = require('../services/notificationService');
const { sendStatusUpdateEmail } = require('../services/emailService');

function formatAdminDocuments(providerId, documents = []) {
  return documents.map((doc) => ({
    _id: doc._id,
    docType: doc.docType,
    originalName: doc.originalName,
    mimeType: doc.mimeType,
    size: doc.size,
    uploadedAt: doc.uploadedAt,
    viewUrl: `/api/admin/providers/${providerId}/documents/${doc._id}`,
  }));
}

const getDashboard = asyncHandler(async (req, res) => {
  const now = new Date();
  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

  const [
    totalProviders,
    statusCountsRaw,
    monthlyRaw,
    categoryRaw,
    reviewTrendsRaw,
    recentApplications,
  ] = await Promise.all([
    Provider.countDocuments(),
    Application.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Provider.aggregate([
      { $match: { createdAt: { $gte: sixMonthsAgo } } },
      {
        $group: {
          _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } },
          count: { $sum: 1 },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]),
    Provider.aggregate([
      { $unwind: { path: '$serviceCategories', preserveNullAndEmptyArrays: false } },
      { $group: { _id: '$serviceCategories', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 8 },
    ]),
    Application.aggregate([
      { $unwind: '$reviewHistory' },
      {
        $match: {
          'reviewHistory.action': { $in: ['approved', 'rejected'] },
          'reviewHistory.timestamp': { $gte: sixMonthsAgo },
        },
      },
      {
        $group: {
          _id: {
            year: { $year: '$reviewHistory.timestamp' },
            month: { $month: '$reviewHistory.timestamp' },
            action: '$reviewHistory.action',
          },
          count: { $sum: 1 },
        },
      },
    ]),
    Application.find()
      .sort({ createdAt: -1 })
      .limit(6)
      .populate('userId', 'name email phone createdAt')
      .populate('providerId', 'businessName professionalTitle serviceCategories profileCompletion location profilePhoto'),
  ]);

  const statusMap = {
    Draft: 0,
    Pending: 0,
    'Under Review': 0,
    Approved: 0,
    Rejected: 0,
  };
  for (const item of statusCountsRaw) {
    if (statusMap[item._id] !== undefined) {
      statusMap[item._id] = item.count;
    }
  }

  // Build continuous 6-month series
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthlyRegistrations = [];
  const approvalTrends = [];

  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    const label = `${monthNames[d.getMonth()]} ${String(y).slice(-2)}`;

    const regMatch = monthlyRaw.find((r) => r._id.year === y && r._id.month === m);
    monthlyRegistrations.push({ month: label, registrations: regMatch ? regMatch.count : 0 });

    const approvedMatch = reviewTrendsRaw.find(
      (r) => r._id.year === y && r._id.month === m && r._id.action === 'approved'
    );
    const rejectedMatch = reviewTrendsRaw.find(
      (r) => r._id.year === y && r._id.month === m && r._id.action === 'rejected'
    );
    approvalTrends.push({
      month: label,
      approved: approvedMatch ? approvedMatch.count : 0,
      rejected: rejectedMatch ? rejectedMatch.count : 0,
    });
  }

  const statusDistribution = Object.entries(statusMap).map(([status, count]) => ({
    status,
    count,
  }));

  const categoryDistribution = categoryRaw.map((c) => ({
    category: c._id,
    count: c.count,
  }));

  const recentProviders = recentApplications
    .filter((app) => app.userId && app.providerId)
    .map((app) => ({
      providerId: app.providerId._id,
      applicationId: app._id,
      name: app.userId.name,
      email: app.userId.email,
      businessName: app.providerId.businessName,
      serviceCategories: app.providerId.serviceCategories,
      city: app.providerId.location?.city || '',
      profileCompletion: app.providerId.profileCompletion,
      profilePhotoUrl: app.providerId.profilePhoto?.url || '',
      status: app.status,
      registeredAt: app.userId.createdAt,
    }));

  res.status(200).json({
    success: true,
    data: {
      summary: {
        totalProviders,
        draftApplications: statusMap.Draft,
        pendingApplications: statusMap.Pending,
        underReviewApplications: statusMap['Under Review'],
        approvedProviders: statusMap.Approved,
        rejectedApplications: statusMap.Rejected,
      },
      charts: {
        statusDistribution,
        monthlyRegistrations,
        categoryDistribution,
        approvalTrends,
      },
      recentProviders,
    },
  });
});

function buildProviderQueryPipeline(query) {
  const {
    search = '',
    status = '',
    category = '',
    dateFrom = '',
    dateTo = '',
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = query;

  const matchStage = {};
  if (status && Application.STATUSES.includes(status)) {
    matchStage.status = status;
  }

  const userMatch = {};
  if (dateFrom || dateTo) {
    userMatch['user.createdAt'] = {};
    if (dateFrom) {
      const fromDate = new Date(dateFrom);
      if (!Number.isNaN(fromDate.getTime())) userMatch['user.createdAt'].$gte = fromDate;
    }
    if (dateTo) {
      const toDate = new Date(dateTo);
      if (!Number.isNaN(toDate.getTime())) {
        toDate.setHours(23, 59, 59, 999);
        userMatch['user.createdAt'].$lte = toDate;
      }
    }
    if (Object.keys(userMatch['user.createdAt']).length === 0) {
      delete userMatch['user.createdAt'];
    }
  }

  const providerMatch = {};
  if (category) {
    providerMatch['provider.serviceCategories'] = category;
  }

  const searchTrimmed = String(search).trim();
  const searchMatch = searchTrimmed
    ? {
        $or: [
          { 'user.name': { $regex: searchTrimmed, $options: 'i' } },
          { 'user.email': { $regex: searchTrimmed, $options: 'i' } },
          { 'provider.businessName': { $regex: searchTrimmed, $options: 'i' } },
          { 'provider.serviceCategories': { $regex: searchTrimmed, $options: 'i' } },
          { 'provider.location.city': { $regex: searchTrimmed, $options: 'i' } },
          { 'provider.location.state': { $regex: searchTrimmed, $options: 'i' } },
          { 'provider.location.country': { $regex: searchTrimmed, $options: 'i' } },
        ],
      }
    : null;

  const sortDirection = sortOrder === 'asc' ? 1 : -1;
  const sortFieldMap = {
    createdAt: 'user.createdAt',
    name: 'user.name',
    status: 'status',
    submittedAt: 'submittedAt',
    profileCompletion: 'provider.profileCompletion',
  };
  const sortField = sortFieldMap[sortBy] || 'user.createdAt';

  const pipeline = [
    ...(Object.keys(matchStage).length ? [{ $match: matchStage }] : []),
    {
      $lookup: {
        from: 'users',
        localField: 'userId',
        foreignField: '_id',
        as: 'user',
      },
    },
    { $unwind: '$user' },
    {
      $lookup: {
        from: 'providers',
        localField: 'providerId',
        foreignField: '_id',
        as: 'provider',
      },
    },
    { $unwind: '$provider' },
    ...(Object.keys(userMatch).length ? [{ $match: userMatch }] : []),
    ...(Object.keys(providerMatch).length ? [{ $match: providerMatch }] : []),
    ...(searchMatch ? [{ $match: searchMatch }] : []),
    { $sort: { [sortField]: sortDirection, _id: -1 } },
  ];

  return pipeline;
}

const listProviders = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
  const skip = (page - 1) * limit;

  const basePipeline = buildProviderQueryPipeline(req.query);
  const [result] = await Application.aggregate([
    ...basePipeline,
    {
      $facet: {
        metadata: [{ $count: 'total' }],
        items: [{ $skip: skip }, { $limit: limit }],
      },
    },
  ]);

  const total = result?.metadata?.[0]?.total || 0;
  const items = (result?.items || []).map((row) => ({
    providerId: row.provider._id,
    applicationId: row._id,
    name: row.user.name,
    email: row.user.email,
    phone: row.user.phone,
    businessName: row.provider.businessName,
    professionalTitle: row.provider.professionalTitle,
    serviceCategories: row.provider.serviceCategories,
    location: {
      city: row.provider.location?.city || '',
      state: row.provider.location?.state || '',
      country: row.provider.location?.country || '',
    },
    profilePhotoUrl: row.provider.profilePhoto?.url || '',
    profileCompletion: row.provider.profileCompletion,
    documentCount: (row.documents || []).length,
    status: row.status,
    submittedAt: row.submittedAt,
    reviewedAt: row.reviewedAt,
    registeredAt: row.user.createdAt,
  }));

  res.status(200).json({
    success: true,
    data: {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    },
  });
});

async function resolveProviderAndApplication(id) {
  let provider = await Provider.findById(id);
  let application = null;

  if (provider) {
    application = await Application.findOne({ providerId: provider._id }).populate('reviewedBy', 'name email');
  } else {
    application = await Application.findById(id).populate('reviewedBy', 'name email');
    if (application) {
      provider = await Provider.findById(application.providerId);
    }
  }

  if (!provider || !application) {
    throw new AppError('Provider record not found.', 404, 'PROVIDER_NOT_FOUND');
  }

  const user = await User.findById(provider.userId);
  if (!user) {
    throw new AppError('Associated user account not found.', 404, 'USER_NOT_FOUND');
  }

  return { user, provider, application };
}

const getProviderDetail = asyncHandler(async (req, res) => {
  const { user, provider, application } = await resolveProviderAndApplication(req.params.id);
  const readiness = validateSubmissionReadiness(user, provider, application);

  res.status(200).json({
    success: true,
    data: {
      user: user.toSafeJSON(),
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
        reviewedBy: application.reviewedBy,
        reviewRemarks: application.reviewRemarks,
        internalNotes: application.internalNotes,
        documents: formatAdminDocuments(provider._id, application.documents),
        reviewHistory: application.reviewHistory,
        createdAt: application.createdAt,
        updatedAt: application.updatedAt,
      },
      readiness,
    },
  });
});

const streamProviderDocument = asyncHandler(async (req, res) => {
  const { id, documentId } = req.params;
  const { application } = await resolveProviderAndApplication(id);

  const doc = application.documents.id(documentId);
  if (!doc) {
    throw new AppError('Verification document not found.', 404, 'DOCUMENT_NOT_FOUND');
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

const reviewProviderApplication = asyncHandler(async (req, res) => {
  const { action, remarks, internalNotes } = req.validatedBody;
  const { user, provider, application } = await resolveProviderAndApplication(req.params.id);

  const statusFrom = application.status;
  let statusTo = statusFrom;
  let historyAction = action;
  let notificationTitle = '';
  let notificationMessage = '';
  let notificationType = 'application_update';

  if (action === 'under_review') {
    if (!['Pending'].includes(statusFrom)) {
      throw new AppError(
        `Cannot mark application as Under Review from status '${statusFrom}'.`,
        409,
        'INVALID_STATUS_TRANSITION'
      );
    }
    statusTo = 'Under Review';
    notificationTitle = 'Application Under Review';
    notificationMessage =
      'An administrator is currently reviewing your ServiceHub application and verification documents.';
  } else if (action === 'approve') {
    if (!['Pending', 'Under Review'].includes(statusFrom)) {
      throw new AppError(
        `Cannot approve application from status '${statusFrom}'.`,
        409,
        'INVALID_STATUS_TRANSITION'
      );
    }

    const readiness = validateSubmissionReadiness(user, provider, application);
    if (!readiness.isReady) {
      throw new AppError(
        `Cannot approve application. Missing required items: ${readiness.missing.join(', ')}.`,
        400,
        'INCOMPLETE_APPLICATION',
        { missing: readiness.missing }
      );
    }

    statusTo = 'Approved';
    historyAction = 'approved';
    notificationTitle = 'Application Approved!';
    notificationMessage =
      remarks?.trim() ||
      'Congratulations! Your ServiceHub provider application has been verified and approved.';
    notificationType = 'success';
  } else if (action === 'reject') {
    if (!['Pending', 'Under Review'].includes(statusFrom)) {
      throw new AppError(
        `Cannot reject application from status '${statusFrom}'.`,
        409,
        'INVALID_STATUS_TRANSITION'
      );
    }
    statusTo = 'Rejected';
    historyAction = 'rejected';
    notificationTitle = 'Application Requires Changes';
    notificationMessage = `Your application was not approved. Remarks: ${remarks.trim()}`;
    notificationType = 'error';
  } else if (action === 'request_info') {
    if (!['Pending', 'Under Review'].includes(statusFrom)) {
      throw new AppError(
        `Cannot request additional information from status '${statusFrom}'.`,
        409,
        'INVALID_STATUS_TRANSITION'
      );
    }
    statusTo = 'Rejected';
    historyAction = 'info_requested';
    notificationTitle = 'Additional Information Requested';
    notificationMessage = `An administrator requested updates before approval: ${remarks.trim()}`;
    notificationType = 'warning';
  }

  await runInTransaction(async (session) => {
    const opts = session ? { session } : {};
    const now = new Date();

    application.status = statusTo;
    application.reviewedAt = now;
    application.reviewedBy = req.user._id;

    if (remarks !== undefined && remarks.trim() !== '') {
      application.reviewRemarks = remarks.trim();
    } else if (action === 'approve') {
      application.reviewRemarks = '';
    }

    if (internalNotes !== undefined && internalNotes.trim() !== '') {
      application.internalNotes = internalNotes.trim();
    }

    application.reviewHistory.push({
      action: historyAction,
      statusFrom,
      statusTo,
      reviewedBy: req.user._id,
      reviewerName: req.user.name,
      remarks: remarks?.trim() || '',
      internalNotes: internalNotes?.trim() || '',
      timestamp: now,
    });

    await application.save(opts);

    await createNotification(
      {
        userId: user._id,
        title: notificationTitle,
        message: notificationMessage,
        type: notificationType,
        metadata: { applicationId: application._id, status: statusTo },
      },
      session
    );
  });

  sendStatusUpdateEmail(user, statusTo, remarks?.trim() || '').catch(() => {});

  res.status(200).json({
    success: true,
    message: `Application updated to '${statusTo}'.`,
    data: {
      applicationId: application._id,
      providerId: provider._id,
      status: application.status,
      reviewedAt: application.reviewedAt,
      reviewRemarks: application.reviewRemarks,
      internalNotes: application.internalNotes,
      reviewHistory: application.reviewHistory,
    },
  });
});

const listApplications = asyncHandler(async (req, res) => {
  // Reuse the same rich filtering/pagination pipeline with default focus on non-drafts if requested
  return listProviders(req, res);
});

const getApplicationDetail = asyncHandler(async (req, res) => {
  return getProviderDetail(req, res);
});

const createCategory = asyncHandler(async (req, res) => {
  const { name, description, subcategories } = req.validatedBody;
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  const exists = await Category.findOne({ $or: [{ name }, { slug }] });
  if (exists) {
    throw new AppError('A service category with this name already exists.', 409, 'CATEGORY_EXISTS');
  }

  const maxSort = await Category.findOne().sort({ sortOrder: -1 }).select('sortOrder');
  const category = await Category.create({
    name,
    slug,
    description,
    subcategories: [...new Set(subcategories)],
    sortOrder: (maxSort?.sortOrder || 0) + 1,
    isActive: true,
  });

  res.status(201).json({
    success: true,
    message: 'Service category created.',
    data: { category },
  });
});

function escapeCsvCell(value) {
  const str = String(value ?? '');
  // Neutralize spreadsheet formula injection
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

const exportProvidersCsv = asyncHandler(async (req, res) => {
  const basePipeline = buildProviderQueryPipeline(req.query);
  const rows = await Application.aggregate([...basePipeline, { $limit: 2000 }]);

  const headers = [
    'Provider ID',
    'Name',
    'Email',
    'Phone',
    'Business Name',
    'Professional Title',
    'Categories',
    'City',
    'State',
    'Country',
    'Profile Completion (%)',
    'Documents Count',
    'Application Status',
    'Submitted At',
    'Registered At',
  ];

  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(
      [
        row.provider._id,
        row.user.name,
        row.user.email,
        row.user.phone,
        row.provider.businessName || '',
        row.provider.professionalTitle || '',
        (row.provider.serviceCategories || []).join('; '),
        row.provider.location?.city || '',
        row.provider.location?.state || '',
        row.provider.location?.country || '',
        row.provider.profileCompletion ?? 0,
        (row.documents || []).length,
        row.status,
        row.submittedAt ? new Date(row.submittedAt).toISOString() : '',
        row.user.createdAt ? new Date(row.user.createdAt).toISOString() : '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="servicehub-providers-${new Date().toISOString().slice(0, 10)}.csv"`
  );
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).send(lines.join('\r\n'));
});

const bulkReviewApplications = asyncHandler(async (req, res) => {
  const { providerIds, action, remarks, internalNotes } = req.validatedBody;
  const results = { updated: [], skipped: [] };

  for (const id of providerIds) {
    if (!mongoose.isValidObjectId(id)) {
      results.skipped.push({ id, reason: 'Invalid identifier' });
      continue;
    }

    let bundle;
    try {
      bundle = await resolveProviderAndApplication(id);
    } catch {
      results.skipped.push({ id, reason: 'Provider not found' });
      continue;
    }

    const { user, provider, application } = bundle;
    const statusFrom = application.status;

    if (action === 'under_review' && statusFrom !== 'Pending') {
      results.skipped.push({ id, reason: `Status is ${statusFrom}, expected Pending` });
      continue;
    }
    if ((action === 'approve' || action === 'reject') && !['Pending', 'Under Review'].includes(statusFrom)) {
      results.skipped.push({ id, reason: `Status is ${statusFrom}, not reviewable` });
      continue;
    }

    if (action === 'approve') {
      const readiness = validateSubmissionReadiness(user, provider, application);
      if (!readiness.isReady) {
        results.skipped.push({
          id,
          reason: `Incomplete application: ${readiness.missing.slice(0, 2).join(', ')}`,
        });
        continue;
      }
    }

    const statusTo =
      action === 'under_review' ? 'Under Review' : action === 'approve' ? 'Approved' : 'Rejected';
    const historyAction =
      action === 'under_review' ? 'under_review' : action === 'approve' ? 'approved' : 'rejected';

    await runInTransaction(async (session) => {
      const opts = session ? { session } : {};
      const now = new Date();

      application.status = statusTo;
      application.reviewedAt = now;
      application.reviewedBy = req.user._id;
      if (remarks?.trim()) {
        application.reviewRemarks = remarks.trim();
      } else if (action === 'approve') {
        application.reviewRemarks = '';
      }
      if (internalNotes?.trim()) {
        application.internalNotes = internalNotes.trim();
      }

      application.reviewHistory.push({
        action: historyAction,
        statusFrom,
        statusTo,
        reviewedBy: req.user._id,
        reviewerName: req.user.name,
        remarks: remarks?.trim() || '',
        internalNotes: internalNotes?.trim() || '',
        timestamp: now,
      });

      await application.save(opts);

      await createNotification(
        {
          userId: user._id,
          title:
            statusTo === 'Approved'
              ? 'Application Approved!'
              : statusTo === 'Under Review'
              ? 'Application Under Review'
              : 'Application Requires Changes',
          message:
            remarks?.trim() ||
            (statusTo === 'Approved'
              ? 'Your ServiceHub provider application has been verified and approved.'
              : 'An administrator is reviewing your ServiceHub application.'),
          type:
            statusTo === 'Approved' ? 'success' : statusTo === 'Rejected' ? 'error' : 'application_update',
          metadata: { applicationId: application._id, status: statusTo },
        },
        session
      );
    });

    sendStatusUpdateEmail(user, statusTo, remarks?.trim() || '').catch(() => {});
    results.updated.push({ id: provider._id, status: statusTo });
  }

  res.status(200).json({
    success: true,
    message: `Bulk review completed: ${results.updated.length} updated, ${results.skipped.length} skipped.`,
    data: results,
  });
});

const getActivityLogs = asyncHandler(async (req, res) => {
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 40));

  const logs = await Application.aggregate([
    { $unwind: '$reviewHistory' },
    { $sort: { 'reviewHistory.timestamp': -1 } },
    { $limit: limit },
    {
      $lookup: {
        from: 'users',
        localField: 'userId',
        foreignField: '_id',
        as: 'providerUser',
      },
    },
    { $unwind: '$providerUser' },
    {
      $lookup: {
        from: 'providers',
        localField: 'providerId',
        foreignField: '_id',
        as: 'providerDoc',
      },
    },
    { $unwind: '$providerDoc' },
    {
      $project: {
        _id: '$reviewHistory._id',
        applicationId: '$_id',
        providerId: '$providerId',
        providerName: '$providerUser.name',
        businessName: '$providerDoc.businessName',
        action: '$reviewHistory.action',
        statusFrom: '$reviewHistory.statusFrom',
        statusTo: '$reviewHistory.statusTo',
        reviewerName: '$reviewHistory.reviewerName',
        remarks: '$reviewHistory.remarks',
        timestamp: '$reviewHistory.timestamp',
      },
    },
  ]);

  res.status(200).json({
    success: true,
    data: { logs },
  });
});

module.exports = {
  getDashboard,
  listProviders,
  getProviderDetail,
  streamProviderDocument,
  reviewProviderApplication,
  listApplications,
  getApplicationDetail,
  createCategory,
  exportProvidersCsv,
  bulkReviewApplications,
  getActivityLogs,
};
