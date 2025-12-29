const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const registrationController = require('../controllers/registration.controller');
const { authenticateToken } = require('../middleware/auth.middleware');
const { registrationValidation, validate } = require('../middleware/validator.middleware');

// Configure Multer for file upload
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/faces/');
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'face-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const fileFilter = (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png'];
    if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Only JPEG, JPG and PNG images are allowed'), false);
    }
};

const upload = multer({
    storage: storage,
    limits: {
        fileSize: 5 * 1024 * 1024 // 5MB
    },
    fileFilter: fileFilter
});

// Protected routes
router.post(
    '/register',
    authenticateToken,
    upload.single('face_image'),
    registrationValidation,
    validate,
    registrationController.registerUser
);

router.get('/user/:mobile', authenticateToken, registrationController.getUserByMobile);
router.put('/user/:id/status', authenticateToken, registrationController.updateUserStatus);

module.exports = router;