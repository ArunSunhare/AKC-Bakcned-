
CREATE DATABASE IF NOT EXISTS hospital_food_system;
USE hospital_food_system;

-- Admins/Operators Table
CREATE TABLE admins (
    id INT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(50) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role ENUM('admin', 'operator') DEFAULT 'operator',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Users Table (Staff + Guest)
CREATE TABLE users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    mobile_number VARCHAR(15) UNIQUE NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(100),
    role ENUM('staff', 'guest') NOT NULL,
    department VARCHAR(100),
    guest_type ENUM('attendee', 'other'),
    face_image_path VARCHAR(255) NOT NULL,
    face_encoding TEXT NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    registered_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (registered_by) REFERENCES admins(id),
    INDEX idx_mobile (mobile_number),
    INDEX idx_role (role)
);

-- QR Codes Table
CREATE TABLE qr_codes (
    id INT PRIMARY KEY AUTO_INCREMENT,
    qr_code VARCHAR(255) UNIQUE NOT NULL,
    user_id INT NOT NULL,
    status ENUM('active', 'used', 'expired') DEFAULT 'active',
    generated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NOT NULL,
    used_at TIMESTAMP NULL,
    scanned_by INT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (scanned_by) REFERENCES admins(id),
    INDEX idx_qr_code (qr_code),
    INDEX idx_status (status),
    INDEX idx_user_id (user_id),
    INDEX idx_generated_at (generated_at)
);

-- System Settings Table
CREATE TABLE system_settings (
    id INT PRIMARY KEY AUTO_INCREMENT,
    setting_key VARCHAR(50) UNIQUE NOT NULL,
    setting_value VARCHAR(255) NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Insert Default Settings
INSERT INTO system_settings (setting_key, setting_value) VALUES
('qr_generation_start_time', '13:00:00'),
('qr_generation_end_time', '14:00:00'),
('qr_validity_hours', '2'),
('machine_enabled', 'true');

-- Create Default Admin
INSERT INTO admins (username, password, role) VALUES
('admin', '$2a$10$XqZ9J5K3X.YQ9Z5K3X.YQeO5K3X.YQ9Z5K3X.YQ9Z5K3X.YQ9Z5K3Xe', 'admin');
-- Default password: admin123 (change this immediately)

-- Audit Log Table
CREATE TABLE audit_logs (
    id INT PRIMARY KEY AUTO_INCREMENT,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50) NOT NULL,
    entity_id INT NOT NULL,
    performed_by INT,
    details TEXT,
    ip_address VARCHAR(45),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (performed_by) REFERENCES admins(id),
    INDEX idx_action (action),
    INDEX idx_created_at (created_at)
);