const express = require('express');
const publicController = require('../controllers/publicController');

const router = express.Router();

router.get('/health', publicController.getHealth);
router.get('/categories', publicController.getCategories);

module.exports = router;
