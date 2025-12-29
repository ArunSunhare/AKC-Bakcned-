const express = require('express');
const router = express.Router();
const adminController = require('../controllers/admin.controller');
const { authenticateToken, authorizeRole } = require('../middleware/auth.middleware');

// All routes require authentication
router.use(authenticateToken);

// Dashboard
router.get('/dashboard/stats', adminController.getDashboardStats);

// User Management
router.get('/users', adminController.getAllUsers);
router.delete('/users/:id', authorizeRole('admin'), adminController.deleteUser);

// QR Logs
router.get('/qr-logs', adminController.getQRLogs);

// System Settings
router.get('/settings', adminController.getSystemSettings);
router.put('/settings', authorizeRole('admin'), adminController.updateSystemSettings);

// Audit Logs
router.get('/audit-logs', authorizeRole('admin'), adminController.getAuditLogs);

module.exports = router;