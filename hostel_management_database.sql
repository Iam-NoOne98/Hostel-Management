-- HOSTEL MANAGEMENT SYSTEM - CORRECTED DATABASE SCHEMA
-- MySQL 8.0.16+
-- 18 tables | 7 modules
-- Run on a fresh MySQL server/database. Existing tables are not dropped.

CREATE DATABASE IF NOT EXISTS hostel_management
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;

USE hostel_management;

-- MODULE 1: USER MANAGEMENT
CREATE TABLE `ROLE` (
  role_id INT AUTO_INCREMENT,
  role_name VARCHAR(30) NOT NULL,
  PRIMARY KEY (role_id),
  CONSTRAINT uq_role_name UNIQUE (role_name)
) ENGINE=InnoDB;

CREATE TABLE `USER` (
  user_id INT AUTO_INCREMENT,
  role_id INT NOT NULL,
  email VARCHAR(100) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  CONSTRAINT uq_user_email UNIQUE (email),
  CONSTRAINT fk_user_role FOREIGN KEY (role_id)
    REFERENCES `ROLE` (role_id)
) ENGINE=InnoDB;

-- MODULES 3 AND 4: HOSTEL AND STAFF
-- Circular reference is resolved by adding HOSTEL.warden_id after STAFF.
CREATE TABLE HOSTEL (
  hostel_id INT AUTO_INCREMENT,
  warden_id INT NULL,
  hostel_code VARCHAR(20) NOT NULL,
  hostel_name VARCHAR(100) NOT NULL,
  hostel_type ENUM('Boys','Girls','Coed') NOT NULL,
  total_floors INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (hostel_id),
  CONSTRAINT uq_hostel_code UNIQUE (hostel_code),
  CONSTRAINT uq_hostel_warden UNIQUE (warden_id),
  CONSTRAINT chk_hostel_floors CHECK (total_floors > 0)
) ENGINE=InnoDB;

CREATE TABLE STAFF (
  staff_id INT AUTO_INCREMENT,
  user_id INT NOT NULL,
  hostel_id INT NULL,
  staff_name VARCHAR(100) NOT NULL,
  phone VARCHAR(15) NOT NULL,
  designation VARCHAR(50) NOT NULL,
  joining_date DATE NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (staff_id),
  CONSTRAINT uq_staff_user UNIQUE (user_id),
  CONSTRAINT uq_staff_phone UNIQUE (phone),
  CONSTRAINT fk_staff_user FOREIGN KEY (user_id)
    REFERENCES `USER` (user_id),
  CONSTRAINT fk_staff_hostel FOREIGN KEY (hostel_id)
    REFERENCES HOSTEL (hostel_id)
) ENGINE=InnoDB;

ALTER TABLE HOSTEL
  ADD CONSTRAINT fk_hostel_warden
  FOREIGN KEY (warden_id) REFERENCES STAFF (staff_id);

-- MODULE 2: STUDENT MANAGEMENT
CREATE TABLE STUDENT (
  student_id VARCHAR(20) NOT NULL,
  user_id INT NOT NULL,
  student_name VARCHAR(100) NOT NULL,
  gender ENUM('Male','Female','Other') NOT NULL,
  phone VARCHAR(15) NOT NULL,
  department VARCHAR(50) NOT NULL,
  year INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (student_id),
  CONSTRAINT uq_student_user UNIQUE (user_id),
  CONSTRAINT uq_student_phone UNIQUE (phone),
  CONSTRAINT fk_student_user FOREIGN KEY (user_id)
    REFERENCES `USER` (user_id),
  CONSTRAINT chk_student_year CHECK (year > 0)
) ENGINE=InnoDB;

-- MODULE 3: ROOM MANAGEMENT
CREATE TABLE ROOM (
  room_id INT AUTO_INCREMENT,
  hostel_id INT NOT NULL,
  room_number VARCHAR(20) NOT NULL,
  floor_number INT NOT NULL,
  capacity INT NOT NULL,
  room_type VARCHAR(30) NOT NULL,
  PRIMARY KEY (room_id),
  CONSTRAINT uq_room_number UNIQUE (hostel_id, room_number),
  CONSTRAINT uq_room_hostel UNIQUE (hostel_id, room_id),
  CONSTRAINT fk_room_hostel FOREIGN KEY (hostel_id)
    REFERENCES HOSTEL (hostel_id),
  CONSTRAINT chk_room_floor CHECK (floor_number >= 0),
  CONSTRAINT chk_room_capacity CHECK (capacity > 0)
) ENGINE=InnoDB;

-- MODULE 4: CARETAKER MANAGEMENT
CREATE TABLE CARETAKER (
  caretaker_id INT AUTO_INCREMENT,
  staff_id INT NOT NULL,
  hostel_id INT NOT NULL,
  shift ENUM('DAY','NIGHT') NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  active_slot TINYINT GENERATED ALWAYS AS
    (IF(is_active = TRUE, 1, NULL)) STORED,
  PRIMARY KEY (caretaker_id),
  CONSTRAINT uq_caretaker_staff UNIQUE (staff_id),
  CONSTRAINT uq_caretaker_active_shift
    UNIQUE (hostel_id, shift, active_slot),
  CONSTRAINT fk_caretaker_staff FOREIGN KEY (staff_id)
    REFERENCES STAFF (staff_id),
  CONSTRAINT fk_caretaker_hostel FOREIGN KEY (hostel_id)
    REFERENCES HOSTEL (hostel_id)
) ENGINE=InnoDB;

-- MODULE 5: ROOM ALLOCATION
CREATE TABLE ROOM_ALLOCATION (
  allocation_id INT AUTO_INCREMENT,
  student_id VARCHAR(20) NOT NULL,
  room_id INT NOT NULL,
  allocation_date DATE NOT NULL,
  vacating_date DATE NULL,
  active_slot TINYINT GENERATED ALWAYS AS
    (IF(vacating_date IS NULL, 1, NULL)) STORED,
  PRIMARY KEY (allocation_id),
  CONSTRAINT uq_allocation_active_student
    UNIQUE (student_id, active_slot),
  CONSTRAINT fk_allocation_student FOREIGN KEY (student_id)
    REFERENCES STUDENT (student_id),
  CONSTRAINT fk_allocation_room FOREIGN KEY (room_id)
    REFERENCES ROOM (room_id),
  CONSTRAINT chk_allocation_dates CHECK
    (vacating_date IS NULL OR vacating_date >= allocation_date)
) ENGINE=InnoDB;

-- MODULE 6: COMPLAINT MANAGEMENT
CREATE TABLE COMPLAINT_CATEGORY (
  category_id INT AUTO_INCREMENT,
  category_name VARCHAR(50) NOT NULL,
  description VARCHAR(255) NULL,
  PRIMARY KEY (category_id),
  CONSTRAINT uq_category_name UNIQUE (category_name)
) ENGINE=InnoDB;

CREATE TABLE COMPLAINT_STATUS (
  status_id INT AUTO_INCREMENT,
  status_name ENUM('New','Assigned','In Progress','Resolved','Rejected','Reopened') NOT NULL,
  PRIMARY KEY (status_id),
  CONSTRAINT uq_status_name UNIQUE (status_name)
) ENGINE=InnoDB;

CREATE TABLE COMPLAINT (
  complaint_id INT AUTO_INCREMENT,
  student_id VARCHAR(20) NOT NULL,
  hostel_id INT NOT NULL,
  room_id INT NULL,
  category_id INT NOT NULL,
  status_id INT NOT NULL,
  title VARCHAR(150) NOT NULL,
  description TEXT NOT NULL,
  location_details VARCHAR(255) NULL,
  priority ENUM('Low','Medium','High','Urgent') NOT NULL DEFAULT 'Medium',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ON UPDATE CURRENT_TIMESTAMP,
  resolved_at DATETIME NULL,
  PRIMARY KEY (complaint_id),
  CONSTRAINT fk_complaint_student FOREIGN KEY (student_id)
    REFERENCES STUDENT (student_id),
  CONSTRAINT fk_complaint_hostel FOREIGN KEY (hostel_id)
    REFERENCES HOSTEL (hostel_id),
  CONSTRAINT fk_complaint_room FOREIGN KEY (hostel_id, room_id)
    REFERENCES ROOM (hostel_id, room_id),
  CONSTRAINT fk_complaint_category FOREIGN KEY (category_id)
    REFERENCES COMPLAINT_CATEGORY (category_id),
  CONSTRAINT fk_complaint_status FOREIGN KEY (status_id)
    REFERENCES COMPLAINT_STATUS (status_id)
) ENGINE=InnoDB;

CREATE TABLE COMPLAINT_ASSIGNMENT (
  assignment_id INT AUTO_INCREMENT,
  complaint_id INT NOT NULL,
  staff_id INT NOT NULL,
  assigned_by_user_id INT NOT NULL,
  assigned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  unassigned_at DATETIME NULL,
  active_slot TINYINT GENERATED ALWAYS AS
    (IF(unassigned_at IS NULL, 1, NULL)) STORED,
  PRIMARY KEY (assignment_id),
  CONSTRAINT uq_assignment_active_complaint
    UNIQUE (complaint_id, active_slot),
  CONSTRAINT fk_assignment_complaint FOREIGN KEY (complaint_id)
    REFERENCES COMPLAINT (complaint_id),
  CONSTRAINT fk_assignment_staff FOREIGN KEY (staff_id)
    REFERENCES STAFF (staff_id),
  CONSTRAINT fk_assignment_assigned_by FOREIGN KEY (assigned_by_user_id)
    REFERENCES `USER` (user_id),
  CONSTRAINT chk_assignment_dates CHECK
    (unassigned_at IS NULL OR unassigned_at >= assigned_at)
) ENGINE=InnoDB;

CREATE TABLE COMPLAINT_HISTORY (
  history_id INT AUTO_INCREMENT,
  complaint_id INT NOT NULL,
  old_status_id INT NULL,
  new_status_id INT NOT NULL,
  changed_by_user_id INT NOT NULL,
  remarks TEXT NULL,
  changed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (history_id),
  CONSTRAINT fk_history_complaint FOREIGN KEY (complaint_id)
    REFERENCES COMPLAINT (complaint_id),
  CONSTRAINT fk_history_old_status FOREIGN KEY (old_status_id)
    REFERENCES COMPLAINT_STATUS (status_id),
  CONSTRAINT fk_history_new_status FOREIGN KEY (new_status_id)
    REFERENCES COMPLAINT_STATUS (status_id),
  CONSTRAINT fk_history_changed_by FOREIGN KEY (changed_by_user_id)
    REFERENCES `USER` (user_id)
) ENGINE=InnoDB;

CREATE TABLE COMPLAINT_COMMENT (
  comment_id INT AUTO_INCREMENT,
  complaint_id INT NOT NULL,
  user_id INT NOT NULL,
  comment_text TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (comment_id),
  CONSTRAINT fk_comment_complaint FOREIGN KEY (complaint_id)
    REFERENCES COMPLAINT (complaint_id),
  CONSTRAINT fk_comment_user FOREIGN KEY (user_id)
    REFERENCES `USER` (user_id)
) ENGINE=InnoDB;

CREATE TABLE COMPLAINT_ATTACHMENT (
  attachment_id INT AUTO_INCREMENT,
  complaint_id INT NOT NULL,
  uploaded_by_user_id INT NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  file_path VARCHAR(500) NOT NULL,
  uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (attachment_id),
  CONSTRAINT fk_attachment_complaint FOREIGN KEY (complaint_id)
    REFERENCES COMPLAINT (complaint_id),
  CONSTRAINT fk_attachment_uploaded_by FOREIGN KEY (uploaded_by_user_id)
    REFERENCES `USER` (user_id)
) ENGINE=InnoDB;

-- MODULE 7: HOSTEL FACILITIES
CREATE TABLE FACILITY (
  facility_id INT AUTO_INCREMENT,
  facility_name VARCHAR(100) NOT NULL,
  description TEXT NULL,
  PRIMARY KEY (facility_id),
  CONSTRAINT uq_facility_name UNIQUE (facility_name)
) ENGINE=InnoDB;

CREATE TABLE HOSTEL_FACILITY (
  hostel_facility_id INT AUTO_INCREMENT,
  hostel_id INT NOT NULL,
  facility_id INT NOT NULL,
  availability_status BOOLEAN NOT NULL,
  PRIMARY KEY (hostel_facility_id),
  CONSTRAINT uq_hostel_facility UNIQUE (hostel_id, facility_id),
  CONSTRAINT fk_hostel_facility_hostel FOREIGN KEY (hostel_id)
    REFERENCES HOSTEL (hostel_id),
  CONSTRAINT fk_hostel_facility_facility FOREIGN KEY (facility_id)
    REFERENCES FACILITY (facility_id)
) ENGINE=InnoDB;

CREATE TABLE HOSTEL_RULES (
  rule_id INT AUTO_INCREMENT,
  hostel_id INT NOT NULL,
  rule_title VARCHAR(150) NOT NULL,
  rule_description TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (rule_id),
  CONSTRAINT fk_rules_hostel FOREIGN KEY (hostel_id)
    REFERENCES HOSTEL (hostel_id)
) ENGINE=InnoDB;

-- ENFORCE ROOM CAPACITY
-- Lock the room row before counting allocations. This serializes concurrent
-- allocation attempts for the same room when using InnoDB transactions.
DELIMITER //

CREATE TRIGGER trg_room_allocation_capacity_insert
BEFORE INSERT ON ROOM_ALLOCATION
FOR EACH ROW
BEGIN
  DECLARE v_capacity INT;
  DECLARE v_occupied INT;

  IF NEW.vacating_date IS NULL THEN
    SELECT capacity INTO v_capacity
    FROM ROOM
    WHERE room_id = NEW.room_id
    FOR UPDATE;

    SELECT COUNT(*) INTO v_occupied
    FROM ROOM_ALLOCATION
    WHERE room_id = NEW.room_id
      AND vacating_date IS NULL;

    IF v_occupied >= v_capacity THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Room capacity exceeded';
    END IF;
  END IF;
END//

CREATE TRIGGER trg_room_allocation_capacity_update
BEFORE UPDATE ON ROOM_ALLOCATION
FOR EACH ROW
BEGIN
  DECLARE v_capacity INT;
  DECLARE v_occupied INT;

  IF NEW.vacating_date IS NULL THEN
    SELECT capacity INTO v_capacity
    FROM ROOM
    WHERE room_id = NEW.room_id
    FOR UPDATE;

    SELECT COUNT(*) INTO v_occupied
    FROM ROOM_ALLOCATION
    WHERE room_id = NEW.room_id
      AND vacating_date IS NULL
      AND allocation_id <> OLD.allocation_id;

    IF v_occupied >= v_capacity THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Room capacity exceeded';
    END IF;
  END IF;
END//

DELIMITER ;

-- FIXED LOOKUP VALUES
INSERT INTO `ROLE` (role_id, role_name) VALUES
  (1, 'ADMIN'), (2, 'STUDENT'), (3, 'WARDEN'),
  (4, 'CARETAKER'), (5, 'MAINTENANCE');

INSERT INTO COMPLAINT_STATUS (status_id, status_name) VALUES
  (1, 'New'), (2, 'Assigned'), (3, 'In Progress'),
  (4, 'Resolved'), (5, 'Rejected'), (6, 'Reopened');

INSERT INTO COMPLAINT_CATEGORY (category_id, category_name) VALUES
  (1, 'Plumbing'), (2, 'Electrical'), (3, 'Cleaning'),
  (4, 'Furniture'), (5, 'Internet'), (6, 'Other');

INSERT INTO FACILITY (facility_id, facility_name) VALUES
  (1, 'Wi-Fi'), (2, 'Laundry'), (3, 'Gym'),
  (4, 'Library'), (5, 'Common Room'), (6, 'Parking');

-- IMPORTANT:
-- Application/backend validation is still required to ensure:
-- 1. The student's active allocation belongs to the complaint hostel.
-- 2. Only users with the correct role can perform staff/warden actions.
-- 3. Complaint status changes follow the allowed workflow.
-- 4. floor_number does not exceed the selected hostel's total_floors.
