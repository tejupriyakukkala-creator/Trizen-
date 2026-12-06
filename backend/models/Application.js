const mongoose = require('mongoose');

const APPLICATION_STATUSES = ['Draft', 'Pending', 'Under Review', 'Approved', 'Rejected'];
const DOCUMENT_TYPES = [
  'identity_proof',
  'address_proof',
  'professional_certificate',
  'qualification_document',
  'other',
];

const documentSchema = new mongoose.Schema(
  {
    docType: {
      type: String,
      enum: DOCUMENT_TYPES,
      required: true,
    },
    originalName: {
      type: String,
      required: true,
      trim: true,
    },
    mimeType: {
      type: String,
      required: true,
    },
    size: {
      type: Number,
      required: true,
      min: 1,
    },
    cloudinaryPublicId: {
      type: String,
      required: true,
    },
    resourceType: {
      type: String,
      enum: ['image', 'raw'],
      default: 'image',
    },
    deliveryType: {
      type: String,
      enum: ['authenticated', 'private', 'upload'],
      default: 'authenticated',
    },
    format: {
      type: String,
      default: '',
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const reviewHistorySchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: ['submitted', 'resubmitted', 'under_review', 'approved', 'rejected', 'info_requested'],
      required: true,
    },
    statusFrom: {
      type: String,
      enum: APPLICATION_STATUSES,
      required: true,
    },
    statusTo: {
      type: String,
      enum: APPLICATION_STATUSES,
      required: true,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewerName: {
      type: String,
      default: 'System',
    },
    remarks: {
      type: String,
      default: '',
      trim: true,
    },
    internalNotes: {
      type: String,
      default: '',
      trim: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const applicationSchema = new mongoose.Schema(
  {
    providerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Provider',
      required: true,
      unique: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    documents: {
      type: [documentSchema],
      default: [],
    },
    status: {
      type: String,
      enum: APPLICATION_STATUSES,
      default: 'Draft',
      required: true,
      index: true,
    },
    submittedAt: {
      type: Date,
      default: null,
    },
    resubmittedAt: {
      type: Date,
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewRemarks: {
      type: String,
      default: '',
      trim: true,
      maxlength: 2000,
    },
    internalNotes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 2000,
    },
    reviewHistory: {
      type: [reviewHistorySchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

applicationSchema.index({ status: 1, updatedAt: -1 });
applicationSchema.index({ submittedAt: -1 });

applicationSchema.statics.STATUSES = APPLICATION_STATUSES;
applicationSchema.statics.DOCUMENT_TYPES = DOCUMENT_TYPES;

module.exports = mongoose.model('Application', applicationSchema);
