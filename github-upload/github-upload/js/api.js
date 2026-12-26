/* ==========================================================================
   HostelPortal — Data Access / Service Abstraction Layer
   Connected to the Node.js + Express + MySQL2 REST API (hostel_management2).
   Maintains a live role-scoped snapshot in memory hydrated from MySQL.
   ========================================================================== */
(function (window) {
  'use strict';

  var HP = window.HP = window.HP || {};
  var _liveState = null;
  var _liveSession = null;
  var _pendingToken = null;

  function isNotExpired(expiresAt) {
    if (!expiresAt) return true;
    var ts = Date.parse(String(expiresAt).replace(' ', 'T'));
    return !isNaN(ts) && ts > Date.now();
  }

  function isActiveRoleAssignment(ur) {
    return ur &&
      ur.is_active &&
      !ur.revoked_at &&
      isNotExpired(ur.expires_at);
  }

  function findBy(list, key, val) {
    if (!Array.isArray(list)) return null;
    for (var i = 0; i < list.length; i++) {
      if (list[i][key] === val) return list[i];
    }
    return null;
  }

  function emptyState() {
    return {
      version: 4,
      database: 'hostel_management2',
      roles: [],
      categories: [],
      statuses: [],
      facilities: [],
      hostels: [],
      rooms: [],
      allocations: [],
      students: [],
      staff: [],
      specializations: [],
      caretakers: [],
      shift_schedule: [],
      hostel_facilities: [],
      rules: [],
      notices: [],
      users: [],
      user_roles: [],
      complaints: [],
      assignments: [],
      history: [],
      comments: [],
      attachments: []
    };
  }

  function getState() {
    return _liveState || emptyState();
  }

  function requestJson(url, options) {
    var opts = Object.assign({
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' }
    }, options || {});

    return fetch(url, opts).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (body) {
        if (!res.ok) {
          var err = new Error(body.error || ('Request failed (' + res.status + ')'));
          err.status = res.status;
          throw err;
        }
        return body;
      });
    });
  }

  function refreshBootstrap() {
    return requestJson('/api/bootstrap', { method: 'GET' }).then(function (res) {
      _liveSession = res.session || _liveSession;
      _liveState = res.data || emptyState();
      return { session: _liveSession, data: _liveState };
    });
  }

  function getUserDisplayName(state, user) {
    if (!user) return 'Unknown User';
    var st = findBy(state.students, 'user_id', user.user_id);
    if (st) return st.student_name;
    var sf = findBy(state.staff, 'user_id', user.user_id);
    if (sf) return sf.staff_name;
    return user.display_label || (user.email ? user.email.split('@')[0] : 'User #' + user.user_id);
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
    if (session.active_role.scope_type === 'GLOBAL') return null;
    return session.active_role.scope_id ? [Number(session.active_role.scope_id)] : [];
  }

  var api = {
    dashboardForRole: dashboardForRole,

    // Verify server session + load live MySQL snapshot before rendering a dashboard
    initPage: function (allowedRoles, options) {
      options = options || {};
      var loginUrl = options.inPagesDir !== false ? '../index.html' : 'index.html';

      return refreshBootstrap().then(function (res) {
        var session = res.session;
        if (!session || !session.active_role) {
          window.location.replace(loginUrl);
          return null;
        }
        if (Array.isArray(allowedRoles) && allowedRoles.length > 0 &&
            allowedRoles.indexOf(session.active_role.role_name) === -1) {
          var dest = dashboardForRole(session.active_role.role_name);
          if (window.location.pathname.indexOf(dest) === -1) {
            window.location.replace(dest);
            return null;
          }
        }
        return session;
      }).catch(function (err) {
        if (err && err.status === 401) {
          window.location.replace(loginUrl);
          return null;
        }
        if (HP.utils && HP.utils.toast) {
          HP.utils.toast(err.message || 'Unable to connect to database server.', 'error');
        }
        throw err;
      });
    },

    // POST /api/auth/login
    login: function (email, password) {
      return requestJson('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email, password: password })
      }).then(function (res) {
        _pendingToken = res.pending_token || null;
        return res;
      });
    },

    // POST /api/auth/activate-role (sets HttpOnly session cookie)
    activateSession: function (_userProfile, roleObj, pendingToken) {
      var payload = { user_role_id: roleObj.user_role_id };
      var tok = pendingToken || _pendingToken;
      if (tok) payload.pending_token = tok;

      return requestJson('/api/auth/activate-role', {
        method: 'POST',
        body: JSON.stringify(payload)
      }).then(function (res) {
        _pendingToken = null;
        _liveSession = res.session;
        return res.session;
      });
    },

    // POST /api/auth/logout
    logout: function () {
      return requestJson('/api/auth/logout', { method: 'POST' }).then(function () {
        _liveSession = null;
        _liveState = null;
        _pendingToken = null;
      }).catch(function () {
        _liveSession = null;
        _liveState = null;
      });
    },

    // Refresh live MySQL data (never wipes the real database)
    resetDemoData: function () {
      return refreshBootstrap();
    },

    getStateSnapshot: function () {
      return getState();
    },

    getComplaints: function (session) {
      var state = getState();
      var role = session && session.active_role ? session.active_role.role_name : '';
      var hostelIds = getScopedHostelIds(session);

      var list = state.complaints.filter(function (c) {
        if (role === 'ADMIN') return true;
        if (role === 'STUDENT') return c.student_id === session.student_id;
        if (role === 'MAINTENANCE') {
          var assign = getActiveAssignment(state, c.complaint_id);
          return assign && assign.staff_id === session.staff_id;
        }
        return hostelIds === null || hostelIds.indexOf(Number(c.hostel_id)) !== -1;
      }).map(function (c) {
        return enrichComplaint(state, c);
      });

      list.sort(function (a, b) {
        if (a.created_at !== b.created_at) return a.created_at < b.created_at ? 1 : -1;
        return b.complaint_id - a.complaint_id;
      });
      return list;
    },

    getComplaintById: function (session, complaintId) {
      var state = getState();
      var idNum = parseInt(complaintId, 10);
      var raw = findBy(state.complaints, 'complaint_id', idNum);
      if (!raw) return null;

      var role = session.active_role.role_name;
      var hostelIds = getScopedHostelIds(session);
      if (role === 'STUDENT' && raw.student_id !== session.student_id) return { forbidden: true };
      if ((role === 'WARDEN' || role === 'CARETAKER' || role === 'HOSTEL_SECRETARY') &&
          hostelIds !== null && hostelIds.indexOf(Number(raw.hostel_id)) === -1) {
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
        .sort(function (a, b) {
          if (a.changed_at !== b.changed_at) return a.changed_at > b.changed_at ? 1 : -1;
          return a.history_id - b.history_id;
        })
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
          var roleLabel = st ? st.designation : (u && findBy(state.students, 'user_id', u.user_id) ? 'Student' : 'Admin');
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
    createComplaint: function (_session, payload) {
      return requestJson('/api/complaints', {
        method: 'POST',
        body: JSON.stringify(payload || {})
      }).then(function (res) {
        return refreshBootstrap().then(function () {
          return res.complaint;
        });
      });
    },

    // POST /api/complaints/:id/assign (ADMIN, WARDEN only)
    assignStaff: function (_session, complaintId, staffId, remarks) {
      return requestJson('/api/complaints/' + encodeURIComponent(complaintId) + '/assign', {
        method: 'POST',
        body: JSON.stringify({ staff_id: staffId, remarks: remarks })
      }).then(function () {
        return refreshBootstrap();
      });
    },

    // PATCH /api/complaints/:id/status
    updateStatus: function (_session, complaintId, newStatusId, remarks) {
      return requestJson('/api/complaints/' + encodeURIComponent(complaintId) + '/status', {
        method: 'PATCH',
        body: JSON.stringify({ status_id: newStatusId, remarks: remarks })
      }).then(function () {
        return refreshBootstrap();
      });
    },

    // POST /api/complaints/:id/comments
    addComment: function (_session, complaintId, text) {
      return requestJson('/api/complaints/' + encodeURIComponent(complaintId) + '/comments', {
        method: 'POST',
        body: JSON.stringify({ comment_text: text })
      }).then(function () {
        return refreshBootstrap();
      });
    },

    getMaintenanceStaffForHostel: function (hostelId) {
      var state = getState();
      return state.staff.filter(function (s) {
        return state.user_roles.some(function (ur) {
          return ur.user_id === s.user_id &&
            ur.role_id === 5 &&
            isActiveRoleAssignment(ur) &&
            (ur.scope_type === 'GLOBAL' || (ur.scope_type === 'HOSTEL' && (!hostelId || Number(ur.scope_id) === Number(hostelId))));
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

    getNotices: function (session, includeExpired) {
      var state = getState();
      var hostelIds = getScopedHostelIds(session);
      var role = session.active_role.role_name;

      return state.notices.filter(function (n) {
        if (role !== 'ADMIN' && !n.is_active) return false;
        if (!includeExpired && !isNotExpired(n.expires_at)) return false;
        if (n.hostel_id === null || hostelIds === null) return true;
        return hostelIds.indexOf(Number(n.hostel_id)) !== -1;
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

    // POST /api/notices
    createNotice: function (_session, payload) {
      return requestJson('/api/notices', {
        method: 'POST',
        body: JSON.stringify(payload || {})
      }).then(function () {
        return refreshBootstrap();
      });
    },

    getHostelMetrics: function (hostelId) {
      var state = getState();
      var hostels = hostelId
        ? state.hostels.filter(function (h) { return Number(h.hostel_id) === Number(hostelId); })
        : state.hostels;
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

  HP.api = api;
})(window);
