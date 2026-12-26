/* ==========================================================================
   HostelPortal — Admin Dashboard Controller
   Global cross-hostel KPIs, charts, filters, pagination, CSV export,
   Hostels, Rooms, Students, Staff & Roles, Notices, Profile views.
   ========================================================================== */
(function (window) {
  'use strict';

  var HP = window.HP;
  var u = HP.utils;

  HP.api.initPage(['ADMIN']).then(function (session) {
  if (!session) return;

  var mainEl = document.getElementById('main-content');
  var state = {
    section: 'overview',
    search: '',
    statusFilter: 'ALL',
    hostelFilter: 'ALL',
    page: 1,
    pageSize: 6
  };

  function getFilteredComplaints(all) {
    var q = state.search.trim().toLowerCase();
    return all.filter(function (c) {
      if (state.statusFilter === 'URGENT' && c.priority !== 'Urgent') return false;
      else if (state.statusFilter !== 'ALL' && state.statusFilter !== 'URGENT' && c.status_name !== state.statusFilter) return false;
      if (state.hostelFilter !== 'ALL' && String(c.hostel_id) !== state.hostelFilter) return false;
      if (q) {
        var blob = [c.display_code, c.title, c.student_name, c.student_id, c.hostel_name, c.room_number, c.category_name, c.assigned_staff_name].join(' ').toLowerCase();
        if (blob.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function renderComplaintRows(items) {
    if (!items.length) {
      return {
        tableBody: '<tr><td colspan="8">' + u.renderEmptyState('No matching complaints', 'Try adjusting your search or filter selections.', 'search') + '</td></tr>',
        mobileCards: u.renderEmptyState('No matching complaints', 'Try adjusting your search or filter selections.', 'search')
      };
    }
    var tableBody = items.map(function (c) {
      return '<tr>' +
        '<td><a class="complaint-id-link" href="' + u.complaintDetailUrl(c.complaint_id) + '">' + u.esc(c.display_code) + '</a></td>' +
        '<td><span class="cell-primary">' + u.esc(c.student_name) + '</span><span class="cell-secondary mono">' + u.esc(c.student_id) + '</span></td>' +
        '<td>' + u.esc(c.hostel_name) + '<span class="cell-secondary">' + u.esc(c.room_number) + '</span></td>' +
        '<td>' + u.esc(c.category_name) + '</td>' +
        '<td>' + u.priorityBadge(c.priority) + '</td>' +
        '<td>' + (c.assigned_staff_name ? u.esc(c.assigned_staff_name) : '<span class="cell-secondary">Unassigned</span>') + '</td>' +
        '<td>' + u.statusBadge(c.status_name) + '</td>' +
        '<td class="mono" style="font-size:0.78rem;white-space:nowrap;">' + u.esc(u.formatDate(c.created_at)) + '</td>' +
      '</tr>';
    }).join('');

    var mobileCards = items.map(function (c) {
      return '<article class="complaint-card">' +
        '<div class="complaint-card-top">' +
          '<a class="complaint-id-link" href="' + u.complaintDetailUrl(c.complaint_id) + '">' + u.esc(c.display_code) + '</a>' +
          u.statusBadge(c.status_name) +
        '</div>' +
        '<h3 class="complaint-card-title">' + u.esc(c.title) + '</h3>' +
        '<p class="complaint-card-meta">' + u.esc(c.student_name + ' · ' + c.category_name + ' · ' + c.hostel_name) + '</p>' +
        '<div class="complaint-card-actions">' +
          '<div>' + u.priorityBadge(c.priority) + ' <span class="cell-secondary" style="display:inline;margin-left:6px;">' + u.esc(c.assigned_staff_name || 'Unassigned') + '</span></div>' +
          '<span class="mono" style="font-size:0.75rem;color:var(--on-surface-muted);">' + u.esc(u.formatDate(c.created_at)) + '</span>' +
        '</div>' +
      '</article>';
    }).join('');

    return { tableBody: tableBody, mobileCards: mobileCards };
  }

  function renderOverview() {
    var snap = HP.api.getStateSnapshot();
    var all = HP.api.getComplaints(session);
    var urgentList = all.filter(function (c) { return c.priority === 'Urgent' && c.status_name !== 'Resolved'; });
    var pendingCount = all.filter(function (c) { return c.status_name === 'New' || c.status_name === 'Assigned' || c.status_name === 'Reopened'; }).length;
    var inProgCount = all.filter(function (c) { return c.status_name === 'In Progress'; }).length;
    var resolvedCount = all.filter(function (c) { return c.status_name === 'Resolved'; }).length;
    var resolvedPct = all.length ? Math.round((resolvedCount / all.length) * 100) : 0;

    var filtered = getFilteredComplaints(all);
    var totalPages = Math.max(1, Math.ceil(filtered.length / state.pageSize));
    if (state.page > totalPages) state.page = totalPages;
    var startIdx = (state.page - 1) * state.pageSize;
    var pageItems = filtered.slice(startIdx, startIdx + state.pageSize);
    var renderedRows = renderComplaintRows(pageItems);

    var hostelMetrics = HP.api.getHostelMetrics();
    var maxHostelComp = Math.max.apply(null, hostelMetrics.map(function (h) { return h.total_complaints; }).concat([1]));
    var barColors = ['var(--lime-accent)', 'var(--lavender-accent)', 'var(--sky-accent)', 'var(--primary)'];

    var hostelOptions = snap.hostels.map(function (h) {
      return '<option value="' + h.hostel_id + '"' + (String(h.hostel_id) === state.hostelFilter ? ' selected' : '') + '>' + u.esc(h.hostel_name) + '</option>';
    }).join('');

    var pagesHtml = '';
    for (var p = 1; p <= totalPages; p++) {
      pagesHtml += '<button type="button" class="page-btn' + (p === state.page ? ' is-active' : '') + '" data-page="' + p + '">' + p + '</button>';
    }

    mainEl.innerHTML =
      '<section class="page-header">' +
        '<div class="page-header-copy">' +
          '<h1 class="page-title">Admin Overview</h1>' +
          '<p class="page-subtitle">Campus-wide hostel occupancy, staff capacity, and complaint analytics.</p>' +
        '</div>' +
        '<div class="page-actions">' +
          '<button type="button" class="btn btn--danger-soft btn--pill" id="btn-view-urgent">View Urgent (' + urgentList.length + ')</button>' +
          '<button type="button" class="btn btn--primary btn--pill" id="btn-export-csv">' + HP.icon('download', '', 16) + 'Export Report</button>' +
        '</div>' +
      '</section>' +

      '<section class="grid-kpi-4" aria-label="Campus metrics">' +
        '<article class="kpi-card kpi-card--sky">' +
          '<span class="kpi-icon">' + HP.icon('users', '', 21) + '</span>' +
          '<div class="kpi-meta"><span class="kpi-label">Registered Students</span><strong class="kpi-value">' + snap.students.length + '</strong></div>' +
        '</article>' +
        '<article class="kpi-card kpi-card--lime">' +
          '<span class="kpi-icon">' + HP.icon('building', '', 21) + '</span>' +
          '<div class="kpi-meta"><span class="kpi-label">Total Hostels</span><strong class="kpi-value">' + snap.hostels.length + '</strong></div>' +
        '</article>' +
        '<article class="kpi-card kpi-card--lavender">' +
          '<span class="kpi-icon">' + HP.icon('bed', '', 21) + '</span>' +
          '<div class="kpi-meta"><span class="kpi-label">Tracked Rooms</span><strong class="kpi-value">' + snap.rooms.length + '</strong></div>' +
        '</article>' +
        '<article class="kpi-card kpi-card--surface">' +
          '<span class="kpi-icon">' + HP.icon('wrench', '', 21) + '</span>' +
          '<div class="kpi-meta"><span class="kpi-label">Total Staff</span><strong class="kpi-value">' + snap.staff.length + '</strong></div>' +
        '</article>' +
      '</section>' +

      '<section class="grid-kpi-4" aria-label="Complaint metrics">' +
        '<article class="kpi-card kpi-card--surface kpi-card--stack">' +
          '<div class="kpi-top-row"><span class="kpi-label">Total Complaints</span><span class="kpi-pill">Demo Seed</span></div>' +
          '<strong class="kpi-value">' + all.length + '</strong>' +
        '</article>' +
        '<article class="kpi-card kpi-card--surface kpi-card--stack">' +
          '<div class="kpi-top-row"><span class="kpi-label">Pending / Open</span><span class="kpi-dot kpi-dot--pending"></span></div>' +
          '<strong class="kpi-value kpi-value--reopened">' + pendingCount + '</strong>' +
        '</article>' +
        '<article class="kpi-card kpi-card--surface kpi-card--stack">' +
          '<div class="kpi-top-row"><span class="kpi-label">Resolved</span><span class="kpi-dot kpi-dot--resolved"></span></div>' +
          '<strong class="kpi-value kpi-value--resolved">' + resolvedCount + '</strong>' +
        '</article>' +
        '<article class="kpi-card kpi-card--surface kpi-card--stack">' +
          '<div class="kpi-top-row"><span class="kpi-label">Urgent Active</span><span class="kpi-dot kpi-dot--urgent"></span></div>' +
          '<strong class="kpi-value kpi-value--urgent">' + urgentList.length + '</strong>' +
        '</article>' +
      '</section>' +

      '<section class="grid-asymmetric">' +
        '<article class="card">' +
          '<div class="card-header">' +
            '<div class="card-title-group"><h2 class="card-title">Complaints by Category</h2><p class="card-subtitle">Resolved vs Open across primary maintenance categories</p></div>' +
            '<div class="chart-legend"><span class="legend-item"><span class="legend-swatch" style="background:#D9F36A;"></span>Resolved</span><span class="legend-item"><span class="legend-swatch" style="background:#C9B1F0;"></span>Open</span></div>' +
          '</div>' +
          '<div id="admin-cat-bars"></div>' +
        '</article>' +
        '<article class="card">' +
          '<div class="card-header">' +
            '<div class="card-title-group"><h2 class="card-title">Complaints by Status</h2><p class="card-subtitle">' + all.length + ' total tracked in demo state</p></div>' +
          '</div>' +
          '<div class="donut-wrap" id="admin-status-donut"></div>' +
          '<div class="chart-legend" style="justify-content:center;">' +
            '<span class="legend-item"><span class="legend-swatch" style="background:#D9F36A;"></span>Resolved (' + resolvedCount + ')</span>' +
            '<span class="legend-item"><span class="legend-swatch" style="background:#C9B1F0;"></span>Pending (' + pendingCount + ')</span>' +
            '<span class="legend-item"><span class="legend-swatch" style="background:#A9DCEF;"></span>In Progress (' + inProgCount + ')</span>' +
          '</div>' +
        '</article>' +
      '</section>' +

      '<section class="grid-3-uneven">' +
        '<article class="card">' +
          '<div class="card-header">' +
            '<div class="card-title-group"><h2 class="card-title">Monthly Complaint Trends</h2><p class="card-subtitle">Sample 6-month volume (frontend visual)</p></div>' +
            '<span class="trend-chip">-12% vs Nov</span>' +
          '</div>' +
          '<div id="admin-trend-chart"></div>' +
        '</article>' +
        '<article class="card">' +
          '<div class="card-header">' +
            '<div class="card-title-group"><h2 class="card-title">Hostel-wise Comparison</h2><p class="card-subtitle">Complaints per hostel block</p></div>' +
          '</div>' +
          '<div class="bar-list">' +
            hostelMetrics.map(function (h, idx) {
              var pct = Math.round((h.total_complaints / maxHostelComp) * 100);
              return '<div class="bar-row">' +
                '<div class="bar-row-head"><span>' + u.esc(h.hostel_name) + '</span><span>' + h.total_complaints + '</span></div>' +
                '<div class="bar-track"><div class="bar-fill" style="width:' + Math.max(pct, 6) + '%;background:' + barColors[idx % barColors.length] + ';"></div></div>' +
              '</div>';
            }).join('') +
          '</div>' +
        '</article>' +
        '<article class="card card--dark sla-card">' +
          '<div class="card-header">' +
            '<div class="card-title-group"><h2 class="card-title">Resolution Overview</h2></div>' +
            '<span style="color:var(--lime-accent);">' + HP.icon('zap', '', 19) + '</span>' +
          '</div>' +
          '<div id="admin-sla-gauge"></div>' +
          '<p class="sla-caption">Prototype SLA metric (demo calculation)</p>' +
          '<div class="sla-meta">' +
            '<span class="legend-item"><span class="legend-swatch" style="background:var(--lime-accent);"></span>Resolved: ' + resolvedPct + '%</span>' +
            '<span class="legend-item"><span class="legend-swatch" style="background:var(--lavender-accent);"></span>Active: ' + (100 - resolvedPct) + '%</span>' +
          '</div>' +
        '</article>' +
      '</section>' +

      '<section class="card" id="admin-recent-section">' +
        '<div class="card-header">' +
          '<div class="card-title-group"><h2 class="card-title">Recent Complaints</h2><p class="card-subtitle">Click any complaint ID to inspect timeline, assignments, and remarks.</p></div>' +
          '<div class="filter-bar">' +
            '<select id="admin-status-filter" class="select-control select-control--sm" aria-label="Filter by status">' +
              '<option value="ALL"' + (state.statusFilter === 'ALL' ? ' selected' : '') + '>All Statuses</option>' +
              '<option value="URGENT"' + (state.statusFilter === 'URGENT' ? ' selected' : '') + '>Urgent Priority</option>' +
              '<option value="New"' + (state.statusFilter === 'New' ? ' selected' : '') + '>New</option>' +
              '<option value="Assigned"' + (state.statusFilter === 'Assigned' ? ' selected' : '') + '>Assigned</option>' +
              '<option value="In Progress"' + (state.statusFilter === 'In Progress' ? ' selected' : '') + '>In Progress</option>' +
              '<option value="Resolved"' + (state.statusFilter === 'Resolved' ? ' selected' : '') + '>Resolved</option>' +
              '<option value="Reopened"' + (state.statusFilter === 'Reopened' ? ' selected' : '') + '>Reopened</option>' +
            '</select>' +
            '<select id="admin-hostel-filter" class="select-control select-control--sm" aria-label="Filter by hostel">' +
              '<option value="ALL">All Hostels</option>' + hostelOptions +
            '</select>' +
          '</div>' +
        '</div>' +
        '<div class="table-wrap desktop-table-only">' +
          '<table class="data-table">' +
            '<thead><tr><th>Complaint ID</th><th>Student</th><th>Hostel</th><th>Category</th><th>Priority</th><th>Assigned Staff</th><th>Status</th><th>Date</th></tr></thead>' +
            '<tbody>' + renderedRows.tableBody + '</tbody>' +
          '</table>' +
        '</div>' +
        '<div class="mobile-list">' + renderedRows.mobileCards + '</div>' +
        '<div class="table-footer">' +
          '<span>Showing ' + (filtered.length ? (startIdx + 1) + '–' + Math.min(startIdx + state.pageSize, filtered.length) : 0) + ' of ' + filtered.length + ' complaints</span>' +
          '<div class="pagination">' +
            '<button type="button" class="page-btn" data-page="' + (state.page - 1) + '"' + (state.page <= 1 ? ' disabled' : '') + '>Previous</button>' +
            pagesHtml +
            '<button type="button" class="page-btn" data-page="' + (state.page + 1) + '"' + (state.page >= totalPages ? ' disabled' : '') + '>Next</button>' +
          '</div>' +
        '</div>' +
      '</section>';

    // Draw SVG charts
    var catItems = snap.categories.map(function (cat) {
      var list = all.filter(function (c) { return c.category_id === cat.category_id; });
      return {
        label: cat.category_name,
        primary: list.filter(function (c) { return c.status_name === 'Resolved'; }).length + 1,
        secondary: list.filter(function (c) { return c.status_name !== 'Resolved'; }).length
      };
    });
    HP.charts.renderGroupedBars(document.getElementById('admin-cat-bars'), catItems, { ariaLabel: 'Complaints by category' });
    HP.charts.renderDonut(document.getElementById('admin-status-donut'), [
      { label: 'Resolved', value: resolvedCount, color: '#D9F36A' },
      { label: 'Pending', value: pendingCount, color: '#C9B1F0' },
      { label: 'In Progress', value: inProgCount, color: '#A9DCEF' }
    ], resolvedPct + '%', 'Resolved', 168);
    HP.charts.renderLineTrend(document.getElementById('admin-trend-chart'), ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], [14, 21, 18, 28, 24, all.length + 10], [10, 16, 15, 22, 19, 17]);
    HP.charts.renderSemiGauge(document.getElementById('admin-sla-gauge'), Math.max(resolvedPct, 64));

    // Wire actions
    document.getElementById('btn-export-csv').addEventListener('click', function () {
      HP.shared.exportComplaintsCsv(filtered, 'hostelportal-admin-complaints.csv');
    });
    document.getElementById('btn-view-urgent').addEventListener('click', function () {
      state.statusFilter = 'URGENT';
      state.page = 1;
      renderOverview();
      document.getElementById('admin-recent-section').scrollIntoView({ behavior: 'smooth' });
    });
    document.getElementById('admin-status-filter').addEventListener('change', function (e) {
      state.statusFilter = e.target.value;
      state.page = 1;
      renderOverview();
    });
    document.getElementById('admin-hostel-filter').addEventListener('change', function (e) {
      state.hostelFilter = e.target.value;
      state.page = 1;
      renderOverview();
    });
    mainEl.querySelectorAll('[data-page]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var next = parseInt(btn.getAttribute('data-page'), 10);
        if (next >= 1 && next <= totalPages) {
          state.page = next;
          renderOverview();
        }
      });
    });
  }

  function renderHostelsView() {
    var metrics = HP.api.getHostelMetrics();
    mainEl.innerHTML =
      '<section class="page-header">' +
        '<div class="page-header-copy"><h1 class="page-title">Hostels</h1><p class="page-subtitle">Hostel blocks, warden assignments (<code>uq_hostel_warden</code>), and derived bed occupancy.</p></div>' +
      '</section>' +
      '<div class="hostel-grid">' +
        metrics.map(function (h) {
          return '<article class="hostel-tile">' +
            '<div class="card-header" style="margin-bottom:0;">' +
              '<div><span class="tag tag--sky mono">' + u.esc(h.hostel_code) + '</span> <span class="tag">' + u.esc(h.hostel_type) + '</span><h2 class="card-title" style="margin-top:8px;">' + u.esc(h.hostel_name) + '</h2><p class="card-subtitle">Warden: ' + u.esc(h.warden_name) + ' · ' + h.total_floors + ' floors</p></div>' +
            '</div>' +
            '<div class="hostel-tile-stats">' +
              '<div class="stat-mini"><strong>' + h.occupied_beds + '/' + h.bed_capacity + '</strong><span>Beds Occupied</span></div>' +
              '<div class="stat-mini"><strong>' + h.room_count + '</strong><span>Rooms</span></div>' +
              '<div class="stat-mini"><strong>' + h.active_complaints + '</strong><span>Open Complaints</span></div>' +
            '</div>' +
          '</article>';
        }).join('') +
      '</div>';
  }

  function renderRoomsView() {
    var snap = HP.api.getStateSnapshot();
    var rows = snap.rooms.map(function (r) {
      var h = snap.hostels.filter(function (x) { return x.hostel_id === r.hostel_id; })[0];
      var occ = snap.allocations.filter(function (a) { return a.room_id === r.room_id && a.vacating_date === null; }).length;
      var full = occ >= r.capacity;
      return '<tr>' +
        '<td class="mono"><strong>' + u.esc(r.room_number) + '</strong></td>' +
        '<td>' + u.esc(h ? h.hostel_name : '—') + '</td>' +
        '<td>Floor ' + r.floor_number + '</td>' +
        '<td>' + u.esc(r.room_type) + '</td>' +
        '<td class="mono">' + occ + ' / ' + r.capacity + '</td>' +
        '<td>' + (full ? '<span class="badge status-reopened">Full</span>' : '<span class="badge status-resolved">Available</span>') + '</td>' +
      '</tr>';
    }).join('');
    mainEl.innerHTML =
      '<section class="page-header"><div class="page-header-copy"><h1 class="page-title">Rooms &amp; Occupancy</h1><p class="page-subtitle">Occupancy is derived from active <code>ROOM_ALLOCATION</code> rows (<code>vacating_date IS NULL</code>).</p></div></section>' +
      '<article class="card"><div class="table-wrap"><table class="data-table"><thead><tr><th>Room</th><th>Hostel</th><th>Floor</th><th>Type</th><th>Occupancy</th><th>Status</th></tr></thead><tbody>' + rows + '</tbody></table></div></article>';
  }

  function renderStudentsView() {
    var snap = HP.api.getStateSnapshot();
    var rows = snap.students.map(function (st) {
      var alloc = snap.allocations.filter(function (a) { return a.student_id === st.student_id && a.vacating_date === null; })[0];
      var room = alloc ? snap.rooms.filter(function (r) { return r.room_id === alloc.room_id; })[0] : null;
      var hostel = room ? snap.hostels.filter(function (h) { return h.hostel_id === room.hostel_id; })[0] : null;
      return '<tr>' +
        '<td class="mono"><strong>' + u.esc(st.student_id) + '</strong></td>' +
        '<td>' + u.esc(st.student_name) + '</td>' +
        '<td>' + u.esc(st.department) + ' · Yr ' + st.year + '</td>' +
        '<td>' + u.esc(hostel ? hostel.hostel_name : 'Unallocated') + '</td>' +
        '<td class="mono">' + u.esc(room ? room.room_number : '—') + '</td>' +
        '<td class="mono">' + u.esc(st.phone) + '</td>' +
      '</tr>';
    }).join('');
    mainEl.innerHTML =
      '<section class="page-header"><div class="page-header-copy"><h1 class="page-title">Students</h1><p class="page-subtitle">Student directory keyed by roll number (<code>STUDENT.student_id</code>).</p></div></section>' +
      '<article class="card"><div class="table-wrap"><table class="data-table"><thead><tr><th>Roll No</th><th>Student Name</th><th>Department</th><th>Hostel</th><th>Room</th><th>Phone</th></tr></thead><tbody>' + rows + '</tbody></table></div></article>';
  }

  function renderStaffView() {
    var snap = HP.api.getStateSnapshot();
    var rows = snap.staff.map(function (sf) {
      var h = snap.hostels.filter(function (x) { return x.hostel_id === sf.hostel_id; })[0];
      var roles = snap.user_roles.filter(function (ur) {
        if (ur.user_id !== sf.user_id || !ur.is_active || ur.revoked_at) return false;
        if (!ur.expires_at) return true;
        var expires = Date.parse(ur.expires_at.replace(' ', 'T'));
        return !isNaN(expires) && expires > Date.now();
      }).map(function (ur) {
        var r = snap.roles.filter(function (x) { return x.role_id === ur.role_id; })[0];
        return r ? r.role_name : '';
      }).filter(Boolean);
      return '<tr>' +
        '<td class="mono">STF-' + sf.staff_id + '</td>' +
        '<td><strong>' + u.esc(sf.staff_name) + '</strong><span class="cell-secondary">' + u.esc(sf.designation) + '</span></td>' +
        '<td>' + u.esc(h ? h.hostel_name : 'Global') + '</td>' +
        '<td>' + roles.map(function (rn) { return '<span class="tag tag--lavender">' + u.esc(rn) + '</span>'; }).join(' ') + '</td>' +
        '<td class="mono">' + u.esc(sf.phone) + '</td>' +
      '</tr>';
    }).join('');
    mainEl.innerHTML =
      '<section class="page-header"><div class="page-header-copy"><h1 class="page-title">Staff &amp; Role Assignments</h1><p class="page-subtitle">Active personnel from <code>STAFF</code> joined with <code>USER_ROLE</code>.</p></div></section>' +
      '<article class="card"><div class="table-wrap"><table class="data-table"><thead><tr><th>Staff ID</th><th>Name &amp; Designation</th><th>Hostel</th><th>Active Roles</th><th>Phone</th></tr></thead><tbody>' + rows + '</tbody></table></div></article>';
  }

  function renderNoticesView() {
    var notices = HP.api.getNotices(session, true);
    mainEl.innerHTML =
      '<section class="page-header">' +
        '<div class="page-header-copy"><h1 class="page-title">Hostel Notices</h1><p class="page-subtitle">Global and hostel-scoped announcements (<code>HOSTEL_NOTICE</code>).</p></div>' +
        '<div class="page-actions"><button type="button" class="btn btn--lime" id="admin-new-notice">' + HP.icon('plusCircle', '', 17) + 'Publish Notice</button></div>' +
      '</section>' +
      '<div class="entity-list">' + notices.map(function (n) {
        return '<article class="notice-item' + (n.is_pinned ? ' notice-item--pinned' : '') + '">' +
          '<div class="notice-head"><strong class="notice-title">' + (n.is_pinned ? HP.icon('pin', '', 14) + ' ' : '') + u.esc(n.title) + '</strong>' +
            '<div><span class="priority-badge priority-' + u.esc(n.priority.toLowerCase()) + '">' + u.esc(n.priority) + '</span>' + (n.is_expired ? ' <span class="tag">Expired</span>' : '') + '</div></div>' +
          '<p class="notice-body">' + u.esc(n.body) + '</p>' +
          '<span class="form-hint">' + u.esc(n.hostel_name) + ' · Published by ' + u.esc(n.publisher_name) + ' on ' + u.esc(u.formatDate(n.published_at)) + '</span>' +
        '</article>';
      }).join('') + '</div>';

    document.getElementById('admin-new-notice').addEventListener('click', openNoticeModal);
  }

  function openNoticeModal() {
    var snap = HP.api.getStateSnapshot();
    u.openModal({
      title: 'Publish Hostel Notice',
      bodyHtml:
        '<form id="notice-form" class="form-grid">' +
          '<div class="form-field"><label class="form-label" for="n-title">Title</label><input id="n-title" class="input-control" required maxlength="150"></div>' +
          '<div class="form-row-2">' +
            '<div class="form-field"><label class="form-label" for="n-scope">Scope</label><select id="n-scope" class="select-control"><option value="">All Hostels (Global)</option>' + snap.hostels.map(function (h) { return '<option value="' + h.hostel_id + '">' + u.esc(h.hostel_name) + '</option>'; }).join('') + '</select></div>' +
            '<div class="form-field"><label class="form-label" for="n-priority">Priority</label><select id="n-priority" class="select-control"><option>Normal</option><option>Important</option><option>Urgent</option></select></div>' +
          '</div>' +
          '<div class="form-field"><label class="form-label" for="n-body">Message</label><textarea id="n-body" class="textarea-control" required></textarea></div>' +
          '<label class="checkbox-label" style="display:flex;align-items:center;gap:8px;font-size:0.86rem;"><input type="checkbox" id="n-pin"> Pin notice at top</label>' +
        '</form>',
      footerHtml: '<button type="button" class="btn btn--outline" data-modal-close>Cancel</button><button type="submit" form="notice-form" class="btn btn--primary">Publish</button>',
      onOpen: function (backdrop) {
        backdrop.querySelector('#notice-form').addEventListener('submit', function (e) {
          e.preventDefault();
          HP.api.createNotice(session, {
            title: backdrop.querySelector('#n-title').value,
            hostel_id: backdrop.querySelector('#n-scope').value,
            priority: backdrop.querySelector('#n-priority').value,
            body: backdrop.querySelector('#n-body').value,
            is_pinned: backdrop.querySelector('#n-pin').checked
          }).then(function () {
            u.closeModal();
            u.toast('Notice published.', 'success');
            renderSection('notices');
          }).catch(function (err) { u.toast(err.message, 'error'); });
        });
      }
    });
  }

  function renderSection(sectionId) {
    state.section = sectionId;
    if (sectionId === 'overview' || sectionId === 'complaints') {
      renderOverview();
      if (sectionId === 'complaints') {
        var el = document.getElementById('admin-recent-section');
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }
    } else if (sectionId === 'hostels') renderHostelsView();
    else if (sectionId === 'rooms') renderRoomsView();
    else if (sectionId === 'students') renderStudentsView();
    else if (sectionId === 'staff') renderStaffView();
    else if (sectionId === 'notices') renderNoticesView();
    else if (sectionId === 'profile') mainEl.innerHTML = HP.shared.renderProfileView(session);
  }

  var initialComplaints = HP.api.getComplaints(session);
  var openCount = initialComplaints.filter(function (c) { return c.status_name !== 'Resolved' && c.status_name !== 'Rejected'; }).length;

  HP.nav.renderShell({
    session: session,
    activeSection: 'overview',
    counts: { open: openCount },
    mobileTitle: 'Admin Portal',
    mobileSubtitle: session.display_name,
    searchPlaceholder: 'Search complaints, hostels, students...',
    onSectionChange: renderSection,
    onSearch: function (q) {
      state.search = q;
      state.page = 1;
      if (state.section === 'overview' || state.section === 'complaints') renderOverview();
    }
  });

  renderOverview();
  });
})(window);
