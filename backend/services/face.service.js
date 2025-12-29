const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');
const { faceService: config } = require('../config/env.config');

const PYTHON_SERVICE_URL = config.url;
const ENCODINGS_DIR = path.join(__dirname, '../../python-face-service/encodings');

// ===============================
// 🔧 Get Face Encoding from Image
// ===============================
const getFaceEncoding = async (imagePath) => {
    try {
        // 🔧 CHANGE 1: Always use absolute path
        const absoluteImagePath = path.resolve(imagePath);

        // 🔧 CHANGE 2: Debug logs (VERY IMPORTANT)
        console.log('Face Encoding Image Path:', absoluteImagePath);
        console.log('File exists:', fs.existsSync(absoluteImagePath));

        if (!fs.existsSync(absoluteImagePath)) {
            return {
                success: false,
                message: 'Image file not found on server'
            };
        }

        const formData = new FormData();
        formData.append('image', fs.createReadStream(absoluteImagePath));

        const response = await axios.post(
            `${PYTHON_SERVICE_URL}/encode`,
            formData,
            {
                headers: formData.getHeaders(),
                timeout: 15000   // 🔧 CHANGE 3: slightly higher timeout
            }
        );

        return response.data;

    } catch (error) {
        // 🔧 CHANGE 4: Show REAL Python error
        if (error.response) {
            console.error('Python /encode error:', error.response.data);
            return error.response.data;
        } else {
            console.error('Axios error:', error.message);
            return {
                success: false,
                message: error.message
            };
        }
    }
};

// ===============================
// 🔧 Recognize Face from Image
// ===============================
const recognizeFace = async (imagePath) => {
    try {
        // 🔧 CHANGE 1: Absolute path
        const absoluteImagePath = path.resolve(imagePath);

        // 🔧 CHANGE 2: Debug logs
        console.log('Face Recognition Image Path:', absoluteImagePath);
        console.log('File exists:', fs.existsSync(absoluteImagePath));

        if (!fs.existsSync(absoluteImagePath)) {
            return {
                success: false,
                message: 'Image file not found on server'
            };
        }

        const formData = new FormData();
        formData.append('image', fs.createReadStream(absoluteImagePath));

        const response = await axios.post(
            `${PYTHON_SERVICE_URL}/recognize`,
            formData,
            {
                headers: formData.getHeaders(),
                timeout: 15000
            }
        );

        return response.data;

    } catch (error) {
        // 🔧 CHANGE 3: Show REAL Python error
        if (error.response) {
            console.error('Python /recognize error:', error.response.data);
            return error.response.data;
        } else {
            console.error('Axios error:', error.message);
            return {
                success: false,
                message: error.message
            };
        }
    }
};

// ===============================
// Save Face Encoding to File
// ===============================
const saveEncoding = async (userId, encoding) => {
    try {
        if (!fs.existsSync(ENCODINGS_DIR)) {
            fs.mkdirSync(ENCODINGS_DIR, { recursive: true });
        }

        const encodingPath = path.join(ENCODINGS_DIR, `user_${userId}.json`);

        const data = {
            user_id: userId,
            encoding: encoding,
            created_at: new Date().toISOString()
        };

        fs.writeFileSync(encodingPath, JSON.stringify(data, null, 2));

        return true;

    } catch (error) {
        console.error('Save encoding error:', error);
        return false;
    }
};

// ===============================
// Delete Face Encoding File
// ===============================
const deleteEncoding = async (userId) => {
    try {
        const encodingPath = path.join(ENCODINGS_DIR, `user_${userId}.json`);

        if (fs.existsSync(encodingPath)) {
            fs.unlinkSync(encodingPath);
        }

        return true;

    } catch (error) {
        console.error('Delete encoding error:', error);
        return false;
    }
};

// ===============================
// Get All Encodings
// ===============================
const getAllEncodings = () => {
    try {
        if (!fs.existsSync(ENCODINGS_DIR)) {
            return [];
        }

        const files = fs.readdirSync(ENCODINGS_DIR);
        const encodings = [];

        files.forEach(file => {
            if (file.endsWith('.json')) {
                const filePath = path.join(ENCODINGS_DIR, file);
                const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
                encodings.push(data);
            }
        });

        return encodings;

    } catch (error) {
        console.error('Get all encodings error:', error);
        return [];
    }
};

module.exports = {
    getFaceEncoding,
    recognizeFace,
    saveEncoding,
    deleteEncoding,
    getAllEncodings
};



// const axios = require('axios');
// const FormData = require('form-data');
// const fs = require('fs');
// const path = require('path');
// const { faceService: config } = require('../config/env.config');

// const PYTHON_SERVICE_URL = config.url;
// const ENCODINGS_DIR = path.join(__dirname, '../../python-face-service/encodings');

// // Check if Python service is running
// const isPythonServiceAvailable = async () => {
//     try {
//         const response = await axios.get(`${PYTHON_SERVICE_URL}/health`, { timeout: 2000 });
//         return response.status === 200;
//     } catch (error) {
//         return false;
//     }
// };

// // Generate dummy face encoding for testing (when Python service not available)
// const generateDummyEncoding = () => {
//     // Generate random 128-dimensional face encoding
//     const encoding = [];
//     for (let i = 0; i < 128; i++) {
//         encoding.push(Math.random() * 2 - 1); // Random values between -1 and 1
//     }
//     return encoding;
// };

// // Get Face Encoding from Image
// const getFaceEncoding = async (imagePath) => {
//     try {
//         // Check if Python service is available
//         const isPythonAvailable = await isPythonServiceAvailable();
        
//         if (!isPythonAvailable) {
//             console.log('⚠️  Python Face Recognition service not available. Using dummy encoding for testing.');
            
//             // Return dummy encoding for testing
//             return {
//                 success: true,
//                 message: 'Face encoded successfully (dummy mode)',
//                 encoding: generateDummyEncoding(),
//                 face_location: [0, 0, 100, 100],
//                 mode: 'dummy'
//             };
//         }

//         // Python service available - use real face recognition
//         const formData = new FormData();
//         formData.append('image', fs.createReadStream(imagePath));

//         const response = await axios.post(`${PYTHON_SERVICE_URL}/encode`, formData, {
//             headers: formData.getHeaders(),
//             timeout: 10000
//         });

//         return {
//             ...response.data,
//             mode: 'real'
//         };

//     } catch (error) {
//         console.error('Face encoding error:', error.message);
        
//         // Fallback to dummy encoding if Python service fails
//         console.log('⚠️  Python service error. Using dummy encoding as fallback.');
//         return {
//             success: true,
//             message: 'Face encoded successfully (fallback mode)',
//             encoding: generateDummyEncoding(),
//             face_location: [0, 0, 100, 100],
//             mode: 'fallback'
//         };
//     }
// };

// // Recognize Face from Image
// const recognizeFace = async (imagePath) => {
//     try {
//         // Check if Python service is available
//         const isPythonAvailable = await isPythonServiceAvailable();
        
//         if (!isPythonAvailable) {
//             console.log('⚠️  Python Face Recognition service not available.');
//             return {
//                 success: false,
//                 message: 'Face recognition service is currently unavailable. Please start Python service.'
//             };
//         }

//         const formData = new FormData();
//         formData.append('image', fs.createReadStream(imagePath));

//         const response = await axios.post(`${PYTHON_SERVICE_URL}/recognize`, formData, {
//             headers: formData.getHeaders(),
//             timeout: 10000
//         });

//         return response.data;

//     } catch (error) {
//         console.error('Face recognition error:', error.message);
//         return {
//             success: false,
//             message: 'Face not recognized. Please ensure Python service is running.'
//         };
//     }
// };

// // Save Face Encoding to File
// const saveEncoding = async (userId, encoding) => {
//     try {
//         // Create encodings directory if it doesn't exist
//         if (!fs.existsSync(ENCODINGS_DIR)) {
//             fs.mkdirSync(ENCODINGS_DIR, { recursive: true });
//         }

//         const encodingPath = path.join(ENCODINGS_DIR, `user_${userId}.json`);
        
//         const data = {
//             user_id: userId,
//             encoding: encoding,
//             created_at: new Date().toISOString()
//         };

//         fs.writeFileSync(encodingPath, JSON.stringify(data));
        
//         console.log(`✅ Face encoding saved for user ${userId}`);
//         return true;

//     } catch (error) {
//         console.error('Save encoding error:', error);
//         return false;
//     }
// };

// // Delete Face Encoding File
// const deleteEncoding = async (userId) => {
//     try {
//         const encodingPath = path.join(ENCODINGS_DIR, `user_${userId}.json`);
        
//         if (fs.existsSync(encodingPath)) {
//             fs.unlinkSync(encodingPath);
//             console.log(`✅ Face encoding deleted for user ${userId}`);
//         }

//         return true;

//     } catch (error) {
//         console.error('Delete encoding error:', error);
//         return false;
//     }
// };

// // Get All Encodings (for Python service)
// const getAllEncodings = () => {
//     try {
//         if (!fs.existsSync(ENCODINGS_DIR)) {
//             return [];
//         }

//         const files = fs.readdirSync(ENCODINGS_DIR);
//         const encodings = [];

//         files.forEach(file => {
//             if (file.endsWith('.json')) {
//                 const filePath = path.join(ENCODINGS_DIR, file);
//                 const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
//                 encodings.push(data);
//             }
//         });

//         return encodings;

//     } catch (error) {
//         console.error('Get all encodings error:', error);
//         return [];
//     }
// };

// module.exports = {
//     getFaceEncoding,
//     recognizeFace,
//     saveEncoding,
//     deleteEncoding,
//     getAllEncodings
// };