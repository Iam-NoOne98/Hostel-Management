/* ==========================================================================
   HostelPortal — Caretaker Dashboard Controller
   Shows hostel-scoped complaints, assigned shift, category board,
   staff contact list, and inspection remark actions (read + comment only).
   ========================================================================== */
(function (window) {
  'use strict';

  var HP = window.HP;
  var u = HP.utils;

  HP.api.initPage(['CARETAKER']).then(function (session) {
  if (!session) return;

  var hostelId = session.active_role.scope_id;
  var hostelName = session.active_role.hostel_name || 'Assigned Hostel';
  var mainEl = document.getElementById('main-content');
  var state = { section: 'overview', categoryFilter: 'ALL', search: '' };

  function renderOverview() {
    var all = HP.api.getComplaints(session);
    var staffList = HP.api.getMaintenanceStaffForHostel(hostelId);
    var q = state.search.trim().toLowerCase();
    var filtered = all.filter(function (c) {
      if (state.categoryFilter !== 'ALL' && c.category_name !== state.categoryFilter) return false;
      if (q && [c.display_code, c.title, c.room_number, c.category_name, c.assigned_staff_name].join(' ').toLowerCase().indexOf(q) === -1) return false;
      return true;
    });

    var newCount = all.filter(function (c) { return c.status_name === 'New'; }).length;
    var pendingCount = all.filter(function (c) { return c.status_name === 'Assigned' || c.status_name === 'Reopened'; }).length;
    var inProgCount = all.filter(function (c) { return c.status_name === 'In Progress'; }).length;
    var resolvedCount = all.filter(function (c) { return c.status_name === 'Resolved'; }).length;
    var urgent = all.filter(function (c) { return c.priority === 'Urgent' && c.status_name !== 'Resolved'; });

    var rowsHtml = filtered.length ? filtered.map(function (c) {
      return '<tr>' +
        '<td><a class="complaint-id-link" href="' + u.complaintDetailUrl(c.complaint_id) + '">' + u.esc(c.display_code) + '</a></td>' +
        '<td class="mono">' + u.esc(c.room_number) + '</td>' +
        '<td><span class="cell-primary">' + u.esc(c.title) + '</span><span class="cell-secondary">' + u.esc(c.category_name) + '</span></td>' +
        '<td>' + u.esc(c.assigned_staff_name || 'Unassigned') + '</td>' +
        '<td>' + u.statusBadge(c.status_name) + '</td>' +
        '<td>' + (c.status_name === 'Resolved'
          ? '<a class="btn btn--outline btn--sm btn--pill" href="' + u.complaintDetailUrl(c.complaint_id) + '">View Log</a>'
          : '<button type="button" class="btn btn--outline btn--sm btn--pill" data-remark-id="' + c.complaint_id + '">Add Remark</button>') + '</td>' +
      '</tr>';
    }).join('') : '<tr><td colspan="6">' + u.renderEmptyState('No matching complaints', 'Try clearing your filter.', 'search') + '</td></tr>';

    var cardsHtml = filtered.length ? filtered.map(function (c) {
      return '<article class="complaint-card">' +
        '<div class="complaint-card-top"><a class="complaint-id-link" href="' + u.complaintDetailUrl(c.complaint_id) + '">' + u.esc(c.display_code) + '</a>' + u.statusBadge(c.status_name) + '</div>' +
        '<h3 class="complaint-card-title">' + u.esc(c.title) + '</h3>' +
        '<p class="complaint-card-meta">' + u.esc(c.room_number + ' · ' + c.category_name + ' · Staff: ' + (c.assigned_staff_name || 'Unassigned')) + '</p>' +
        '<div class="complaint-card-actions">' + u.priorityBadge(c.priority) + '<button type="button" class="btn btn--outline btn--sm btn--pill" data-remark-id="' + c.complaint_id + '">Add Remark</button></div>' +
      '</article>';
    }).join('') : u.renderEmptyState('No matching complaints', 'Try clearing your filter.', 'search');

    mainEl.innerHTML =
      '<section class="page-header">' +
        '<div class="page-header-copy">' +
          '<h1 class="page-title">Caretaker Operations — ' + u.esc(hostelName) + '</h1>' +
          '<p class="page-subtitle">Assigned Shift: <strong>' + u.esc(session.caretaker_shift || 'DAY') + '</strong> · Monitor complaints, coordinate staff, and log inspection remarks.</p>' +
        '</div>' +
        '<div class="page-actions">' +
          '<span class="scope-pill scope-pill--lime">' + HP.icon(session.caretaker_shift === 'NIGHT' ? 'moon' : 'sun', '', 14) + u.esc(session.caretaker_shift || 'DAY') + ' Caretaker On Duty</span>' +
        '</div>' +
      '</section>' +

      '<section class="grid-kpi-5">' +
        '<article class="kpi-card kpi-card--sky kpi-card--stack"><span class="kpi-label">Total Hostel Complaints</span><strong class="kpi-value">' + all.length + '</strong></article>' +
        '<article class="kpi-card kpi-card--lime kpi-card--stack"><span class="kpi-label">New</span><strong class="kpi-value">' + newCount + '</strong></article>' +
        '<article class="kpi-card kpi-card--lavender kpi-card--stack"><span class="kpi-label">Assigned / Reopened</span><strong class="kpi-value">' + pendingCount + '</strong></article>' +
        '<article class="kpi-card kpi-card--surface kpi-card--stack"><span class="kpi-label">In Progress</span><strong class="kpi-value kpi-value--progress">' + inProgCount + '</strong></article>' +
        '<article class="kpi-card kpi-card--surface kpi-card--stack"><span class="kpi-label">Resolved</span><strong class="kpi-value kpi-value--resolved">' + resolvedCount + '</strong></article>' +
      '</section>' +

      '<section class="grid-asymmetric">' +
        '<article class="card">' +
          '<div class="card-header"><div class="card-title-group"><h2 class="card-title">Urgent Complaints</h2><p class="card-subtitle">Immediate attention &amp; safety checks</p></div></div>' +
          (urgent.length
            ? '<div class="entity-list">' + urgent.map(function (c) {
                return '<div class="urgent-callout">' +
                  '<div class="urgent-callout-copy">' +
                    '<div class="urgent-callout-meta"><a class="complaint-id-link" href="' + u.complaintDetailUrl(c.complaint_id) + '">' + u.esc(c.display_code) + '</a>' + u.priorityBadge(c.priority) + '</div>' +
                    '<span class="urgent-callout-title">' + u.esc(c.title + ' — ' + c.room_number) + '</span>' +
                    '<span class="cell-secondary">Assigned to ' + u.esc(c.assigned_staff_name || 'Unassigned') + ' · Reported ' + u.esc(u.formatDate(c.created_at)) + '</span>' +
                  '</div>' +
                  '<button type="button" class="btn btn--primary btn--pill btn--sm" data-remark-id="' + c.complaint_id + '">Add Remark</button>' +
                '</div>';
              }).join('') + '</div>'
            : u.renderEmptyState('No urgent complaints', 'All urgent items are resolved.', 'checkCircle')) +
        '</article>' +
        '<article class="card">' +
          '<div class="card-header"><div class="card-title-group"><h2 class="card-title">Maintenance Staff Overview</h2><p class="card-subtitle">Coordination contacts</p></div></div>' +
          '<div class="entity-list">' +
            staffList.map(function (s) {
              return '<div class="entity-item"><div class="entity-item-info"><strong>' + u.esc(s.staff_name) + '</strong><span>' + u.esc(s.designation + ' · ' + s.phone) + '</span></div><span class="tag ' + (s.active_tasks ? 'tag--sky' : 'tag--lime') + '">' + (s.active_tasks ? 'On Duty' : 'Available') + '</span></div>';
            }).join('') +
          '</div>' +
        '</article>' +
      '</section>' +

      '<section class="card">' +
        '<div class="card-header">' +
          '<div class="card-title-group"><h2 class="card-title">Recent Hostel Complaints</h2><p class="card-subtitle">Caretakers have read + inspection remark access (assignment reserved for Admin/Warden).</p></div>' +
          '<select id="ct-cat-filter" class="select-control select-control--sm" aria-label="Filter by category">' +
            '<option value="ALL"' + (state.categoryFilter === 'ALL' ? ' selected' : '') + '>All Categories</option>' +
            HP.api.getStateSnapshot().categories.map(function (cat) {
              return '<option value="' + u.esc(cat.category_name) + '"' + (state.categoryFilter === cat.category_name ? ' selected' : '') + '>' + u.esc(cat.category_name) + '</option>';
            }).join('') +
          '</select>' +
        '</div>' +
        '<div class="table-wrap desktop-table-only"><table class="data-table"><thead><tr><th>ID</th><th>Room</th><th>Issue</th><th>Assigned Staff</th><th>Status</th><th>Coordinate</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div>' +
        '<div class="mobile-list">' + cardsHtml + '</div>' +
      '</section>';

    document.getElementById('ct-cat-filter').addEventListener('change', function (e) {
      state.categoryFilter = e.target.value;
      renderOverview();
    });

    mainEl.querySelectorAll('[data-remark-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var cid = parseInt(btn.getAttribute('data-remark-id'), 10);
        var comp = all.filter(function (c) { return c.complaint_id === cid; })[0];
        if (comp) HP.shared.openAddCommentModal(session, comp, renderOverview);
      });
    });
  }

  function renderCategoryBoard() {
    var snap = HP.api.getStateSnapshot();
    var all = HP.api.getComplaints(session);
    mainEl.innerHTML =
      '<section class="page-header"><div class="page-header-copy"><h1 class="page-title">Complaints by Category</h1><p class="page-subtitle">Click a category tile to inspect matching hostel complaints.</p></div></section>' +
      '<div class="category-board">' +
        snap.categories.map(function (cat) {
          var list = all.filter(function (c) { return c.category_id === cat.category_id; });
          var open = list.filter(function (c) { return c.status_name !== 'Resolved'; }).length;
          return '<button type="button" class="category-tile" data-cat-jump="' + u.esc(cat.category_name) + '">' +
            '<div class="category-tile-top"><span class="tag tag--lavender">' + u.esc(cat.category_name) + '</span><span class="cell-secondary">' + open + ' open</span></div>' +
            '<strong>' + list.length + '</strong>' +
            '<span class="form-hint">' + u.esc(cat.description) + '</span>' +
          '</button>';
        }).join('') +
      '</div>';

    mainEl.querySelectorAll('[data-cat-jump]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.categoryFilter = btn.getAttribute('data-cat-jump');
        state.section = 'complaints';
        HP.nav.setActiveSection('complaints');
        renderOverview();
      });
    });
  }

  function renderShifts() {
    var snap = HP.api.getStateSnapshot();
    var shifts = snap.shift_schedule.filter(function (sh) { return sh.hostel_id === hostelId; });
    mainEl.innerHTML =
      '<section class="page-header"><div class="page-header-copy"><h1 class="page-title">Shift Schedule</h1><p class="page-subtitle">Separate DAY and NIGHT duty records for ' + u.esc(hostelName) + '.</p></div></section>' +
      '<article class="card"><div class="entity-list">' + shifts.map(function (sh) {
        var ct = snap.caretakers.filter(function (x) { return x.caretaker_id === sh.scheduled_caretaker_id; })[0];
        var sf = ct ? snap.staff.filter(function (x) { return x.staff_id === ct.staff_id; })[0] : null;
        return '<div class="entity-item"><div class="entity-item-info"><strong>' + u.esc(sf ? sf.staff_name : 'Caretaker') + ' · ' + u.esc(sh.shift) + ' Shift</strong><span class="mono">' + u.esc(sh.shift_date) + ' · ' + u.esc(sh.notes || '') + '</span></div><span class="tag ' + (sh.shift === 'DAY' ? 'tag--lime' : 'tag--lavender') + '">' + u.esc(sh.status) + '</span></div>';
      }).join('') + '</div></article>';
  }

  function renderSection(sectionId) {
    state.section = sectionId;
    if (sectionId === 'overview' || sectionId === 'complaints') renderOverview();
    else if (sectionId === 'categories') renderCategoryBoard();
    else if (sectionId === 'shifts') renderShifts();
    else if (sectionId === 'staff') {
      var list = HP.api.getMaintenanceStaffForHostel(hostelId);
      mainEl.innerHTML = '<section class="page-header"><div class="page-header-copy"><h1 class="page-title">Maintenance Staff Contacts</h1></div></section><article class="card"><div class="entity-list">' + list.map(function (s) {
        return '<div class="entity-item"><div class="entity-item-info"><strong>' + u.esc(s.staff_name) + '</strong><span>' + u.esc(s.designation + ' · ' + (s.specializations.join(', ') || 'General')) + '</span></div><span class="tag tag--sky mono">' + u.esc(s.phone) + '</span></div>';
      }).join('') + '</div></article>';
    } else if (sectionId === 'profile') mainEl.innerHTML = HP.shared.renderProfileView(session);
  }

  var initOpen = HP.api.getComplaints(session).filter(function (c) { return c.status_name !== 'Resolved'; }).length;
  HP.nav.renderShell({
    session: session,
    activeSection: 'overview',
    counts: { open: initOpen },
    mobileTitle: 'Caretaker Portal',
    mobileSubtitle: hostelName + ' · ' + session.display_name,
    searchPlaceholder: 'Search hostel complaints...',
    onSectionChange: renderSection,
    onSearch: function (q) {
      state.search = q;
      if (state.section === 'overview' || state.section === 'complaints') renderOverview();
    }
  });

  renderOverview();
  });
})(window);
