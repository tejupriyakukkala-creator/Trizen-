const mongoose = require('mongoose');

const previousExperienceSchema = new mongoose.Schema(
  {
    role: { type: String, trim: true, default: '' },
    company: { type: String, trim: true, default: '' },
    duration: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const qualificationSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, required: true },
    institution: { type: String, trim: true, default: '' },
    year: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const certificationSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, required: true },
    issuer: { type: String, trim: true, default: '' },
    year: { type: String, trim: true, default: '' },
    credentialId: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const offeredServiceSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, required: true },
    category: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, default: '' },
    price: { type: Number, min: 0, default: 0 },
    pricingType: {
      type: String,
      enum: ['fixed', 'hourly', 'starting_at', 'quote'],
      default: 'hourly',
    },
  },
  { _id: false }
);

const providerSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    profilePhoto: {
      url: { type: String, default: '' },
      publicId: { type: String, default: '' },
    },
    dateOfBirth: {
      type: Date,
      default: null,
    },
    businessName: {
      type: String,
      trim: true,
      default: '',
      maxlength: 120,
    },
    professionalTitle: {
      type: String,
      trim: true,
      default: '',
      maxlength: 120,
    },
    biography: {
      type: String,
      trim: true,
      default: '',
      maxlength: 2000,
    },
    experience: {
      years: { type: Number, min: 0, max: 70, default: 0 },
      summary: { type: String, trim: true, default: '', maxlength: 1500 },
      previousExperience: { type: [previousExperienceSchema], default: [] },
    },
    skills: {
      type: [String],
      default: [],
    },
    qualifications: {
      type: [qualificationSchema],
      default: [],
    },
    certifications: {
      type: [certificationSchema],
      default: [],
    },
    serviceCategories: {
      type: [String],
      default: [],
      index: true,
    },
    subcategories: {
      type: [String],
      default: [],
    },
    services: {
      type: [offeredServiceSchema],
      default: [],
    },
    pricing: {
      model: {
        type: String,
        enum: ['hourly', 'fixed', 'range', 'quote'],
        default: 'hourly',
      },
      minRate: { type: Number, min: 0, default: 0 },
      maxRate: { type: Number, min: 0, default: 0 },
      currency: { type: String, trim: true, default: 'USD', maxlength: 10 },
    },
    availability: {
      days: { type: [String], default: [] },
      startTime: { type: String, trim: true, default: '09:00' },
      endTime: { type: String, trim: true, default: '18:00' },
      emergencyAvailable: { type: Boolean, default: false },
      notes: { type: String, trim: true, default: '', maxlength: 500 },
    },
    location: {
      country: { type: String, trim: true, default: '' },
      state: { type: String, trim: true, default: '' },
      city: { type: String, trim: true, default: '' },
      area: { type: String, trim: true, default: '' },
      postalCode: { type: String, trim: true, default: '' },
      serviceRadiusKm: { type: Number, min: 1, max: 500, default: 15 },
      address: { type: String, trim: true, default: '' },
    },
    profileCompletion: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

providerSchema.index({ createdAt: -1 });
providerSchema.index({ 'location.city': 1, 'location.state': 1 });

providerSchema.methods.toPublicSummary = function toPublicSummary() {
  return {
    id: this._id,
    businessName: this.businessName,
    professionalTitle: this.professionalTitle,
    biography: this.biography,
    profilePhoto: this.profilePhoto?.url ? { url: this.profilePhoto.url } : { url: '' },
    serviceCategories: this.serviceCategories,
    subcategories: this.subcategories,
    pricing: this.pricing,
    location: {
      country: this.location?.country || '',
      state: this.location?.state || '',
      city: this.location?.city || '',
      area: this.location?.area || '',
      serviceRadiusKm: this.location?.serviceRadiusKm || 15,
      // Private street address and postal code are intentionally omitted from public summaries
    },
  };
};

module.exports = mongoose.model('Provider', providerSchema);
