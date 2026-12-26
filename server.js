'use strict';

require('dotenv').config();

const path = require('path');
const crypto = require('crypto');
const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const PORT = parseInt(process.env.PORT || '3000', 10);
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const COOKIE_NAME = 'hp_session';
const IN_SCOPE_ROLES = new Set([
  'ADMIN',
  'STUDENT',
  'WARDEN',
  'CARETAKER',
  'MAINTENANCE',
  'HOSTEL_SECRETARY'
]);

const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: parseInt(process.env.DB_PORT || '3306', 10),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'hostel_management2',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  dateStrings: true,
  charset: 'utf8mb4'
});

const app = express();
app.use(express.json({ limit: '1mb' }));

/* --------------------------------------------------------------------------
   Helpers
   -------------------------------------------------------------------------- */
function parseCookies(header) {
  const out = {};
  if (!header) return out;
  header.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    out[key] = decodeURIComponent(val);
  });
  return out;
}

function setSessionCookie(res, token) {
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=43200`
  );
}

function clearSessionCookie(res) {
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`
  );
}

function formatComplaintCode(complaintId, createdAt) {
  const year = createdAt ? String(createdAt).slice(0, 4) : String(new Date().getFullYear());
  return `CMP-${year}-${String(complaintId).padStart(4, '0')}`;
}

function toBool(v) {
  return Boolean(Number(v));
}

function nowSql() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function isNotExpired(expiresAt) {
  if (!expiresAt) return true;
  const ts = Date.parse(String(expiresAt).replace(' ', 'T'));
  return !Number.isNaN(ts) && ts > Date.now();
}

function getScopedHostelIds(session) {
  if (!session || !session.active_role) return [];
  if (session.active_role.scope_type === 'GLOBAL') return null;
  return session.active_role.scope_id ? [Number(session.active_role.scope_id)] : [];
}

function sqlErrorStatus(err) {
  if (!err) return 500;
  if (err.sqlState === '45000') return 400;
  if (err.code === 'ER_DUP_ENTRY') return 409;
  if (err.code === 'ER_NO_REFERENCED_ROW_2' || err.code === 'ER_CHECK_CONSTRAINT_VIOLATED') return 400;
  return 500;
}

async function loadUserContext(userId) {
  const [[user]] = await pool.query(
    'SELECT user_id, email, is_active, created_at FROM user WHERE user_id = ?',
    [userId]
  );
  if (!user) return null;

  const [[student]] = await pool.query(
    'SELECT student_id, user_id, student_name, gender, phone, department, year FROM student WHERE user_id = ?',
    [userId]
  );
  const [[staff]] = await pool.query(
    'SELECT staff_id, user_id, hostel_id, staff_name, phone, designation, joining_date FROM staff WHERE user_id = ?',
    [userId]
  );
  let caretaker = null;
  if (staff) {
    const [[ct]] = await pool.query(
      'SELECT caretaker_id, staff_id, hostel_id, shift, is_active, started_at, ended_at FROM caretaker WHERE staff_id = ? AND is_active = TRUE LIMIT 1',
      [staff.staff_id]
    );
    caretaker = ct || null;
  }

  let activeAlloc = null;
  if (student) {
    const [[alloc]] = await pool.query(
      `SELECT ra.allocation_id, ra.room_id, r.room_number, r.hostel_id,
              h.hostel_name, h.hostel_code
       FROM room_allocation ra
       JOIN room r ON r.room_id = ra.room_id
       JOIN hostel h ON h.hostel_id = r.hostel_id
       WHERE ra.student_id = ? AND ra.vacating_date IS NULL
       LIMIT 1`,
      [student.student_id]
    );
    activeAlloc = alloc || null;
  }

  const [roleRows] = await pool.query(
    `SELECT ur.user_role_id, ur.user_id, ur.role_id, r.role_name,
            ur.scope_type, ur.scope_id, ur.is_active,
            ur.assigned_at, ur.revoked_at, ur.expires_at,
            h.hostel_name, h.hostel_code
     FROM user_role ur
     JOIN role r ON r.role_id = ur.role_id
     LEFT JOIN hostel h ON ur.scope_type = 'HOSTEL' AND h.hostel_id = ur.scope_id
     WHERE ur.user_id = ?
     ORDER BY ur.user_role_id`,
    [userId]
  );

  let ignoredMessCount = 0;
  const eligibleRoles = [];
  for (const ur of roleRows) {
    const isActive = toBool(ur.is_active) && !ur.revoked_at && isNotExpired(ur.expires_at);
    if (!isActive) continue;
    if (!IN_SCOPE_ROLES.has(ur.role_name) || ur.scope_type === 'MESS') {
      ignoredMessCount += 1;
      continue;
    }
    const isStudent = ur.role_name === 'STUDENT';
    eligibleRoles.push({
      user_role_id: ur.user_role_id,
      role_id: ur.role_id,
      role_name: ur.role_name,
      scope_type: ur.scope_type,
      scope_id: ur.scope_id,
      hostel_name: ur.hostel_name || (isStudent && activeAlloc ? activeAlloc.hostel_name : null),
      hostel_code: ur.hostel_code || (isStudent && activeAlloc ? activeAlloc.hostel_code : null),
      expires_at: ur.expires_at
    });
  }

  const displayName = student
    ? student.student_name
    : (staff ? staff.staff_name : user.email.split('@')[0]);

  return {
    user_active: toBool(user.is_active),
    profile: {
      user_id: user.user_id,
      email: user.email,
      display_name: displayName,
      student_id: student ? student.student_id : null,
      staff_id: staff ? staff.staff_id : null,
      designation: staff ? staff.designation : null,
      department: student ? student.department : null,
      year: student ? student.year : null,
      room_id: activeAlloc ? activeAlloc.room_id : null,
      room_number: activeAlloc ? activeAlloc.room_number : null,
      hostel_id: activeAlloc ? activeAlloc.hostel_id : (staff ? staff.hostel_id : null),
      caretaker_id: caretaker ? caretaker.caretaker_id : null,
      caretaker_shift: caretaker ? caretaker.shift : null,
      available_roles: eligibleRoles,
      ignored_mess_roles: ignoredMessCount
    }
  };
}

function getTokenFromRequest(req) {
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[COOKIE_NAME]) return cookies[COOKIE_NAME];
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return null;
}

async function requireAuth(req, res, next) {
  try {
    const token = getTokenFromRequest(req);
    if (!token) return res.status(401).json({ error: 'Authentication required.' });

    const payload = jwt.verify(token, JWT_SECRET);
    if (payload.typ !== 'session' || !payload.uid || !payload.urid) {
      return res.status(401).json({ error: 'Invalid session token.' });
    }

    const ctx = await loadUserContext(payload.uid);
    if (!ctx || !ctx.user_active) {
      clearSessionCookie(res);
      return res.status(401).json({ error: 'Account is inactive or no longer exists.' });
    }

    const activeRole = ctx.profile.available_roles.find((r) => r.user_role_id === payload.urid);
    if (!activeRole) {
      clearSessionCookie(res);
      return res.status(401).json({ error: 'Assigned role is no longer active.' });
    }

    req.session = {
      ...ctx.profile,
      active_role: activeRole
    };
    next();
  } catch (err) {
    clearSessionCookie(res);
    return res.status(401).json({ error: 'Session expired. Please sign in again.' });
  }
}

async function canAccessComplaint(session, complaintRow) {
  if (!session || !session.active_role || !complaintRow) return false;
  const role = session.active_role.role_name;
  if (role === 'ADMIN') return true;
  if (role === 'STUDENT') return complaintRow.student_id === session.student_id;
  if (role === 'MAINTENANCE') {
    const [[asg]] = await pool.query(
      'SELECT assignment_id FROM complaint_assignment WHERE complaint_id = ? AND staff_id = ? AND unassigned_at IS NULL LIMIT 1',
      [complaintRow.complaint_id, session.staff_id]
    );
    return Boolean(asg);
  }
  if (role === 'WARDEN' || role === 'CARETAKER' || role === 'HOSTEL_SECRETARY') {
    const ids = getScopedHostelIds(session);
    return ids === null || ids.includes(Number(complaintRow.hostel_id));
  }
  return false;
}

async function fetchBootstrapForSession(session) {
  const role = session.active_role.role_name;
  const scopedHostelIds = getScopedHostelIds(session);

  const [roles] = await pool.query('SELECT role_id, role_name FROM role ORDER BY role_id');
  const [categories] = await pool.query('SELECT category_id, category_name, description FROM complaint_category ORDER BY category_id');
  const [statuses] = await pool.query('SELECT status_id, status_name FROM complaint_status ORDER BY status_id');
  const [facilities] = await pool.query('SELECT facility_id, facility_name, description FROM facility ORDER BY facility_id');
  const [hostels] = await pool.query('SELECT hostel_id, warden_id, hostel_code, hostel_name, hostel_type, total_floors, created_at FROM hostel ORDER BY hostel_id');
  const [rooms] = await pool.query('SELECT room_id, hostel_id, room_number, floor_number, capacity, room_type FROM room ORDER BY hostel_id, floor_number, room_number');
  const [allocations] = await pool.query('SELECT allocation_id, student_id, room_id, allocation_date, planned_vacating_date, vacating_date FROM room_allocation ORDER BY allocation_id');
  const [students] = await pool.query('SELECT student_id, user_id, student_name, gender, phone, department, year, created_at FROM student ORDER BY student_id');
  const [staff] = await pool.query('SELECT staff_id, user_id, hostel_id, staff_name, phone, designation, joining_date, created_at FROM staff ORDER BY staff_id');
  const [specializations] = await pool.query('SELECT staff_id, category_id, is_primary, proficiency_note, assigned_at FROM staff_specialization ORDER BY staff_id, is_primary DESC');
  const [caretakers] = await pool.query('SELECT caretaker_id, staff_id, hostel_id, shift, is_active, started_at, ended_at FROM caretaker ORDER BY caretaker_id');
  const [shiftSchedule] = await pool.query('SELECT schedule_id, hostel_id, shift, shift_date, scheduled_caretaker_id, replacement_for_caretaker_id, schedule_type, status, notes, created_by_user_id, created_at FROM caretaker_shift_schedule ORDER BY shift_date, shift');
  const [hostelFacilities] = await pool.query('SELECT hostel_facility_id, hostel_id, facility_id, availability_status FROM hostel_facility ORDER BY hostel_id, facility_id');
  const [rules] = await pool.query('SELECT rule_id, hostel_id, rule_title, rule_description, created_at FROM hostel_rules ORDER BY hostel_id, rule_id');
  const [notices] = await pool.query('SELECT notice_id, hostel_id, title, body, priority, published_by_user_id, published_at, expires_at, is_pinned, is_active FROM hostel_notice ORDER BY is_pinned DESC, published_at DESC');
  const [users] = await pool.query('SELECT user_id, email, is_active, created_at FROM user ORDER BY user_id');
  const [userRoles] = await pool.query('SELECT user_role_id, user_id, role_id, scope_type, scope_id, is_active, assigned_by_user_id, assigned_at, revoked_at, expires_at FROM user_role ORDER BY user_role_id');

  // Role-scoped complaints
  let complaints = [];
  if (role === 'ADMIN') {
    const [rows] = await pool.query('SELECT complaint_id, student_id, hostel_id, room_id, category_id, status_id, title, description, location_details, priority, created_at, updated_at, resolved_at FROM complaint ORDER BY created_at DESC, complaint_id DESC');
    complaints = rows;
  } else if (role === 'STUDENT') {
    const [rows] = await pool.query('SELECT complaint_id, student_id, hostel_id, room_id, category_id, status_id, title, description, location_details, priority, created_at, updated_at, resolved_at FROM complaint WHERE student_id = ? ORDER BY created_at DESC, complaint_id DESC', [session.student_id]);
    complaints = rows;
  } else if (role === 'MAINTENANCE') {
    const [rows] = await pool.query(
      `SELECT c.complaint_id, c.student_id, c.hostel_id, c.room_id, c.category_id, c.status_id,
              c.title, c.description, c.location_details, c.priority, c.created_at, c.updated_at, c.resolved_at
       FROM complaint c
       JOIN complaint_assignment ca ON ca.complaint_id = c.complaint_id
       WHERE ca.staff_id = ? AND ca.unassigned_at IS NULL
       ORDER BY c.created_at DESC, c.complaint_id DESC`,
      [session.staff_id]
    );
    complaints = rows;
  } else if (scopedHostelIds === null) {
    const [rows] = await pool.query('SELECT complaint_id, student_id, hostel_id, room_id, category_id, status_id, title, description, location_details, priority, created_at, updated_at, resolved_at FROM complaint ORDER BY created_at DESC, complaint_id DESC');
    complaints = rows;
  } else if (scopedHostelIds.length > 0) {
    const [rows] = await pool.query('SELECT complaint_id, student_id, hostel_id, room_id, category_id, status_id, title, description, location_details, priority, created_at, updated_at, resolved_at FROM complaint WHERE hostel_id IN (?) ORDER BY created_at DESC, complaint_id DESC', [scopedHostelIds]);
    complaints = rows;
  }

  const complaintIds = complaints.map((c) => c.complaint_id);
  let assignments = [];
  let history = [];
  let comments = [];
  let attachments = [];
  if (complaintIds.length > 0) {
    [assignments] = await pool.query('SELECT assignment_id, complaint_id, staff_id, assigned_by_user_id, assigned_at, unassigned_at FROM complaint_assignment WHERE complaint_id IN (?) ORDER BY assignment_id', [complaintIds]);
    [history] = await pool.query('SELECT history_id, complaint_id, old_status_id, new_status_id, changed_by_user_id, remarks, changed_at FROM complaint_history WHERE complaint_id IN (?) ORDER BY history_id', [complaintIds]);
    [comments] = await pool.query('SELECT comment_id, complaint_id, user_id, comment_text, created_at FROM complaint_comment WHERE complaint_id IN (?) ORDER BY comment_id', [complaintIds]);
    [attachments] = await pool.query('SELECT attachment_id, complaint_id, uploaded_by_user_id, file_name, file_path, uploaded_at FROM complaint_attachment WHERE complaint_id IN (?) ORDER BY attachment_id', [complaintIds]);
  }

  // Filter sensitive allocations/students/roles for non-admin roles
  const visibleUserRoles = role === 'ADMIN' || role === 'WARDEN' || role === 'CARETAKER'
    ? userRoles
    : userRoles.filter((ur) => ur.user_id === session.user_id || ur.role_id === 5);

  const visibleAllocations = role === 'STUDENT'
    ? allocations.filter((a) => a.student_id === session.student_id)
    : allocations;

  return {
    version: 4,
    database: process.env.DB_NAME || 'hostel_management2',
    roles: roles.map((r) => ({ ...r, in_scope: IN_SCOPE_ROLES.has(r.role_name) })),
    categories: categories.map((c) => ({ ...c, description: c.description || '' })),
    statuses,
    facilities,
    hostels,
    rooms,
    allocations: visibleAllocations,
    students: role === 'STUDENT' ? students.filter((s) => s.student_id === session.student_id) : students,
    staff,
    specializations: specializations.map((sp) => ({ ...sp, is_primary: toBool(sp.is_primary) })),
    caretakers: caretakers.map((ct) => ({ ...ct, is_active: toBool(ct.is_active) })),
    shift_schedule: shiftSchedule,
    hostel_facilities: hostelFacilities.map((hf) => ({ ...hf, availability_status: toBool(hf.availability_status) })),
    rules,
    notices: notices.map((n) => ({ ...n, is_pinned: toBool(n.is_pinned), is_active: toBool(n.is_active) })),
    users: users.map((u) => ({ ...u, is_active: toBool(u.is_active) })),
    user_roles: visibleUserRoles.map((ur) => ({ ...ur, is_active: toBool(ur.is_active) })),
    complaints: complaints.map((c) => ({
      ...c,
      display_code: formatComplaintCode(c.complaint_id, c.created_at)
    })),
    assignments,
    history,
    comments,
    attachments
  };
}

/* --------------------------------------------------------------------------
   API Routes
   -------------------------------------------------------------------------- */
app.get('/api/health', async (_req, res) => {
  try {
    const [[row]] = await pool.query('SELECT DATABASE() AS db, VERSION() AS version');
    const [[counts]] = await pool.query(
      `SELECT
        (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE()) AS tables_count,
        (SELECT COUNT(*) FROM user) AS users_count,
        (SELECT COUNT(*) FROM complaint) AS complaints_count,
        (SELECT COUNT(*) FROM hostel) AS hostels_count`
    );
    res.json({ ok: true, database: row.db, mysql_version: row.version, counts });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const [[userRow]] = await pool.query(
      'SELECT user_id, email, password_hash, is_active FROM user WHERE LOWER(email) = ? LIMIT 1',
      [email]
    );
    if (!userRow) {
      return res.status(401).json({ error: 'Invalid email address or password.' });
    }

    const matches = await bcrypt.compare(password, userRow.password_hash);
    if (!matches) {
      return res.status(401).json({ error: 'Invalid email address or password.' });
    }

    if (!toBool(userRow.is_active)) {
      return res.status(403).json({ error: 'This account is deactivated (USER.is_active = FALSE). Contact your hostel administrator.' });
    }

    const ctx = await loadUserContext(userRow.user_id);
    if (!ctx || ctx.profile.available_roles.length === 0) {
      return res.status(403).json({ error: 'No active, non-expired Hostel Portal role is assigned to this account.' });
    }

    const pendingToken = jwt.sign(
      { typ: 'pending', uid: userRow.user_id },
      JWT_SECRET,
      { expiresIn: '10m' }
    );

    res.json({
      user: ctx.profile,
      eligible_roles: ctx.profile.available_roles,
      pending_token: pendingToken
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Database error during sign in.' });
  }
});

app.post('/api/auth/activate-role', async (req, res) => {
  try {
    const requestedRoleId = parseInt(req.body.user_role_id, 10);
    if (!requestedRoleId) {
      return res.status(400).json({ error: 'user_role_id is required.' });
    }

    let userId = null;
    if (req.body.pending_token) {
      const payload = jwt.verify(String(req.body.pending_token), JWT_SECRET);
      if (payload.typ !== 'pending' || !payload.uid) {
        return res.status(401).json({ error: 'Invalid login selection token.' });
      }
      userId = payload.uid;
    } else {
      const token = getTokenFromRequest(req);
      if (!token) return res.status(401).json({ error: 'Authentication required.' });
      const payload = jwt.verify(token, JWT_SECRET);
      if (payload.typ !== 'session' || !payload.uid) {
        return res.status(401).json({ error: 'Invalid session token.' });
      }
      userId = payload.uid;
    }

    const ctx = await loadUserContext(userId);
    if (!ctx || !ctx.user_active) {
      return res.status(401).json({ error: 'Account is inactive.' });
    }

    const chosenRole = ctx.profile.available_roles.find((r) => r.user_role_id === requestedRoleId);
    if (!chosenRole) {
      return res.status(403).json({ error: 'Selected role is not active or does not belong to this user.' });
    }

    const sessionToken = jwt.sign(
      { typ: 'session', uid: userId, urid: chosenRole.user_role_id },
      JWT_SECRET,
      { expiresIn: '12h' }
    );
    setSessionCookie(res, sessionToken);

    res.json({
      session: {
        ...ctx.profile,
        active_role: chosenRole,
        logged_in_at: nowSql()
      }
    });
  } catch (err) {
    console.error('Activate role error:', err);
    res.status(401).json({ error: 'Could not activate role. Please sign in again.' });
  }
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ session: req.session });
});

app.post('/api/auth/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/bootstrap', requireAuth, async (req, res) => {
  try {
    const data = await fetchBootstrapForSession(req.session);
    res.json({ session: req.session, data });
  } catch (err) {
    console.error('Bootstrap error:', err);
    res.status(500).json({ error: 'Failed to load data from database.' });
  }
});

app.post('/api/complaints', requireAuth, async (req, res) => {
  const session = req.session;
  if (session.active_role.role_name !== 'STUDENT') {
    return res.status(403).json({ error: 'Only students can submit new complaints.' });
  }

  const title = String(req.body.title || '').trim();
  const description = String(req.body.description || '').trim();
  const categoryId = parseInt(req.body.category_id, 10);
  const priority = String(req.body.priority || 'Medium');
  const locationScope = req.body.location_scope === 'common' ? 'common' : 'room';
  const locationDetails = String(req.body.location_details || '').trim();
  const attachmentName = String(req.body.attachment_name || '').trim();

  if (title.length < 3 || title.length > 150) {
    return res.status(400).json({ error: 'Complaint title must be between 3 and 150 characters.' });
  }
  if (description.length < 10) {
    return res.status(400).json({ error: 'Complaint description must contain at least 10 characters.' });
  }
  if (!['Low', 'Medium', 'High', 'Urgent'].includes(priority)) {
    return res.status(400).json({ error: 'Select a valid complaint priority.' });
  }
  if (locationDetails.length > 255) {
    return res.status(400).json({ error: 'Location details must not exceed 255 characters.' });
  }
  if (attachmentName.length > 255) {
    return res.status(400).json({ error: 'Attachment filename must not exceed 255 characters.' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[alloc]] = await conn.query(
      `SELECT ra.room_id, r.hostel_id, r.room_number
       FROM room_allocation ra
       JOIN room r ON r.room_id = ra.room_id
       WHERE ra.student_id = ? AND ra.vacating_date IS NULL
       LIMIT 1`,
      [session.student_id]
    );
    if (!alloc) {
      await conn.rollback();
      return res.status(400).json({ error: 'No active room allocation found (required by trg_complaint_bi).' });
    }

    const roomId = locationScope === 'room' ? alloc.room_id : null;
    const locText = locationDetails || (roomId ? `Room ${alloc.room_number}` : 'Common Area');

    await conn.query('SET @current_user_id = ?, @status_change_remarks = ?', [
      session.user_id,
      'Complaint submitted by student via portal.'
    ]);

    const [insertResult] = await conn.query(
      `INSERT INTO complaint (student_id, hostel_id, room_id, category_id, status_id, title, description, location_details, priority)
       VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?)`,
      [session.student_id, alloc.hostel_id, roomId, categoryId, title, description, locText, priority]
    );
    const newId = insertResult.insertId;

    if (attachmentName) {
      const safePath = `/uploads/complaints/${newId}/${attachmentName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      await conn.query(
        `INSERT INTO complaint_attachment (complaint_id, uploaded_by_user_id, file_name, file_path)
         VALUES (?, ?, ?, ?)`,
        [newId, session.user_id, attachmentName, safePath]
      );
    }

    await conn.commit();
    const [[created]] = await pool.query('SELECT * FROM complaint WHERE complaint_id = ?', [newId]);
    res.status(201).json({
      complaint: {
        ...created,
        display_code: formatComplaintCode(created.complaint_id, created.created_at)
      }
    });
  } catch (err) {
    await conn.rollback();
    console.error('Create complaint error:', err);
    res.status(sqlErrorStatus(err)).json({ error: err.sqlMessage || err.message || 'Failed to create complaint.' });
  } finally {
    try { await conn.query('SET @current_user_id = NULL, @status_change_remarks = NULL'); } catch (_) {}
    conn.release();
  }
});

app.post('/api/complaints/:id/assign', requireAuth, async (req, res) => {
  const session = req.session;
  const role = session.active_role.role_name;
  if (role !== 'ADMIN' && role !== 'WARDEN') {
    return res.status(403).json({ error: 'Only Admin or Warden can assign maintenance staff.' });
  }

  const complaintId = parseInt(req.params.id, 10);
  const staffId = parseInt(req.body.staff_id, 10);
  const remarks = String(req.body.remarks || '').trim();
  if (!complaintId || !staffId) {
    return res.status(400).json({ error: 'Valid complaint ID and staff_id are required.' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[comp]] = await conn.query('SELECT * FROM complaint WHERE complaint_id = ? FOR UPDATE', [complaintId]);
    if (!comp) {
      await conn.rollback();
      return res.status(404).json({ error: 'Complaint not found.' });
    }

    if (role === 'WARDEN') {
      const hostelIds = getScopedHostelIds(session);
      if (hostelIds !== null && !hostelIds.includes(Number(comp.hostel_id))) {
        await conn.rollback();
        return res.status(403).json({ error: 'You can only assign complaints within your hostel scope.' });
      }
    }

    const [[staff]] = await conn.query('SELECT staff_id, staff_name, designation FROM staff WHERE staff_id = ?', [staffId]);
    if (!staff) {
      await conn.rollback();
      return res.status(404).json({ error: 'Staff record not found.' });
    }

    await conn.query(
      'UPDATE complaint_assignment SET unassigned_at = CURRENT_TIMESTAMP WHERE complaint_id = ? AND unassigned_at IS NULL',
      [complaintId]
    );

    await conn.query(
      `INSERT INTO complaint_assignment (complaint_id, staff_id, assigned_by_user_id)
       VALUES (?, ?, ?)`,
      [complaintId, staffId, session.user_id]
    );

    const historyRemark = remarks || `Assigned to ${staff.staff_name} (${staff.designation}).`;
    if (comp.status_id === 1 || comp.status_id === 6) {
      await conn.query('SET @current_user_id = ?, @status_change_remarks = ?', [
        session.user_id,
        historyRemark
      ]);
      await conn.query(
        'UPDATE complaint SET status_id = 2, resolved_at = NULL WHERE complaint_id = ?',
        [complaintId]
      );
    }

    await conn.commit();
    res.json({ ok: true, complaint_id: complaintId, staff_id: staffId });
  } catch (err) {
    await conn.rollback();
    console.error('Assign staff error:', err);
    res.status(sqlErrorStatus(err)).json({ error: err.sqlMessage || err.message || 'Failed to assign staff.' });
  } finally {
    try { await conn.query('SET @current_user_id = NULL, @status_change_remarks = NULL'); } catch (_) {}
    conn.release();
  }
});

app.patch('/api/complaints/:id/status', requireAuth, async (req, res) => {
  const session = req.session;
  const role = session.active_role.role_name;
  const complaintId = parseInt(req.params.id, 10);
  const targetStatus = parseInt(req.body.status_id, 10);
  const remarks = String(req.body.remarks || '').trim();

  if (!complaintId || !targetStatus) {
    return res.status(400).json({ error: 'Valid complaint ID and status_id are required.' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[comp]] = await conn.query('SELECT * FROM complaint WHERE complaint_id = ? FOR UPDATE', [complaintId]);
    if (!comp) {
      await conn.rollback();
      return res.status(404).json({ error: 'Complaint not found.' });
    }

    const allowedAccess = await canAccessComplaint(session, comp);
    if (!allowedAccess) {
      await conn.rollback();
      return res.status(403).json({ error: 'You are not authorized to update this complaint.' });
    }

    if (role === 'CARETAKER' || role === 'HOSTEL_SECRETARY') {
      await conn.rollback();
      return res.status(403).json({ error: 'Your role does not have permission to change complaint status.' });
    }
    if (role === 'STUDENT' && (targetStatus !== 6 || comp.status_id !== 4)) {
      await conn.rollback();
      return res.status(403).json({ error: 'Students may only reopen a resolved complaint.' });
    }
    if (role === 'MAINTENANCE' && targetStatus !== 3 && targetStatus !== 4) {
      await conn.rollback();
      return res.status(403).json({ error: 'Maintenance staff can move tasks to In Progress or Resolved.' });
    }
    if ((role === 'ADMIN' || role === 'WARDEN') && ![2, 3, 4, 5].includes(targetStatus)) {
      await conn.rollback();
      return res.status(400).json({ error: 'Invalid target status for Admin/Warden.' });
    }

    const [[stObj]] = await conn.query('SELECT status_id, status_name FROM complaint_status WHERE status_id = ?', [targetStatus]);
    if (!stObj) {
      await conn.rollback();
      return res.status(400).json({ error: 'Select a valid complaint status.' });
    }

    await conn.query('SET @current_user_id = ?, @status_change_remarks = ?', [
      session.user_id,
      remarks || `Status updated to ${stObj.status_name}.`
    ]);

    if (targetStatus === 4) {
      await conn.query('UPDATE complaint SET status_id = ?, resolved_at = CURRENT_TIMESTAMP WHERE complaint_id = ?', [targetStatus, complaintId]);
    } else {
      await conn.query('UPDATE complaint SET status_id = ?, resolved_at = NULL WHERE complaint_id = ?', [targetStatus, complaintId]);
    }

    await conn.commit();
    res.json({ ok: true, complaint_id: complaintId, status_id: targetStatus });
  } catch (err) {
    await conn.rollback();
    console.error('Update status error:', err);
    res.status(sqlErrorStatus(err)).json({ error: err.sqlMessage || err.message || 'Failed to update status.' });
  } finally {
    try { await conn.query('SET @current_user_id = NULL, @status_change_remarks = NULL'); } catch (_) {}
    conn.release();
  }
});

app.post('/api/complaints/:id/comments', requireAuth, async (req, res) => {
  const session = req.session;
  if (session.active_role.role_name === 'HOSTEL_SECRETARY') {
    return res.status(403).json({ error: 'Hostel Secretary has read-only access to complaint comments.' });
  }

  const complaintId = parseInt(req.params.id, 10);
  const text = String(req.body.comment_text || '').trim();
  if (!complaintId || !text) {
    return res.status(400).json({ error: 'Comment cannot be empty.' });
  }

  try {
    const [[comp]] = await pool.query('SELECT complaint_id, student_id, hostel_id FROM complaint WHERE complaint_id = ?', [complaintId]);
    if (!comp) return res.status(404).json({ error: 'Complaint not found.' });

    const allowedAccess = await canAccessComplaint(session, comp);
    if (!allowedAccess) return res.status(403).json({ error: 'You are not authorized to comment on this complaint.' });

    const [result] = await pool.query(
      'INSERT INTO complaint_comment (complaint_id, user_id, comment_text) VALUES (?, ?, ?)',
      [complaintId, session.user_id, text]
    );
    await pool.query('UPDATE complaint SET updated_at = CURRENT_TIMESTAMP WHERE complaint_id = ?', [complaintId]);

    res.status(201).json({ comment_id: result.insertId });
  } catch (err) {
    console.error('Add comment error:', err);
    res.status(sqlErrorStatus(err)).json({ error: err.sqlMessage || err.message || 'Failed to post comment.' });
  }
});

app.post('/api/notices', requireAuth, async (req, res) => {
  const session = req.session;
  const role = session.active_role.role_name;
  if (!['ADMIN', 'WARDEN', 'HOSTEL_SECRETARY'].includes(role)) {
    return res.status(403).json({ error: 'You are not authorized to publish notices.' });
  }

  const title = String(req.body.title || '').trim();
  const body = String(req.body.body || '').trim();
  const priority = ['Normal', 'Important', 'Urgent'].includes(req.body.priority) ? req.body.priority : 'Normal';
  const isPinned = Boolean(req.body.is_pinned);
  const expiresAt = req.body.expires_at ? `${String(req.body.expires_at).slice(0, 10)} 23:59:59` : null;

  if (!title || !body) {
    return res.status(400).json({ error: 'Notice title and body are required.' });
  }

  const hostelId = role === 'ADMIN'
    ? (req.body.hostel_id ? parseInt(req.body.hostel_id, 10) : null)
    : Number(session.active_role.scope_id);

  try {
    const [result] = await pool.query(
      `INSERT INTO hostel_notice (hostel_id, title, body, priority, published_by_user_id, expires_at, is_pinned, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, TRUE)`,
      [hostelId, title, body, priority, session.user_id, expiresAt, isPinned]
    );
    res.status(201).json({ notice_id: result.insertId });
  } catch (err) {
    console.error('Create notice error:', err);
    res.status(sqlErrorStatus(err)).json({ error: err.sqlMessage || err.message || 'Failed to publish notice.' });
  }
});

/* --------------------------------------------------------------------------
   Static Frontend (public assets only — .env, .sql, server.js stay private)
   -------------------------------------------------------------------------- */
app.use('/css', express.static(path.join(__dirname, 'css')));
app.use('/js', express.static(path.join(__dirname, 'js')));
app.use('/pages', express.static(path.join(__dirname, 'pages')));
app.get('/', (_req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.get('/index.html', (_req, res) => res.sendFile(path.join(__dirname, 'index.html')));

/* --------------------------------------------------------------------------
   Start Server after verifying MySQL connection
   -------------------------------------------------------------------------- */
async function start() {
  try {
    const [[info]] = await pool.query('SELECT DATABASE() AS db');
    console.log(`[DB] Connected to MySQL database: ${info.db}`);
  } catch (err) {
    console.error('[DB] Connection failed:', err.message);
    process.exit(1);
  }

  app.listen(PORT, () => {
    console.log(`[SERVER] HostelPortal running at http://localhost:${PORT}`);
  });
}

start();
