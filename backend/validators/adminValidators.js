const { z } = require('zod');

const reviewApplicationSchema = z
  .object({
    action: z.enum(['under_review', 'approve', 'reject', 'request_info']),
    remarks: z.string().trim().max(2000).optional().default(''),
    internalNotes: z.string().trim().max(2000).optional().default(''),
  })
  .superRefine((data, ctx) => {
    if (data.action === 'reject' && data.remarks.trim().length < 10) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['remarks'],
        message: 'Rejection remarks are mandatory and must be at least 10 characters.',
      });
    }
    if (data.action === 'request_info' && data.remarks.trim().length < 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['remarks'],
        message: 'Please provide details about the additional information requested.',
      });
    }
  });

const createCategorySchema = z.object({
  name: z.string().trim().min(2, 'Category name is required').max(80),
  description: z.string().trim().max(400).optional().default(''),
  subcategories: z.array(z.string().trim().min(1).max(80)).max(30).optional().default([]),
});

const bulkReviewSchema = z
  .object({
    providerIds: z
      .array(z.string().trim().min(1))
      .min(1, 'Select at least one provider application.')
      .max(50, 'Maximum 50 applications can be reviewed in a single batch.'),
    action: z.enum(['under_review', 'approve', 'reject']),
    remarks: z.string().trim().max(2000).optional().default(''),
    internalNotes: z.string().trim().max(2000).optional().default(''),
  })
  .superRefine((data, ctx) => {
    if (data.action === 'reject' && data.remarks.trim().length < 10) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['remarks'],
        message: 'Rejection remarks are mandatory and must be at least 10 characters.',
      });
    }
  });

module.exports = {
  reviewApplicationSchema,
  createCategorySchema,
  bulkReviewSchema,
};
