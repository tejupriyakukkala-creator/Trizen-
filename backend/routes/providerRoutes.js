const express = require('express');
const providerController = require('../controllers/providerController');
const { requireAuth, requireRole, requireCsrf } = require('../middleware/auth');
const { validateBody, validateObjectId } = require('../middleware/validate');
const { handlePhotoUpload, handleDocumentUpload } = require('../middleware/upload');
const { updateProfileSchema, uploadDocumentMetaSchema } = require('../validators/providerValidators');

const router = express.Router();

router.use(requireAuth, requireRole('provider'), requireCsrf);

router.get('/profile', providerController.getProfile);
router.put('/profile', validateBody(updateProfileSchema), providerController.updateProfile);
router.post('/photo', handlePhotoUpload, providerController.uploadPhoto);
router.post(
  '/documents',
  handleDocumentUpload,
  validateBody(uploadDocumentMetaSchema),
  providerController.uploadDocument
);
router.get('/documents/:documentId', validateObjectId('documentId'), providerController.viewOwnDocument);
router.delete('/documents/:documentId', validateObjectId('documentId'), providerController.deleteDocument);
router.post('/submit', providerController.submitApplication);
router.get('/status', providerController.getStatus);
router.post('/resubmit', providerController.resubmitApplication);

module.exports = router;
