-- HOSTEL MANAGEMENT SYSTEM - DATABASE SCHEMA v3
-- Target: MySQL 8.0.16+ (InnoDB)
-- IMPORTANT: MySQL 5.7 parses but IGNORES CHECK constraints. Do NOT deploy on MySQL 5.7.
-- Note: If using a server without utf8mb4_0900_ai_ci, replace it with utf8mb4_unicode_ci.
-- 22 tables | 8 modules (Hostel-focused; Mess/Bus/Security tables deferred)
--
-- CONCURRENCY REQUIREMENT (READ THIS FIRST):
--   For ROOM_ALLOCATION and CARETAKER_SHIFT_SCHEDULE writes, run transactions at:
--     SET TRANSACTION ISOLATION LEVEL READ COMMITTED;
--   Reason: Triggers lock parent rows (ROOM / STUDENT / CARETAKER) with FOR UPDATE
--   and do plain COUNT(*)/EXISTS reads without adding FOR UPDATE on the target table
--   (which would fail with MySQL Error 1442). Under REPEATABLE READ (MySQL default),
--   a waiting transaction's plain SELECT can read a stale snapshot and overfill a room.
--
-- AUTOMATIC COMPLAINT HISTORY REQUIREMENT:
--   Before INSERT/UPDATE on COMPLAINT, the backend connection MUST set:
--     SET @current_user_id = <authenticated user_id>;
--     SET @status_change_remarks = <optional remarks or NULL>;
--   Always clear them after the query/transaction on pooled connections.

CREATE DATABASE IF NOT EXISTS hostel_management2
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE hostel_management2;

-- =========================================================
-- MODULE 1: USER & MULTI-ROLE MANAGEMENT
-- =========================================================
CREATE TABLE `role` (
  role_id INT AUTO_INCREMENT,
  role_name VARCHAR(30) NOT NULL,
  PRIMARY KEY (role_id),
  CONSTRAINT uq_role_name UNIQUE (role_name)
) ENGINE=InnoDB;

-- DESIGN CHANGE: Removed USER.role_id. All roles are managed solely in USER_ROLE.
CREATE TABLE `user` (
  user_id INT AUTO_INCREMENT,
  email VARCHAR(100) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  CONSTRAINT uq_user_email UNIQUE (email)
) ENGINE=InnoDB;

-- FIX 8: Preserves revoked/expired role history and allows re-granting the same role.
-- active_slot is 1 only while is_active = TRUE; inactive rows become NULL (ignored by UNIQUE).
-- Note: MySQL disallows NOW()/CURDATE() in generated columns, so expiry deactivation
-- (setting is_active = FALSE when expires_at <= NOW()) must be performed by the backend
-- or a scheduled MySQL EVENT before re-granting an expired role.
CREATE TABLE user_role (
  user_role_id INT AUTO_INCREMENT,
  user_id INT NOT NULL,
  role_id INT NOT NULL,
  scope_type ENUM('GLOBAL','HOSTEL','MESS') NOT NULL DEFAULT 'GLOBAL',
  scope_id INT NULL,
  scope_id_key INT GENERATED ALWAYS AS (IFNULL(scope_id, 0)) STORED,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  active_slot TINYINT GENERATED ALWAYS AS (IF(is_active = TRUE, 1, NULL)) STORED,
  assigned_by_user_id INT NULL,
  assigned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  revoked_at DATETIME NULL,
  expires_at DATETIME NULL,
  PRIMARY KEY (user_role_id),
  CONSTRAINT uq_user_role_active
    UNIQUE (user_id, role_id, scope_type, scope_id_key, active_slot),
  CONSTRAINT fk_ur_user FOREIGN KEY (user_id)
    REFERENCES `user` (user_id),
  CONSTRAINT fk_ur_role FOREIGN KEY (role_id)
    REFERENCES `role` (role_id),
  CONSTRAINT fk_ur_assigned_by FOREIGN KEY (assigned_by_user_id)
    REFERENCES `user` (user_id),
  CONSTRAINT chk_ur_scope_consistency CHECK (
    (scope_type = 'GLOBAL' AND scope_id IS NULL) OR
    (scope_type <> 'GLOBAL' AND scope_id IS NOT NULL)
  ),
  CONSTRAINT chk_ur_revoked CHECK (
    revoked_at IS NULL OR (is_active = FALSE AND revoked_at >= assigned_at)
  ),
  CONSTRAINT chk_ur_expiry CHECK (
    expires_at IS NULL OR expires_at >= assigned_at
  )
) ENGINE=InnoDB;

-- =========================================================
-- MODULES 3 AND 4: HOSTEL AND STAFF
-- uq_hostel_warden retained: one warden manages at most ONE hostel.
-- =========================================================
CREATE TABLE hostel (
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

CREATE TABLE staff (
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
    REFERENCES `user` (user_id),
  CONSTRAINT fk_staff_hostel FOREIGN KEY (hostel_id)
    REFERENCES hostel (hostel_id)
) ENGINE=InnoDB;

ALTER TABLE hostel
  ADD CONSTRAINT fk_hostel_warden
  FOREIGN KEY (warden_id) REFERENCES staff (staff_id);

-- =========================================================
-- MODULE 2: STUDENT MANAGEMENT
-- =========================================================
CREATE TABLE student (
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
    REFERENCES `user` (user_id),
  CONSTRAINT chk_student_year CHECK (year > 0)
) ENGINE=InnoDB;

-- =========================================================
-- MODULE 3: ROOM MANAGEMENT
-- =========================================================
CREATE TABLE room (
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
    REFERENCES hostel (hostel_id),
  CONSTRAINT chk_room_floor CHECK (floor_number >= 0),
  CONSTRAINT chk_room_capacity CHECK (capacity > 0)
) ENGINE=InnoDB;

-- =========================================================
-- MODULE 4: CARETAKER MANAGEMENT & SHIFT CALENDAR
-- =========================================================
-- FIX 5 & DESIGN CHANGE:
--   - Allows multiple active caretakers per hostel/shift (for relief/backup coverage).
--   - Keeps caretaker transfer history via started_at/ended_at and uq_caretaker_active_staff
--     (at most ONE active row per staff member).
CREATE TABLE caretaker (
  caretaker_id INT AUTO_INCREMENT,
  staff_id INT NOT NULL,
  hostel_id INT NOT NULL,
  shift ENUM('DAY','NIGHT') NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  active_slot TINYINT GENERATED ALWAYS AS (IF(is_active = TRUE, 1, NULL)) STORED,
  started_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ended_at DATETIME NULL,
  PRIMARY KEY (caretaker_id),
  CONSTRAINT uq_caretaker_active_staff
    UNIQUE (staff_id, active_slot),
  CONSTRAINT fk_caretaker_staff FOREIGN KEY (staff_id)
    REFERENCES staff (staff_id),
  CONSTRAINT fk_caretaker_hostel FOREIGN KEY (hostel_id)
    REFERENCES hostel (hostel_id),
  CONSTRAINT chk_caretaker_dates CHECK (
    ended_at IS NULL OR (is_active = FALSE AND ended_at >= started_at)
  )
) ENGINE=InnoDB;

-- FIX 5 & FIX 6:
--   - active_slot includes BOTH 'SCHEDULED' and 'COMPLETED', so a second entry cannot be
--     added once a shift is COMPLETED (only CANCELLED or LEAVE frees the slot).
--   - uq_caretaker_one_shift_per_day prevents the same caretaker from working DAY and NIGHT
--     duty on the same shift_date.
--   - Triggers prevent cross-hostel caretakers/replacements and duty while on LEAVE.
CREATE TABLE caretaker_shift_schedule (
  schedule_id INT AUTO_INCREMENT,
  hostel_id INT NOT NULL,
  shift ENUM('DAY','NIGHT') NOT NULL,
  shift_date DATE NOT NULL,
  scheduled_caretaker_id INT NOT NULL,
  replacement_for_caretaker_id INT NULL,
  schedule_type ENUM('REGULAR','REPLACEMENT','LEAVE') NOT NULL DEFAULT 'REGULAR',
  status ENUM('SCHEDULED','COMPLETED','CANCELLED') NOT NULL DEFAULT 'SCHEDULED',
  notes VARCHAR(255) NULL,
  created_by_user_id INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  active_slot TINYINT GENERATED ALWAYS AS (
    IF(status IN ('SCHEDULED','COMPLETED') AND schedule_type <> 'LEAVE', 1, NULL)
  ) STORED,
  PRIMARY KEY (schedule_id),
  CONSTRAINT uq_shift_active_duty
    UNIQUE (hostel_id, shift, shift_date, active_slot),
  CONSTRAINT uq_caretaker_one_shift_per_day
    UNIQUE (scheduled_caretaker_id, shift_date, active_slot),
  CONSTRAINT fk_shift_hostel FOREIGN KEY (hostel_id)
    REFERENCES hostel (hostel_id),
  CONSTRAINT fk_shift_caretaker FOREIGN KEY (scheduled_caretaker_id)
    REFERENCES caretaker (caretaker_id),
  CONSTRAINT fk_shift_replaces FOREIGN KEY (replacement_for_caretaker_id)
    REFERENCES caretaker (caretaker_id),
  CONSTRAINT fk_shift_created_by FOREIGN KEY (created_by_user_id)
    REFERENCES `user` (user_id),
  CONSTRAINT chk_shift_replacement_diff CHECK (
    replacement_for_caretaker_id IS NULL OR
    replacement_for_caretaker_id <> scheduled_caretaker_id
  ),
  CONSTRAINT chk_shift_replacement_type CHECK (
    (schedule_type = 'REPLACEMENT' AND replacement_for_caretaker_id IS NOT NULL) OR
    (schedule_type <> 'REPLACEMENT' AND replacement_for_caretaker_id IS NULL)
  )
) ENGINE=InnoDB;

-- =========================================================
-- MODULE 5: ROOM ALLOCATION
-- =========================================================
-- FIX 2: Added planned_vacating_date. vacating_date is strictly the ACTUAL leaving date
-- (cannot be in the future; enforced in trigger because CURDATE() is forbidden in CHECK).
CREATE TABLE room_allocation (
  allocation_id INT AUTO_INCREMENT,
  student_id VARCHAR(20) NOT NULL,
  room_id INT NOT NULL,
  allocation_date DATE NOT NULL,
  planned_vacating_date DATE NULL,
  vacating_date DATE NULL,
  active_slot TINYINT GENERATED ALWAYS AS (IF(vacating_date IS NULL, 1, NULL)) STORED,
  PRIMARY KEY (allocation_id),
  CONSTRAINT uq_allocation_active_student
    UNIQUE (student_id, active_slot),
  CONSTRAINT fk_allocation_student FOREIGN KEY (student_id)
    REFERENCES student (student_id),
  CONSTRAINT fk_allocation_room FOREIGN KEY (room_id)
    REFERENCES room (room_id),
  CONSTRAINT chk_allocation_planned_dates CHECK (
    planned_vacating_date IS NULL OR planned_vacating_date >= allocation_date
  ),
  CONSTRAINT chk_allocation_dates CHECK (
    vacating_date IS NULL OR vacating_date >= allocation_date
  )
) ENGINE=InnoDB;

-- =========================================================
-- MODULE 6: COMPLAINT MANAGEMENT & STAFF SPECIALIZATIONS
-- =========================================================
CREATE TABLE complaint_category (
  category_id INT AUTO_INCREMENT,
  category_name VARCHAR(50) NOT NULL,
  description VARCHAR(255) NULL,
  PRIMARY KEY (category_id),
  CONSTRAINT uq_category_name UNIQUE (category_name)
) ENGINE=InnoDB;

-- DESIGN CHANGE: status_name changed from ENUM to VARCHAR(30)
CREATE TABLE complaint_status (
  status_id INT AUTO_INCREMENT,
  status_name VARCHAR(30) NOT NULL,
  PRIMARY KEY (status_id),
  CONSTRAINT uq_status_name UNIQUE (status_name)
) ENGINE=InnoDB;

CREATE TABLE staff_specialization (
  staff_id INT NOT NULL,
  category_id INT NOT NULL,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  primary_slot TINYINT GENERATED ALWAYS AS (IF(is_primary = TRUE, 1, NULL)) STORED,
  proficiency_note VARCHAR(100) NULL,
  assigned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (staff_id, category_id),
  CONSTRAINT uq_staff_primary_specialization
    UNIQUE (staff_id, primary_slot),
  CONSTRAINT fk_spec_staff FOREIGN KEY (staff_id)
    REFERENCES staff (staff_id),
  CONSTRAINT fk_spec_category FOREIGN KEY (category_id)
    REFERENCES complaint_category (category_id)
) ENGINE=InnoDB;

CREATE TABLE complaint (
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
    REFERENCES student (student_id),
  CONSTRAINT fk_complaint_hostel FOREIGN KEY (hostel_id)
    REFERENCES hostel (hostel_id),
  CONSTRAINT fk_complaint_room FOREIGN KEY (hostel_id, room_id)
    REFERENCES room (hostel_id, room_id),
  CONSTRAINT fk_complaint_category FOREIGN KEY (category_id)
    REFERENCES complaint_category (category_id),
  CONSTRAINT fk_complaint_status FOREIGN KEY (status_id)
    REFERENCES complaint_status (status_id),
  CONSTRAINT chk_complaint_resolved_at CHECK (
    resolved_at IS NULL OR resolved_at >= created_at
  )
) ENGINE=InnoDB;

CREATE TABLE complaint_assignment (
  assignment_id INT AUTO_INCREMENT,
  complaint_id INT NOT NULL,
  staff_id INT NOT NULL,
  assigned_by_user_id INT NOT NULL,
  assigned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  unassigned_at DATETIME NULL,
  active_slot TINYINT GENERATED ALWAYS AS (IF(unassigned_at IS NULL, 1, NULL)) STORED,
  PRIMARY KEY (assignment_id),
  CONSTRAINT uq_assignment_active_complaint
    UNIQUE (complaint_id, active_slot),
  CONSTRAINT fk_assignment_complaint FOREIGN KEY (complaint_id)
    REFERENCES complaint (complaint_id),
  CONSTRAINT fk_assignment_staff FOREIGN KEY (staff_id)
    REFERENCES staff (staff_id),
  CONSTRAINT fk_assignment_assigned_by FOREIGN KEY (assigned_by_user_id)
    REFERENCES `user` (user_id),
  CONSTRAINT chk_assignment_dates CHECK (
    unassigned_at IS NULL OR unassigned_at >= assigned_at
  )
) ENGINE=InnoDB;

CREATE TABLE complaint_history (
  history_id INT AUTO_INCREMENT,
  complaint_id INT NOT NULL,
  old_status_id INT NULL,
  new_status_id INT NOT NULL,
  changed_by_user_id INT NOT NULL,
  remarks TEXT NULL,
  changed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (history_id),
  CONSTRAINT fk_history_complaint FOREIGN KEY (complaint_id)
    REFERENCES complaint (complaint_id),
  CONSTRAINT fk_history_old_status FOREIGN KEY (old_status_id)
    REFERENCES complaint_status (status_id),
  CONSTRAINT fk_history_new_status FOREIGN KEY (new_status_id)
    REFERENCES complaint_status (status_id),
  CONSTRAINT fk_history_changed_by FOREIGN KEY (changed_by_user_id)
    REFERENCES `user` (user_id)
) ENGINE=InnoDB;

CREATE TABLE complaint_comment (
  comment_id INT AUTO_INCREMENT,
  complaint_id INT NOT NULL,
  user_id INT NOT NULL,
  comment_text TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (comment_id),
  CONSTRAINT fk_comment_complaint FOREIGN KEY (complaint_id)
    REFERENCES complaint (complaint_id),
  CONSTRAINT fk_comment_user FOREIGN KEY (user_id)
    REFERENCES `user` (user_id)
) ENGINE=InnoDB;

CREATE TABLE complaint_attachment (
  attachment_id INT AUTO_INCREMENT,
  complaint_id INT NOT NULL,
  uploaded_by_user_id INT NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  file_path VARCHAR(500) NOT NULL,
  uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (attachment_id),
  CONSTRAINT fk_attachment_complaint FOREIGN KEY (complaint_id)
    REFERENCES complaint (complaint_id),
  CONSTRAINT fk_attachment_uploaded_by FOREIGN KEY (uploaded_by_user_id)
    REFERENCES `user` (user_id)
) ENGINE=InnoDB;

-- =========================================================
-- MODULE 7: HOSTEL FACILITIES & RULES
-- =========================================================
CREATE TABLE facility (
  facility_id INT AUTO_INCREMENT,
  facility_name VARCHAR(100) NOT NULL,
  description TEXT NULL,
  PRIMARY KEY (facility_id),
  CONSTRAINT uq_facility_name UNIQUE (facility_name)
) ENGINE=InnoDB;

CREATE TABLE hostel_facility (
  hostel_facility_id INT AUTO_INCREMENT,
  hostel_id INT NOT NULL,
  facility_id INT NOT NULL,
  availability_status BOOLEAN NOT NULL,
  PRIMARY KEY (hostel_facility_id),
  CONSTRAINT uq_hostel_facility UNIQUE (hostel_id, facility_id),
  CONSTRAINT fk_hostel_facility_hostel FOREIGN KEY (hostel_id)
    REFERENCES hostel (hostel_id),
  CONSTRAINT fk_hostel_facility_facility FOREIGN KEY (facility_id)
    REFERENCES facility (facility_id)
) ENGINE=InnoDB;

CREATE TABLE hostel_rules (
  rule_id INT AUTO_INCREMENT,
  hostel_id INT NOT NULL,
  rule_title VARCHAR(150) NOT NULL,
  rule_description TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (rule_id),
  CONSTRAINT fk_rules_hostel FOREIGN KEY (hostel_id)
    REFERENCES hostel (hostel_id)
) ENGINE=InnoDB;

-- =========================================================
-- MODULE 8: GENERAL NOTICES & ANNOUNCEMENTS
-- =========================================================
CREATE TABLE hostel_notice (
  notice_id INT AUTO_INCREMENT,
  hostel_id INT NULL,
  title VARCHAR(150) NOT NULL,
  body TEXT NOT NULL,
  priority ENUM('Normal','Important','Urgent') NOT NULL DEFAULT 'Normal',
  published_by_user_id INT NOT NULL,
  published_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at DATETIME NULL,
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (notice_id),
  CONSTRAINT fk_notice_hostel FOREIGN KEY (hostel_id)
    REFERENCES hostel (hostel_id),
  CONSTRAINT fk_notice_publisher FOREIGN KEY (published_by_user_id)
    REFERENCES `user` (user_id),
  CONSTRAINT chk_notice_expiry CHECK (
    expires_at IS NULL OR expires_at >= published_at
  )
) ENGINE=InnoDB;

-- =========================================================
-- TRIGGERS: INTEGRITY ENFORCEMENT (INSERT, UPDATE & PARENT ROWS)
-- =========================================================
DELIMITER //

-- ---------- 1. USER_ROLE ----------
CREATE TRIGGER trg_user_role_bi
BEFORE INSERT ON user_role
FOR EACH ROW
BEGIN
  IF NEW.scope_type = 'HOSTEL' THEN
    IF NOT EXISTS (SELECT 1 FROM hostel WHERE hostel_id = NEW.scope_id) THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'USER_ROLE scope_id does not match an existing hostel';
    END IF;
  END IF;
  IF NEW.is_active = FALSE AND NEW.revoked_at IS NULL THEN
    SET NEW.revoked_at = CURRENT_TIMESTAMP;
  END IF;
END//

CREATE TRIGGER trg_user_role_bu
BEFORE UPDATE ON user_role
FOR EACH ROW
BEGIN
  DECLARE v_role_name VARCHAR(30);

  IF NEW.scope_type = 'HOSTEL' THEN
    IF NOT EXISTS (SELECT 1 FROM hostel WHERE hostel_id = NEW.scope_id) THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'USER_ROLE scope_id does not match an existing hostel';
    END IF;
  END IF;

  -- Block revoking/changing WARDEN role while assigned as HOSTEL.warden_id
  SELECT role_name INTO v_role_name FROM `role` WHERE role_id = OLD.role_id;
  IF v_role_name = 'WARDEN' AND OLD.is_active = TRUE AND (
       NEW.is_active = FALSE OR
       NEW.role_id <> OLD.role_id OR
       NEW.scope_type <> OLD.scope_type OR
       NOT (NEW.scope_id <=> OLD.scope_id)
     ) THEN
    IF EXISTS (
      SELECT 1
      FROM hostel h
      JOIN staff s ON s.staff_id = h.warden_id
      WHERE s.user_id = OLD.user_id
        AND (OLD.scope_type = 'GLOBAL' OR h.hostel_id = OLD.scope_id)
        AND NOT EXISTS (
          SELECT 1 FROM user_role o
          WHERE o.user_id = OLD.user_id AND o.role_id = OLD.role_id
            AND o.user_role_id <> OLD.user_role_id AND o.is_active = TRUE
            AND (o.expires_at IS NULL OR o.expires_at > CURRENT_TIMESTAMP)
            AND (o.scope_type = 'GLOBAL' OR (o.scope_type = 'HOSTEL' AND o.scope_id = h.hostel_id))
        )
    ) THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Cannot revoke or change WARDEN role while assigned to a hostel';
    END IF;
  END IF;

  -- Block revoking/changing MAINTENANCE role while staff has an active complaint assignment
  IF v_role_name = 'MAINTENANCE' AND OLD.is_active = TRUE AND (
       NEW.is_active = FALSE OR
       NEW.role_id <> OLD.role_id OR
       NEW.scope_type <> OLD.scope_type OR
       NOT (NEW.scope_id <=> OLD.scope_id)
     ) THEN
    IF EXISTS (
      SELECT 1
      FROM complaint_assignment ca
      JOIN complaint c ON c.complaint_id = ca.complaint_id
      JOIN staff s ON s.staff_id = ca.staff_id
      WHERE s.user_id = OLD.user_id
        AND ca.unassigned_at IS NULL
        AND (OLD.scope_type = 'GLOBAL' OR c.hostel_id = OLD.scope_id)
        AND NOT EXISTS (
          SELECT 1 FROM user_role o
          WHERE o.user_id = OLD.user_id AND o.role_id = OLD.role_id
            AND o.user_role_id <> OLD.user_role_id AND o.is_active = TRUE
            AND (o.expires_at IS NULL OR o.expires_at > CURRENT_TIMESTAMP)
            AND (o.scope_type = 'GLOBAL' OR (o.scope_type = 'HOSTEL' AND o.scope_id = c.hostel_id))
        )
    ) THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Cannot revoke MAINTENANCE role while active complaint assignments exist';
    END IF;
  END IF;

  IF NEW.is_active = FALSE AND OLD.is_active = TRUE AND NEW.revoked_at IS NULL THEN
    SET NEW.revoked_at = CURRENT_TIMESTAMP;
  END IF;
END//

-- ---------- 2. HOSTEL (warden check, floor shrink, gender shrink, delete guard) ----------
CREATE TRIGGER trg_hostel_bi
BEFORE INSERT ON hostel
FOR EACH ROW
BEGIN
  IF NEW.warden_id IS NOT NULL THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Insert hostel with warden_id NULL first, then assign warden via UPDATE';
  END IF;
END//

CREATE TRIGGER trg_hostel_bu
BEFORE UPDATE ON hostel
FOR EACH ROW
BEGIN
  DECLARE v_staff_user_id INT;
  DECLARE v_staff_hostel_id INT;
  DECLARE v_max_floor INT;

  -- Check warden belongs to this hostel and has active WARDEN role
  IF NEW.warden_id IS NOT NULL AND NOT (NEW.warden_id <=> OLD.warden_id) THEN
    SELECT user_id, hostel_id INTO v_staff_user_id, v_staff_hostel_id
    FROM staff
    WHERE staff_id = NEW.warden_id;

    IF v_staff_user_id IS NULL THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Assigned warden staff record does not exist';
    END IF;

    IF v_staff_hostel_id IS NULL OR v_staff_hostel_id <> NEW.hostel_id THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Warden must belong to the same hostel';
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM user_role ur
      JOIN `role` r ON r.role_id = ur.role_id
      WHERE ur.user_id = v_staff_user_id
        AND r.role_name = 'WARDEN'
        AND ur.is_active = TRUE
        AND (ur.expires_at IS NULL OR ur.expires_at > CURRENT_TIMESTAMP)
        AND (
          ur.scope_type = 'GLOBAL' OR
          (ur.scope_type = 'HOSTEL' AND ur.scope_id = NEW.hostel_id)
        )
    ) THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Assigned warden lacks an active WARDEN role for this hostel';
    END IF;
  END IF;

  -- Block lowering total_floors below an existing room's floor_number
  IF NEW.total_floors < OLD.total_floors THEN
    SELECT MAX(floor_number) INTO v_max_floor
    FROM room
    WHERE hostel_id = NEW.hostel_id;
    IF v_max_floor IS NOT NULL AND v_max_floor > NEW.total_floors THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'total_floors cannot be lower than an existing room floor_number';
    END IF;
  END IF;

  -- Block changing hostel_type if active allocations violate new gender rule
  IF NEW.hostel_type <> OLD.hostel_type THEN
    IF (NEW.hostel_type = 'Boys' AND EXISTS (
          SELECT 1
          FROM room_allocation ra
          JOIN room r ON r.room_id = ra.room_id
          JOIN student st ON st.student_id = ra.student_id
          WHERE r.hostel_id = NEW.hostel_id
            AND ra.vacating_date IS NULL
            AND st.gender <> 'Male'
        ))
       OR (NEW.hostel_type = 'Girls' AND EXISTS (
          SELECT 1
          FROM room_allocation ra
          JOIN room r ON r.room_id = ra.room_id
          JOIN student st ON st.student_id = ra.student_id
          WHERE r.hostel_id = NEW.hostel_id
            AND ra.vacating_date IS NULL
            AND st.gender <> 'Female'
        )) THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Cannot change hostel_type: active allocations violate the new gender rule';
    END IF;
  END IF;
END//

CREATE TRIGGER trg_hostel_bd
BEFORE DELETE ON hostel
FOR EACH ROW
BEGIN
  IF EXISTS (
    SELECT 1 FROM user_role
    WHERE scope_type = 'HOSTEL' AND scope_id = OLD.hostel_id
  ) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Cannot delete hostel referenced by USER_ROLE';
  END IF;
END//

-- ---------- 3. STAFF (parent guard for hostel_id changes) ----------
CREATE TRIGGER trg_staff_bu
BEFORE UPDATE ON staff
FOR EACH ROW
BEGIN
  IF NOT (NEW.hostel_id <=> OLD.hostel_id) THEN
    IF EXISTS (
      SELECT 1 FROM hostel
      WHERE warden_id = NEW.staff_id
        AND (NEW.hostel_id IS NULL OR hostel_id <> NEW.hostel_id)
    ) THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Cannot change STAFF.hostel_id while assigned as hostel warden';
    END IF;

    IF EXISTS (
      SELECT 1 FROM caretaker
      WHERE staff_id = NEW.staff_id
        AND is_active = TRUE
        AND (NEW.hostel_id IS NULL OR hostel_id <> NEW.hostel_id)
    ) THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Deactivate current CARETAKER record before moving staff to another hostel';
    END IF;
  END IF;
END//

-- ---------- 4. STUDENT (parent guard for gender changes) ----------
CREATE TRIGGER trg_student_bu
BEFORE UPDATE ON student
FOR EACH ROW
BEGIN
  IF NEW.gender <> OLD.gender THEN
    IF EXISTS (
      SELECT 1
      FROM room_allocation ra
      JOIN room r ON r.room_id = ra.room_id
      JOIN hostel h ON h.hostel_id = r.hostel_id
      WHERE ra.student_id = NEW.student_id
        AND ra.vacating_date IS NULL
        AND (
          (h.hostel_type = 'Boys' AND NEW.gender <> 'Male') OR
          (h.hostel_type = 'Girls' AND NEW.gender <> 'Female')
        )
    ) THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Cannot change gender while actively allocated to an incompatible hostel';
    END IF;
  END IF;
END//

-- ---------- 5. ROOM (floor <= total_floors, capacity >= occupancy, hostel move guard) ----------
CREATE TRIGGER trg_room_bi
BEFORE INSERT ON room
FOR EACH ROW
BEGIN
  DECLARE v_total_floors INT;

  SELECT total_floors INTO v_total_floors
  FROM hostel
  WHERE hostel_id = NEW.hostel_id
  FOR UPDATE;

  IF NEW.floor_number > v_total_floors THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Room floor_number cannot exceed hostel total_floors';
  END IF;
END//

CREATE TRIGGER trg_room_bu
BEFORE UPDATE ON room
FOR EACH ROW
BEGIN
  DECLARE v_total_floors INT;
  DECLARE v_occupied INT;

  IF NEW.hostel_id <> OLD.hostel_id THEN
    IF EXISTS (SELECT 1 FROM room_allocation WHERE room_id = OLD.room_id)
       OR EXISTS (SELECT 1 FROM complaint WHERE room_id = OLD.room_id) THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Cannot move a room to another hostel while allocations or complaints reference it';
    END IF;
  END IF;

  SELECT total_floors INTO v_total_floors
  FROM hostel
  WHERE hostel_id = NEW.hostel_id
  FOR UPDATE;

  IF NEW.floor_number > v_total_floors THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Room floor_number cannot exceed hostel total_floors';
  END IF;

  IF NEW.capacity < OLD.capacity THEN
    SELECT COUNT(*) INTO v_occupied
    FROM room_allocation
    WHERE room_id = NEW.room_id
      AND vacating_date IS NULL;

    IF NEW.capacity < v_occupied THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Room capacity cannot be lowered below current occupancy';
    END IF;
  END IF;
END//

-- ---------- 6. CARETAKER (STAFF.hostel_id consistency + transfer history) ----------
CREATE TRIGGER trg_caretaker_bi
BEFORE INSERT ON caretaker
FOR EACH ROW
BEGIN
  DECLARE v_staff_hostel_id INT;

  SELECT hostel_id INTO v_staff_hostel_id
  FROM staff
  WHERE staff_id = NEW.staff_id
  FOR UPDATE;

  IF NEW.is_active = TRUE AND (v_staff_hostel_id IS NULL OR v_staff_hostel_id <> NEW.hostel_id) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Active CARETAKER hostel_id must match STAFF.hostel_id';
  END IF;

  IF NEW.is_active = FALSE AND NEW.ended_at IS NULL THEN
    SET NEW.ended_at = CURRENT_TIMESTAMP;
  END IF;
END//

CREATE TRIGGER trg_caretaker_bu
BEFORE UPDATE ON caretaker
FOR EACH ROW
BEGIN
  DECLARE v_staff_hostel_id INT;

  IF NEW.hostel_id <> OLD.hostel_id AND EXISTS (
    SELECT 1 FROM caretaker_shift_schedule
    WHERE (scheduled_caretaker_id = OLD.caretaker_id OR replacement_for_caretaker_id = OLD.caretaker_id)
      AND hostel_id = OLD.hostel_id
      AND status = 'SCHEDULED'
  ) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Cannot change CARETAKER.hostel_id while scheduled shifts exist in old hostel';
  END IF;

  SELECT hostel_id INTO v_staff_hostel_id
  FROM staff
  WHERE staff_id = NEW.staff_id
  FOR UPDATE;

  IF NEW.is_active = TRUE AND (v_staff_hostel_id IS NULL OR v_staff_hostel_id <> NEW.hostel_id) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Active CARETAKER hostel_id must match STAFF.hostel_id';
  END IF;

  IF NEW.is_active = FALSE AND OLD.is_active = TRUE AND NEW.ended_at IS NULL THEN
    SET NEW.ended_at = CURRENT_TIMESTAMP;
  END IF;
END//

-- ---------- 7. CARETAKER_SHIFT_SCHEDULE (same hostel, active check, no duty on LEAVE) ----------
CREATE TRIGGER trg_shift_schedule_bi
BEFORE INSERT ON caretaker_shift_schedule
FOR EACH ROW
BEGIN
  DECLARE v_ct_hostel_id INT;
  DECLARE v_ct_active BOOLEAN;
  DECLARE v_rep_hostel_id INT;

  -- Lock parent CARETAKER row to serialize concurrent LEAVE vs duty checks (use READ COMMITTED)
  SELECT hostel_id, is_active INTO v_ct_hostel_id, v_ct_active
  FROM caretaker
  WHERE caretaker_id = NEW.scheduled_caretaker_id
  FOR UPDATE;

  IF v_ct_hostel_id <> NEW.hostel_id THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Scheduled caretaker must belong to the same hostel';
  END IF;

  IF NEW.status = 'SCHEDULED' AND NEW.schedule_type <> 'LEAVE' AND v_ct_active = FALSE THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Cannot schedule an inactive caretaker for duty';
  END IF;

  IF NEW.replacement_for_caretaker_id IS NOT NULL THEN
    SELECT hostel_id INTO v_rep_hostel_id
    FROM caretaker
    WHERE caretaker_id = NEW.replacement_for_caretaker_id;

    IF v_rep_hostel_id <> NEW.hostel_id THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Replaced caretaker must belong to the same hostel';
    END IF;
  END IF;

  IF NEW.schedule_type <> 'LEAVE' AND NEW.status IN ('SCHEDULED','COMPLETED') THEN
    IF EXISTS (
      SELECT 1 FROM caretaker_shift_schedule
      WHERE scheduled_caretaker_id = NEW.scheduled_caretaker_id
        AND shift_date = NEW.shift_date
        AND schedule_type = 'LEAVE'
        AND status IN ('SCHEDULED','COMPLETED')
    ) THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Cannot assign shift duty while caretaker is on LEAVE on that date';
    END IF;
  END IF;

  IF NEW.schedule_type = 'LEAVE' AND NEW.status IN ('SCHEDULED','COMPLETED') THEN
    IF EXISTS (
      SELECT 1 FROM caretaker_shift_schedule
      WHERE scheduled_caretaker_id = NEW.scheduled_caretaker_id
        AND shift_date = NEW.shift_date
        AND schedule_type <> 'LEAVE'
        AND status IN ('SCHEDULED','COMPLETED')
    ) THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Cannot mark LEAVE on a date where caretaker already has scheduled/completed duty';
    END IF;
  END IF;
END//

CREATE TRIGGER trg_shift_schedule_bu
BEFORE UPDATE ON caretaker_shift_schedule
FOR EACH ROW
BEGIN
  DECLARE v_ct_hostel_id INT;
  DECLARE v_ct_active BOOLEAN;
  DECLARE v_rep_hostel_id INT;

  SELECT hostel_id, is_active INTO v_ct_hostel_id, v_ct_active
  FROM caretaker
  WHERE caretaker_id = NEW.scheduled_caretaker_id
  FOR UPDATE;

  IF v_ct_hostel_id <> NEW.hostel_id THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Scheduled caretaker must belong to the same hostel';
  END IF;

  IF NEW.status = 'SCHEDULED' AND NEW.schedule_type <> 'LEAVE' AND v_ct_active = FALSE THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Cannot schedule an inactive caretaker for duty';
  END IF;

  IF NEW.replacement_for_caretaker_id IS NOT NULL THEN
    SELECT hostel_id INTO v_rep_hostel_id
    FROM caretaker
    WHERE caretaker_id = NEW.replacement_for_caretaker_id;

    IF v_rep_hostel_id <> NEW.hostel_id THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Replaced caretaker must belong to the same hostel';
    END IF;
  END IF;

  IF NEW.schedule_type <> 'LEAVE' AND NEW.status IN ('SCHEDULED','COMPLETED') THEN
    IF EXISTS (
      SELECT 1 FROM caretaker_shift_schedule
      WHERE scheduled_caretaker_id = NEW.scheduled_caretaker_id
        AND shift_date = NEW.shift_date
        AND schedule_type = 'LEAVE'
        AND status IN ('SCHEDULED','COMPLETED')
        AND schedule_id <> OLD.schedule_id
    ) THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Cannot assign shift duty while caretaker is on LEAVE on that date';
    END IF;
  END IF;

  IF NEW.schedule_type = 'LEAVE' AND NEW.status IN ('SCHEDULED','COMPLETED') THEN
    IF EXISTS (
      SELECT 1 FROM caretaker_shift_schedule
      WHERE scheduled_caretaker_id = NEW.scheduled_caretaker_id
        AND shift_date = NEW.shift_date
        AND schedule_type <> 'LEAVE'
        AND status IN ('SCHEDULED','COMPLETED')
        AND schedule_id <> OLD.schedule_id
    ) THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Cannot mark LEAVE on a date where caretaker already has scheduled/completed duty';
    END IF;
  END IF;
END//

-- ---------- 8. ROOM_ALLOCATION (future vacating, overlap, gender, capacity) ----------
CREATE TRIGGER trg_room_allocation_bi
BEFORE INSERT ON room_allocation
FOR EACH ROW
BEGIN
  DECLARE v_gender ENUM('Male','Female','Other');
  DECLARE v_hostel_type ENUM('Boys','Girls','Coed');
  DECLARE v_capacity INT;
  DECLARE v_occupied INT;

  -- Actual vacating_date cannot be in the future (use planned_vacating_date instead)
  IF NEW.vacating_date IS NOT NULL AND NEW.vacating_date > CURDATE() THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'vacating_date cannot be in the future; use planned_vacating_date';
  END IF;

  -- Lock parent STUDENT row to serialize overlapping allocation checks (use READ COMMITTED)
  SELECT gender INTO v_gender
  FROM student
  WHERE student_id = NEW.student_id
  FOR UPDATE;

  -- Lock parent ROOM row to serialize capacity checks (do NOT use FOR UPDATE on ROOM_ALLOCATION)
  SELECT r.capacity, h.hostel_type INTO v_capacity, v_hostel_type
  FROM room r
  JOIN hostel h ON h.hostel_id = r.hostel_id
  WHERE r.room_id = NEW.room_id
  FOR UPDATE;

  -- Gender vs hostel_type check
  IF (v_hostel_type = 'Boys' AND v_gender <> 'Male') OR
     (v_hostel_type = 'Girls' AND v_gender <> 'Female') THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Student gender does not match hostel_type';
  END IF;

  -- Non-overlapping half-open interval check: [allocation_date, vacating_date)
  -- Allows leaving one room and entering another on the exact same date.
  IF EXISTS (
    SELECT 1
    FROM room_allocation
    WHERE student_id = NEW.student_id
      AND NEW.allocation_date < COALESCE(vacating_date, '9999-12-31')
      AND allocation_date < COALESCE(NEW.vacating_date, '9999-12-31')
  ) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Overlapping room allocation for this student';
  END IF;

  -- Capacity check (requires READ COMMITTED transaction isolation in caller)
  IF NEW.vacating_date IS NULL THEN
    SELECT COUNT(*) INTO v_occupied
    FROM room_allocation
    WHERE room_id = NEW.room_id
      AND vacating_date IS NULL;

    IF v_occupied >= v_capacity THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Room capacity exceeded';
    END IF;
  END IF;
END//

CREATE TRIGGER trg_room_allocation_bu
BEFORE UPDATE ON room_allocation
FOR EACH ROW
BEGIN
  DECLARE v_gender ENUM('Male','Female','Other');
  DECLARE v_hostel_type ENUM('Boys','Girls','Coed');
  DECLARE v_capacity INT;
  DECLARE v_occupied INT;

  IF NEW.vacating_date IS NOT NULL AND NEW.vacating_date > CURDATE() THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'vacating_date cannot be in the future; use planned_vacating_date';
  END IF;

  SELECT gender INTO v_gender
  FROM student
  WHERE student_id = NEW.student_id
  FOR UPDATE;

  SELECT r.capacity, h.hostel_type INTO v_capacity, v_hostel_type
  FROM room r
  JOIN hostel h ON h.hostel_id = r.hostel_id
  WHERE r.room_id = NEW.room_id
  FOR UPDATE;

  IF (v_hostel_type = 'Boys' AND v_gender <> 'Male') OR
     (v_hostel_type = 'Girls' AND v_gender <> 'Female') THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Student gender does not match hostel_type';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM room_allocation
    WHERE student_id = NEW.student_id
      AND allocation_id <> OLD.allocation_id
      AND NEW.allocation_date < COALESCE(vacating_date, '9999-12-31')
      AND allocation_date < COALESCE(NEW.vacating_date, '9999-12-31')
  ) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Overlapping room allocation for this student';
  END IF;

  IF NEW.vacating_date IS NULL THEN
    SELECT COUNT(*) INTO v_occupied
    FROM room_allocation
    WHERE room_id = NEW.room_id
      AND vacating_date IS NULL
      AND allocation_id <> OLD.allocation_id;

    IF v_occupied >= v_capacity THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Room capacity exceeded';
    END IF;
  END IF;
END//

-- ---------- 9. COMPLAINT (allocation check, resolved_at rules, auto history) ----------
CREATE TRIGGER trg_complaint_bi
BEFORE INSERT ON complaint
FOR EACH ROW
BEGIN
  DECLARE v_status_name VARCHAR(30);

  IF @current_user_id IS NULL THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Set @current_user_id before inserting into COMPLAINT';
  END IF;

  -- Student must have a current active allocation in this hostel
  IF NOT EXISTS (
    SELECT 1
    FROM room_allocation ra
    JOIN room r ON r.room_id = ra.room_id
    WHERE ra.student_id = NEW.student_id
      AND r.hostel_id = NEW.hostel_id
      AND ra.vacating_date IS NULL
  ) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Student has no current active allocation in this hostel';
  END IF;

  SELECT status_name INTO v_status_name
  FROM complaint_status
  WHERE status_id = NEW.status_id;

  IF v_status_name = 'Resolved' THEN
    IF NEW.resolved_at IS NULL THEN
      SET NEW.resolved_at = NEW.created_at;
    ELSEIF NEW.resolved_at < NEW.created_at THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'resolved_at cannot be earlier than created_at';
    END IF;
  ELSEIF NEW.resolved_at IS NOT NULL THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'resolved_at must be NULL for unresolved complaints';
  END IF;
END//

CREATE TRIGGER trg_complaint_ai
AFTER INSERT ON complaint
FOR EACH ROW
BEGIN
  SET @in_complaint_status_trigger = 1;
  INSERT INTO complaint_history (complaint_id, old_status_id, new_status_id, changed_by_user_id, remarks)
  VALUES (NEW.complaint_id, NULL, NEW.status_id, @current_user_id, @status_change_remarks);
  SET @in_complaint_status_trigger = NULL;
END//

CREATE TRIGGER trg_complaint_bu
BEFORE UPDATE ON complaint
FOR EACH ROW
BEGIN
  DECLARE v_status_name VARCHAR(30);

  IF NEW.status_id <> OLD.status_id AND @current_user_id IS NULL THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Set @current_user_id before changing COMPLAINT.status_id';
  END IF;

  SELECT status_name INTO v_status_name
  FROM complaint_status
  WHERE status_id = NEW.status_id;

  IF v_status_name = 'Resolved' THEN
    IF NEW.resolved_at IS NULL THEN
      SET NEW.resolved_at = CURRENT_TIMESTAMP;
    END IF;
    IF NEW.resolved_at < NEW.created_at THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'resolved_at cannot be earlier than created_at';
    END IF;
  ELSEIF NEW.resolved_at IS NOT NULL THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'resolved_at must be NULL for unresolved complaints';
  END IF;
END//

CREATE TRIGGER trg_complaint_au
AFTER UPDATE ON complaint
FOR EACH ROW
BEGIN
  IF NEW.status_id <> OLD.status_id THEN
    SET @in_complaint_status_trigger = 1;
    INSERT INTO complaint_history (complaint_id, old_status_id, new_status_id, changed_by_user_id, remarks)
    VALUES (NEW.complaint_id, OLD.status_id, NEW.status_id, @current_user_id, @status_change_remarks);
    SET @in_complaint_status_trigger = NULL;
  END IF;
END//

-- ---------- 10. COMPLAINT_HISTORY (old_status must match complaint's status) ----------
CREATE TRIGGER trg_complaint_history_bi
BEFORE INSERT ON complaint_history
FOR EACH ROW
BEGIN
  DECLARE v_current_status INT;

  -- Direct/manual inserts must match the complaint's current status_id.
  -- Automatic inserts from COMPLAINT triggers set @in_complaint_status_trigger = 1.
  IF COALESCE(@in_complaint_status_trigger, 0) <> 1 THEN
    SELECT status_id INTO v_current_status
    FROM complaint
    WHERE complaint_id = NEW.complaint_id;

    IF NOT (NEW.old_status_id <=> v_current_status) THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'COMPLAINT_HISTORY.old_status_id does not match current complaint status';
    END IF;
  END IF;
END//

-- ---------- 11. COMPLAINT_ASSIGNMENT (must assign to active MAINTENANCE staff) ----------
CREATE TRIGGER trg_complaint_assignment_bi
BEFORE INSERT ON complaint_assignment
FOR EACH ROW
BEGIN
  DECLARE v_staff_user_id INT;
  DECLARE v_hostel_id INT;

  SELECT user_id INTO v_staff_user_id FROM staff WHERE staff_id = NEW.staff_id;
  SELECT hostel_id INTO v_hostel_id FROM complaint WHERE complaint_id = NEW.complaint_id;

  IF NOT EXISTS (
    SELECT 1
    FROM user_role ur
    JOIN `role` r ON r.role_id = ur.role_id
    WHERE ur.user_id = v_staff_user_id
      AND r.role_name = 'MAINTENANCE'
      AND ur.is_active = TRUE
      AND (ur.expires_at IS NULL OR ur.expires_at > CURRENT_TIMESTAMP)
      AND (
        ur.scope_type = 'GLOBAL' OR
        (ur.scope_type = 'HOSTEL' AND ur.scope_id = v_hostel_id)
      )
  ) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Complaints can only be assigned to active MAINTENANCE staff';
  END IF;
END//

CREATE TRIGGER trg_complaint_assignment_bu
BEFORE UPDATE ON complaint_assignment
FOR EACH ROW
BEGIN
  DECLARE v_staff_user_id INT;
  DECLARE v_hostel_id INT;

  IF NEW.staff_id <> OLD.staff_id OR (NEW.unassigned_at IS NULL AND OLD.unassigned_at IS NOT NULL) THEN
    SELECT user_id INTO v_staff_user_id FROM staff WHERE staff_id = NEW.staff_id;
    SELECT hostel_id INTO v_hostel_id FROM complaint WHERE complaint_id = NEW.complaint_id;

    IF NOT EXISTS (
      SELECT 1
      FROM user_role ur
      JOIN `role` r ON r.role_id = ur.role_id
      WHERE ur.user_id = v_staff_user_id
        AND r.role_name = 'MAINTENANCE'
        AND ur.is_active = TRUE
        AND (ur.expires_at IS NULL OR ur.expires_at > CURRENT_TIMESTAMP)
        AND (
          ur.scope_type = 'GLOBAL' OR
          (ur.scope_type = 'HOSTEL' AND ur.scope_id = v_hostel_id)
        )
    ) THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Complaints can only be assigned to active MAINTENANCE staff';
    END IF;
  END IF;
END//

-- ---------- ROLE EXPIRY (run periodically: CALL sp_expire_roles();) ----------
CREATE PROCEDURE sp_expire_roles()
BEGIN
  DECLARE v_now DATETIME DEFAULT CURRENT_TIMESTAMP;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;

  -- 1. Remove wardens who no longer have a valid WARDEN role for their hostel
  UPDATE hostel h
  JOIN staff s ON s.staff_id = h.warden_id
  SET h.warden_id = NULL
  WHERE EXISTS (
      SELECT 1 FROM user_role ur JOIN `role` r ON r.role_id = ur.role_id
      WHERE ur.user_id = s.user_id AND r.role_name = 'WARDEN'
        AND ur.is_active = TRUE AND ur.expires_at <= v_now
        AND (ur.scope_type = 'GLOBAL' OR (ur.scope_type = 'HOSTEL' AND ur.scope_id = h.hostel_id)))
    AND NOT EXISTS (
      SELECT 1 FROM user_role ur JOIN `role` r ON r.role_id = ur.role_id
      WHERE ur.user_id = s.user_id AND r.role_name = 'WARDEN'
        AND ur.is_active = TRUE AND (ur.expires_at IS NULL OR ur.expires_at > v_now)
        AND (ur.scope_type = 'GLOBAL' OR (ur.scope_type = 'HOSTEL' AND ur.scope_id = h.hostel_id)));

  -- 2. Close assignments of maintenance staff with no valid role for that hostel
  UPDATE complaint_assignment ca
  JOIN staff s ON s.staff_id = ca.staff_id
  JOIN complaint c ON c.complaint_id = ca.complaint_id
  SET ca.unassigned_at = v_now
  WHERE ca.unassigned_at IS NULL
    AND EXISTS (
      SELECT 1 FROM user_role ur JOIN `role` r ON r.role_id = ur.role_id
      WHERE ur.user_id = s.user_id AND r.role_name = 'MAINTENANCE'
        AND ur.is_active = TRUE AND ur.expires_at <= v_now
        AND (ur.scope_type = 'GLOBAL' OR (ur.scope_type = 'HOSTEL' AND ur.scope_id = c.hostel_id)))
    AND NOT EXISTS (
      SELECT 1 FROM user_role ur JOIN `role` r ON r.role_id = ur.role_id
      WHERE ur.user_id = s.user_id AND r.role_name = 'MAINTENANCE'
        AND ur.is_active = TRUE AND (ur.expires_at IS NULL OR ur.expires_at > v_now)
        AND (ur.scope_type = 'GLOBAL' OR (ur.scope_type = 'HOSTEL' AND ur.scope_id = c.hostel_id)));

  -- 3. Deactivate the expired roles
  UPDATE user_role SET is_active = FALSE
  WHERE is_active = TRUE AND expires_at <= v_now;

  COMMIT;
END//

DELIMITER ;

-- =========================================================
-- FIXED LOOKUP VALUES
-- =========================================================
INSERT INTO `role` (role_id, role_name) VALUES
  (1, 'ADMIN'),
  (2, 'STUDENT'),
  (3, 'WARDEN'),
  (4, 'CARETAKER'),
  (5, 'MAINTENANCE'),
  (6, 'HOSTEL_SECRETARY'),
  (7, 'MESS_COMMITTEE'),
  (8, 'MESS_INCHARGE');

INSERT INTO complaint_status (status_id, status_name) VALUES
  (1, 'New'), (2, 'Assigned'), (3, 'In Progress'),
  (4, 'Resolved'), (5, 'Rejected'), (6, 'Reopened');

INSERT INTO complaint_category (category_id, category_name) VALUES
  (1, 'Plumbing'), (2, 'Electrical'), (3, 'Cleaning'),
  (4, 'Furniture'), (5, 'Internet'), (6, 'Other');

INSERT INTO facility (facility_id, facility_name) VALUES
  (1, 'Wi-Fi'), (2, 'Laundry'), (3, 'Gym'),
  (4, 'Library'), (5, 'Common Room'), (6, 'Parking');

-- =========================================================
-- LIMITS THAT CANNOT BE ENFORCED SOLELY BY TRIGGERS (HONEST NOTES)
-- =========================================================
-- 1. READ COMMITTED isolation: Triggers lock parent rows, NOT child tables, so callers
--    MUST set READ COMMITTED on booking/shift transactions to prevent stale COUNT(*)/EXISTS.
-- 2. @current_user_id / @in_complaint_status_trigger: Session variables are cooperative.
--    Grant the Express app user least privileges (no direct INSERT to COMPLAINT_HISTORY).
-- 3. Role expiry (expires_at): Generated columns cannot call NOW(). Run a periodic job
--    or update is_active = FALSE in the backend when expires_at <= NOW() before re-granting.
-- 4. Complaint workflow state transitions (e.g., New -> Resolved): Enforced in Express.