/* ==========================================================================
   HostelPortal — Warden Dashboard Controller
   Strictly scoped to Warden's assigned hostel (Tagore Hall in default demo).
   ========================================================================== */
(function (window) {
  'use strict';

  var HP = window.HP;
  var u = HP.utils;

  HP.api.initPage(['WARDEN']).then(function (session) {
  if (!session) return;

  var hostelId = session.active_role.scope_id;
  var hostelName = session.active_role.hostel_name || 'Assigned Hostel';
  var mainEl = document.getElementById('main-content');
  var state = { section: 'overview', statusFilter: 'ALL', search: '' };

  function renderOverview() {
    var snap = HP.api.getStateSnapshot();
    var all = HP.api.getComplaints(session);
    var metrics = HP.api.getHostelMetrics(hostelId)[0] || { occupied_beds: 0, bed_capacity: 0, room_count: 0, vacant_beds: 0 };
    var staffList = HP.api.getMaintenanceStaffForHostel(hostelId);
    var studentsInHostel = snap.allocations.filter(function (a) {
      if (a.vacating_date !== null) return false;
      var rm = snap.rooms.filter(function (r) { return r.room_id === a.room_id; })[0];
      return rm && rm.hostel_id === hostelId;
    }).length;

    var pending = all.filter(function (c) { return c.status_name === 'New' || c.status_name === 'Assigned' || c.status_name === 'Reopened'; }).length;
    var urgent = all.filter(function (c) { return c.priority === 'Urgent' && c.status_name !== 'Resolved'; }).length;
    var resolved = all.filter(function (c) { return c.status_name === 'Resolved'; }).length;

    var q = state.search.trim().toLowerCase();
    var filtered = all.filter(function (c) {
      if (state.statusFilter !== 'ALL' && c.status_name !== state.statusFilter) return false;
      if (q && [c.display_code, c.title, c.student_name, c.room_number, c.category_name].join(' ').toLowerCase().indexOf(q) === -1) return false;
      return true;
    });

    var maxCat = Math.max.apply(null, snap.categories.map(function (cat) {
      return all.filter(function (c) { return c.category_id === cat.category_id; }).length;
    }).concat([1]));
    var barColors = ['var(--lime-accent)', 'var(--lavender-accent)', 'var(--sky-accent)', 'var(--primary)'];

    var lowP = all.filter(function (c) { return c.priority === 'Low'; }).length;
    var medP = all.filter(function (c) { return c.priority === 'Medium'; }).length;
    var highP = all.filter(function (c) { return c.priority === 'High' || c.priority === 'Urgent'; }).length;

    var rowsHtml = filtered.length ? filtered.map(function (c) {
      var btnLabel = c.assigned_staff_id ? 'Reassign' : 'Assign Staff';
      var btnCls = c.assigned_staff_id ? 'btn--primary' : 'btn--lime';
      return '<tr>' +
        '<td><a class="complaint-id-link" href="' + u.complaintDetailUrl(c.complaint_id) + '">' + u.esc(c.display_code) + '</a></td>' +
        '<td><span class="cell-primary">' + u.esc(c.room_number) + '</span><span class="cell-secondary">' + u.esc(c.student_name) + '</span></td>' +
        '<td>' + u.esc(c.title) + '<span class="cell-secondary">' + u.esc(c.category_name) + '</span></td>' +
        '<td>' + (c.assigned_staff_name ? u.esc(c.assigned_staff_name) : '<span class="cell-secondary">Unassigned</span>') + '</td>' +
        '<td>' + u.statusBadge(c.status_name) + '</td>' +
        '<td><button type="button" class="btn btn--sm btn--pill ' + btnCls + '" data-assign-id="' + c.complaint_id + '">' + btnLabel + '</button></td>' +
      '</tr>';
    }).join('') : '<tr><td colspan="6">' + u.renderEmptyState('No matching complaints', 'Try a different filter.', 'search') + '</td></tr>';

    var cardsHtml = filtered.length ? filtered.map(function (c) {
      var btnLabel = c.assigned_staff_id ? 'Reassign' : 'Assign Staff';
      var btnCls = c.assigned_staff_id ? 'btn--primary' : 'btn--lime';
      return '<article class="complaint-card">' +
        '<div class="complaint-card-top"><a class="complaint-id-link" href="' + u.complaintDetailUrl(c.complaint_id) + '">' + u.esc(c.display_code) + '</a>' + u.statusBadge(c.status_name) + '</div>' +
        '<h3 class="complaint-card-title">' + u.esc(c.title) + '</h3>' +
        '<p class="complaint-card-meta">' + u.esc(c.room_number + ' · ' + c.student_name + ' · Staff: ' + (c.assigned_staff_name || 'Unassigned')) + '</p>' +
        '<div class="complaint-card-actions">' + u.priorityBadge(c.priority) + '<button type="button" class="btn btn--sm btn--pill ' + btnCls + '" data-assign-id="' + c.complaint_id + '">' + btnLabel + '</button></div>' +
      '</article>';
    }).join('') : u.renderEmptyState('No matching complaints', 'Try a different filter.', 'search');

    mainEl.innerHTML =
      '<section class="page-header">' +
        '<div class="page-header-copy">' +
          '<h1 class="page-title">' + u.esc(hostelName) + ' — Warden Overview</h1>' +
          '<p class="page-subtitle">Scoped strictly to your assigned hostel. Other hostels\' records are isolated.</p>' +
        '</div>' +
        '<div class="page-actions">' +
          '<button type="button" class="btn btn--primary btn--pill" id="warden-quick-assign">' + HP.icon('userPlus', '', 17) + 'Assign Staff</button>' +
        '</div>' +
      '</section>' +

      '<section class="grid-kpi-4">' +
        '<article class="kpi-card kpi-card--sky"><span class="kpi-icon">' + HP.icon('users', '', 20) + '</span><div class="kpi-meta"><span class="kpi-label">Active Residents</span><strong class="kpi-value">' + studentsInHostel + '</strong></div></article>' +
        '<article class="kpi-card kpi-card--lime"><span class="kpi-icon">' + HP.icon('bed', '', 20) + '</span><div class="kpi-meta"><span class="kpi-label">Tracked Rooms</span><strong class="kpi-value">' + metrics.room_count + '</strong></div></article>' +
        '<article class="kpi-card kpi-card--lavender"><span class="kpi-icon">' + HP.icon('building', '', 20) + '</span><div class="kpi-meta"><span class="kpi-label">Occupied Beds</span><strong class="kpi-value">' + metrics.occupied_beds + '</strong></div></article>' +
        '<article class="kpi-card kpi-card--surface"><span class="kpi-icon">' + HP.icon('checkCircle', '', 20) + '</span><div class="kpi-meta"><span class="kpi-label">Vacant Beds</span><strong class="kpi-value">' + metrics.vacant_beds + '</strong></div></article>' +
      '</section>' +

      '<section class="grid-kpi-4">' +
        '<article class="kpi-card kpi-card--surface kpi-card--stack"><div class="kpi-top-row"><span class="kpi-label">Hostel Complaints</span><span class="kpi-pill">' + u.esc(session.active_role.hostel_code || 'HOSTEL') + '</span></div><strong class="kpi-value">' + all.length + '</strong></article>' +
        '<article class="kpi-card kpi-card--surface kpi-card--stack"><div class="kpi-top-row"><span class="kpi-label">Pending / Open</span><span class="kpi-dot kpi-dot--pending"></span></div><strong class="kpi-value kpi-value--reopened">' + pending + '</strong></article>' +
        '<article class="kpi-card kpi-card--surface kpi-card--stack"><div class="kpi-top-row"><span class="kpi-label">Urgent Active</span><span class="kpi-dot kpi-dot--urgent"></span></div><strong class="kpi-value kpi-value--urgent">' + urgent + '</strong></article>' +
        '<article class="kpi-card kpi-card--surface kpi-card--stack"><div class="kpi-top-row"><span class="kpi-label">Resolved</span><span class="kpi-dot kpi-dot--resolved"></span></div><strong class="kpi-value kpi-value--resolved">' + resolved + '</strong></article>' +
      '</section>' +

      '<section class="grid-3-uneven">' +
        '<article class="card">' +
          '<div class="card-header"><h2 class="card-title">Complaints by Category</h2></div>' +
          '<div class="bar-list">' +
            snap.categories.slice(0, 5).map(function (cat, idx) {
              var cnt = all.filter(function (c) { return c.category_id === cat.category_id; }).length;
              return '<div class="bar-row"><div class="bar-row-head"><span>' + u.esc(cat.category_name) + '</span><span>' + cnt + '</span></div>' +
                '<div class="bar-track"><div class="bar-fill" style="width:' + Math.max(Math.round((cnt / maxCat) * 100), cnt ? 8 : 0) + '%;background:' + barColors[idx % barColors.length] + ';"></div></div></div>';
            }).join('') +
          '</div>' +
        '</article>' +
        '<article class="card">' +
          '<div class="card-header"><h2 class="card-title">Priority Distribution</h2></div>' +
          '<div class="donut-wrap" id="warden-priority-donut"></div>' +
          '<div class="chart-legend" style="justify-content:center;"><span>Low (' + lowP + ')</span><span>Medium (' + medP + ')</span><span>High/Urgent (' + highP + ')</span></div>' +
        '</article>' +
        '<article class="card">' +
          '<div class="card-header"><h2 class="card-title">Staff Assignment Overview</h2></div>' +
          '<div class="entity-list">' +
            staffList.map(function (s) {
              var tone = s.active_tasks > 0 ? 'tag--sky' : 'tag--lime';
              return '<div class="entity-item"><div class="entity-item-info"><strong>' + u.esc(s.staff_name) + '</strong><span>' + u.esc(s.designation) + '</span></div><span class="tag ' + tone + '">' + (s.active_tasks > 0 ? s.active_tasks + ' Active' : 'Available') + '</span></div>';
            }).join('') +
          '</div>' +
        '</article>' +
      '</section>' +

      '<section class="card" id="warden-complaints-card">' +
        '<div class="card-header">' +
          '<div class="card-title-group"><h2 class="card-title">Recent ' + u.esc(hostelName) + ' Complaints</h2><p class="card-subtitle">Assign or reassign active maintenance staff.</p></div>' +
          '<select id="warden-status-filter" class="select-control select-control--sm" aria-label="Filter by status">' +
            '<option value="ALL"' + (state.statusFilter === 'ALL' ? ' selected' : '') + '>All Statuses</option>' +
            '<option value="New"' + (state.statusFilter === 'New' ? ' selected' : '') + '>New</option>' +
            '<option value="Assigned"' + (state.statusFilter === 'Assigned' ? ' selected' : '') + '>Assigned</option>' +
            '<option value="In Progress"' + (state.statusFilter === 'In Progress' ? ' selected' : '') + '>In Progress</option>' +
            '<option value="Resolved"' + (state.statusFilter === 'Resolved' ? ' selected' : '') + '>Resolved</option>' +
            '<option value="Reopened"' + (state.statusFilter === 'Reopened' ? ' selected' : '') + '>Reopened</option>' +
          '</select>' +
        '</div>' +
        '<div class="table-wrap desktop-table-only"><table class="data-table"><thead><tr><th>ID</th><th>Room &amp; Student</th><th>Issue</th><th>Assigned Staff</th><th>Status</th><th>Action</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div>' +
        '<div class="mobile-list">' + cardsHtml + '</div>' +
      '</section>';

    HP.charts.renderDonut(document.getElementById('warden-priority-donut'), [
      { label: 'Low', value: lowP, color: 'var(--chart-line)' },
      { label: 'Medium', value: medP, color: '#C9B1F0' },
      { label: 'High/Urgent', value: highP, color: '#D9F36A' }
    ], String(all.length), 'Total', 158);

    document.getElementById('warden-status-filter').addEventListener('change', function (e) {
      state.statusFilter = e.target.value;
      renderOverview();
    });

    mainEl.querySelectorAll('[data-assign-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var cid = parseInt(btn.getAttribute('data-assign-id'), 10);
        var comp = all.filter(function (c) { return c.complaint_id === cid; })[0];
        if (comp) HP.shared.openAssignModal(session, comp, renderOverview);
      });
    });

    document.getElementById('warden-quick-assign').addEventListener('click', function () {
      var target = all.filter(function (c) { return !c.assigned_staff_id && c.status_name !== 'Resolved'; })[0] || all[0];
      if (target) HP.shared.openAssignModal(session, target, renderOverview);
    });
  }

  function renderCaretakersView() {
    var snap = HP.api.getStateSnapshot();
    var shifts = snap.shift_schedule.filter(function (sh) { return sh.hostel_id === hostelId; });
    mainEl.innerHTML =
      '<section class="page-header"><div class="page-header-copy"><h1 class="page-title">Caretakers &amp; Shift Schedule</h1><p class="page-subtitle">DAY and NIGHT shifts enforced by <code>CARETAKER_SHIFT_SCHEDULE</code>.</p></div></section>' +
      '<article class="card"><div class="entity-list">' + shifts.map(function (sh) {
        var ct = snap.caretakers.filter(function (x) { return x.caretaker_id === sh.scheduled_caretaker_id; })[0];
        var sf = ct ? snap.staff.filter(function (x) { return x.staff_id === ct.staff_id; })[0] : null;
        return '<div class="shift-card"><div><strong>' + u.esc(sf ? sf.staff_name : 'Caretaker') + '</strong><span class="cell-secondary mono">' + u.esc(sh.shift_date) + ' · ' + u.esc(sh.notes || '') + '</span></div>' +
          '<div style="display:flex;gap:8px;align-items:center;"><span class="shift-badge shift-badge--' + sh.shift.toLowerCase() + '">' + HP.icon(sh.shift === 'DAY' ? 'sun' : 'moon', '', 14) + sh.shift + '</span><span class="tag">' + u.esc(sh.status) + '</span></div></div>';
      }).join('') + '</div></article>';
  }

  function renderSection(sectionId) {
    state.section = sectionId;
    var snap = HP.api.getStateSnapshot();
    if (sectionId === 'overview' || sectionId === 'complaints') renderOverview();
    else if (sectionId === 'staff') {
      var list = HP.api.getMaintenanceStaffForHostel(hostelId);
      mainEl.innerHTML = '<section class="page-header"><div class="page-header-copy"><h1 class="page-title">Maintenance Staff</h1><p class="page-subtitle">Assigned personnel and specializations for ' + u.esc(hostelName) + '.</p></div></section>' +
        '<article class="card"><div class="entity-list">' + list.map(function (s) {
          return '<div class="entity-item"><div class="entity-item-info"><strong>' + u.esc(s.staff_name) + '</strong><span>' + u.esc(s.designation + ' · ' + (s.specializations.join(', ') || 'General')) + '</span></div><span class="tag tag--sky">' + s.active_tasks + ' active tasks</span></div>';
        }).join('') + '</div></article>';
    } else if (sectionId === 'students') {
      var rows = snap.allocations.filter(function (a) {
        var r = snap.rooms.filter(function (x) { return x.room_id === a.room_id; })[0];
        return a.vacating_date === null && r && r.hostel_id === hostelId;
      }).map(function (a) {
        var st = snap.students.filter(function (x) { return x.student_id === a.student_id; })[0];
        var r = snap.rooms.filter(function (x) { return x.room_id === a.room_id; })[0];
        return '<tr><td class="mono">' + u.esc(a.student_id) + '</td><td><strong>' + u.esc(st ? st.student_name : '') + '</strong></td><td class="mono">' + u.esc(r ? r.room_number : '') + '</td><td>' + u.esc(st ? st.department : '') + '</td><td class="mono">' + u.esc(st ? st.phone : '') + '</td></tr>';
      }).join('');
      mainEl.innerHTML = '<section class="page-header"><div class="page-header-copy"><h1 class="page-title">' + u.esc(hostelName) + ' Residents</h1></div></section><article class="card"><div class="table-wrap"><table class="data-table"><thead><tr><th>Roll No</th><th>Name</th><th>Room</th><th>Department</th><th>Phone</th></tr></thead><tbody>' + rows + '</tbody></table></div></article>';
    } else if (sectionId === 'rooms') {
      var rRows = snap.rooms.filter(function (r) { return r.hostel_id === hostelId; }).map(function (r) {
        var occ = snap.allocations.filter(function (a) { return a.room_id === r.room_id && a.vacating_date === null; }).length;
        return '<tr><td class="mono"><strong>' + u.esc(r.room_number) + '</strong></td><td>Floor ' + r.floor_number + '</td><td>' + u.esc(r.room_type) + '</td><td class="mono">' + occ + '/' + r.capacity + '</td><td>' + (occ >= r.capacity ? '<span class="badge status-reopened">Full</span>' : '<span class="badge status-resolved">Vacant Bed</span>') + '</td></tr>';
      }).join('');
      mainEl.innerHTML = '<section class="page-header"><div class="page-header-copy"><h1 class="page-title">' + u.esc(hostelName) + ' Rooms</h1></div></section><article class="card"><div class="table-wrap"><table class="data-table"><thead><tr><th>Room</th><th>Floor</th><th>Type</th><th>Occupancy</th><th>Status</th></tr></thead><tbody>' + rRows + '</tbody></table></div></article>';
    } else if (sectionId === 'caretakers') renderCaretakersView();
    else if (sectionId === 'notices') {
      var notices = HP.api.getNotices(session, false);
      mainEl.innerHTML = '<section class="page-header"><div class="page-header-copy"><h1 class="page-title">Hostel Notices</h1></div></section><div class="entity-list">' + notices.map(function (n) {
        return '<article class="notice-item' + (n.is_pinned ? ' notice-item--pinned' : '') + '"><div class="notice-head"><strong class="notice-title">' + u.esc(n.title) + '</strong><span class="priority-badge priority-' + u.esc(n.priority.toLowerCase()) + '">' + u.esc(n.priority) + '</span></div><p class="notice-body">' + u.esc(n.body) + '</p></article>';
      }).join('') + '</div>';
    } else if (sectionId === 'profile') mainEl.innerHTML = HP.shared.renderProfileView(session);
  }

  var initOpen = HP.api.getComplaints(session).filter(function (c) { return c.status_name !== 'Resolved'; }).length;
  HP.nav.renderShell({
    session: session,
    activeSection: 'overview',
    counts: { open: initOpen },
    mobileTitle: 'Warden Portal',
    mobileSubtitle: hostelName + ' · ' + session.display_name,
    searchPlaceholder: 'Search ' + hostelName + ' complaints, rooms...',
    onSectionChange: renderSection,
    onSearch: function (q) {
      state.search = q;
      if (state.section === 'overview' || state.section === 'complaints') renderOverview();
    }
  });

  renderOverview();
  });
})(window);
