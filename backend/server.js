// const express = require('express');
// const cors = require('cors');
// const helmet = require('helmet');
// const rateLimit = require('express-rate-limit');
// const path = require('path');
// const fs = require('fs');
// require('dotenv').config();

// const { server, cors: corsConfig, rateLimit: rateLimitConfig } = require('./config/env.config');
// const db = require('./config/db');

// // Import routes
// const authRoutes = require('./routes/auth.routes');
// const registrationRoutes = require('./routes/registration.routes');
// const qrRoutes = require('./routes/qr.routes');
// const validationRoutes = require('./routes/validation.routes');
// const adminRoutes = require('./routes/admin.routes');

// // Initialize Express app
// const app = express();

// // ✅ CORS ko sabse pehle lagao (IMPORTANT!)
// app.use(cors({
//     origin: '*',  // Development ke liye - production me corsConfig.origins use karo
//     credentials: true
// }));

// // ✅ Security middleware (relaxed for development)
// app.use(helmet({
//     contentSecurityPolicy: false,
//     crossOriginEmbedderPolicy: false
// }));




// // Rate limiting
// const limiter = rateLimit({
//     windowMs: rateLimitConfig.windowMs,
//     max: rateLimitConfig.max,
//     message: 'Too many requests from this IP, please try again later.'
// });
// app.use(limiter);

// // Body parser middleware
// app.use(express.json());
// app.use(express.urlencoded({ extended: true }));

// // Create upload directories if they don't exist
// const uploadDirs = [
//     'uploads',
//     'uploads/faces',
//     'uploads/faces/temp'
// ];

// uploadDirs.forEach(dir => {
//     if (!fs.existsSync(dir)) {
//         fs.mkdirSync(dir, { recursive: true });
//     }
// });

// // Serve static files
// app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// // ✅ Health check route (BEFORE API routes)
// app.get('/health', (req, res) => {
//     res.json({
//         success: true,
//         message: 'Server is running',
//         timestamp: new Date().toISOString(),
//         uptime: process.uptime()
//     });
// });

// // ✅ Root route
// app.get('/', (req, res) => {
//     res.json({
//         success: true,
//         message: 'Hospital Food Distribution API',
//         version: '1.0.0',
//         endpoints: {
//             health: '/health',
//             auth: '/api/auth',
//             registration: '/api/registration',
//             qr: '/api/qr',
//             validation: '/api/validation',
//             admin: '/api/admin'
//         }
//     });
// });

// // API routes
// app.use('/api/auth', authRoutes);
// app.use('/api/registration', registrationRoutes);
// app.use('/api/qr', qrRoutes);
// app.use('/api/validation', validationRoutes);
// app.use('/api/admin', adminRoutes);

// // 404 handler
// app.use((req, res) => {
//     res.status(404).json({
//         success: false,
//         message: 'Route not found',
//         path: req.path,
//         timestamp: new Date().toISOString()
//     });
// });


// // ✅ Request Logger Middleware
// app.use((req, res, next) => {
//     const start = Date.now();

//     res.on('finish', () => {
//         const duration = Date.now() - start;

//         console.log(
//             `[${new Date().toISOString()}] ` +
//             `${req.method} ${req.originalUrl} ` +
//             `${res.statusCode} ` +
//             `${duration}ms`
//         );
//     });

//     next();
// });


// // Global error handler
// app.use((err, req, res, next) => {
//     console.error('Global error:', err);

//     res.status(err.status || 500).json({
//         success: false,
//         message: err.message || 'Internal server error',
//         error: server.env === 'development' ? err.stack : undefined
//     });
// });


// // Test database connection
// db.query('SELECT 1')
//     .then(() => {
//         console.log('✅ Database connected successfully');
        
//         // Start server
//         app.listen(server.port, () => {
//             console.log(`🚀 Server running on port ${server.port}`);
//             console.log(`🌍 Environment: ${server.env}`);
//             console.log(`📊 API Base URL: http://localhost:${server.port}/api`);
//             console.log(`💚 Health Check: http://localhost:${server.port}/health`);
//         });
//     })
//     .catch(err => {
//         console.error('❌ Database connection failed:', err.message);
//         process.exit(1);
//     });

// // Handle unhandled promise rejections
// process.on('unhandledRejection', (err) => {
//     console.error('❌ Unhandled Promise Rejection:', err);
// });

// module.exports = app;






const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const { server, cors: corsConfig, rateLimit: rateLimitConfig } = require('./config/env.config');
const db = require('./config/db');

// Import routes
const authRoutes = require('./routes/auth.routes');
const registrationRoutes = require('./routes/registration.routes');
const qrRoutes = require('./routes/qr.routes');
const validationRoutes = require('./routes/validation.routes');
const adminRoutes = require('./routes/admin.routes');

// Initialize Express app
const app = express();

// ✅ CORS ko sabse pehle lagao (IMPORTANT!)
app.use(cors({
    origin: '*', // Development ke liye
    credentials: true
}));

// ✅ Security middleware (relaxed for development)
app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false
}));

// Rate limiting
const limiter = rateLimit({
    windowMs: rateLimitConfig.windowMs,
    max: rateLimitConfig.max,
    message: 'Too many requests from this IP, please try again later.'
});
app.use(limiter);

// Body parser middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ✅ REQUEST LOGGER MIDDLEWARE (✅ FIXED POSITION)
app.use((req, res, next) => {
    const start = Date.now();

    res.on('finish', () => {
        const duration = Date.now() - start;
        console.log(
            `[${new Date().toISOString()}] ` +
            `${req.method} ${req.originalUrl} ` +
            `${res.statusCode} ` +
            `${duration}ms`
        );
    });

    next();
});

// Create upload directories if they don't exist
const uploadDirs = [
    'uploads',
    'uploads/faces',
    'uploads/faces/temp'
];

uploadDirs.forEach(dir => {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
});

// Serve static files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ✅ Health check route
app.get('/health', (req, res) => {
    res.json({
        success: true,
        message: 'Server is running',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
});

// ✅ Root route
app.get('/', (req, res) => {
    res.json({
        success: true,
        message: 'Hospital Food Distribution API',
        version: '1.0.0',
        endpoints: {
            health: '/health',
            auth: '/api/auth',
            registration: '/api/registration',
            qr: '/api/qr',
            validation: '/api/validation',
            admin: '/api/admin'
        }
    });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/registration', registrationRoutes);
app.use('/api/qr', qrRoutes);
app.use('/api/validation', validationRoutes);
app.use('/api/admin', adminRoutes);

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: 'Route not found',
        path: req.path,
        timestamp: new Date().toISOString()
    });
});

// Global error handler
app.use((err, req, res, next) => {
    console.error('Global error:', err);

    res.status(err.status || 500).json({
        success: false,
        message: err.message || 'Internal server error',
        error: server.env === 'development' ? err.stack : undefined
    });
});

// Test database connection
db.query('SELECT 1')
    .then(() => {
        console.log('✅ Database connected successfully');

        app.listen(server.port, () => {
            console.log(`🚀 Server running on port ${server.port}`);
            console.log(`🌍 Environment: ${server.env}`);
            console.log(`📊 API Base URL: http://localhost:${server.port}/api`);
            console.log(`💚 Health Check: http://localhost:${server.port}/health`);
        });
    })
    .catch(err => {
        console.error('❌ Database connection failed:', err.message);
        process.exit(1);
    });

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
    console.error('❌ Unhandled Promise Rejection:', err);
});

module.exports = app;
