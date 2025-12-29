from flask import Flask, request, jsonify
from flask_cors import CORS
import face_recognition
import numpy as np
import os
import json
from pathlib import Path
from dotenv import load_dotenv
import logging

# Load environment variables
load_dotenv()

# Initialize Flask app
app = Flask(__name__)
CORS(app)

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Configuration
ENCODINGS_DIR = os.getenv('ENCODINGS_DIR', './encodings')
UPLOAD_TEMP_DIR = os.getenv('UPLOAD_TEMP_DIR', './temp_uploads')
TOLERANCE = 0.6  # Face matching tolerance (lower = stricter)

# Create directories if they don't exist
Path(ENCODINGS_DIR).mkdir(parents=True, exist_ok=True)
Path(UPLOAD_TEMP_DIR).mkdir(parents=True, exist_ok=True)


def load_all_encodings():
    """Load all face encodings from the encodings directory."""
    encodings_data = []
    
    if not os.path.exists(ENCODINGS_DIR):
        logger.warning(f"Encodings directory not found: {ENCODINGS_DIR}")
        return encodings_data
    
    for filename in os.listdir(ENCODINGS_DIR):
        if filename.endswith('.json'):
            try:
                filepath = os.path.join(ENCODINGS_DIR, filename)
                with open(filepath, 'r') as f:
                    data = json.load(f)
                    encodings_data.append({
                        'user_id': data['user_id'],
                        'encoding': np.array(data['encoding'])
                    })
            except Exception as e:
                logger.error(f"Error loading encoding {filename}: {str(e)}")
    
    logger.info(f"Loaded {len(encodings_data)} face encodings")
    return encodings_data


@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint."""
    return jsonify({
        'success': True,
        'message': 'Face Recognition Service is running',
        'total_encodings': len(os.listdir(ENCODINGS_DIR)) if os.path.exists(ENCODINGS_DIR) else 0
    })


@app.route('/encode', methods=['POST'])
def encode_face():
    """
    Extract face encoding from uploaded image.
    Returns face encoding array for storage.
    """
    try:
        # Check if image file is present
        if 'image' not in request.files:
            return jsonify({
                'success': False,
                'message': 'No image file provided'
            }), 400
        
        file = request.files['image']
        
        if file.filename == '':
            return jsonify({
                'success': False,
                'message': 'No file selected'
            }), 400
        
        # Read image file
        image = face_recognition.load_image_file(file)
        
        # Find face locations
        face_locations = face_recognition.face_locations(image)
        
        if len(face_locations) == 0:
            return jsonify({
                'success': False,
                'message': 'No face detected in the image. Please ensure your face is clearly visible.'
            }), 400
        
        if len(face_locations) > 1:
            return jsonify({
                'success': False,
                'message': 'Multiple faces detected. Please ensure only one face is in the image.'
            }), 400
        
        # Get face encoding
        face_encodings = face_recognition.face_encodings(image, face_locations)
        
        if len(face_encodings) == 0:
            return jsonify({
                'success': False,
                'message': 'Failed to encode face. Please try again with a clearer image.'
            }), 400
        
        encoding = face_encodings[0]
        
        return jsonify({
            'success': True,
            'message': 'Face encoded successfully',
            'encoding': encoding.tolist(),
            'face_location': face_locations[0]
        })
    
    except Exception as e:
        logger.error(f"Encoding error: {str(e)}")
        return jsonify({
            'success': False,
            'message': f'Error processing image: {str(e)}'
        }), 500


@app.route('/recognize', methods=['POST'])
def recognize_face():
    """
    Recognize face from uploaded image by comparing with stored encodings.
    Returns matched user_id if found.
    """
    try:
        # Check if image file is present
        if 'image' not in request.files:
            return jsonify({
                'success': False,
                'message': 'No image file provided'
            }), 400
        
        file = request.files['image']
        
        if file.filename == '':
            return jsonify({
                'success': False,
                'message': 'No file selected'
            }), 400
        
        # Read image file
        image = face_recognition.load_image_file(file)
        
        # Find face locations
        face_locations = face_recognition.face_locations(image)
        
        if len(face_locations) == 0:
            return jsonify({
                'success': False,
                'message': 'No face detected in the image'
            }), 400
        
        # Get face encoding
        face_encodings = face_recognition.face_encodings(image, face_locations)
        
        if len(face_encodings) == 0:
            return jsonify({
                'success': False,
                'message': 'Failed to encode face from image'
            }), 400
        
        unknown_encoding = face_encodings[0]
        
        # Load all stored encodings
        known_encodings_data = load_all_encodings()
        
        if len(known_encodings_data) == 0:
            return jsonify({
                'success': False,
                'message': 'No registered users found in the database'
            }), 404
        
        # Extract known encodings and user IDs
        known_encodings = [data['encoding'] for data in known_encodings_data]
        known_user_ids = [data['user_id'] for data in known_encodings_data]
        
        # Compare faces
        matches = face_recognition.compare_faces(known_encodings, unknown_encoding, tolerance=TOLERANCE)
        face_distances = face_recognition.face_distance(known_encodings, unknown_encoding)
        
        # Find best match
        if True in matches:
            best_match_index = np.argmin(face_distances)
            
            if matches[best_match_index]:
                matched_user_id = known_user_ids[best_match_index]
                confidence = 1 - face_distances[best_match_index]
                
                logger.info(f"Face recognized: User ID {matched_user_id}, Confidence: {confidence:.2f}")
                
                return jsonify({
                    'success': True,
                    'message': 'Face recognized successfully',
                    'user_id': int(matched_user_id),
                    'confidence': float(confidence),
                    'distance': float(face_distances[best_match_index])
                })
        
        return jsonify({
            'success': False,
            'message': 'Face not recognized. User not found in database.'
        }), 404
    
    except Exception as e:
        logger.error(f"Recognition error: {str(e)}")
        return jsonify({
            'success': False,
            'message': f'Error during face recognition: {str(e)}'
        }), 500


@app.route('/reload-encodings', methods=['POST'])
def reload_encodings():
    """
    Manually reload all encodings (useful after adding new users).
    """
    try:
        encodings_data = load_all_encodings()
        return jsonify({
            'success': True,
            'message': 'Encodings reloaded successfully',
            'total_encodings': len(encodings_data)
        })
    except Exception as e:
        logger.error(f"Reload error: {str(e)}")
        return jsonify({
            'success': False,
            'message': f'Error reloading encodings: {str(e)}'
        }), 500


if __name__ == '__main__':
    port = int(os.getenv('FLASK_PORT', 5001))
    debug = os.getenv('FLASK_DEBUG', 'False').lower() == 'true'
    
    logger.info(f"Starting Face Recognition Service on port {port}")
    logger.info(f"Encodings directory: {ENCODINGS_DIR}")
    logger.info(f"Debug mode: {debug}")
    
    app.run(host='0.0.0.0', port=port, debug=debug)