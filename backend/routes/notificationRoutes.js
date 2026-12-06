const express = require('express');
const notificationController = require('../controllers/notificationController');
const { requireAuth, requireCsrf } = require('../middleware/auth');
const { validateObjectId } = require('../middleware/validate');

const router = express.Router();

router.use(requireAuth, requireCsrf);

router.get('/', notificationController.getNotifications);
router.patch('/read-all', notificationController.markAllNotificationsRead);
router.patch('/:id/read', validateObjectId('id'), notificationController.markNotificationRead);

module.exports = router;
