const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { jwt: jwtConfig } = require('../config/env.config');
const { successResponse, errorResponse } = require('../utils/response.util');

// Admin Login
const login = async (req, res) => {
    try {
        const { username, password } = req.body;

        // Validation
        if (!username || !password) {
            return errorResponse(res, 'Username and password are required', 400);
        }

        // Check if admin exists
        const [admins] = await db.execute(
            'SELECT * FROM admins WHERE username = ?',
            [username]
        );

        if (admins.length === 0) {
            return errorResponse(res, 'Invalid credentials', 401);
        }

        const admin = admins[0];

        // Verify password
        const isPasswordValid = await bcrypt.compare(password, admin.password);
        if (!isPasswordValid) {
            return errorResponse(res, 'Invalid credentials', 401);
        }

        // Generate JWT token
        const token = jwt.sign(
            { 
                id: admin.id, 
                username: admin.username, 
                role: admin.role 
            },
            jwtConfig.secret,
            { expiresIn: jwtConfig.expiresIn }
        );

        // Log login activity
        await db.execute(
            'INSERT INTO audit_logs (action, entity_type, entity_id, performed_by, ip_address) VALUES (?, ?, ?, ?, ?)',
            ['LOGIN', 'admin', admin.id, admin.id, req.ip]
        );

        return successResponse(res, 'Login successful', {
            token,
            admin: {
                id: admin.id,
                username: admin.username,
                role: admin.role
            }
        });

    } catch (error) {
        console.error('Login error:', error);
        return errorResponse(res, 'Login failed', 500);
    }
};

// Create New Admin/Operator (Only by Admin)
const createOperator = async (req, res) => {
    try {
        const { username, password, role } = req.body;

        // Only admin can create operators
        if (req.user.role !== 'admin') {
            return errorResponse(res, 'Only admins can create operators', 403);
        }

        // Validation
        if (!username || !password) {
            return errorResponse(res, 'Username and password required', 400);
        }

        if (!['admin', 'operator'].includes(role)) {
            return errorResponse(res, 'Invalid role', 400);
        }

        // Check if username already exists
        const [existing] = await db.execute(
            'SELECT id FROM admins WHERE username = ?',
            [username]
        );

        if (existing.length > 0) {
            return errorResponse(res, 'Username already exists', 409);
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Insert new admin/operator
        const [result] = await db.execute(
            'INSERT INTO admins (username, password, role) VALUES (?, ?, ?)',
            [username, hashedPassword, role]
        );

        // Log activity
        await db.execute(
            'INSERT INTO audit_logs (action, entity_type, entity_id, performed_by, ip_address) VALUES (?, ?, ?, ?, ?)',
            ['CREATE_OPERATOR', 'admin', result.insertId, req.user.id, req.ip]
        );

        return successResponse(res, 'Operator created successfully', {
            id: result.insertId,
            username,
            role
        }, 201);

    } catch (error) {
        console.error('Create operator error:', error);
        return errorResponse(res, 'Failed to create operator', 500);
    }
};

// Change Password
const changePassword = async (req, res) => {
    try {
        const { oldPassword, newPassword } = req.body;

        if (!oldPassword || !newPassword) {
            return errorResponse(res, 'Old and new passwords required', 400);
        }

        if (newPassword.length < 6) {
            return errorResponse(res, 'Password must be at least 6 characters', 400);
        }

        // Get current admin
        const [admins] = await db.execute(
            'SELECT password FROM admins WHERE id = ?',
            [req.user.id]
        );

        if (admins.length === 0) {
            return errorResponse(res, 'Admin not found', 404);
        }

        // Verify old password
        const isValid = await bcrypt.compare(oldPassword, admins[0].password);
        if (!isValid) {
            return errorResponse(res, 'Old password is incorrect', 401);
        }

        // Hash new password
        const hashedPassword = await bcrypt.hash(newPassword, 10);

        // Update password
        await db.execute(
            'UPDATE admins SET password = ? WHERE id = ?',
            [hashedPassword, req.user.id]
        );

        // Log activity
        await db.execute(
            'INSERT INTO audit_logs (action, entity_type, entity_id, performed_by, ip_address) VALUES (?, ?, ?, ?, ?)',
            ['CHANGE_PASSWORD', 'admin', req.user.id, req.user.id, req.ip]
        );

        return successResponse(res, 'Password changed successfully');

    } catch (error) {
        console.error('Change password error:', error);
        return errorResponse(res, 'Failed to change password', 500);
    }
};

module.exports = {
    login,
    createOperator,
    changePassword
};