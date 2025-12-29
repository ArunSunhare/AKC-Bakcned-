
require('dotenv').config();

module.exports = {
    server: {
        port: process.env.PORT || 5000,
        env: process.env.NODE_ENV || 'development'
    },
    db: {
        host: process.env.DB_HOST,
        port: process.env.DB_PORT,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME
    },
    jwt: {
        secret: process.env.JWT_SECRET,
        expiresIn: process.env.JWT_EXPIRES_IN || '8h'
    },
    faceService: {
        url: process.env.FACE_SERVICE_URL || 'http://localhost:5001'
    },
    qr: {
        startTime: process.env.QR_GENERATION_START_TIME || '19:30:00',
        endTime: process.env.QR_GENERATION_END_TIME || '20:00:00',
        validityHours: parseInt(process.env.QR_VALIDITY_HOURS) || 2
    },
    upload: {
        dir: process.env.UPLOAD_DIR || './uploads/faces',
        maxSize: parseInt(process.env.MAX_FILE_SIZE) || 5242880
    },
    cors: {
        origins: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000']
    },
    rateLimit: {
        windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 900000,
        max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100
    }
};