/* ==========================================================================
   HostelPortal — Schema-Faithful Demo Data Store (hostel_management_schema_v3.sql)
   Frontend-only prototype state persisted in localStorage with Reset support.
   NOTE: Never treat client-side demo passwords or role checks as real security.
   ========================================================================== */
(function (window) {
  'use strict';

  var STORAGE_KEY = 'hostelportal_v3_demo_state';
  var SESSION_KEY = 'hostelportal_v3_demo_session';
  var SCHEMA_VERSION = 3;

  function buildSeedState() {
    return {
      version: SCHEMA_VERSION,

      // Fixed lookup: ROLE (8 rows; MESS_COMMITTEE & MESS_INCHARGE out of MVP scope)
      roles: [
        { role_id: 1, role_name: 'ADMIN', in_scope: true },
        { role_id: 2, role_name: 'STUDENT', in_scope: true },
        { role_id: 3, role_name: 'WARDEN', in_scope: true },
        { role_id: 4, role_name: 'CARETAKER', in_scope: true },
        { role_id: 5, role_name: 'MAINTENANCE', in_scope: true },
        { role_id: 6, role_name: 'HOSTEL_SECRETARY', in_scope: true },
        { role_id: 7, role_name: 'MESS_COMMITTEE', in_scope: false },
        { role_id: 8, role_name: 'MESS_INCHARGE', in_scope: false }
      ],

      // Fixed lookup: COMPLAINT_CATEGORY
      categories: [
        { category_id: 1, category_name: 'Plumbing', description: 'Leaks, taps, drains, water supply, and washroom fixtures' },
        { category_id: 2, category_name: 'Electrical', description: 'Fans, lights, sockets, switches, and MCB issues' },
        { category_id: 3, category_name: 'Cleaning', description: 'Housekeeping, corridors, washrooms, and waste disposal' },
        { category_id: 4, category_name: 'Furniture', description: 'Beds, desks, chairs, cupboards, doors, and latches' },
        { category_id: 5, category_name: 'Internet', description: 'Hostel Wi-Fi access points, LAN ports, and connectivity' },
        { category_id: 6, category_name: 'Other', description: 'General hostel maintenance or miscellaneous requests' }
      ],

      // Fixed lookup: COMPLAINT_STATUS
      statuses: [
        { status_id: 1, status_name: 'New' },
        { status_id: 2, status_name: 'Assigned' },
        { status_id: 3, status_name: 'In Progress' },
        { status_id: 4, status_name: 'Resolved' },
        { status_id: 5, status_name: 'Rejected' },
        { status_id: 6, status_name: 'Reopened' }
      ],

      // Fixed lookup: FACILITY
      facilities: [
        { facility_id: 1, facility_name: 'Wi-Fi', description: 'Campus-managed wireless internet across all blocks' },
        { facility_id: 2, facility_name: 'Laundry', description: 'Shared automatic washing machines and drying bay' },
        { facility_id: 3, facility_name: 'Gym', description: 'Indoor fitness and cardio room' },
        { facility_id: 4, facility_name: 'Library', description: 'Quiet study hall and reading room' },
        { facility_id: 5, facility_name: 'Common Room', description: 'Indoor seating, TV, and table games area' },
        { facility_id: 6, facility_name: 'Parking', description: 'Two-wheeler and bicycle parking shed' }
      ],

      // USER (no role_id, no avatar column, no full_name — lives in STUDENT/STAFF)
      users: [
        { user_id: 1, email: 'admin@campus.edu', demo_pass: 'admin123', is_active: true, display_label: 'Dr. R. Kulkarni', created_at: '2026-07-01 09:00:00' },
        { user_id: 2, email: 'student@campus.edu', demo_pass: 'student123', is_active: true, created_at: '2026-07-15 10:15:00' },
        { user_id: 3, email: 'priya.nair@campus.edu', demo_pass: 'student123', is_active: true, created_at: '2026-07-15 10:20:00' },
        { user_id: 4, email: 'ananya.iyer@campus.edu', demo_pass: 'student123', is_active: true, created_at: '2026-07-15 10:35:00' },
        { user_id: 5, email: 'kabir.mehta@campus.edu', demo_pass: 'student123', is_active: true, created_at: '2026-07-15 10:42:00' },
        { user_id: 6, email: 'rohan.verma@campus.edu', demo_pass: 'student123', is_active: true, created_at: '2026-07-15 11:00:00' },
        { user_id: 7, email: 'warden@campus.edu', demo_pass: 'warden123', is_active: true, created_at: '2026-06-10 08:30:00' },
        { user_id: 8, email: 'warden.ramanujan@campus.edu', demo_pass: 'warden123', is_active: true, created_at: '2026-06-10 08:40:00' },
        { user_id: 9, email: 'caretaker@campus.edu', demo_pass: 'caretaker123', is_active: true, created_at: '2026-06-12 09:00:00' },
        { user_id: 10, email: 'caretaker.night@campus.edu', demo_pass: 'caretaker123', is_active: true, created_at: '2026-06-12 09:15:00' },
        { user_id: 11, email: 'maintenance@campus.edu', demo_pass: 'staff123', is_active: true, created_at: '2026-06-15 09:00:00' },
        { user_id: 12, email: 'suresh.yadav@campus.edu', demo_pass: 'staff123', is_active: true, created_at: '2026-06-15 09:10:00' },
        { user_id: 13, email: 'manoj.patel@campus.edu', demo_pass: 'staff123', is_active: true, created_at: '2026-06-15 09:20:00' },
        { user_id: 14, email: 'deepak.kumar@campus.edu', demo_pass: 'staff123', is_active: true, created_at: '2026-06-16 10:00:00' },
        { user_id: 15, email: 'secretary@campus.edu', demo_pass: 'secretary123', is_active: true, created_at: '2026-07-18 11:00:00' },
        { user_id: 16, email: 'multi@campus.edu', demo_pass: 'multi123', is_active: true, created_at: '2026-07-18 11:30:00' },
        { user_id: 17, email: 'inactive@campus.edu', demo_pass: 'inactive123', is_active: false, created_at: '2025-07-10 09:00:00' }
      ],

      // HOSTEL
      hostels: [
        { hostel_id: 1, warden_id: 1, hostel_code: 'TGH', hostel_name: 'Tagore Hall', hostel_type: 'Boys', total_floors: 4, created_at: '2024-01-10 09:00:00' },
        { hostel_id: 2, warden_id: 2, hostel_code: 'RMB', hostel_name: 'Ramanujan Block', hostel_type: 'Boys', total_floors: 4, created_at: '2024-01-10 09:10:00' },
        { hostel_id: 3, warden_id: null, hostel_code: 'SGH', hostel_name: 'Sarojini Girls Hostel', hostel_type: 'Girls', total_floors: 5, created_at: '2024-01-10 09:20:00' },
        { hostel_id: 4, warden_id: null, hostel_code: 'VSW', hostel_name: 'Visvesvaraya Wing', hostel_type: 'Coed', total_floors: 3, created_at: '2024-01-10 09:30:00' }
      ],

      // STAFF
      staff: [
        { staff_id: 1, user_id: 7, hostel_id: 1, staff_name: 'Dr. S. Menon', phone: '9820100101', designation: 'Chief Warden', joining_date: '2021-07-01' },
        { staff_id: 2, user_id: 8, hostel_id: 2, staff_name: 'Dr. Anita Rao', phone: '9820100102', designation: 'Warden', joining_date: '2022-01-15' },
        { staff_id: 3, user_id: 9, hostel_id: 1, staff_name: 'Vikram Pandey', phone: '9820100103', designation: 'Day Caretaker', joining_date: '2020-08-05' },
        { staff_id: 4, user_id: 10, hostel_id: 1, staff_name: 'Harish Nair', phone: '9820100104', designation: 'Night Caretaker', joining_date: '2021-11-12' },
        { staff_id: 5, user_id: 11, hostel_id: 1, staff_name: 'Rajesh Verma', phone: '9820100105', designation: 'Senior Electrician', joining_date: '2019-06-20' },
        { staff_id: 6, user_id: 12, hostel_id: 1, staff_name: 'Suresh Yadav', phone: '9820100106', designation: 'Plumber', joining_date: '2021-03-11' },
        { staff_id: 7, user_id: 13, hostel_id: 1, staff_name: 'Manoj Patel', phone: '9820100107', designation: 'Carpenter', joining_date: '2020-02-03' },
        { staff_id: 8, user_id: 14, hostel_id: 2, staff_name: 'Deepak Kumar', phone: '9820100108', designation: 'Network Technician', joining_date: '2023-01-09' }
      ],

      // STAFF_SPECIALIZATION
      specializations: [
        { staff_id: 5, category_id: 2, is_primary: true, proficiency_note: 'MCB panels, fan regulators, corridor lighting' },
        { staff_id: 5, category_id: 5, is_primary: false, proficiency_note: 'Access point power resets' },
        { staff_id: 6, category_id: 1, is_primary: true, proficiency_note: 'Pipelines, geysers, flush cisterns' },
        { staff_id: 6, category_id: 3, is_primary: false, proficiency_note: 'Washroom drain unclogging' },
        { staff_id: 7, category_id: 4, is_primary: true, proficiency_note: 'Beds, study desks, door locks & hinges' },
        { staff_id: 7, category_id: 6, is_primary: false, proficiency_note: 'General structural repairs' },
        { staff_id: 8, category_id: 5, is_primary: true, proficiency_note: 'Campus Wi-Fi APs and LAN patching' }
      ],

      // STUDENT (student_id is roll number PK)
      students: [
        { student_id: 'CS23B014', user_id: 2, student_name: 'Aarav Sharma', gender: 'Male', phone: '9876501001', department: 'Computer Science', year: 3 },
        { student_id: 'EC24B029', user_id: 3, student_name: 'Priya Nair', gender: 'Female', phone: '9876501002', department: 'Electronics', year: 2 },
        { student_id: 'ME22B007', user_id: 4, student_name: 'Ananya Iyer', gender: 'Female', phone: '9876501003', department: 'Mechanical', year: 4 },
        { student_id: 'CE23B041', user_id: 5, student_name: 'Kabir Mehta', gender: 'Male', phone: '9876501004', department: 'Civil', year: 3 },
        { student_id: 'CS22B033', user_id: 6, student_name: 'Rohan Verma', gender: 'Male', phone: '9876501005', department: 'Computer Science', year: 4 },
        { student_id: 'EE23B019', user_id: 15, student_name: 'Neha Kulkarni', gender: 'Female', phone: '9876501006', department: 'Electrical', year: 3 },
        { student_id: 'CS24B052', user_id: 16, student_name: 'Kiran Desai', gender: 'Male', phone: '9876501007', department: 'Computer Science', year: 2 }
      ],

      // USER_ROLE (all access lives here; GLOBAL has scope_id null)
      user_roles: [
        { user_role_id: 1, user_id: 1, role_id: 1, scope_type: 'GLOBAL', scope_id: null, is_active: true, assigned_at: '2026-07-01 09:00:00', expires_at: null, revoked_at: null },
        { user_role_id: 2, user_id: 2, role_id: 2, scope_type: 'HOSTEL', scope_id: 1, is_active: true, assigned_at: '2026-07-15 10:15:00', expires_at: null, revoked_at: null },
        { user_role_id: 3, user_id: 3, role_id: 2, scope_type: 'HOSTEL', scope_id: 3, is_active: true, assigned_at: '2026-07-15 10:20:00', expires_at: null, revoked_at: null },
        { user_role_id: 4, user_id: 4, role_id: 2, scope_type: 'HOSTEL', scope_id: 3, is_active: true, assigned_at: '2026-07-15 10:35:00', expires_at: null, revoked_at: null },
        { user_role_id: 5, user_id: 5, role_id: 2, scope_type: 'HOSTEL', scope_id: 1, is_active: true, assigned_at: '2026-07-15 10:42:00', expires_at: null, revoked_at: null },
        { user_role_id: 6, user_id: 6, role_id: 2, scope_type: 'HOSTEL', scope_id: 2, is_active: true, assigned_at: '2026-07-15 11:00:00', expires_at: null, revoked_at: null },
        { user_role_id: 7, user_id: 7, role_id: 3, scope_type: 'HOSTEL', scope_id: 1, is_active: true, assigned_at: '2026-06-10 08:30:00', expires_at: null, revoked_at: null },
        { user_role_id: 8, user_id: 8, role_id: 3, scope_type: 'HOSTEL', scope_id: 2, is_active: true, assigned_at: '2026-06-10 08:40:00', expires_at: null, revoked_at: null },
        { user_role_id: 9, user_id: 9, role_id: 4, scope_type: 'HOSTEL', scope_id: 1, is_active: true, assigned_at: '2026-06-12 09:00:00', expires_at: null, revoked_at: null },
        { user_role_id: 10, user_id: 10, role_id: 4, scope_type: 'HOSTEL', scope_id: 1, is_active: true, assigned_at: '2026-06-12 09:15:00', expires_at: null, revoked_at: null },
        { user_role_id: 11, user_id: 11, role_id: 5, scope_type: 'HOSTEL', scope_id: 1, is_active: true, assigned_at: '2026-06-15 09:00:00', expires_at: null, revoked_at: null },
        { user_role_id: 12, user_id: 12, role_id: 5, scope_type: 'HOSTEL', scope_id: 1, is_active: true, assigned_at: '2026-06-15 09:10:00', expires_at: null, revoked_at: null },
        { user_role_id: 13, user_id: 13, role_id: 5, scope_type: 'HOSTEL', scope_id: 1, is_active: true, assigned_at: '2026-06-15 09:20:00', expires_at: null, revoked_at: null },
        { user_role_id: 14, user_id: 14, role_id: 5, scope_type: 'HOSTEL', scope_id: 2, is_active: true, assigned_at: '2026-06-16 10:00:00', expires_at: null, revoked_at: null },
        { user_role_id: 15, user_id: 15, role_id: 6, scope_type: 'HOSTEL', scope_id: 1, is_active: true, assigned_at: '2026-07-18 11:00:00', expires_at: '2027-06-30 23:59:59', revoked_at: null },
        // Multi-role user (triggers Role Selection modal on login; MESS role ignored!)
        { user_role_id: 16, user_id: 16, role_id: 2, scope_type: 'HOSTEL', scope_id: 1, is_active: true, assigned_at: '2026-07-18 11:30:00', expires_at: null, revoked_at: null },
        { user_role_id: 17, user_id: 16, role_id: 6, scope_type: 'HOSTEL', scope_id: 1, is_active: true, assigned_at: '2026-07-18 11:35:00', expires_at: '2027-06-30 23:59:59', revoked_at: null },
        { user_role_id: 18, user_id: 16, role_id: 7, scope_type: 'MESS', scope_id: 1, is_active: true, assigned_at: '2026-07-18 11:40:00', expires_at: null, revoked_at: null },
        // Expired role sample (demonstrates expiry filter)
        { user_role_id: 19, user_id: 2, role_id: 6, scope_type: 'HOSTEL', scope_id: 1, is_active: true, assigned_at: '2025-07-01 09:00:00', expires_at: '2026-05-31 23:59:59', revoked_at: null },
        // Inactive user role
        { user_role_id: 20, user_id: 17, role_id: 2, scope_type: 'HOSTEL', scope_id: 1, is_active: false, assigned_at: '2025-07-10 09:00:00', expires_at: null, revoked_at: '2026-06-01 12:00:00' }
      ],

      // ROOM
      rooms: [
        { room_id: 101, hostel_id: 1, room_number: 'B-204', floor_number: 2, capacity: 2, room_type: 'Double' },
        { room_id: 102, hostel_id: 1, room_number: 'B-108', floor_number: 1, capacity: 2, room_type: 'Double' },
        { room_id: 103, hostel_id: 1, room_number: 'A-102', floor_number: 1, capacity: 3, room_type: 'Triple' },
        { room_id: 104, hostel_id: 1, room_number: 'C-301', floor_number: 3, capacity: 1, room_type: 'Single' },
        { room_id: 201, hostel_id: 2, room_number: 'R-302', floor_number: 3, capacity: 2, room_type: 'Double' },
        { room_id: 202, hostel_id: 2, room_number: 'R-114', floor_number: 1, capacity: 2, room_type: 'Double' },
        { room_id: 301, hostel_id: 3, room_number: 'S-209', floor_number: 2, capacity: 2, room_type: 'Double' },
        { room_id: 302, hostel_id: 3, room_number: 'S-405', floor_number: 4, capacity: 2, room_type: 'Double' },
        { room_id: 401, hostel_id: 4, room_number: 'V-101', floor_number: 1, capacity: 2, room_type: 'Double' }
      ],

      // ROOM_ALLOCATION (vacating_date null = active)
      allocations: [
        { allocation_id: 1, student_id: 'CS23B014', room_id: 101, allocation_date: '2026-07-20', planned_vacating_date: '2027-05-31', vacating_date: null },
        { allocation_id: 2, student_id: 'CE23B041', room_id: 102, allocation_date: '2026-07-20', planned_vacating_date: '2027-05-31', vacating_date: null },
        { allocation_id: 3, student_id: 'CS24B052', room_id: 101, allocation_date: '2026-07-21', planned_vacating_date: '2027-05-31', vacating_date: null },
        { allocation_id: 4, student_id: 'CS22B033', room_id: 201, allocation_date: '2026-07-20', planned_vacating_date: '2027-05-31', vacating_date: null },
        { allocation_id: 5, student_id: 'EC24B029', room_id: 301, allocation_date: '2026-07-20', planned_vacating_date: '2027-05-31', vacating_date: null },
        { allocation_id: 6, student_id: 'ME22B007', room_id: 302, allocation_date: '2026-07-20', planned_vacating_date: '2027-05-31', vacating_date: null },
        { allocation_id: 7, student_id: 'EE23B019', room_id: 301, allocation_date: '2026-07-22', planned_vacating_date: '2027-05-31', vacating_date: null },
        // Historical past allocation for Aarav Sharma
        { allocation_id: 8, student_id: 'CS23B014', room_id: 103, allocation_date: '2025-07-18', planned_vacating_date: '2026-05-31', vacating_date: '2026-05-29' }
      ],

      // CARETAKER
      caretakers: [
        { caretaker_id: 1, staff_id: 3, hostel_id: 1, shift: 'DAY', is_active: true, started_at: '2025-07-01 08:00:00', ended_at: null },
        { caretaker_id: 2, staff_id: 4, hostel_id: 1, shift: 'NIGHT', is_active: true, started_at: '2025-07-01 20:00:00', ended_at: null }
      ],

      // CARETAKER_SHIFT_SCHEDULE
      shift_schedule: [
        { schedule_id: 1, hostel_id: 1, shift: 'DAY', shift_date: '2026-12-24', scheduled_caretaker_id: 1, replacement_for_caretaker_id: null, schedule_type: 'REGULAR', status: 'SCHEDULED', notes: '08:00 AM – 08:00 PM regular duty', created_by_user_id: 7 },
        { schedule_id: 2, hostel_id: 1, shift: 'NIGHT', shift_date: '2026-12-24', scheduled_caretaker_id: 2, replacement_for_caretaker_id: null, schedule_type: 'REGULAR', status: 'SCHEDULED', notes: '08:00 PM – 08:00 AM night watch', created_by_user_id: 7 },
        { schedule_id: 3, hostel_id: 1, shift: 'DAY', shift_date: '2026-12-25', scheduled_caretaker_id: 1, replacement_for_caretaker_id: null, schedule_type: 'REGULAR', status: 'SCHEDULED', notes: 'Morning inspection & handover', created_by_user_id: 7 }
      ],

      // COMPLAINT
      complaints: [
        {
          complaint_id: 418,
          display_code: 'CMP-2026-0418',
          student_id: 'CS23B014',
          hostel_id: 1,
          room_id: 101,
          category_id: 2,
          status_id: 3,
          title: 'Ceiling fan regulator sparking',
          description: 'The wall-mounted ceiling fan regulator produces visible sparks and a mild burning smell whenever switched to speed 3 or above. Requesting urgent inspection and replacement.',
          location_details: 'Room B-204, wall switchboard near study desk',
          priority: 'Urgent',
          created_at: '2026-12-24 09:15:00',
          updated_at: '2026-12-24 10:05:00',
          resolved_at: null
        },
        {
          complaint_id: 417,
          display_code: 'CMP-2026-0417',
          student_id: 'CS22B033',
          hostel_id: 2,
          room_id: 201,
          category_id: 1,
          status_id: 3,
          title: 'Washbasin pipe leaking under sink',
          description: 'Continuous slow drip from the PVC trap under the attached washbasin, creating standing water on the bathroom floor.',
          location_details: 'Room R-302, washbasin drain trap',
          priority: 'Medium',
          created_at: '2026-12-24 08:20:00',
          updated_at: '2026-12-24 09:40:00',
          resolved_at: null
        },
        {
          complaint_id: 416,
          display_code: 'CMP-2026-0416',
          student_id: 'ME22B007',
          hostel_id: 3,
          room_id: 302,
          category_id: 5,
          status_id: 1,
          title: 'Wi-Fi access point dropping frequently',
          description: 'Signal drops every 15–20 minutes on the 4th floor west corridor. Laptops fail to reconnect until toggling wireless off and on.',
          location_details: '4th Floor West Corridor outside S-405',
          priority: 'Low',
          created_at: '2026-12-23 18:10:00',
          updated_at: '2026-12-23 18:10:00',
          resolved_at: null
        },
        {
          complaint_id: 415,
          display_code: 'CMP-2026-0415',
          student_id: 'CS23B014',
          hostel_id: 1,
          room_id: 101,
          category_id: 5,
          status_id: 1,
          title: 'Slow Wi-Fi on 2nd floor wing',
          description: 'Throughput drops below 2 Mbps during evening study hours (7 PM to 11 PM). LAN port in Room B-204 also shows no link.',
          location_details: 'Room B-204 and 2nd floor corridor AP',
          priority: 'Medium',
          created_at: '2026-12-20 19:30:00',
          updated_at: '2026-12-20 19:30:00',
          resolved_at: null
        },
        {
          complaint_id: 414,
          display_code: 'CMP-2026-0414',
          student_id: 'CE23B041',
          hostel_id: 1,
          room_id: 102,
          category_id: 1,
          status_id: 2,
          title: 'Geyser thermostat not cutting off',
          description: 'Bathroom water heater stays on continuously and overheats after 10 minutes. Switched off manually for safety.',
          location_details: 'Room B-108, common floor bathroom bay',
          priority: 'High',
          created_at: '2026-12-23 07:45:00',
          updated_at: '2026-12-23 11:00:00',
          resolved_at: null
        },
        {
          complaint_id: 413,
          display_code: 'CMP-2026-0413',
          student_id: 'CS24B052',
          hostel_id: 1,
          room_id: null,
          category_id: 2,
          status_id: 2,
          title: 'Flickering LED tube light near stairs',
          description: 'Corridor emergency tube light flickers continuously at night on the 2nd floor stairwell landing.',
          location_details: '2nd Floor Stairwell, Block B',
          priority: 'Medium',
          created_at: '2026-12-22 20:15:00',
          updated_at: '2026-12-23 09:00:00',
          resolved_at: null
        },
        {
          complaint_id: 412,
          display_code: 'CMP-2026-0412',
          student_id: 'CE23B041',
          hostel_id: 1,
          room_id: 102,
          category_id: 4,
          status_id: 4,
          title: 'Door latch alignment issue',
          description: 'The main room door bolt catches on the striker plate and requires forceful lifting to lock properly.',
          location_details: 'Room B-108, entrance door frame',
          priority: 'Medium',
          created_at: '2026-12-21 14:20:00',
          updated_at: '2026-12-22 16:45:00',
          resolved_at: '2026-12-22 16:45:00'
        },
        {
          complaint_id: 411,
          display_code: 'CMP-2026-0411',
          student_id: 'EC24B029',
          hostel_id: 3,
          room_id: 301,
          category_id: 3,
          status_id: 4,
          title: 'Corridor water cooler tray cleaning',
          description: 'Drain tray beneath the 2nd floor drinking water cooler needs deep cleaning and algae removal.',
          location_details: '2nd Floor Corridor, near S-209',
          priority: 'Low',
          created_at: '2026-12-19 10:00:00',
          updated_at: '2026-12-20 12:15:00',
          resolved_at: '2026-12-20 12:15:00'
        },
        {
          complaint_id: 409,
          display_code: 'CMP-2026-0409',
          student_id: 'CS23B014',
          hostel_id: 1,
          room_id: 101,
          category_id: 4,
          status_id: 4,
          title: 'Study desk drawer hinge loose',
          description: 'Left study desk drawer tilted off its sliding rail after the wooden side bracket loosened.',
          location_details: 'Room B-204, desk A',
          priority: 'Low',
          created_at: '2026-12-12 11:30:00',
          updated_at: '2026-12-13 15:20:00',
          resolved_at: '2026-12-13 15:20:00'
        },
        {
          complaint_id: 408,
          display_code: 'CMP-2026-0408',
          student_id: 'CS24B052',
          hostel_id: 1,
          room_id: null,
          category_id: 3,
          status_id: 6,
          title: 'Garbage bin overflow near Block B lobby',
          description: 'Recycled waste bins were cleared yesterday morning but odor and spillage returned near the stairwell entrance.',
          location_details: 'Block B ground floor lobby',
          priority: 'High',
          created_at: '2026-12-18 09:00:00',
          updated_at: '2026-12-23 14:30:00',
          resolved_at: null
        }
      ],

      // COMPLAINT_ASSIGNMENT (unassigned_at null = active)
      assignments: [
        { assignment_id: 1, complaint_id: 418, staff_id: 5, assigned_by_user_id: 7, assigned_at: '2026-12-24 09:30:00', unassigned_at: null },
        { assignment_id: 2, complaint_id: 417, staff_id: 8, assigned_by_user_id: 8, assigned_at: '2026-12-24 09:00:00', unassigned_at: null },
        { assignment_id: 3, complaint_id: 414, staff_id: 6, assigned_by_user_id: 7, assigned_at: '2026-12-23 11:00:00', unassigned_at: null },
        { assignment_id: 4, complaint_id: 413, staff_id: 5, assigned_by_user_id: 7, assigned_at: '2026-12-23 09:00:00', unassigned_at: null },
        { assignment_id: 5, complaint_id: 412, staff_id: 7, assigned_by_user_id: 7, assigned_at: '2026-12-21 16:00:00', unassigned_at: null },
        { assignment_id: 6, complaint_id: 409, staff_id: 7, assigned_by_user_id: 7, assigned_at: '2026-12-12 14:00:00', unassigned_at: null }
      ],

      // COMPLAINT_HISTORY (audit log generated on status change)
      history: [
        { history_id: 1, complaint_id: 418, old_status_id: null, new_status_id: 1, changed_by_user_id: 2, remarks: 'Submitted with Urgent priority due to sparking.', changed_at: '2026-12-24 09:15:00' },
        { history_id: 2, complaint_id: 418, old_status_id: 1, new_status_id: 2, changed_by_user_id: 7, remarks: 'Escalated to Urgent. Caretaker instructed to isolate fan MCB until Rajesh Verma replaces the regulator.', changed_at: '2026-12-24 09:30:00' },
        { history_id: 3, complaint_id: 418, old_status_id: 2, new_status_id: 3, changed_by_user_id: 11, remarks: 'Replacement step-regulator issued from electrical store. On-site work started.', changed_at: '2026-12-24 10:05:00' },
        { history_id: 4, complaint_id: 417, old_status_id: null, new_status_id: 1, changed_by_user_id: 6, remarks: 'Reported sink trap leak.', changed_at: '2026-12-24 08:20:00' },
        { history_id: 5, complaint_id: 417, old_status_id: 1, new_status_id: 3, changed_by_user_id: 8, remarks: 'Assigned inspection and gasket replacement.', changed_at: '2026-12-24 09:40:00' },
        { history_id: 6, complaint_id: 416, old_status_id: null, new_status_id: 1, changed_by_user_id: 4, remarks: 'Intermittent Wi-Fi drop in 4th floor west wing.', changed_at: '2026-12-23 18:10:00' },
        { history_id: 7, complaint_id: 415, old_status_id: null, new_status_id: 1, changed_by_user_id: 2, remarks: 'Logged speed drop during peak hours.', changed_at: '2026-12-20 19:30:00' },
        { history_id: 8, complaint_id: 414, old_status_id: null, new_status_id: 1, changed_by_user_id: 5, remarks: 'Thermostat fault reported.', changed_at: '2026-12-23 07:45:00' },
        { history_id: 9, complaint_id: 414, old_status_id: 1, new_status_id: 2, changed_by_user_id: 7, remarks: 'Assigned to plumber Suresh Yadav.', changed_at: '2026-12-23 11:00:00' },
        { history_id: 10, complaint_id: 413, old_status_id: null, new_status_id: 1, changed_by_user_id: 16, remarks: 'Reported stairwell lighting flicker.', changed_at: '2026-12-22 20:15:00' },
        { history_id: 11, complaint_id: 413, old_status_id: 1, new_status_id: 2, changed_by_user_id: 7, remarks: 'Assigned to Senior Electrician Rajesh Verma.', changed_at: '2026-12-23 09:00:00' },
        { history_id: 12, complaint_id: 412, old_status_id: null, new_status_id: 1, changed_by_user_id: 5, remarks: 'Door bolt misalignment.', changed_at: '2026-12-21 14:20:00' },
        { history_id: 13, complaint_id: 412, old_status_id: 1, new_status_id: 2, changed_by_user_id: 7, remarks: 'Assigned to carpenter Manoj Patel.', changed_at: '2026-12-21 16:00:00' },
        { history_id: 14, complaint_id: 412, old_status_id: 2, new_status_id: 4, changed_by_user_id: 13, remarks: 'Realigned striker plate and tightened hinge screws.', changed_at: '2026-12-22 16:45:00' },
        { history_id: 15, complaint_id: 411, old_status_id: null, new_status_id: 4, changed_by_user_id: 1, remarks: 'Deep-cleaned and sanitized cooler tray.', changed_at: '2026-12-20 12:15:00' },
        { history_id: 16, complaint_id: 409, old_status_id: null, new_status_id: 1, changed_by_user_id: 2, remarks: 'Desk drawer loose.', changed_at: '2026-12-12 11:30:00' },
        { history_id: 17, complaint_id: 409, old_status_id: 1, new_status_id: 4, changed_by_user_id: 13, remarks: 'Replaced sliding bracket and tested drawer.', changed_at: '2026-12-13 15:20:00' },
        { history_id: 18, complaint_id: 408, old_status_id: null, new_status_id: 1, changed_by_user_id: 16, remarks: 'Lobby bin overflow.', changed_at: '2026-12-18 09:00:00' },
        { history_id: 19, complaint_id: 408, old_status_id: 1, new_status_id: 4, changed_by_user_id: 7, remarks: 'Housekeeping cleared bins.', changed_at: '2026-12-19 10:30:00' },
        { history_id: 20, complaint_id: 408, old_status_id: 4, new_status_id: 6, changed_by_user_id: 16, remarks: 'Issue recurred within 48 hours; needs larger bin liner and daily pickup.', changed_at: '2026-12-23 14:30:00' }
      ],

      // COMPLAINT_COMMENT
      comments: [
        { comment_id: 1, complaint_id: 418, user_id: 9, comment_text: 'Inspected Room B-204 and isolated the fan MCB circuit. Informed Aarav to keep it switched off until replacement completes.', created_at: '2026-12-24 09:42:00' },
        { comment_id: 2, complaint_id: 418, user_id: 11, comment_text: 'Picked up a new modular step regulator from the maintenance store. Reaching Block B within 10 minutes.', created_at: '2026-12-24 10:08:00' },
        { comment_id: 3, complaint_id: 415, user_id: 2, comment_text: 'Checked from two devices; issue only happens after 7 PM.', created_at: '2026-12-21 21:05:00' },
        { comment_id: 4, complaint_id: 408, user_id: 9, comment_text: 'Requested an extra covered bin from the housekeeping supervisor.', created_at: '2026-12-23 15:10:00' }
      ],

      // COMPLAINT_ATTACHMENT (metadata only per prototype boundary)
      attachments: [
        { attachment_id: 1, complaint_id: 418, uploaded_by_user_id: 2, file_name: 'regulator_scorch_mark.jpg', file_path: '/uploads/prototype/regulator_scorch_mark.jpg', uploaded_at: '2026-12-24 09:15:00' },
        { attachment_id: 2, complaint_id: 414, uploaded_by_user_id: 5, file_name: 'geyser_thermostat_label.png', file_path: '/uploads/prototype/geyser_thermostat_label.png', uploaded_at: '2026-12-23 07:48:00' }
      ],

      // HOSTEL_FACILITY
      hostel_facilities: [
        { hostel_facility_id: 1, hostel_id: 1, facility_id: 1, availability_status: true },
        { hostel_facility_id: 2, hostel_id: 1, facility_id: 2, availability_status: true },
        { hostel_facility_id: 3, hostel_id: 1, facility_id: 3, availability_status: true },
        { hostel_facility_id: 4, hostel_id: 1, facility_id: 4, availability_status: true },
        { hostel_facility_id: 5, hostel_id: 1, facility_id: 5, availability_status: true },
        { hostel_facility_id: 6, hostel_id: 1, facility_id: 6, availability_status: false },
        { hostel_facility_id: 7, hostel_id: 2, facility_id: 1, availability_status: true },
        { hostel_facility_id: 8, hostel_id: 2, facility_id: 2, availability_status: true },
        { hostel_facility_id: 9, hostel_id: 2, facility_id: 4, availability_status: true },
        { hostel_facility_id: 10, hostel_id: 3, facility_id: 1, availability_status: true },
        { hostel_facility_id: 11, hostel_id: 3, facility_id: 5, availability_status: true }
      ],

      // HOSTEL_RULES
      rules: [
        { rule_id: 1, hostel_id: 1, rule_title: 'Quiet Hours Policy', rule_description: 'Maintain low noise levels in corridors and rooms between 10:30 PM and 6:00 AM daily.', created_at: '2026-07-01 10:00:00' },
        { rule_id: 2, hostel_id: 1, rule_title: 'Electrical Appliance Safety', rule_description: 'High-wattage heating coils and unauthorized extension boards are prohibited; report sparking outlets immediately.', created_at: '2026-07-01 10:05:00' },
        { rule_id: 3, hostel_id: 1, rule_title: 'Room Inspection & Cleanliness', rule_description: 'Keep balconies and study areas tidy. Report plumbing or pest issues via the portal before damage escalates.', created_at: '2026-07-05 11:00:00' },
        { rule_id: 4, hostel_id: 2, rule_title: 'Visitor Entry Hours', rule_description: 'Non-resident visitors are permitted only in the common room until 7:00 PM with prior register entry.', created_at: '2026-07-01 10:15:00' }
      ],

      // HOSTEL_NOTICE (hostel_id null = global notice)
      notices: [
        { notice_id: 1, hostel_id: null, title: 'Winter Break Electrical Audit Schedule', body: 'Preventive checks on corridor MCB boards and fan regulators will run from 26 Dec to 28 Dec between 10:00 AM and 4:00 PM.', priority: 'Urgent', published_by_user_id: 1, published_at: '2026-12-23 11:00:00', expires_at: '2026-12-30 23:59:59', is_pinned: true, is_active: true },
        { notice_id: 2, hostel_id: 1, title: 'Tagore Hall Wi-Fi Firmware Upgrade', body: 'Access points on Floors 2 and 3 will reboot briefly on 25 Dec at 1:30 AM for stability improvements.', priority: 'Important', published_by_user_id: 7, published_at: '2026-12-22 17:00:00', expires_at: '2026-12-27 23:59:59', is_pinned: false, is_active: true },
        { notice_id: 3, hostel_id: 1, title: 'Laundry Bay Maintenance Window', body: 'Machine #3 in Block B laundry room is under servicing until tomorrow evening.', priority: 'Normal', published_by_user_id: 15, published_at: '2026-12-24 08:00:00', expires_at: '2026-12-26 23:59:59', is_pinned: false, is_active: true },
        { notice_id: 4, hostel_id: 1, title: 'Expired Orientation Notice', body: 'Welcome orientation ended in July.', priority: 'Normal', published_by_user_id: 7, published_at: '2026-07-15 09:00:00', expires_at: '2026-07-25 23:59:59', is_pinned: false, is_active: true }
      ]
    };
  }

  function loadState() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.version === SCHEMA_VERSION) {
          return parsed;
        }
      }
    } catch (err) {
      /* fallback to fresh seed */
    }
    var fresh = buildSeedState();
    saveState(fresh);
    return fresh;
  }

  function saveState(state) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      /* ignore storage quota failures */
    }
  }

  function resetState() {
    var fresh = buildSeedState();
    saveState(fresh);
    return fresh;
  }

  function getSession() {
    try {
      var raw = window.localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      return null;
    }
  }

  function setSession(session) {
    try {
      if (session) {
        window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      } else {
        window.localStorage.removeItem(SESSION_KEY);
      }
    } catch (err) {
      /* ignore */
    }
  }

  // Quick-fill credentials for login screen (real accounts in hostel_management2)
  var DEMO_QUICKFILL = {
    ADMIN: { email: 'admin@hostel.example.com', pass: 'Password@123', label: 'Admin', scope: 'GLOBAL' },
    STUDENT: { email: 'rohan.gupta@student.example.com', pass: 'Password@123', label: 'Student', scope: 'GLOBAL' },
    WARDEN: { email: 'rajesh.sharma@hostel.example.com', pass: 'Password@123', label: 'Warden', scope: 'HOSTEL' },
    CARETAKER: { email: 'ramesh.yadav@hostel.example.com', pass: 'Password@123', label: 'Caretaker', scope: 'HOSTEL' },
    MAINTENANCE: { email: 'imran.khan@hostel.example.com', pass: 'Password@123', label: 'Maintenance', scope: 'GLOBAL' },
    HOSTEL_SECRETARY: { email: 'aarav.singh@student.example.com', pass: 'Password@123', label: 'Secretary', scope: 'HOSTEL' },
    MULTI: { email: 'aarav.singh@student.example.com', pass: 'Password@123', label: 'Multi-Role', scope: 'MULTI' }
  };

  window.HP = window.HP || {};
  window.HP.store = {
    STORAGE_KEY: STORAGE_KEY,
    SESSION_KEY: SESSION_KEY,
    DEMO_QUICKFILL: DEMO_QUICKFILL,
    loadState: loadState,
    saveState: saveState,
    resetState: resetState,
    getSession: getSession,
    setSession: setSession
  };
})(window);
