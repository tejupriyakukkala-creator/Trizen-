const { z } = require('zod');

const previousExpSchema = z.object({
  role: z.string().trim().max(120).optional().default(''),
  company: z.string().trim().max(120).optional().default(''),
  duration: z.string().trim().max(80).optional().default(''),
  description: z.string().trim().max(600).optional().default(''),
});

const qualificationSchema = z.object({
  title: z.string().trim().min(1, 'Qualification title is required').max(150),
  institution: z.string().trim().max(150).optional().default(''),
  year: z.string().trim().max(10).optional().default(''),
});

const certificationSchema = z.object({
  name: z.string().trim().min(1, 'Certification name is required').max(150),
  issuer: z.string().trim().max(150).optional().default(''),
  year: z.string().trim().max(10).optional().default(''),
  credentialId: z.string().trim().max(100).optional().default(''),
});

const offeredServiceSchema = z.object({
  name: z.string().trim().min(1, 'Service name is required').max(120),
  category: z.string().trim().max(100).optional().default(''),
  description: z.string().trim().max(500).optional().default(''),
  price: z.coerce.number().min(0).max(1000000).optional().default(0),
  pricingType: z.enum(['fixed', 'hourly', 'starting_at', 'quote']).optional().default('hourly'),
});

const updateProfileSchema = z.object({
  // Personal
  name: z.string().trim().min(2).max(100).optional(),
  phone: z
    .string()
    .trim()
    .min(7)
    .max(25)
    .regex(/^[+\d\s\-()]+$/, 'Phone number contains invalid characters')
    .optional(),
  dateOfBirth: z.string().nullable().optional(),

  // Professional
  businessName: z.string().trim().max(120).optional(),
  professionalTitle: z.string().trim().max(120).optional(),
  biography: z.string().trim().max(2000).optional(),
  experience: z
    .object({
      years: z.coerce.number().min(0).max(70).optional(),
      summary: z.string().trim().max(1500).optional(),
      previousExperience: z.array(previousExpSchema).max(20).optional(),
    })
    .optional(),
  skills: z.array(z.string().trim().min(1).max(60)).max(40).optional(),
  qualifications: z.array(qualificationSchema).max(20).optional(),
  certifications: z.array(certificationSchema).max(20).optional(),

  // Service
  serviceCategories: z.array(z.string().trim().min(1).max(100)).max(20).optional(),
  subcategories: z.array(z.string().trim().min(1).max(100)).max(40).optional(),
  services: z.array(offeredServiceSchema).max(30).optional(),
  pricing: z
    .object({
      model: z.enum(['hourly', 'fixed', 'range', 'quote']).optional(),
      minRate: z.coerce.number().min(0).max(1000000).optional(),
      maxRate: z.coerce.number().min(0).max(1000000).optional(),
      currency: z.string().trim().min(1).max(10).optional(),
    })
    .optional(),
  availability: z
    .object({
      days: z.array(z.string().trim().max(20)).max(7).optional(),
      startTime: z.string().trim().max(10).optional(),
      endTime: z.string().trim().max(10).optional(),
      emergencyAvailable: z.boolean().optional(),
      notes: z.string().trim().max(500).optional(),
    })
    .optional(),

  // Location
  location: z
    .object({
      country: z.string().trim().max(80).optional(),
      state: z.string().trim().max(80).optional(),
      city: z.string().trim().max(80).optional(),
      area: z.string().trim().max(120).optional(),
      postalCode: z.string().trim().max(20).optional(),
      serviceRadiusKm: z.coerce.number().min(1).max(500).optional(),
      address: z.string().trim().max(250).optional(),
    })
    .optional(),
});

const uploadDocumentMetaSchema = z.object({
  docType: z.enum([
    'identity_proof',
    'address_proof',
    'professional_certificate',
    'qualification_document',
    'other',
  ]),
});

module.exports = {
  updateProfileSchema,
  uploadDocumentMetaSchema,
};
