const express = require('express');
const router = express.Router();
const validationController = require('../controllers/validation.controller');
const { authenticateToken } = require('../middleware/auth.middleware');

// Protected routes
router.post('/scan', authenticateToken, validationController.scanAndValidateQR);
router.get('/history', authenticateToken, validationController.getValidationHistory);

module.exports = router;