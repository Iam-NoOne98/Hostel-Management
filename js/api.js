/* ==========================================================================
   HostelPortal — Data Access / Service Abstraction Layer
   Mirrors the future Node.js + Express + MySQL2 REST API contract so pages
   never touch localStorage directly.
   ========================================================================== */
(function (window) {
  'use strict';

  var HP = window.HP;
  var store = HP.store;

  function nowSql() {
    var d = new Date();
    function p(n) { return String(n).padStart(2, '0'); }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) +
      ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
  }

  function isNotExpired(expiresAt) {
    if (!expiresAt) return true;
    var ts = Date.parse(expiresAt.replace(' ', 'T'));
    return !isNaN(ts) && ts > Date.now();
  }

  function isActiveRoleAssignment(ur) {
    return ur &&
      ur.is_active &&
      !ur.revoked_at &&
      isNotExpired(ur.expires_at);
  }

  function findBy(list, key, val) {
    for (var i = 0; i < list.length; i++) {
      if (list[i][key] === val) return list[i];
    }
    return null;
  }

  function getUserDisplayName(state, user) {
    if (!user) return 'Unknown User';
    var st = findBy(state.students, 'user_id', user.user_id);
    if (st) return st.student_name;
    var sf = findBy(state.staff, 'user_id', user.user_id);
    if (sf) return sf.staff_name;
    return user.display_label || user.email.split('@')[0];
  }

  function getActiveAllocation(state, studentId) {
    for (var i = 0; i < state.allocations.length; i++) {
      var a = state.allocations[i];
      if (a.student_id === studentId && a.vacating_date === null) return a;
    }
    return null;
  }

  function getActiveAssignment(state, complaintId) {
    for (var i = 0; i < state.assignments.length; i++) {
      var a = state.assignments[i];
      if (a.complaint_id === complaintId && a.unassigned_at === null) return a;
    }
    return null;
  }

  function enrichComplaint(state, c) {
    var student = findBy(state.students, 'student_id', c.student_id);
    var hostel = findBy(state.hostels, 'hostel_id', c.hostel_id);
    var room = c.room_id ? findBy(state.rooms, 'room_id', c.room_id) : null;
    var category = findBy(state.categories, 'category_id', c.category_id);
    var status = findBy(state.statuses, 'status_id', c.status_id);
    var assign = getActiveAssignment(state, c.complaint_id);
    var staff = assign ? findBy(state.staff, 'staff_id', assign.staff_id) : null;

    return Object.assign({}, c, {
      student_name: student ? student.student_name : c.student_id,
      hostel_name: hostel ? hostel.hostel_name : 'Unknown Hostel',
      hostel_code: hostel ? hostel.hostel_code : '—',
      room_number: room ? room.room_number : 'Common Area',
      category_name: category ? category.category_name : 'Other',
      status_name: status ? status.status_name : 'New',
      assigned_staff_id: staff ? staff.staff_id : null,
      assigned_staff_name: staff ? staff.staff_name : null,
      assigned_staff_designation: staff ? staff.designation : null
    });
  }

  function buildSessionRole(state, ur) {
    var role = findBy(state.roles, 'role_id', ur.role_id);
    var hostel = ur.scope_type === 'HOSTEL' ? findBy(state.hostels, 'hostel_id', ur.scope_id) : null;
    return {
      user_role_id: ur.user_role_id,
      role_id: ur.role_id,
      role_name: role ? role.role_name : 'UNKNOWN',
      scope_type: ur.scope_type,
      scope_id: ur.scope_id,
      hostel_name: hostel ? hostel.hostel_name : null,
      hostel_code: hostel ? hostel.hostel_code : null,
      expires_at: ur.expires_at
    };
  }

  function dashboardForRole(roleName) {
    var map = {
      ADMIN: 'admin-dashboard.html',
      STUDENT: 'student-dashboard.html',
      WARDEN: 'warden-dashboard.html',
      CARETAKER: 'caretaker-dashboard.html',
      MAINTENANCE: 'maintenance-dashboard.html',
      HOSTEL_SECRETARY: 'secretary-dashboard.html'
    };
    return map[roleName] || 'student-dashboard.html';
  }

  function getScopedHostelIds(session) {
    if (!session || !session.active_role) return [];
    if (session.active_role.scope_type === 'GLOBAL') return null; // all hostels
    return session.active_role.scope_id ? [session.active_role.scope_id] : [];
  }

  function canAccessComplaint(state, session, complaint) {
    if (!session || !session.active_role || !complaint) return false;
    var role = session.active_role.role_name;
    var hostelIds = getScopedHostelIds(session);

    if (role === 'ADMIN') return true;
    if (role === 'STUDENT') return complaint.student_id === session.student_id;
    if (role === 'MAINTENANCE') {
      var activeAssignment = getActiveAssignment(state, complaint.complaint_id);
      return Boolean(activeAssignment && activeAssignment.staff_id === session.staff_id);
    }
    if (role === 'WARDEN' || role === 'CARETAKER' || role === 'HOSTEL_SECRETARY') {
      return hostelIds === null || hostelIds.indexOf(complaint.hostel_id) !== -1;
    }
    return false;
  }

  var api = {
    dashboardForRole: dashboardForRole,

    // POST /api/auth/login (simulated)
    login: function (email, password) {
      return new Promise(function (resolve, reject) {
        var state = store.loadState();
        var cleanEmail = String(email || '').trim().toLowerCase();
        var user = null;
        for (var i = 0; i < state.users.length; i++) {
          if (state.users[i].email.toLowerCase() === cleanEmail) {
            user = state.users[i];
            break;
          }
        }
        if (!user || user.demo_pass !== password) {
          reject(new Error('Invalid email address or password. Try a quick-fill demo account above.'));
          return;
        }
        if (!user.is_active) {
          reject(new Error('This account is deactivated (USER.is_active = FALSE). Contact your hostel administrator.'));
          return;
        }

        // Eligible active, non-expired, non-MESS roles
        var ignoredMessCount = 0;
        var eligible = [];
        for (var j = 0; j < state.user_roles.length; j++) {
          var ur = state.user_roles[j];
          if (ur.user_id !== user.user_id) continue;
          if (!isActiveRoleAssignment(ur)) continue;
          var r = findBy(state.roles, 'role_id', ur.role_id);
          if (!r || !r.in_scope || ur.scope_type === 'MESS') {
            ignoredMessCount++;
            continue;
          }
          eligible.push(buildSessionRole(state, ur));
        }

        if (eligible.length === 0) {
          reject(new Error('No active, non-expired Hostel Portal role is assigned to this account.'));
          return;
        }

        var student = findBy(state.students, 'user_id', user.user_id);
        var staff = findBy(state.staff, 'user_id', user.user_id);
        var caretaker = staff ? findBy(state.caretakers, 'staff_id', staff.staff_id) : null;
        var alloc = student ? getActiveAllocation(state, student.student_id) : null;
        var room = alloc ? findBy(state.rooms, 'room_id', alloc.room_id) : null;

        var baseProfile = {
          user_id: user.user_id,
          email: user.email,
          display_name: getUserDisplayName(state, user),
          student_id: student ? student.student_id : null,
          staff_id: staff ? staff.staff_id : null,
          designation: staff ? staff.designation : null,
          department: student ? student.department : null,
          year: student ? student.year : null,
          room_id: room ? room.room_id : null,
          room_number: room ? room.room_number : null,
          caretaker_id: caretaker ? caretaker.caretaker_id : null,
          caretaker_shift: caretaker ? caretaker.shift : null,
          available_roles: eligible,
          ignored_mess_roles: ignoredMessCount
        };

        resolve({
          user: baseProfile,
          eligible_roles: eligible
        });
      });
    },

    activateSession: function (userProfile, roleObj) {
      var session = Object.assign({}, userProfile, {
        active_role: roleObj,
        logged_in_at: nowSql()
      });
      store.setSession(session);
      return session;
    },

    logout: function () {
      store.setSession(null);
      return Promise.resolve();
    },

    resetDemoData: function () {
      store.resetState();
      return Promise.resolve();
    },

    getStateSnapshot: function () {
      return store.loadState();
    },

    getComplaints: function (session) {
      var state = store.loadState();
      var role = session && session.active_role ? session.active_role.role_name : '';
      var hostelIds = getScopedHostelIds(session);

      var list = state.complaints.filter(function (c) {
        if (role === 'ADMIN') return true;
        if (role === 'STUDENT') return c.student_id === session.student_id;
        if (role === 'MAINTENANCE') {
          var assign = getActiveAssignment(state, c.complaint_id);
          return assign && assign.staff_id === session.staff_id;
        }
        // WARDEN, CARETAKER, HOSTEL_SECRETARY scoped to their hostel
        return hostelIds === null || hostelIds.indexOf(c.hostel_id) !== -1;
      }).map(function (c) {
        return enrichComplaint(state, c);
      });

      list.sort(function (a, b) {
        return a.created_at < b.created_at ? 1 : -1;
      });
      return list;
    },

    getComplaintById: function (session, complaintId) {
      var state = store.loadState();
      var idNum = parseInt(complaintId, 10);
      var raw = findBy(state.complaints, 'complaint_id', idNum);
      if (!raw) return null;

      // Permission check (client-side simulation matching blueprint matrix)
      var role = session.active_role.role_name;
      var hostelIds = getScopedHostelIds(session);
      if (role === 'STUDENT' && raw.student_id !== session.student_id) return { forbidden: true };
      if ((role === 'WARDEN' || role === 'CARETAKER' || role === 'HOSTEL_SECRETARY') &&
          hostelIds !== null && hostelIds.indexOf(raw.hostel_id) === -1) {
        return { forbidden: true };
      }
      if (role === 'MAINTENANCE') {
        var activeA = getActiveAssignment(state, raw.complaint_id);
        if (!activeA || activeA.staff_id !== session.staff_id) {
          return { forbidden: true };
        }
      }

      var enriched = enrichComplaint(state, raw);
      var student = findBy(state.students, 'student_id', raw.student_id);
      enriched.student_department = student ? student.department : '';
      enriched.student_year = student ? student.year : null;
      enriched.student_phone = student ? student.phone : '';

      enriched.history = state.history
        .filter(function (h) { return h.complaint_id === idNum; })
        .sort(function (a, b) { return a.changed_at > b.changed_at ? 1 : -1; })
        .map(function (h) {
          var actor = findBy(state.users, 'user_id', h.changed_by_user_id);
          var oldSt = h.old_status_id ? findBy(state.statuses, 'status_id', h.old_status_id) : null;
          var newSt = findBy(state.statuses, 'status_id', h.new_status_id);
          return Object.assign({}, h, {
            old_status_name: oldSt ? oldSt.status_name : null,
            new_status_name: newSt ? newSt.status_name : 'New',
            changed_by_name: getUserDisplayName(state, actor)
          });
        });

      enriched.comments = state.comments
        .filter(function (cm) { return cm.complaint_id === idNum; })
        .sort(function (a, b) { return a.created_at > b.created_at ? 1 : -1; })
        .map(function (cm) {
          var u = findBy(state.users, 'user_id', cm.user_id);
          var st = u ? findBy(state.staff, 'user_id', u.user_id) : null;
          var roleLabel = st ? st.designation : (findBy(state.students, 'user_id', u.user_id) ? 'Student' : 'Admin');
          return Object.assign({}, cm, {
            author_name: getUserDisplayName(state, u),
            author_role: roleLabel
          });
        });

      enriched.attachments = state.attachments.filter(function (at) { return at.complaint_id === idNum; });
      enriched.assignment_history = state.assignments
        .filter(function (asg) { return asg.complaint_id === idNum; })
        .sort(function (a, b) { return a.assigned_at > b.assigned_at ? 1 : -1; })
        .map(function (asg) {
          var s = findBy(state.staff, 'staff_id', asg.staff_id);
          return Object.assign({}, asg, {
            staff_name: s ? s.staff_name : 'Staff #' + asg.staff_id,
            designation: s ? s.designation : ''
          });
        });

      return enriched;
    },

    // POST /api/complaints (Student only)
    createComplaint: function (session, payload) {
      var state = store.loadState();
      if (session.active_role.role_name !== 'STUDENT') {
        return Promise.reject(new Error('Only students can submit new complaints.'));
      }
      payload = payload || {};
      var title = String(payload.title || '').trim();
      var description = String(payload.description || '').trim();
      var categoryId = parseInt(payload.category_id, 10);
      var validPriorities = ['Low', 'Medium', 'High', 'Urgent'];
      if (title.length < 3 || title.length > 150) {
        return Promise.reject(new Error('Complaint title must be between 3 and 150 characters.'));
      }
      if (description.length < 10) {
        return Promise.reject(new Error('Complaint description must contain at least 10 characters.'));
      }
      if (!findBy(state.categories, 'category_id', categoryId)) {
        return Promise.reject(new Error('Select a valid complaint category.'));
      }
      if (validPriorities.indexOf(payload.priority) === -1) {
        return Promise.reject(new Error('Select a valid complaint priority.'));
      }
      var locationDetails = String(payload.location_details || '').trim();
      if (locationDetails.length > 255) {
        return Promise.reject(new Error('Location details must not exceed 255 characters.'));
      }
      if (payload.attachment_name && String(payload.attachment_name).trim().length > 255) {
        return Promise.reject(new Error('Attachment filename must not exceed 255 characters.'));
      }
      var alloc = getActiveAllocation(state, session.student_id);
      if (!alloc) {
        return Promise.reject(new Error('No active room allocation found (required by trg_complaint_bi).'));
      }
      var room = findBy(state.rooms, 'room_id', alloc.room_id);
      var maxId = 418;
      state.complaints.forEach(function (c) { if (c.complaint_id > maxId) maxId = c.complaint_id; });
      var newId = maxId + 1;
      var ts = nowSql();
      var isRoom = payload.location_scope !== 'common';

      var record = {
        complaint_id: newId,
        display_code: 'CMP-2026-' + String(newId).padStart(4, '0'),
        student_id: session.student_id,
        hostel_id: room.hostel_id,
        room_id: isRoom ? room.room_id : null,
        category_id: categoryId,
        status_id: 1, // New
        title: title,
        description: description,
        location_details: locationDetails || (isRoom ? 'Room ' + room.room_number : 'Common Area'),
        priority: payload.priority || 'Medium',
        created_at: ts,
        updated_at: ts,
        resolved_at: null
      };
      state.complaints.push(record);

      // Automatic trigger simulation: trg_complaint_ai -> COMPLAINT_HISTORY
      var nextHist = state.history.length ? state.history[state.history.length - 1].history_id + 1 : 1;
      state.history.push({
        history_id: nextHist,
        complaint_id: newId,
        old_status_id: null,
        new_status_id: 1,
        changed_by_user_id: session.user_id,
        remarks: 'Complaint submitted by student via portal.',
        changed_at: ts
      });

      if (payload.attachment_name && String(payload.attachment_name).trim()) {
        var nextAtt = state.attachments.length ? state.attachments[state.attachments.length - 1].attachment_id + 1 : 1;
        state.attachments.push({
          attachment_id: nextAtt,
          complaint_id: newId,
          uploaded_by_user_id: session.user_id,
          file_name: String(payload.attachment_name).trim(),
          file_path: '/uploads/prototype/' + String(payload.attachment_name).trim().replace(/\s+/g, '_'),
          uploaded_at: ts
        });
      }

      store.saveState(state);
      return Promise.resolve(enrichComplaint(state, record));
    },

    // POST /api/complaints/:id/assign (ADMIN, WARDEN only)
    assignStaff: function (session, complaintId, staffId, remarks) {
      var role = session.active_role.role_name;
      if (role !== 'ADMIN' && role !== 'WARDEN') {
        return Promise.reject(new Error('Only Admin or Warden can assign maintenance staff.'));
      }
      var state = store.loadState();
      var idNum = parseInt(complaintId, 10);
      var staffNum = parseInt(staffId, 10);
      var comp = findBy(state.complaints, 'complaint_id', idNum);
      if (!comp) return Promise.reject(new Error('Complaint not found.'));
      if (role === 'WARDEN') {
        var hostelIds = getScopedHostelIds(session);
        if (hostelIds !== null && hostelIds.indexOf(comp.hostel_id) === -1) {
          return Promise.reject(new Error('You can only assign complaints within your hostel scope.'));
        }
      }

      // Verify staff holds active MAINTENANCE role for this hostel
      var staff = findBy(state.staff, 'staff_id', staffNum);
      if (!staff) return Promise.reject(new Error('Staff record not found.'));

      var hasRole = state.user_roles.some(function (ur) {
        return ur.user_id === staff.user_id &&
          ur.role_id === 5 &&
          isActiveRoleAssignment(ur) &&
          (ur.scope_type === 'GLOBAL' || (ur.scope_type === 'HOSTEL' && ur.scope_id === comp.hostel_id));
      });
      if (!hasRole) {
        return Promise.reject(new Error('Selected staff lacks an active MAINTENANCE role for this hostel (trg_complaint_assignment_bi).'));
      }

      var ts = nowSql();
      // Close previous active assignment to preserve history
      state.assignments.forEach(function (a) {
        if (a.complaint_id === idNum && a.unassigned_at === null) {
          a.unassigned_at = ts;
        }
      });
      var nextAsg = state.assignments.length ? state.assignments[state.assignments.length - 1].assignment_id + 1 : 1;
      state.assignments.push({
        assignment_id: nextAsg,
        complaint_id: idNum,
        staff_id: staffNum,
        assigned_by_user_id: session.user_id,
        assigned_at: ts,
        unassigned_at: null
      });

      var oldStatus = comp.status_id;
      if (comp.status_id === 1 || comp.status_id === 6) {
        comp.status_id = 2; // Assigned
        comp.resolved_at = null;
      }
      comp.updated_at = ts;

      var nextHist = state.history.length ? state.history[state.history.length - 1].history_id + 1 : 1;
      state.history.push({
        history_id: nextHist,
        complaint_id: idNum,
        old_status_id: oldStatus,
        new_status_id: comp.status_id,
        changed_by_user_id: session.user_id,
        remarks: String(remarks || '').trim() || ('Assigned to ' + staff.staff_name + ' (' + staff.designation + ').'),
        changed_at: ts
      });

      store.saveState(state);
      return Promise.resolve(enrichComplaint(state, comp));
    },

    // PATCH /api/complaints/:id/status
    updateStatus: function (session, complaintId, newStatusId, remarks) {
      var role = session.active_role.role_name;
      var targetStatus = parseInt(newStatusId, 10);
      var state = store.loadState();
      if (!findBy(state.statuses, 'status_id', targetStatus)) {
        return Promise.reject(new Error('Select a valid complaint status.'));
      }
      var idNum = parseInt(complaintId, 10);
      var comp = findBy(state.complaints, 'complaint_id', idNum);
      if (!comp) return Promise.reject(new Error('Complaint not found.'));
      if (!canAccessComplaint(state, session, comp)) {
        return Promise.reject(new Error('You are not authorized to update this complaint.'));
      }

      // Permission check per blueprint matrix
      if (role === 'CARETAKER' || role === 'HOSTEL_SECRETARY') {
        return Promise.reject(new Error('Your role does not have permission to change complaint status.'));
      }
      if (role === 'STUDENT' && targetStatus !== 6) {
        return Promise.reject(new Error('Students may only reopen a resolved complaint.'));
      }
      if (role === 'STUDENT' && comp.status_id !== 4) {
        return Promise.reject(new Error('Only resolved complaints can be reopened.'));
      }
      if (role === 'MAINTENANCE') {
        var activeA = getActiveAssignment(state, idNum);
        if (!activeA || activeA.staff_id !== session.staff_id) {
          return Promise.reject(new Error('You can only update complaints assigned to you.'));
        }
        if (targetStatus !== 3 && targetStatus !== 4) {
          return Promise.reject(new Error('Maintenance staff can move tasks to In Progress or Resolved.'));
        }
      }
      if (role === 'ADMIN' || role === 'WARDEN') {
        if ([2, 3, 4, 5].indexOf(targetStatus) === -1) {
          return Promise.reject(new Error('Admin and Warden roles cannot set invalid intermediate complaint statuses.'));
        }
      }

      var ts = nowSql();
      var oldStatus = comp.status_id;
      comp.status_id = targetStatus;
      comp.updated_at = ts;
      comp.resolved_at = targetStatus === 4 ? ts : null;

      var stObj = findBy(state.statuses, 'status_id', targetStatus);
      var nextHist = state.history.length ? state.history[state.history.length - 1].history_id + 1 : 1;
      state.history.push({
        history_id: nextHist,
        complaint_id: idNum,
        old_status_id: oldStatus,
        new_status_id: targetStatus,
        changed_by_user_id: session.user_id,
        remarks: String(remarks || '').trim() || ('Status updated to ' + (stObj ? stObj.status_name : targetStatus) + '.'),
        changed_at: ts
      });

      store.saveState(state);
      return Promise.resolve(enrichComplaint(state, comp));
    },

    // POST /api/complaints/:id/comments
    addComment: function (session, complaintId, text) {
      var role = session.active_role.role_name;
      if (role === 'HOSTEL_SECRETARY') {
        return Promise.reject(new Error('Hostel Secretary has read-only access to complaint comments.'));
      }
      var clean = String(text || '').trim();
      if (!clean) return Promise.reject(new Error('Comment cannot be empty.'));

      var state = store.loadState();
      var idNum = parseInt(complaintId, 10);
      var comp = findBy(state.complaints, 'complaint_id', idNum);
      if (!comp) return Promise.reject(new Error('Complaint not found.'));
      if (!canAccessComplaint(state, session, comp)) {
        return Promise.reject(new Error('You are not authorized to comment on this complaint.'));
      }

      var nextId = state.comments.length ? state.comments[state.comments.length - 1].comment_id + 1 : 1;
      var ts = nowSql();
      var cm = {
        comment_id: nextId,
        complaint_id: idNum,
        user_id: session.user_id,
        comment_text: clean,
        created_at: ts
      };
      state.comments.push(cm);
      comp.updated_at = ts;
      store.saveState(state);
      return Promise.resolve(cm);
    },

    // GET maintenance staff eligible for a hostel
    getMaintenanceStaffForHostel: function (hostelId) {
      var state = store.loadState();
      return state.staff.filter(function (s) {
        return state.user_roles.some(function (ur) {
          return ur.user_id === s.user_id &&
            ur.role_id === 5 &&
            isActiveRoleAssignment(ur) &&
            (ur.scope_type === 'GLOBAL' || (ur.scope_type === 'HOSTEL' && (!hostelId || ur.scope_id === hostelId)));
        });
      }).map(function (s) {
        var specs = state.specializations
          .filter(function (sp) { return sp.staff_id === s.staff_id; })
          .map(function (sp) {
            var cat = findBy(state.categories, 'category_id', sp.category_id);
            return cat ? cat.category_name : '';
          }).filter(Boolean);
        var activeCount = state.assignments.filter(function (a) {
          if (a.staff_id !== s.staff_id || a.unassigned_at !== null) return false;
          var c = findBy(state.complaints, 'complaint_id', a.complaint_id);
          return c && c.status_id !== 4 && c.status_id !== 5;
        }).length;
        return Object.assign({}, s, {
          specializations: specs,
          active_tasks: activeCount
        });
      });
    },

    // Active notices visible to user's hostel (global + hostel-specific, active & unexpired)
    getNotices: function (session, includeExpired) {
      var state = store.loadState();
      var hostelIds = getScopedHostelIds(session);
      var role = session.active_role.role_name;

      return state.notices.filter(function (n) {
        if (role !== 'ADMIN' && !n.is_active) return false;
        if (!includeExpired && !isNotExpired(n.expires_at)) return false;
        if (n.hostel_id === null || hostelIds === null) return true;
        return hostelIds.indexOf(n.hostel_id) !== -1;
      }).sort(function (a, b) {
        if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
        return a.published_at < b.published_at ? 1 : -1;
      }).map(function (n) {
        var h = n.hostel_id ? findBy(state.hostels, 'hostel_id', n.hostel_id) : null;
        var u = findBy(state.users, 'user_id', n.published_by_user_id);
        return Object.assign({}, n, {
          hostel_name: h ? h.hostel_name : 'All Hostels (Global)',
          publisher_name: getUserDisplayName(state, u),
          is_expired: !isNotExpired(n.expires_at)
        });
      });
    },

    createNotice: function (session, payload) {
      var role = session.active_role.role_name;
      if (role !== 'ADMIN' && role !== 'WARDEN' && role !== 'HOSTEL_SECRETARY') {
        return Promise.reject(new Error('You are not authorized to publish notices.'));
      }
      var state = store.loadState();
      var nextId = state.notices.length ? state.notices[state.notices.length - 1].notice_id + 1 : 1;
      var hostelId = role === 'ADMIN'
        ? (payload.hostel_id ? parseInt(payload.hostel_id, 10) : null)
        : session.active_role.scope_id;
      var notice = {
        notice_id: nextId,
        hostel_id: hostelId,
        title: String(payload.title || '').trim(),
        body: String(payload.body || '').trim(),
        priority: payload.priority || 'Normal',
        published_by_user_id: session.user_id,
        published_at: nowSql(),
        expires_at: payload.expires_at ? payload.expires_at + ' 23:59:59' : null,
        is_pinned: Boolean(payload.is_pinned),
        is_active: true
      };
      state.notices.push(notice);
      store.saveState(state);
      return Promise.resolve(notice);
    },

    getHostelMetrics: function (hostelId) {
      var state = store.loadState();
      var hostels = hostelId ? state.hostels.filter(function (h) { return h.hostel_id === hostelId; }) : state.hostels;
      return hostels.map(function (h) {
        var rooms = state.rooms.filter(function (r) { return r.hostel_id === h.hostel_id; });
        var capacity = rooms.reduce(function (sum, r) { return sum + r.capacity; }, 0);
        var roomIds = rooms.map(function (r) { return r.room_id; });
        var occupied = state.allocations.filter(function (a) {
          return a.vacating_date === null && roomIds.indexOf(a.room_id) !== -1;
        }).length;
        var activeComplaints = state.complaints.filter(function (c) {
          return c.hostel_id === h.hostel_id && c.status_id !== 4 && c.status_id !== 5;
        }).length;
        var totalComplaints = state.complaints.filter(function (c) { return c.hostel_id === h.hostel_id; }).length;
        var warden = h.warden_id ? findBy(state.staff, 'staff_id', h.warden_id) : null;
        return Object.assign({}, h, {
          room_count: rooms.length,
          bed_capacity: capacity,
          occupied_beds: occupied,
          vacant_beds: Math.max(0, capacity - occupied),
          active_complaints: activeComplaints,
          total_complaints: totalComplaints,
          warden_name: warden ? warden.staff_name : 'Unassigned'
        });
      });
    }
  };

  window.HP.api = api;
})(window);
