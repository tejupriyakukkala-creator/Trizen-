const express = require('express');
const aiController = require('../controllers/aiController');
const { requireAuth, requireCsrf } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { assistSchema } = require('../validators/aiValidators');

const router = express.Router();

router.use(requireAuth, requireCsrf);

router.post('/assist', validateBody(assistSchema), aiController.assist);

module.exports = router;
