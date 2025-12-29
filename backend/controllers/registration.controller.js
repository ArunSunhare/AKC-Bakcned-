const db = require('../config/db');
const { successResponse, errorResponse } = require('../utils/response.util');
const faceService = require('../services/face.service');
const path = require('path');
const fs = require('fs').promises;

/// Register New User (Staff or Guest)
const registerUser = async (req, res) => {
    let userId = null; // 🔧 ADDED: for rollback

    try {
        const { mobile_number, full_name, email, role, department, guest_type } = req.body;

        // Check if image uploaded
        if (!req.file) {
            return errorResponse(res, 'Face image is required', 400);
        }

        // Validate role-specific fields
        if (role === 'staff' && !department) {
            await fs.unlink(req.file.path).catch(() => {});
            return errorResponse(res, 'Department is required for staff', 400);
        }

        if (role === 'guest' && !guest_type) {
            await fs.unlink(req.file.path).catch(() => {});
            return errorResponse(res, 'Guest type is required for guests', 400);
        }

        // Check if mobile number already exists
        const [existing] = await db.execute(
            'SELECT id FROM users WHERE mobile_number = ?',
            [mobile_number]
        );

        if (existing.length > 0) {
            await fs.unlink(req.file.path).catch(() => {});
            return errorResponse(res, 'Mobile number already registered', 409);
        }

        // 1️⃣ Call Python Face Encoding
        const faceData = await faceService.getFaceEncoding(req.file.path);

        if (!faceData.success) {
            await fs.unlink(req.file.path).catch(() => {});
            return errorResponse(res, faceData.message || 'Face detection failed', 400);
        }

        const faceEncodingJson = JSON.stringify(faceData.encoding);

        // 2️⃣ Insert user into database
        const [result] = await db.execute(
            `INSERT INTO users 
            (mobile_number, full_name, email, role, department, guest_type, face_image_path, face_encoding, registered_by) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                mobile_number,
                full_name,
                email || null,
                role,
                role === 'staff' ? department : null,
                role === 'guest' ? guest_type : null,
                req.file.path,
                faceEncodingJson,
                req.user.id
            ]
        );

        userId = result.insertId; // 🔧 ADDED

        // 3️⃣ Save encoding file for Python service
        const encodingSaved = await faceService.saveEncoding(userId, faceData.encoding);

        if (!encodingSaved) {
            // 🔥 ROLLBACK START
            await db.execute('DELETE FROM users WHERE id = ?', [userId]); // 🔧 ADDED
            await fs.unlink(req.file.path).catch(() => {});
            return errorResponse(res, 'Failed to save face encoding file', 500);
        }

        // 4️⃣ Audit log
        await db.execute(
            'INSERT INTO audit_logs (action, entity_type, entity_id, performed_by, details, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
            [
                'REGISTER_USER',
                'user',
                userId,
                req.user.id,
                JSON.stringify({ mobile_number, role }),
                req.ip
            ]
        );

        return successResponse(res, 'User registered successfully', {
            id: userId,
            mobile_number,
            full_name,
            role
        }, 201);

    } catch (error) {
        console.error('Registration error:', error);

        // 🔥 SAFETY ROLLBACK
        if (userId) {
            await db.execute('DELETE FROM users WHERE id = ?', [userId]);
        }

        if (req.file) {
            await fs.unlink(req.file.path).catch(() => {});
        }

        return errorResponse(res, 'Registration failed', 500);
    }
};


// Get User by Mobile Number
const getUserByMobile = async (req, res) => {
    try {
        const { mobile } = req.params;

        const [users] = await db.execute(
            `SELECT id, mobile_number, full_name, email, role, department, guest_type, 
             is_active, created_at 
             FROM users 
             WHERE mobile_number = ?`,
            [mobile]
        );

        if (users.length === 0) {
            return errorResponse(res, 'User not found', 404);
        }

        return successResponse(res, 'User found', users[0]);

    } catch (error) {
        console.error('Get user error:', error);
        return errorResponse(res, 'Failed to fetch user', 500);
    }
};

// Update User Status (Activate/Deactivate)
const updateUserStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { is_active } = req.body;

        if (typeof is_active !== 'boolean') {
            return errorResponse(res, 'Invalid status value', 400);
        }

        const [result] = await db.execute(
            'UPDATE users SET is_active = ? WHERE id = ?',
            [is_active, id]
        );

        if (result.affectedRows === 0) {
            return errorResponse(res, 'User not found', 404);
        }

        // Log activity
        await db.execute(
            'INSERT INTO audit_logs (action, entity_type, entity_id, performed_by, details, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
            [
                'UPDATE_USER_STATUS',
                'user',
                id,
                req.user.id,
                JSON.stringify({ is_active }),
                req.ip
            ]
        );

        return successResponse(res, `User ${is_active ? 'activated' : 'deactivated'} successfully`);

    } catch (error) {
        console.error('Update status error:', error);
        return errorResponse(res, 'Failed to update status', 500);
    }
};

module.exports = {
    registerUser,
    getUserByMobile,
    updateUserStatus
};