const db = require('../config/db');
const { successResponse, errorResponse } = require('../utils/response.util');
const { getCurrentTime } = require('../utils/time.util');
const fs = require('fs').promises;
const faceService = require('../services/face.service');

// Dashboard Statistics
const getDashboardStats = async (req, res) => {
    try {
        const today = getCurrentTime().format('YYYY-MM-DD');

        // Total registrations
        const [totalUsers] = await db.execute('SELECT COUNT(*) as count FROM users');
        
        // Today's registrations
        const [todayRegistrations] = await db.execute(
            'SELECT COUNT(*) as count FROM users WHERE DATE(created_at) = ?',
            [today]
        );

        // Today's QR generated
        const [todayQRGenerated] = await db.execute(
            'SELECT COUNT(*) as count FROM qr_codes WHERE DATE(generated_at) = ?',
            [today]
        );

        // Today's QR used
        const [todayQRUsed] = await db.execute(
            'SELECT COUNT(*) as count FROM qr_codes WHERE DATE(used_at) = ? AND status = ?',
            [today, 'used']
        );

        // Active QRs
        const [activeQRs] = await db.execute(
            'SELECT COUNT(*) as count FROM qr_codes WHERE status = ? AND expires_at > NOW()',
            ['active']
        );

        // Expired QRs today
        const [expiredQRs] = await db.execute(
            'SELECT COUNT(*) as count FROM qr_codes WHERE status = ? AND DATE(generated_at) = ?',
            ['expired', today]
        );

        // Staff vs Guest count
        const [staffCount] = await db.execute(
            'SELECT COUNT(*) as count FROM users WHERE role = ?',
            ['staff']
        );

        const [guestCount] = await db.execute(
            'SELECT COUNT(*) as count FROM users WHERE role = ?',
            ['guest']
        );

        return successResponse(res, 'Dashboard statistics retrieved', {
            total_users: totalUsers[0].count,
            today_registrations: todayRegistrations[0].count,
            today_qr_generated: todayQRGenerated[0].count,
            today_qr_used: todayQRUsed[0].count,
            active_qrs: activeQRs[0].count,
            expired_qrs_today: expiredQRs[0].count,
            staff_count: staffCount[0].count,
            guest_count: guestCount[0].count,
            date: today
        });

    } catch (error) {
        console.error('Dashboard stats error:', error);
        return errorResponse(res, 'Failed to fetch dashboard statistics', 500);
    }
};

// Get All Users with Pagination (FIXED)
const getAllUsers = async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const role = req.query.role;
        const search = req.query.search;
        
        const offset = (page - 1) * limit;

        console.log('Get Users:', { page, limit, offset, role, search });

        // Build query WITHOUT using ? for LIMIT/OFFSET
        let query = `
            SELECT 
                id, mobile_number, full_name, email, role, 
                department, guest_type, is_active, created_at 
            FROM users 
            WHERE 1=1
        `;
        
        const params = [];

        if (role && (role === 'staff' || role === 'guest')) {
            query += ' AND role = ?';
            params.push(role);
        }

        if (search && search.trim() !== '') {
            query += ' AND (full_name LIKE ? OR mobile_number LIKE ?)';
            params.push(`%${search}%`, `%${search}%`);
        }

        // ✅ FIX: Use direct integers in query string
        query += ` ORDER BY created_at DESC LIMIT ${limit} OFFSET ${offset}`;

        console.log('Executing query:', query);
        console.log('With params:', params);

        const [users] = await db.execute(query, params);

        console.log('Found users:', users.length);

        // Count query
        let countQuery = 'SELECT COUNT(*) as total FROM users WHERE 1=1';
        const countParams = [];

        if (role && (role === 'staff' || role === 'guest')) {
            countQuery += ' AND role = ?';
            countParams.push(role);
        }

        if (search && search.trim() !== '') {
            countQuery += ' AND (full_name LIKE ? OR mobile_number LIKE ?)';
            countParams.push(`%${search}%`, `%${search}%`);
        }

        const [totalCount] = await db.execute(countQuery, countParams);

        return successResponse(res, 'Users retrieved successfully', {
            users,
            pagination: {
                page,
                limit,
                total: totalCount[0].total,
                pages: Math.ceil(totalCount[0].total / limit)
            }
        });

    } catch (error) {
        console.error('Get users error:', error);
        return errorResponse(res, 'Failed to fetch users: ' + error.message, 500);
    }
};

// Delete User
const deleteUser = async (req, res) => {
    try {
        const { id } = req.params;

        console.log(`Deleting user with ID: ${id}`);

        // Get user details before deletion
        const [users] = await db.execute(
            'SELECT face_image_path FROM users WHERE id = ?',
            [id]
        );

        if (users.length === 0) {
            return errorResponse(res, 'User not found', 404);
        }

        const user = users[0];

        // Delete user from database
        await db.execute('DELETE FROM users WHERE id = ?', [id]);

        // Delete face image file
        try {
            await fs.unlink(user.face_image_path);
            console.log(`Deleted face image: ${user.face_image_path}`);
        } catch (err) {
            console.error('Failed to delete face image:', err.message);
        }

        // Delete face encoding file
        try {
            await faceService.deleteEncoding(id);
            console.log(`Deleted face encoding for user ${id}`);
        } catch (err) {
            console.error('Failed to delete face encoding:', err.message);
        }

        // Log activity
        await db.execute(
            'INSERT INTO audit_logs (action, entity_type, entity_id, performed_by, ip_address) VALUES (?, ?, ?, ?, ?)',
            ['DELETE_USER', 'user', id, req.user.id, req.ip]
        );

        return successResponse(res, 'User deleted successfully');

    } catch (error) {
        console.error('Delete user error:', error);
        return errorResponse(res, 'Failed to delete user', 500);
    }
};

// Get QR Generation Logs
const getQRLogs = async (req, res) => {
    try {
        const { date, status, page = 1, limit = 50 } = req.query;
        const offset = (parseInt(page) - 1) * parseInt(limit);

        console.log('Get QR Logs Request:', { date, status, page, limit });

        let query = `
            SELECT 
                qc.id,
                qc.qr_code,
                qc.status,
                qc.generated_at,
                qc.expires_at,
                qc.used_at,
                u.full_name,
                u.mobile_number,
                u.role
            FROM qr_codes qc
            JOIN users u ON qc.user_id = u.id
            WHERE 1=1
        `;

        const params = [];

        if (date) {
            query += ' AND DATE(qc.generated_at) = ?';
            params.push(date);
        }

        if (status && ['active', 'used', 'expired'].includes(status)) {
            query += ' AND qc.status = ?';
            params.push(status);
        }

        query += ' ORDER BY qc.generated_at DESC LIMIT ? OFFSET ?';
        params.push(parseInt(limit), offset);

        const [logs] = await db.execute(query, params);

        console.log(`Found ${logs.length} QR logs`);

        return successResponse(res, 'QR logs retrieved successfully', {
            logs,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit)
            }
        });

    } catch (error) {
        console.error('Get QR logs error:', error);
        return errorResponse(res, 'Failed to fetch QR logs', 500);
    }
};

// Get System Settings
const getSystemSettings = async (req, res) => {
    try {
        const [settings] = await db.execute(
            'SELECT setting_key, setting_value, updated_at FROM system_settings'
        );

        const settingsMap = {};
        settings.forEach(s => {
            settingsMap[s.setting_key] = s.setting_value;
        });

        console.log('System settings retrieved:', settingsMap);

        return successResponse(res, 'System settings retrieved', settingsMap);

    } catch (error) {
        console.error('Get settings error:', error);
        return errorResponse(res, 'Failed to fetch settings', 500);
    }
};

// Update System Settings
const updateSystemSettings = async (req, res) => {
    try {
        const { qr_generation_start_time, qr_generation_end_time, qr_validity_hours, machine_enabled } = req.body;

        console.log('Update Settings Request:', req.body);

        const updates = [];

        if (qr_generation_start_time) {
            // Validate time format (HH:MM:SS)
            if (!/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$/.test(qr_generation_start_time)) {
                return errorResponse(res, 'Invalid start time format. Use HH:MM:SS', 400);
            }
            updates.push({ key: 'qr_generation_start_time', value: qr_generation_start_time });
        }

        if (qr_generation_end_time) {
            // Validate time format
            if (!/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$/.test(qr_generation_end_time)) {
                return errorResponse(res, 'Invalid end time format. Use HH:MM:SS', 400);
            }
            updates.push({ key: 'qr_generation_end_time', value: qr_generation_end_time });
        }

        if (qr_validity_hours) {
            const hours = parseInt(qr_validity_hours);
            if (isNaN(hours) || hours < 1 || hours > 24) {
                return errorResponse(res, 'QR validity hours must be between 1 and 24', 400);
            }
            updates.push({ key: 'qr_validity_hours', value: hours.toString() });
        }

        if (machine_enabled !== undefined) {
            const enabled = machine_enabled === true || machine_enabled === 'true';
            updates.push({ key: 'machine_enabled', value: enabled ? 'true' : 'false' });
        }

        if (updates.length === 0) {
            return errorResponse(res, 'No settings to update', 400);
        }

        // Update each setting
        for (const update of updates) {
            await db.execute(
                'UPDATE system_settings SET setting_value = ? WHERE setting_key = ?',
                [update.value, update.key]
            );
            console.log(`Updated ${update.key} to ${update.value}`);
        }

        // Log activity
        await db.execute(
            'INSERT INTO audit_logs (action, entity_type, entity_id, performed_by, details, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
            [
                'UPDATE_SETTINGS',
                'system',
                0,
                req.user.id,
                JSON.stringify(req.body),
                req.ip
            ]
        );

        return successResponse(res, 'System settings updated successfully');

    } catch (error) {
        console.error('Update settings error:', error);
        return errorResponse(res, 'Failed to update settings', 500);
    }
};

// Get Audit Logs
const getAuditLogs = async (req, res) => {
    try {
        const { page = 1, limit = 50, action, date } = req.query;
        const offset = (parseInt(page) - 1) * parseInt(limit);

        console.log('Get Audit Logs Request:', { page, limit, action, date });

        let query = `
            SELECT 
                al.*,
                a.username as performed_by_username
            FROM audit_logs al
            LEFT JOIN admins a ON al.performed_by = a.id
            WHERE 1=1
        `;

        const params = [];

        if (action) {
            query += ' AND al.action = ?';
            params.push(action);
        }

        if (date) {
            query += ' AND DATE(al.created_at) = ?';
            params.push(date);
        }

        query += ' ORDER BY al.created_at DESC LIMIT ? OFFSET ?';
        params.push(parseInt(limit), offset);

        const [logs] = await db.execute(query, params);

        console.log(`Found ${logs.length} audit logs`);

        return successResponse(res, 'Audit logs retrieved successfully', {
            logs,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit)
            }
        });

    } catch (error) {
        console.error('Get audit logs error:', error);
        return errorResponse(res, 'Failed to fetch audit logs', 500);
    }
};

module.exports = {
    getDashboardStats,
    getAllUsers,
    deleteUser,
    getQRLogs,
    getSystemSettings,
    updateSystemSettings,
    getAuditLogs
};