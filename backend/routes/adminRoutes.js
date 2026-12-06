const express = require('express');
const adminController = require('../controllers/adminController');
const { requireAuth, requireRole, requireCsrf } = require('../middleware/auth');
const { validateBody, validateObjectId } = require('../middleware/validate');
const {
  reviewApplicationSchema,
  createCategorySchema,
  bulkReviewSchema,
} = require('../validators/adminValidators');

const router = express.Router();

router.use(requireAuth, requireRole('admin'), requireCsrf);

router.get('/dashboard', adminController.getDashboard);
router.get('/activity', adminController.getActivityLogs);
router.get('/providers/export', adminController.exportProvidersCsv);
router.patch('/providers/bulk-review', validateBody(bulkReviewSchema), adminController.bulkReviewApplications);
router.get('/providers', adminController.listProviders);
router.get('/providers/:id', validateObjectId('id'), adminController.getProviderDetail);
router.get(
  '/providers/:id/documents/:documentId',
  validateObjectId('id', 'documentId'),
  adminController.streamProviderDocument
);
router.patch(
  '/providers/:id/review',
  validateObjectId('id'),
  validateBody(reviewApplicationSchema),
  adminController.reviewProviderApplication
);
router.get('/applications', adminController.listApplications);
router.get('/applications/:id', validateObjectId('id'), adminController.getApplicationDetail);
router.post('/categories', validateBody(createCategorySchema), adminController.createCategory);

module.exports = router;
