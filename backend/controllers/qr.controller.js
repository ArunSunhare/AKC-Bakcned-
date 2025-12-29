const db = require('../config/db');
const { successResponse, errorResponse } = require('../utils/response.util');
const { isWithinTimeWindow, addHoursToNow, getCurrentTime } = require('../utils/time.util');
const qrService = require('../services/qr.service');
const faceService = require('../services/face.service');

// Generate QR Code (Called by Face Recognition Machine)
const generateQR = async (req, res) => {
    try {
        // Check if image uploaded (face capture)
        if (!req.file) {
            return errorResponse(res, 'Face image is required', 400);
        }

        // Step 1: Get system settings
        const [settings] = await db.execute(
            'SELECT setting_key, setting_value FROM system_settings WHERE setting_key IN (?, ?, ?, ?)',
            ['qr_generation_start_time', 'qr_generation_end_time', 'qr_validity_hours', 'machine_enabled']
        );

        const settingsMap = {};
        settings.forEach(s => {
            settingsMap[s.setting_key] = s.setting_value;
        });

        // Step 2: Check if machine is enabled
        if (settingsMap.machine_enabled !== 'true') {
            return errorResponse(res, 'QR generation machine is currently disabled', 403);
        }

        // Step 3: Check time window
        const startTime = settingsMap.qr_generation_start_time;
        const endTime = settingsMap.qr_generation_end_time;

        if (!isWithinTimeWindow(startTime, endTime)) {
            return errorResponse(res, `QR generation is only allowed between ${startTime} and ${endTime}`, 403);
        }

        // Step 4: Recognize face
        const faceRecognitionResult = await faceService.recognizeFace(req.file.path);

        if (!faceRecognitionResult.success) {
            return errorResponse(res, faceRecognitionResult.message || 'Face not recognized', 404);
        }

        const userId = faceRecognitionResult.user_id;

        // Step 5: Check if user is active
        const [users] = await db.execute(
            'SELECT id, mobile_number, full_name, role, is_active FROM users WHERE id = ?',
            [userId]
        );

        if (users.length === 0) {
            return errorResponse(res, 'User not found', 404);
        }

        const user = users[0];

        if (!user.is_active) {
            return errorResponse(res, 'User account is deactivated', 403);
        }

        // Step 6: Check if user already has an active QR for today
        const today = getCurrentTime().format('YYYY-MM-DD');
        const [existingQRs] = await db.execute(
            `SELECT id, qr_code, status, expires_at 
             FROM qr_codes 
             WHERE user_id = ? 
             AND DATE(generated_at) = ? 
             AND status = 'active' 
             AND expires_at > NOW()`,
            [userId, today]
        );

        if (existingQRs.length > 0) {
            return errorResponse(res, 'You have already generated a QR code today. Please use the existing one.', 409, {
                existing_qr: existingQRs[0].qr_code,
                expires_at: existingQRs[0].expires_at
            });
        }

        // Step 7: Generate QR Code
        const qrCode = qrService.generateUniqueQRCode(userId);
        const validityHours = parseInt(settingsMap.qr_validity_hours) || 2;
        const expiresAt = addHoursToNow(validityHours);

        // Step 8: Save QR to database
        const [qrResult] = await db.execute(
            'INSERT INTO qr_codes (qr_code, user_id, expires_at) VALUES (?, ?, ?)',
            [qrCode, userId, expiresAt]
        );

        // Step 9: Generate QR image
        const qrImage = await qrService.generateQRImage(qrCode);

        // Step 10: Log activity
        await db.execute(
            'INSERT INTO audit_logs (action, entity_type, entity_id, details, ip_address) VALUES (?, ?, ?, ?, ?)',
            [
                'GENERATE_QR',
                'qr_code',
                qrResult.insertId,
                JSON.stringify({ user_id: userId, mobile: user.mobile_number }),
                req.ip
            ]
        );

        return successResponse(res, 'QR code generated successfully', {
            qr_code: qrCode,
            qr_image: qrImage, // Base64 image
            user: {
                name: user.full_name,
                mobile: user.mobile_number,
                role: user.role
            },
            generated_at: getCurrentTime().format('YYYY-MM-DD HH:mm:ss'),
            expires_at: expiresAt,
            validity_hours: validityHours
        }, 201);

    } catch (error) {
        console.error('QR generation error:', error);
        return errorResponse(res, 'Failed to generate QR code', 500);
    }
};

// Check QR Status
const checkQRStatus = async (req, res) => {
    try {
        const { qrCode } = req.params;

        const [qrCodes] = await db.execute(
            `SELECT qc.*, u.full_name, u.mobile_number, u.role 
             FROM qr_codes qc
             JOIN users u ON qc.user_id = u.id
             WHERE qc.qr_code = ?`,
            [qrCode]
        );

        if (qrCodes.length === 0) {
            return errorResponse(res, 'QR code not found', 404);
        }

        const qr = qrCodes[0];

        // Check if expired
        const now = new Date();
        if (new Date(qr.expires_at) < now && qr.status === 'active') {
            // Update status to expired
            await db.execute(
                'UPDATE qr_codes SET status = ? WHERE id = ?',
                ['expired', qr.id]
            );
            qr.status = 'expired';
        }

        return successResponse(res, 'QR status retrieved', {
            qr_code: qr.qr_code,
            status: qr.status,
            user: {
                name: qr.full_name,
                mobile: qr.mobile_number,
                role: qr.role
            },
            generated_at: qr.generated_at,
            expires_at: qr.expires_at,
            used_at: qr.used_at
        });

    } catch (error) {
        console.error('Check QR status error:', error);
        return errorResponse(res, 'Failed to check QR status', 500);
    }
};

module.exports = {
    generateQR,
    checkQRStatus
};