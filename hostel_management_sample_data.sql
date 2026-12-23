-- ============================================================
-- SAMPLE DATA (optional, made-up, for demo and testing)
-- Run once, after hostel_management_schema_fixed.sql.
-- password_hash values are placeholders: nobody can log in with them.
-- ============================================================

USE hostel_management;

START TRANSACTION;

INSERT INTO `USER` (user_id, role_id, email, password_hash) VALUES
  (1, 1, 'admin@example.com',        'PLACEHOLDER'),
  (2, 3, 'warden.a@example.com',     'PLACEHOLDER'),
  (3, 3, 'warden.b@example.com',     'PLACEHOLDER'),
  (4, 4, 'day.a@example.com',        'PLACEHOLDER'),
  (5, 4, 'night.a@example.com',      'PLACEHOLDER'),
  (6, 4, 'day.b@example.com',        'PLACEHOLDER'),
  (7, 4, 'night.b@example.com',      'PLACEHOLDER'),
  (8, 5, 'plumber.a@example.com',    'PLACEHOLDER'),
  (9, 5, 'electrician.b@example.com','PLACEHOLDER'),
  (10, 2, 'student1@example.com',    'PLACEHOLDER'),
  (11, 2, 'student2@example.com',    'PLACEHOLDER'),
  (12, 2, 'student3@example.com',    'PLACEHOLDER');

INSERT INTO HOSTEL (hostel_id, hostel_code, hostel_name, hostel_type, total_floors) VALUES
  (1, 'BH1', 'Boys Hostel 1', 'Boys', 3),
  (2, 'GH1', 'Girls Hostel 1', 'Girls', 4);

INSERT INTO STAFF (staff_id, user_id, hostel_id, staff_name, phone, designation, joining_date) VALUES
  (1, 2, NULL, 'Warden A',      '9000000001', 'Warden',      '2024-06-01'),
  (2, 3, NULL, 'Warden B',      '9000000002', 'Warden',      '2024-06-01'),
  (3, 4, NULL, 'Caretaker A1',  '9000000003', 'Caretaker',   '2025-01-10'),
  (4, 5, NULL, 'Caretaker A2',  '9000000004', 'Caretaker',   '2025-01-10'),
  (5, 6, NULL, 'Caretaker B1',  '9000000005', 'Caretaker',   '2025-02-15'),
  (6, 7, NULL, 'Caretaker B2',  '9000000006', 'Caretaker',   '2025-02-15'),
  (7, 8, 1,    'Plumber A',     '9000000007', 'Plumber',     '2025-03-01'),
  (8, 9, 2,    'Electrician B', '9000000008', 'Electrician', '2025-03-01');

UPDATE HOSTEL SET warden_id = 1 WHERE hostel_id = 1;
UPDATE HOSTEL SET warden_id = 2 WHERE hostel_id = 2;

INSERT INTO CARETAKER (staff_id, hostel_id, shift) VALUES
  (3, 1, 'DAY'), (4, 1, 'NIGHT'), (5, 2, 'DAY'), (6, 2, 'NIGHT');

INSERT INTO ROOM (room_id, hostel_id, room_number, floor_number, capacity, room_type) VALUES
  (1, 1, '101', 1, 2, 'Double'),
  (2, 1, '102', 1, 1, 'Single'),
  (3, 2, '101', 1, 2, 'Double');

INSERT INTO STUDENT (student_id, user_id, student_name, gender, phone, department, year) VALUES
  ('CS2024001', 10, 'Student One',   'Male',   '9100000001', 'Computer Science', 2),
  ('ME2023014', 11, 'Student Two',   'Male',   '9100000002', 'Mechanical',       3),
  ('EC2025007', 12, 'Student Three', 'Female', '9100000003', 'Electronics',      1);

-- Student Two moved from room 101 to room 102.
INSERT INTO ROOM_ALLOCATION (student_id, room_id, allocation_date, vacating_date) VALUES
  ('CS2024001', 1, '2026-07-15', NULL),
  ('ME2023014', 1, '2026-07-15', '2026-09-01'),
  ('ME2023014', 2, '2026-09-01', NULL),
  ('EC2025007', 3, '2026-07-20', NULL);

INSERT INTO HOSTEL_FACILITY (hostel_id, facility_id, availability_status) VALUES
  (1, 1, TRUE), (1, 2, TRUE), (1, 3, FALSE),
  (2, 1, TRUE), (2, 4, TRUE);

INSERT INTO HOSTEL_RULES (hostel_id, rule_title, rule_description) VALUES
  (1, 'Quiet hours', 'Keep noise low after 10 PM.'),
  (2, 'Quiet hours', 'Keep noise low after 10 PM.');

-- Status IDs from hostel_management_schema_fixed.sql:
-- 1 = New, 2 = Assigned, 3 = In Progress, 4 = Resolved,
-- 5 = Rejected, 6 = Reopened.
-- Complaint 2 is a new common-area complaint with no room_id.
INSERT INTO COMPLAINT
  (complaint_id, student_id, hostel_id, room_id, category_id, status_id,
   title, description, location_details, priority, created_at, resolved_at) VALUES
  (1, 'CS2024001', 1, 1,    1, 2, 'Leaking tap', 'The bathroom tap keeps dripping.', NULL, 'High',   '2026-12-20 09:00:00', NULL),
  (2, 'ME2023014', 1, NULL, 3, 1, 'Corridor not cleaned', 'Not cleaned for three days.', 'First floor corridor', 'Medium', '2026-12-21 10:00:00', NULL),
  (3, 'EC2025007', 2, 3,    2, 4, 'Fan not working', 'The ceiling fan does not start.', NULL, 'High',   '2026-12-18 08:00:00', '2026-12-19 15:00:00');

INSERT INTO COMPLAINT_ASSIGNMENT (complaint_id, staff_id, assigned_by_user_id, assigned_at) VALUES
  (1, 7, 4, '2026-12-20 11:00:00'),
  (3, 8, 6, '2026-12-18 09:00:00');

INSERT INTO COMPLAINT_HISTORY
  (complaint_id, old_status_id, new_status_id, changed_by_user_id, remarks, changed_at) VALUES
  (1, NULL, 1, 10, 'Complaint registered',    '2026-12-20 09:00:00'),
  (1, 1,    2, 4,  'Assigned to plumber',     '2026-12-20 11:00:00'),
  (2, NULL, 1, 11, 'Complaint registered',    '2026-12-21 10:00:00'),
  (3, NULL, 1, 12, 'Complaint registered',    '2026-12-18 08:00:00'),
  (3, 1,    2, 6,  'Assigned to electrician', '2026-12-18 09:00:00'),
  (3, 2,    3, 9,  'Work started',            '2026-12-19 14:00:00'),
  (3, 3,    4, 9,  'Capacitor replaced',      '2026-12-19 15:00:00');

INSERT INTO COMPLAINT_COMMENT (complaint_id, user_id, comment_text) VALUES
  (1, 10, 'I am in the room after 4 PM.');

INSERT INTO COMPLAINT_ATTACHMENT (complaint_id, uploaded_by_user_id, file_name, file_path) VALUES
  (1, 10, 'tap.jpg', '/uploads/complaints/1/tap.jpg');

COMMIT;
