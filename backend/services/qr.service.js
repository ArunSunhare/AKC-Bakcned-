const QRCode = require('qrcode');
const crypto = require('crypto');

// Generate Unique QR Code String
const generateUniqueQRCode = (userId) => {
    const timestamp = Date.now();
    const random = crypto.randomBytes(8).toString('hex');
    return `HFS-${userId}-${timestamp}-${random}`;
};

// Generate QR Code Image (Base64)
const generateQRImage = async (qrCodeString) => {
    try {
        const qrImage = await QRCode.toDataURL(qrCodeString, {
            errorCorrectionLevel: 'H',
            type: 'image/png',
            quality: 0.95,
            margin: 1,
            width: 300,
            color: {
                dark: '#000000',
                light: '#FFFFFF'
            }
        });

        return qrImage;

    } catch (error) {
        console.error('QR image generation error:', error);
        throw new Error('Failed to generate QR image');
    }
};

// Generate QR Code as Buffer (for printing)
const generateQRBuffer = async (qrCodeString) => {
    try {
        const buffer = await QRCode.toBuffer(qrCodeString, {
            errorCorrectionLevel: 'H',
            type: 'png',
            quality: 0.95,
            margin: 1,
            width: 300
        });

        return buffer;

    } catch (error) {
        console.error('QR buffer generation error:', error);
        throw new Error('Failed to generate QR buffer');
    }
};

module.exports = {
    generateUniqueQRCode,
    generateQRImage,
    generateQRBuffer
};