const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const { authenticateToken, authorizeRole } = require('../middleware/auth.middleware');

// Public routes
router.post('/login', authController.login);

// Protected routes
router.post('/create-operator', authenticateToken, authorizeRole('admin'), authController.createOperator);
router.put('/change-password', authenticateToken, authController.changePassword);

module.exports = router;