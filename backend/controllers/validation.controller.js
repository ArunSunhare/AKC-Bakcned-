const db = require('../config/db');
const { successResponse, errorResponse } = require('../utils/response.util');
const { getCurrentTime } = require('../utils/time.util');

// Validate and Mark QR as Used (Food Counter)
const scanAndValidateQR = async (req, res) => {
    try {
        const { qr_code } = req.body;

        if (!qr_code) {
            return errorResponse(res, 'QR code is required', 400);
        }

        // Get QR details
        const [qrCodes] = await db.execute(
            `SELECT qc.*, u.full_name, u.mobile_number, u.role 
             FROM qr_codes qc
             JOIN users u ON qc.user_id = u.id
             WHERE qc.qr_code = ?`,
            [qr_code]
        );

        if (qrCodes.length === 0) {
            return errorResponse(res, 'Invalid QR code', 404);
        }

        const qr = qrCodes[0];

        // Check if already used
        if (qr.status === 'used') {
            return errorResponse(res, 'QR code has already been used', 400, {
                used_at: qr.used_at
            });
        }

        // Check if expired
        const now = new Date();
        if (new Date(qr.expires_at) < now) {
            // Update status to expired
            await db.execute(
                'UPDATE qr_codes SET status = ? WHERE id = ?',
                ['expired', qr.id]
            );

            return errorResponse(res, 'QR code has expired', 400, {
                expired_at: qr.expires_at
            });
        }

        // Check if status is already expired
        if (qr.status === 'expired') {
            return errorResponse(res, 'QR code has expired', 400, {
                expired_at: qr.expires_at
            });
        }

        // Mark QR as used
        await db.execute(
            'UPDATE qr_codes SET status = ?, used_at = ?, scanned_by = ? WHERE id = ?',
            ['used', getCurrentTime().toDate(), req.user.id, qr.id]
        );

        // Log activity
        await db.execute(
            'INSERT INTO audit_logs (action, entity_type, entity_id, performed_by, details, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
            [
                'VALIDATE_QR',
                'qr_code',
                qr.id,
                req.user.id,
                JSON.stringify({ 
                    user_id: qr.user_id, 
                    mobile: qr.mobile_number,
                    status: 'used'
                }),
                req.ip
            ]
        );

        return successResponse(res, 'QR code validated successfully. Food can be served.', {
            qr_code: qr.qr_code,
            user: {
                name: qr.full_name,
                mobile: qr.mobile_number,
                role: qr.role
            },
            validated_at: getCurrentTime().format('YYYY-MM-DD HH:mm:ss')
        });

    } catch (error) {
        console.error('QR validation error:', error);
        return errorResponse(res, 'Failed to validate QR code', 500);
    }
};

// Get Validation History
const getValidationHistory = async (req, res) => {
    try {
        const { date, limit = 50 } = req.query;

        let query = `
            SELECT 
                qc.qr_code,
                qc.status,
                qc.generated_at,
                qc.used_at,
                u.full_name,
                u.mobile_number,
                u.role,
                a.username as scanned_by
            FROM qr_codes qc
            JOIN users u ON qc.user_id = u.id
            LEFT JOIN admins a ON qc.scanned_by = a.id
            WHERE qc.status = 'used'
        `;

        const params = [];

        if (date) {
            query += ' AND DATE(qc.used_at) = ?';
            params.push(date);
        }

        query += ' ORDER BY qc.used_at DESC LIMIT ?';
        params.push(parseInt(limit));

        const [history] = await db.execute(query, params);

        return successResponse(res, 'Validation history retrieved', {
            total: history.length,
            records: history
        });

    } catch (error) {
        console.error('Get validation history error:', error);
        return errorResponse(res, 'Failed to fetch validation history', 500);
    }
};

module.exports = {
    scanAndValidateQR,
    getValidationHistory
};