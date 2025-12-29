
const { body, param, validationResult } = require('express-validator');
const { errorResponse } = require('../utils/response.util');

const validate = (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return errorResponse(res, 'Validation failed', 400, errors.array());
    }
    next();
};

const registrationValidation = [
    body('mobile_number')
        .matches(/^[6-9]\d{9}$/)
        .withMessage('Invalid Indian mobile number'),
    body('full_name')
        .trim()
        .isLength({ min: 3, max: 100 })
        .withMessage('Name must be 3-100 characters'),
    body('role')
        .isIn(['staff', 'guest'])
        .withMessage('Role must be staff or guest'),
    body('email')
        .optional()
        .isEmail()
        .withMessage('Invalid email format'),
    body('department')
        .if(body('role').equals('staff'))
        .notEmpty()
        .withMessage('Department required for staff'),
    body('guest_type')
        .if(body('role').equals('guest'))
        .isIn(['attendee', 'other'])
        .withMessage('Guest type must be attendee or other')
];

const qrValidation = [
    param('qrCode')
        .notEmpty()
        .withMessage('QR code required')
];

module.exports = {
    validate,
    registrationValidation,
    qrValidation
};