const jwt = require('jsonwebtoken');
const { jwt: jwtConfig } = require('../config/env.config');
const { errorResponse } = require('../utils/response.util');

const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return errorResponse(res, 'Access token required', 401);
    }

    jwt.verify(token, jwtConfig.secret, (err, user) => {
        if (err) {
            return errorResponse(res, 'Invalid or expired token', 403);
        }
        req.user = user;
        next();
    });
};

const authorizeRole = (...roles) => {
    return (req, res, next) => {
        if (!roles.includes(req.user.role)) {
            return errorResponse(res, 'Access denied', 403);
        }
        next();
    };
};

module.exports = { authenticateToken, authorizeRole };