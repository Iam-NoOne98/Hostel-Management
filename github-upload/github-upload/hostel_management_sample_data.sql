-- =========================================================
-- HOSTEL MANAGEMENT SYSTEM - SAMPLE DATA (for schema v3)
-- Run ONCE, on a freshly created schema (IDs are hard-coded).
-- ROLE, COMPLAINT_STATUS, COMPLAINT_CATEGORY and FACILITY are
-- already filled by the schema script, so they are not repeated.
--
-- DEVELOPMENT ONLY: every account's password is  Password@123
--
-- @@timestamp is used to back-date rows, so created_at, history
-- and resolved_at values look realistic. It is reset at the end.
-- Run the whole file in one go and stop on the first error.
-- =========================================================
USE hostel_management2;

SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED;
SET @pw = '$2b$10$K55lo3nJov0ZBZdZsRw7iuIJKx/CmQfnDtgLesYNwe/9tv2XlZKIa';
SET @@timestamp = UNIX_TIMESTAMP('2026-07-01 10:00:00');

START TRANSACTION;

-- ---------- USERS ----------
INSERT INTO `user` (user_id, email, password_hash) VALUES
  ( 1, 'admin@hostel.example.com',          @pw),
  ( 2, 'rajesh.sharma@hostel.example.com',  @pw),
  ( 3, 'sunita.verma@hostel.example.com',   @pw),
  ( 4, 'anil.mishra@hostel.example.com',    @pw),
  ( 5, 'ramesh.yadav@hostel.example.com',   @pw),
  ( 6, 'suresh.pal@hostel.example.com',     @pw),
  ( 7, 'mahesh.kumar@hostel.example.com',   @pw),
  ( 8, 'kavita.devi@hostel.example.com',    @pw),
  ( 9, 'meena.kumari@hostel.example.com',   @pw),
  (10, 'dinesh.singh@hostel.example.com',   @pw),
  (11, 'imran.khan@hostel.example.com',     @pw),
  (12, 'vijay.prajapati@hostel.example.com',@pw),
  (13, 'sanjay.gupta@hostel.example.com',   @pw),
  (14, 'aarav.singh@student.example.com',   @pw),
  (15, 'rohan.gupta@student.example.com',   @pw),
  (16, 'vivek.tiwari@student.example.com',  @pw),
  (17, 'arjun.nair@student.example.com',    @pw),
  (18, 'priya.sharma@student.example.com',  @pw),
  (19, 'ananya.mishra@student.example.com', @pw),
  (20, 'sneha.patel@student.example.com',   @pw),
  (21, 'fatima.ansari@student.example.com', @pw),
  (22, 'karan.mehta@student.example.com',   @pw),
  (23, 'isha.roy@student.example.com',      @pw),
  (24, 'aditya.joshi@student.example.com',  @pw),
  (25, 'neha.saxena@student.example.com',   @pw);

-- ---------- HOSTELS (warden is assigned later) ----------
INSERT INTO hostel (hostel_id, hostel_code, hostel_name, hostel_type, total_floors) VALUES
  (1, 'BH1', 'Vivekananda Boys Hostel',  'Boys',  3),
  (2, 'GH1', 'Sarojini Girls Hostel',    'Girls', 3),
  (3, 'CH1', 'Kalam Research Residency', 'Coed',  2);

-- ---------- STAFF (maintenance staff serve all hostels) ----------
INSERT INTO staff (staff_id, user_id, hostel_id, staff_name, phone, designation, joining_date) VALUES
  ( 1,  2, 1,    'Dr. Rajesh Sharma', '9000000001', 'Warden',          '2021-07-15'),
  ( 2,  3, 2,    'Dr. Sunita Verma',  '9000000002', 'Warden',          '2020-08-01'),
  ( 3,  4, 3,    'Dr. Anil Mishra',   '9000000003', 'Warden',          '2022-01-10'),
  ( 4,  5, 1,    'Ramesh Yadav',      '9000000004', 'Caretaker',       '2023-03-01'),
  ( 5,  6, 1,    'Suresh Pal',        '9000000005', 'Caretaker',       '2023-06-12'),
  ( 6,  7, 1,    'Mahesh Kumar',      '9000000006', 'Relief Caretaker','2024-02-05'),
  ( 7,  8, 2,    'Kavita Devi',       '9000000007', 'Caretaker',       '2022-11-20'),
  ( 8,  9, 2,    'Meena Kumari',      '9000000008', 'Caretaker',       '2024-07-01'),
  ( 9, 10, 3,    'Dinesh Singh',      '9000000009', 'Caretaker',       '2025-01-15'),
  (10, 11, NULL, 'Imran Khan',        '9000000010', 'Electrician',     '2022-05-09'),
  (11, 12, NULL, 'Vijay Prajapati',   '9000000011', 'Plumber',         '2021-09-23'),
  (12, 13, NULL, 'Sanjay Gupta',      '9000000012', 'Carpenter',       '2023-10-02');

-- ---------- STUDENTS ----------
INSERT INTO student (student_id, user_id, student_name, gender, phone, department, year) VALUES
  ('STU2023001', 14, 'Aarav Singh',   'Male',   '9100000001', 'Computer Science', 4),
  ('STU2023002', 15, 'Rohan Gupta',   'Male',   '9100000002', 'Mechanical',       4),
  ('STU2024001', 16, 'Vivek Tiwari',  'Male',   '9100000003', 'Electrical',       3),
  ('STU2025001', 17, 'Arjun Nair',    'Male',   '9100000004', 'Civil',            2),
  ('STU2023003', 18, 'Priya Sharma',  'Female', '9100000005', 'Computer Science', 4),
  ('STU2024002', 19, 'Ananya Mishra', 'Female', '9100000006', 'Electronics',      3),
  ('STU2025002', 20, 'Sneha Patel',   'Female', '9100000007', 'Chemical',         2),
  ('STU2026001', 21, 'Fatima Ansari', 'Female', '9100000008', 'Computer Science', 1),
  ('STU2022001', 22, 'Karan Mehta',   'Male',   '9100000009', 'Physics (PhD)',    5),
  ('STU2022002', 23, 'Isha Roy',      'Female', '9100000010', 'Chemistry (PhD)',  5),
  ('STU2026002', 24, 'Aditya Joshi',  'Male',   '9100000011', 'Mechanical',       1),
  ('STU2026003', 25, 'Neha Saxena',   'Female', '9100000012', 'Civil',            1);

-- ---------- USER ROLES ----------
INSERT INTO user_role (user_id, role_id, scope_type, scope_id, assigned_by_user_id) VALUES
  -- Admin
  (1, 1, 'GLOBAL', NULL, NULL),
  -- Wardens
  (2, 3, 'HOSTEL', 1, 1), (3, 3, 'HOSTEL', 2, 1), (4, 3, 'HOSTEL', 3, 1),
  -- Caretakers
  (5, 4, 'HOSTEL', 1, 1), (6, 4, 'HOSTEL', 1, 1), (7, 4, 'HOSTEL', 1, 1),
  (8, 4, 'HOSTEL', 2, 1), (9, 4, 'HOSTEL', 2, 1), (10, 4, 'HOSTEL', 3, 1),
  -- Maintenance
  (11, 5, 'GLOBAL', NULL, 1), (12, 5, 'GLOBAL', NULL, 1), (13, 5, 'GLOBAL', NULL, 1),
  -- Students
  (14, 2, 'GLOBAL', NULL, 1), (15, 2, 'GLOBAL', NULL, 1), (16, 2, 'GLOBAL', NULL, 1),
  (17, 2, 'GLOBAL', NULL, 1), (18, 2, 'GLOBAL', NULL, 1), (19, 2, 'GLOBAL', NULL, 1),
  (20, 2, 'GLOBAL', NULL, 1), (21, 2, 'GLOBAL', NULL, 1), (22, 2, 'GLOBAL', NULL, 1),
  (23, 2, 'GLOBAL', NULL, 1), (24, 2, 'GLOBAL', NULL, 1), (25, 2, 'GLOBAL', NULL, 1),
  -- Hostel secretaries (students with a second role)
  (14, 6, 'HOSTEL', 1, 2), (18, 6, 'HOSTEL', 2, 3);

-- ---------- ASSIGN WARDENS ----------
UPDATE hostel SET warden_id = 1 WHERE hostel_id = 1;
UPDATE hostel SET warden_id = 2 WHERE hostel_id = 2;
UPDATE hostel SET warden_id = 3 WHERE hostel_id = 3;

-- ---------- ROOMS ----------
INSERT INTO room (room_id, hostel_id, room_number, floor_number, capacity, room_type) VALUES
  ( 1, 1, 'G-01', 0, 3, 'Triple'),
  ( 2, 1, '101',  1, 2, 'Double'),
  ( 3, 1, '102',  1, 2, 'Double'),
  ( 4, 1, '201',  2, 1, 'Single'),
  ( 5, 2, 'G-01', 0, 3, 'Triple'),
  ( 6, 2, '101',  1, 2, 'Double'),
  ( 7, 2, '102',  1, 2, 'Double'),
  ( 8, 2, '201',  2, 1, 'Single'),
  ( 9, 3, '101',  1, 1, 'Single'),
  (10, 3, '102',  1, 1, 'Single'),
  (11, 3, '201',  2, 2, 'Double');

-- ---------- ROOM ALLOCATIONS ----------
-- The clock must be on or after every vacating_date (trigger rule)
SET @@timestamp = UNIX_TIMESTAMP('2026-08-01 10:00:00');

INSERT INTO room_allocation
  (student_id, room_id, allocation_date, planned_vacating_date, vacating_date) VALUES
  -- Past allocation: Aarav moved from 101 to 201 on the same day
  ('STU2023001',  2, '2025-07-20', '2026-05-31', '2026-07-15'),
  ('STU2023001',  4, '2026-07-15', '2027-05-31', NULL),
  -- Current allocations
  ('STU2023002',  2, '2026-07-16', '2027-05-31', NULL),
  ('STU2024001',  2, '2026-07-16', '2027-05-31', NULL),
  ('STU2025001',  1, '2026-07-17', '2027-05-31', NULL),
  ('STU2026002',  1, '2026-08-01', '2027-05-31', NULL),
  ('STU2023003',  8, '2026-07-15', '2027-05-31', NULL),
  ('STU2024002',  6, '2026-07-16', '2027-05-31', NULL),
  ('STU2025002',  6, '2026-07-16', '2027-05-31', NULL),
  ('STU2026001',  5, '2026-08-01', '2027-05-31', NULL),
  ('STU2026003',  5, '2026-08-01', '2027-05-31', NULL),
  ('STU2022001',  9, '2026-07-10', '2027-06-30', NULL),
  ('STU2022002', 10, '2026-07-10', '2027-06-30', NULL);

-- ---------- CARETAKERS ----------
SET @@timestamp = UNIX_TIMESTAMP('2026-07-01 10:00:00');

INSERT INTO caretaker (caretaker_id, staff_id, hostel_id, shift) VALUES
  (1, 4, 1, 'DAY'),
  (2, 5, 1, 'NIGHT'),
  (3, 6, 1, 'DAY'),     -- relief
  (4, 7, 2, 'DAY'),
  (5, 8, 2, 'NIGHT'),
  (6, 9, 3, 'DAY');

-- ---------- SHIFT SCHEDULE ----------
SET @@timestamp = UNIX_TIMESTAMP('2026-12-20 17:00:00');

INSERT INTO caretaker_shift_schedule
  (hostel_id, shift, shift_date, scheduled_caretaker_id, replacement_for_caretaker_id,
   schedule_type, status, notes, created_by_user_id) VALUES
  (1, 'DAY',   '2026-12-24', 1, NULL, 'REGULAR',     'COMPLETED', NULL, 2),
  (1, 'NIGHT', '2026-12-24', 2, NULL, 'REGULAR',     'COMPLETED', NULL, 2),
  (2, 'DAY',   '2026-12-24', 4, NULL, 'REGULAR',     'COMPLETED', NULL, 3),
  (2, 'NIGHT', '2026-12-24', 5, NULL, 'REGULAR',     'COMPLETED', NULL, 3),
  (1, 'DAY',   '2026-12-26', 1, NULL, 'REGULAR',     'SCHEDULED', NULL, 2),
  (1, 'NIGHT', '2026-12-26', 2, NULL, 'REGULAR',     'SCHEDULED', NULL, 2),
  (2, 'DAY',   '2026-12-26', 4, NULL, 'REGULAR',     'SCHEDULED', NULL, 3),
  (2, 'NIGHT', '2026-12-26', 5, NULL, 'REGULAR',     'SCHEDULED', NULL, 3),
  (3, 'DAY',   '2026-12-26', 6, NULL, 'REGULAR',     'SCHEDULED', NULL, 4),
  -- Leave, plus the relief caretaker covering it
  (1, 'DAY',   '2026-12-28', 1, NULL, 'LEAVE',       'SCHEDULED', 'Family function', 2),
  (1, 'DAY',   '2026-12-28', 3, 1,    'REPLACEMENT', 'SCHEDULED', 'Covering Ramesh', 2),
  (1, 'NIGHT', '2026-12-28', 2, NULL, 'REGULAR',     'SCHEDULED', NULL, 2);

-- ---------- STAFF SPECIALIZATIONS ----------
INSERT INTO staff_specialization (staff_id, category_id, is_primary, proficiency_note) VALUES
  (10, 2, TRUE,  'Licensed electrician'),
  (10, 5, FALSE, 'Router and LAN cabling'),
  (11, 1, TRUE,  'Pipes, taps and drainage'),
  (11, 3, FALSE, NULL),
  (12, 4, TRUE,  'Beds, desks and cupboards'),
  (12, 6, FALSE, NULL);

-- =========================================================
-- COMPLAINTS (one in each status)
-- Each one is created as New and then moved forward, so that
-- the triggers write COMPLAINT_HISTORY automatically.
-- Status: 1 New, 2 Assigned, 3 In Progress, 4 Resolved,
--         5 Rejected, 6 Reopened
-- =========================================================

-- 1: Resolved (leaking tap)
SET @@timestamp = UNIX_TIMESTAMP('2026-12-05 08:30:00');
SET @current_user_id = 15, @status_change_remarks = 'Complaint raised';
INSERT INTO complaint (complaint_id, student_id, hostel_id, room_id, category_id, status_id,
                       title, description, location_details, priority)
VALUES (1, 'STU2023002', 1, 2, 1, 1, 'Leaking tap in washroom',
        'The tap has been dripping continuously since last night.',
        'Washroom near Room 101', 'Medium');

SET @@timestamp = UNIX_TIMESTAMP('2026-12-05 10:00:00');
SET @current_user_id = 2, @status_change_remarks = 'Assigned to plumber';
INSERT INTO complaint_assignment (complaint_id, staff_id, assigned_by_user_id) VALUES (1, 11, 2);
UPDATE complaint SET status_id = 2 WHERE complaint_id = 1;

SET @@timestamp = UNIX_TIMESTAMP('2026-12-06 11:00:00');
SET @current_user_id = 12, @status_change_remarks = 'Work started';
UPDATE complaint SET status_id = 3 WHERE complaint_id = 1;

SET @@timestamp = UNIX_TIMESTAMP('2026-12-06 14:30:00');
SET @status_change_remarks = 'Washer replaced';
UPDATE complaint SET status_id = 4 WHERE complaint_id = 1;
UPDATE complaint_assignment SET unassigned_at = CURRENT_TIMESTAMP
 WHERE complaint_id = 1 AND unassigned_at IS NULL;

-- 2: Reopened (fan resolved, then failed again)
SET @@timestamp = UNIX_TIMESTAMP('2026-12-10 21:15:00');
SET @current_user_id = 19, @status_change_remarks = 'Complaint raised';
INSERT INTO complaint (complaint_id, student_id, hostel_id, room_id, category_id, status_id,
                       title, description, priority)
VALUES (2, 'STU2024002', 2, 6, 2, 1, 'Ceiling fan not working',
        'The fan makes a noise and then stops.', 'High');

SET @@timestamp = UNIX_TIMESTAMP('2026-12-11 09:00:00');
SET @current_user_id = 3, @status_change_remarks = 'Assigned to electrician';
INSERT INTO complaint_assignment (complaint_id, staff_id, assigned_by_user_id) VALUES (2, 10, 3);
UPDATE complaint SET status_id = 2 WHERE complaint_id = 2;

SET @@timestamp = UNIX_TIMESTAMP('2026-12-12 16:00:00');
SET @current_user_id = 11, @status_change_remarks = 'Capacitor replaced';
UPDATE complaint SET status_id = 4 WHERE complaint_id = 2;

SET @@timestamp = UNIX_TIMESTAMP('2026-12-15 20:00:00');
SET @current_user_id = 19, @status_change_remarks = 'Fan stopped again';
UPDATE complaint SET status_id = 6, resolved_at = NULL WHERE complaint_id = 2;

-- 3: In Progress (Wi-Fi)
SET @@timestamp = UNIX_TIMESTAMP('2026-12-20 19:45:00');
SET @current_user_id = 14, @status_change_remarks = 'Complaint raised';
INSERT INTO complaint (complaint_id, student_id, hostel_id, room_id, category_id, status_id,
                       title, description, location_details, priority)
VALUES (3, 'STU2023001', 1, 4, 5, 1, 'No Wi-Fi on second floor',
        'Wi-Fi has been unavailable on the whole floor since evening.',
        'Second floor corridor', 'Urgent');

SET @@timestamp = UNIX_TIMESTAMP('2026-12-21 09:30:00');
SET @current_user_id = 2, @status_change_remarks = 'Assigned to technician';
INSERT INTO complaint_assignment (complaint_id, staff_id, assigned_by_user_id) VALUES (3, 10, 2);
UPDATE complaint SET status_id = 2 WHERE complaint_id = 3;

SET @@timestamp = UNIX_TIMESTAMP('2026-12-21 12:00:00');
SET @current_user_id = 11, @status_change_remarks = 'Faulty access point found';
UPDATE complaint SET status_id = 3 WHERE complaint_id = 3;

-- 4: Assigned (broken cupboard)
SET @@timestamp = UNIX_TIMESTAMP('2026-12-23 07:50:00');
SET @current_user_id = 22, @status_change_remarks = 'Complaint raised';
INSERT INTO complaint (complaint_id, student_id, hostel_id, room_id, category_id, status_id,
                       title, description, priority)
VALUES (4, 'STU2022001', 3, 9, 4, 1, 'Broken cupboard hinge',
        'The cupboard door has come off its hinge.', 'Low');

SET @@timestamp = UNIX_TIMESTAMP('2026-12-23 11:00:00');
SET @current_user_id = 4, @status_change_remarks = 'Assigned to carpenter';
INSERT INTO complaint_assignment (complaint_id, staff_id, assigned_by_user_id) VALUES (4, 12, 4);
UPDATE complaint SET status_id = 2 WHERE complaint_id = 4;

-- 5: Rejected
SET @@timestamp = UNIX_TIMESTAMP('2026-12-24 18:00:00');
SET @current_user_id = 21, @status_change_remarks = 'Complaint raised';
INSERT INTO complaint (complaint_id, student_id, hostel_id, room_id, category_id, status_id,
                       title, description, priority)
VALUES (5, 'STU2026001', 2, 5, 6, 1, 'Request for personal air cooler',
        'Please provide an air cooler for our room.', 'Low');

SET @@timestamp = UNIX_TIMESTAMP('2026-12-25 10:00:00');
SET @current_user_id = 3, @status_change_remarks = 'Coolers are not provided by the hostel';
UPDATE complaint SET status_id = 5 WHERE complaint_id = 5;

-- 6: New (common area, no room)
SET @@timestamp = UNIX_TIMESTAMP('2026-12-26 09:10:00');
SET @current_user_id = 16, @status_change_remarks = 'Complaint raised';
INSERT INTO complaint (complaint_id, student_id, hostel_id, room_id, category_id, status_id,
                       title, description, location_details, priority)
VALUES (6, 'STU2024001', 1, NULL, 3, 1, 'Common room needs cleaning',
        'The common room has not been cleaned for two days.',
        'Ground floor common room', 'Medium');

SET @current_user_id = NULL, @status_change_remarks = NULL;

-- ---------- COMMENTS AND ATTACHMENTS ----------
INSERT INTO complaint_comment (complaint_id, user_id, comment_text, created_at) VALUES
  (1, 12, 'I will check it tomorrow morning.',            '2026-12-05 12:00:00'),
  (1, 15, 'The leak has stopped. Thank you.',             '2026-12-06 18:00:00'),
  (2, 19, 'The fan stopped working again tonight.',       '2026-12-15 20:02:00'),
  (3, 11, 'A replacement access point has been ordered.', '2026-12-22 15:00:00'),
  (3, 14, 'Any update? We have project submissions.',     '2026-12-24 10:00:00');

INSERT INTO complaint_attachment
  (complaint_id, uploaded_by_user_id, file_name, file_path, uploaded_at) VALUES
  (1, 15, 'leaking_tap.jpg',     '/uploads/complaints/1/leaking_tap.jpg',     '2026-12-05 08:32:00'),
  (4, 22, 'cupboard_hinge.jpg',  '/uploads/complaints/4/cupboard_hinge.jpg',  '2026-12-23 07:52:00'),
  (6, 16, 'common_room.jpg',     '/uploads/complaints/6/common_room.jpg',     '2026-12-26 09:11:00');

-- ---------- FACILITIES AND RULES ----------
-- Facility: 1 Wi-Fi, 2 Laundry, 3 Gym, 4 Library, 5 Common Room, 6 Parking
INSERT INTO hostel_facility (hostel_id, facility_id, availability_status) VALUES
  (1, 1, TRUE), (1, 2, TRUE), (1, 3, TRUE),  (1, 5, TRUE), (1, 6, TRUE),
  (2, 1, TRUE), (2, 2, TRUE), (2, 3, FALSE), (2, 4, TRUE), (2, 5, TRUE),
  (3, 1, TRUE), (3, 2, TRUE), (3, 4, TRUE),  (3, 6, FALSE);

SET @@timestamp = UNIX_TIMESTAMP('2026-07-01 10:00:00');

INSERT INTO hostel_rules (hostel_id, rule_title, rule_description) VALUES
  (1, 'Entry timing',  'Residents must return to the hostel by 10:00 PM.'),
  (1, 'Quiet hours',   'Maintain silence from 11:00 PM to 6:00 AM.'),
  (2, 'Entry timing',  'Residents must return to the hostel by 9:30 PM.'),
  (2, 'Visitors',      'Visitors are allowed only in the visitor lounge.'),
  (3, 'Appliances',    'Heaters and induction cookers are not allowed in rooms.');

-- ---------- NOTICES (hostel_id NULL = all hostels) ----------
INSERT INTO hostel_notice
  (hostel_id, title, body, priority, published_by_user_id,
   published_at, expires_at, is_pinned, is_active) VALUES
  (NULL, 'Hostel fee deadline', 'Pay next semester hostel fees by 10 January 2027.',
   'Important', 1, '2026-12-15 10:00:00', '2027-01-10 23:59:59', TRUE,  TRUE),
  (1, 'Water supply interruption', 'No water on 27 December from 10 AM to 1 PM.',
   'Urgent',    2, '2026-12-25 17:00:00', '2026-12-27 13:00:00', TRUE,  TRUE),
  (2, 'New Year celebration', 'Join us in the common room on 31 December at 8 PM.',
   'Normal',    3, '2026-12-22 12:00:00', '2027-01-01 00:00:00', FALSE, TRUE),
  (3, 'Pest control drive', 'Pest control was carried out on 12 December.',
   'Normal',    4, '2026-12-08 09:00:00', '2026-12-13 00:00:00', FALSE, FALSE);

COMMIT;

SET @@timestamp = DEFAULT;
