const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const qrController = require('../controllers/qr.controller');
const { qrValidation, validate } = require('../middleware/validator.middleware');

// Configure Multer for face capture (temp upload)
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/faces/temp/');
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'temp-face-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({
    storage: storage,
    limits: {
        fileSize: 5 * 1024 * 1024 // 5MB
    }
});

// QR Generation (Face Recognition Machine)
router.post('/generate', upload.single('face_image'), qrController.generateQR);

// Check QR Status
router.get('/status/:qrCode', qrValidation, validate, qrController.checkQRStatus);

module.exports = router;