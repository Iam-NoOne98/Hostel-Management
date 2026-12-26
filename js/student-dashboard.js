/* ==========================================================================
   HostelPortal — Student Dashboard Controller
   Shows own complaints, active room allocation, complaint submission modal,
   notices, history, and profile.
   ========================================================================== */
(function (window) {
  'use strict';

  var HP = window.HP;
  var u = HP.utils;

  HP.api.initPage(['STUDENT']).then(function (session) {
  if (!session) return;

  var mainEl = document.getElementById('main-content');
  var state = { section: 'overview', search: '' };

  function openRaiseModal() {
    var snap = HP.api.getStateSnapshot();
    var catOpts = snap.categories.map(function (c) {
      return '<option value="' + c.category_id + '">' + u.esc(c.category_name) + '</option>';
    }).join('');

    u.openModal({
      title: 'Raise New Complaint',
      bodyHtml:
        '<form id="raise-complaint-form" class="form-grid" novalidate>' +
          '<div class="form-field">' +
            '<label class="form-label" for="cmp-title">Complaint Title</label>' +
            '<input id="cmp-title" class="input-control" maxlength="150" required placeholder="e.g., Bathroom tap leaking continuously">' +
            '<span id="cmp-title-err" class="form-error" hidden></span>' +
          '</div>' +
          '<div class="form-row-2">' +
            '<div class="form-field">' +
              '<label class="form-label" for="cmp-category">Category</label>' +
              '<select id="cmp-category" class="select-control" required>' + catOpts + '</select>' +
            '</div>' +
            '<div class="form-field">' +
              '<label class="form-label" for="cmp-priority">Priority</label>' +
              '<select id="cmp-priority" class="select-control">' +
                '<option value="Low">Low</option>' +
                '<option value="Medium" selected>Medium</option>' +
                '<option value="High">High</option>' +
                '<option value="Urgent">Urgent</option>' +
              '</select>' +
            '</div>' +
          '</div>' +
          '<div class="form-field">' +
            '<span class="form-label">Location Scope</span>' +
            '<div class="radio-cards">' +
              '<label class="radio-card"><input type="radio" name="loc_scope" value="room" checked> My Room (' + u.esc(session.room_number || '—') + ')</label>' +
              '<label class="radio-card"><input type="radio" name="loc_scope" value="common"> Common Area</label>' +
            '</div>' +
          '</div>' +
          '<div class="form-field">' +
            '<label class="form-label" for="cmp-location">Specific Location Details</label>' +
            '<input id="cmp-location" class="input-control" maxlength="255" placeholder="e.g., Near washbasin / 2nd floor corridor">' +
          '</div>' +
          '<div class="form-field">' +
            '<label class="form-label" for="cmp-desc">Description</label>' +
            '<textarea id="cmp-desc" class="textarea-control" required placeholder="Describe the issue clearly so maintenance staff can prepare parts..."></textarea>' +
            '<span id="cmp-desc-err" class="form-error" hidden></span>' +
          '</div>' +
          '<div class="form-field">' +
            '<label class="form-label" for="cmp-att">Attachment Filename (metadata only in prototype)</label>' +
            '<input id="cmp-att" class="input-control" placeholder="e.g., leaked_pipe_photo.jpg (optional)">' +
          '</div>' +
        '</form>',
      footerHtml:
        '<button type="button" class="btn btn--outline" data-modal-close>Cancel</button>' +
        '<button type="submit" form="raise-complaint-form" class="btn btn--lime">Submit Complaint</button>',
      onOpen: function (backdrop) {
        backdrop.querySelector('#raise-complaint-form').addEventListener('submit', function (e) {
          e.preventDefault();
          var titleEl = backdrop.querySelector('#cmp-title');
          var descEl = backdrop.querySelector('#cmp-desc');
          var tErr = backdrop.querySelector('#cmp-title-err');
          var dErr = backdrop.querySelector('#cmp-desc-err');
          tErr.hidden = true; dErr.hidden = true;
          titleEl.removeAttribute('aria-invalid'); descEl.removeAttribute('aria-invalid');

          var ok = true;
          if (!titleEl.value.trim()) {
            tErr.textContent = 'Enter a short title for the complaint.';
            tErr.hidden = false; titleEl.setAttribute('aria-invalid', 'true'); ok = false;
          }
          if (descEl.value.trim().length < 10) {
            dErr.textContent = 'Please provide at least 10 characters describing the issue.';
            dErr.hidden = false; descEl.setAttribute('aria-invalid', 'true'); ok = false;
          }
          if (!ok) return;

          var locScope = backdrop.querySelector('input[name="loc_scope"]:checked').value;
          HP.api.createComplaint(session, {
            title: titleEl.value,
            category_id: backdrop.querySelector('#cmp-category').value,
            priority: backdrop.querySelector('#cmp-priority').value,
            location_scope: locScope,
            location_details: backdrop.querySelector('#cmp-location').value,
            description: descEl.value,
            attachment_name: backdrop.querySelector('#cmp-att').value
          }).then(function (created) {
            u.closeModal();
            u.toast('Complaint ' + created.display_code + ' submitted! Now visible to Warden, Caretaker, and Admin.', 'success');
            refreshNavCounts();
            renderOverview();
          }).catch(function (err) {
            u.toast(err.message, 'error');
          });
        });
      }
    });
  }

  function refreshNavCounts() {
    var list = HP.api.getComplaints(session);
    var active = list.filter(function (c) { return c.status_name !== 'Resolved' && c.status_name !== 'Rejected'; }).length;
    HP.nav.renderShell({
      session: session,
      activeSection: state.section,
      counts: { active: active },
      mobileTitle: 'Student Portal',
      mobileSubtitle: (session.active_role.hostel_name || '') + (session.room_number ? ' · ' + session.room_number : ''),
      searchPlaceholder: 'Search my complaints...',
      onSectionChange: renderSection,
      onSearch: function (q) {
        state.search = q;
        if (state.section === 'overview' || state.section === 'complaints' || state.section === 'history') renderSection(state.section);
      }
    });
  }

  function renderComplaintList(list, emptyMsg) {
    if (!list.length) return u.renderEmptyState('No complaints found', emptyMsg, 'list');
    var rows = list.map(function (c) {
      return '<tr>' +
        '<td><a class="complaint-id-link" href="' + u.complaintDetailUrl(c.complaint_id) + '">' + u.esc(c.display_code) + '</a></td>' +
        '<td><span class="cell-primary">' + u.esc(c.title) + '</span><span class="cell-secondary">' + u.esc(c.room_number) + '</span></td>' +
        '<td>' + u.esc(c.category_name) + '</td>' +
        '<td>' + u.priorityBadge(c.priority) + '</td>' +
        '<td>' + u.statusBadge(c.status_name) + '</td>' +
        '<td class="mono" style="font-size:0.78rem;white-space:nowrap;">' + u.esc(u.formatDate(c.created_at)) + '</td>' +
      '</tr>';
    }).join('');
    var cards = list.map(function (c) {
      return '<article class="complaint-card">' +
        '<div class="complaint-card-top"><a class="complaint-id-link" href="' + u.complaintDetailUrl(c.complaint_id) + '">' + u.esc(c.display_code) + '</a>' + u.statusBadge(c.status_name) + '</div>' +
        '<h3 class="complaint-card-title">' + u.esc(c.title) + '</h3>' +
        '<div class="complaint-card-actions"><span class="complaint-card-meta">' + u.esc(c.category_name) + ' · ' + u.esc(c.priority) + '</span><span class="mono" style="font-size:0.75rem;color:var(--on-surface-muted);">' + u.esc(u.formatDate(c.created_at)) + '</span></div>' +
      '</article>';
    }).join('');
    return '<div class="table-wrap desktop-table-only"><table class="data-table"><thead><tr><th>ID</th><th>Title</th><th>Category</th><th>Priority</th><th>Status</th><th>Date</th></tr></thead><tbody>' + rows + '</tbody></table></div><div class="mobile-list">' + cards + '</div>';
  }

  function renderOverview() {
    var all = HP.api.getComplaints(session);
    var q = state.search.trim().toLowerCase();
    var filtered = q ? all.filter(function (c) {
      return [c.display_code, c.title, c.category_name, c.status_name].join(' ').toLowerCase().indexOf(q) !== -1;
    }) : all;

    var active = all.filter(function (c) { return c.status_name !== 'Resolved' && c.status_name !== 'Rejected'; }).length;
    var pending = all.filter(function (c) { return c.status_name === 'New' || c.status_name === 'Assigned'; }).length;
    var resolved = all.filter(function (c) { return c.status_name === 'Resolved'; }).length;
    var reopened = all.filter(function (c) { return c.status_name === 'Reopened'; }).length;
    var inProg = all.filter(function (c) { return c.status_name === 'In Progress'; }).length;
    var pct = all.length ? Math.round((resolved / all.length) * 100) : 0;
    var avgHrs = u.avgResolutionHours(all);
    var firstName = session.display_name.split(/\s+/)[0];
    var latestUrl = all.length ? u.complaintDetailUrl(all[0].complaint_id) : '#';

    mainEl.innerHTML =
      '<section class="page-header">' +
        '<div class="page-header-copy">' +
          '<h1 class="page-title">Welcome back, ' + u.esc(firstName) + '</h1>' +
          '<p class="page-subtitle">Roll No <code class="mono">' + u.esc(session.student_id || '—') + '</code> · Track your active hostel complaints or raise a new request.</p>' +
        '</div>' +
        '<div class="page-actions">' +
          '<button type="button" class="btn btn--lime btn--pill" id="btn-raise-complaint">' + HP.icon('plusCircle', '', 18) + 'Raise New Complaint</button>' +
        '</div>' +
      '</section>' +

      '<section class="grid-kpi-4" aria-label="My complaint counts">' +
        '<article class="kpi-card kpi-card--sky"><span class="kpi-icon">' + HP.icon('list', '', 20) + '</span><div class="kpi-meta"><span class="kpi-label">My Active Complaints</span><strong class="kpi-value">' + active + '</strong></div></article>' +
        '<article class="kpi-card kpi-card--lime"><span class="kpi-icon">' + HP.icon('clock', '', 20) + '</span><div class="kpi-meta"><span class="kpi-label">Pending Assignment</span><strong class="kpi-value">' + pending + '</strong></div></article>' +
        '<article class="kpi-card kpi-card--lavender"><span class="kpi-icon">' + HP.icon('checkCircle', '', 20) + '</span><div class="kpi-meta"><span class="kpi-label">Resolved</span><strong class="kpi-value">' + resolved + '</strong></div></article>' +
        '<article class="kpi-card kpi-card--surface"><span class="kpi-icon">' + HP.icon('refresh', '', 20) + '</span><div class="kpi-meta"><span class="kpi-label">Reopened</span><strong class="kpi-value kpi-value--reopened">' + reopened + '</strong></div></article>' +
      '</section>' +

      '<section class="grid-asymmetric">' +
        '<article class="card">' +
          '<div class="card-header">' +
            '<div class="card-title-group"><h2 class="card-title">Recent Complaints</h2><p class="card-subtitle">Select any ID to view timeline &amp; remarks</p></div>' +
            (all.length ? '<a class="btn btn--ghost btn--sm" href="' + latestUrl + '">Track Latest ' + HP.icon('arrowRight', '', 15) + '</a>' : '') +
          '</div>' +
          renderComplaintList(filtered, 'You have not filed any complaints yet.') +
        '</article>' +
        '<article class="card">' +
          '<div class="card-header"><div class="card-title-group"><h2 class="card-title">Complaint Status Overview</h2><p class="card-subtitle">' + all.length + ' total requests</p></div></div>' +
          '<div class="donut-wrap" id="student-donut"></div>' +
          '<div class="chart-footer-meta"><span>Avg. Resolution: ' + (avgHrs || '—') + (avgHrs ? 'h' : '') + '</span><strong style="color:var(--status-resolved-fg);">' + resolved + ' Resolved</strong></div>' +
        '</article>' +
      '</section>';

    HP.charts.renderDonut(document.getElementById('student-donut'), [
      { label: 'Resolved', value: resolved, color: '#D9F36A' },
      { label: 'In Progress', value: inProg, color: '#A9DCEF' },
      { label: 'Pending', value: pending + reopened, color: '#C9B1F0' }
    ], pct + '%', 'Resolved', 168);

    document.getElementById('btn-raise-complaint').addEventListener('click', openRaiseModal);
  }

  function renderRoomView() {
    var snap = HP.api.getStateSnapshot();
    var myAllocs = snap.allocations.filter(function (a) { return a.student_id === session.student_id; });
    var active = myAllocs.filter(function (a) { return a.vacating_date === null; })[0];
    var room = active ? snap.rooms.filter(function (r) { return r.room_id === active.room_id; })[0] : null;
    var hostel = room ? snap.hostels.filter(function (h) { return h.hostel_id === room.hostel_id; })[0] : null;

    var histRows = myAllocs.map(function (a) {
      var r = snap.rooms.filter(function (x) { return x.room_id === a.room_id; })[0];
      var h = r ? snap.hostels.filter(function (x) { return x.hostel_id === r.hostel_id; })[0] : null;
      return '<tr>' +
        '<td>' + u.esc(h ? h.hostel_name : '—') + '</td>' +
        '<td class="mono">' + u.esc(r ? r.room_number : '—') + '</td>' +
        '<td class="mono">' + u.esc(a.allocation_date) + '</td>' +
        '<td class="mono">' + u.esc(a.planned_vacating_date || '—') + '</td>' +
        '<td>' + (a.vacating_date ? '<span class="tag">Vacated ' + u.esc(a.vacating_date) + '</span>' : '<span class="badge status-resolved">Active</span>') + '</td>' +
      '</tr>';
    }).join('');

    mainEl.innerHTML =
      '<section class="page-header"><div class="page-header-copy"><h1 class="page-title">My Room &amp; Allocation History</h1><p class="page-subtitle">Derived from <code>ROOM_ALLOCATION</code> joined with <code>ROOM</code> and <code>HOSTEL</code>.</p></div></section>' +
      (room
        ? '<article class="card"><div class="card-header"><div class="card-title-group"><h2 class="card-title">' + u.esc(hostel ? hostel.hostel_name : 'Hostel') + ' · Room ' + u.esc(room.room_number) + '</h2><p class="card-subtitle">Active Allocation</p></div><span class="badge status-resolved">Occupied</span></div>' +
            '<div class="room-summary-grid">' +
              '<div class="room-spec-box"><span>Room Type</span><strong>' + u.esc(room.room_type) + '</strong></div>' +
              '<div class="room-spec-box"><span>Floor / Capacity</span><strong class="mono">Floor ' + room.floor_number + ' · ' + room.capacity + ' beds</strong></div>' +
              '<div class="room-spec-box"><span>Planned Vacate (Info Only)</span><strong class="mono">' + u.esc(active.planned_vacating_date || '—') + '</strong></div>' +
            '</div></article>'
        : '<article class="card">' + u.renderEmptyState('No active room', 'You currently have no active room allocation.', 'bed') + '</article>') +
      '<article class="card"><div class="card-header"><h2 class="card-title">Allocation History</h2></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Hostel</th><th>Room</th><th>Allocated</th><th>Planned Vacate</th><th>Status</th></tr></thead><tbody>' + histRows + '</tbody></table></div></article>';
  }

  function renderNoticesView() {
    var notices = HP.api.getNotices(session, false);
    mainEl.innerHTML =
      '<section class="page-header"><div class="page-header-copy"><h1 class="page-title">Active Notices</h1><p class="page-subtitle">Expired or inactive notices are hidden from student view.</p></div></section>' +
      (notices.length
        ? '<div class="entity-list">' + notices.map(function (n) {
            return '<article class="notice-item' + (n.is_pinned ? ' notice-item--pinned' : '') + '"><div class="notice-head"><strong class="notice-title">' + u.esc(n.title) + '</strong><span class="priority-badge priority-' + u.esc(n.priority.toLowerCase()) + '">' + u.esc(n.priority) + '</span></div><p class="notice-body">' + u.esc(n.body) + '</p><span class="form-hint">' + u.esc(n.hostel_name) + ' · ' + u.esc(u.formatDate(n.published_at)) + '</span></article>';
          }).join('') + '</div>'
        : u.renderEmptyState('No active notices', 'You are all caught up.', 'megaphone'));
  }

  function renderSection(sectionId) {
    if (sectionId === 'raise') {
      openRaiseModal();
      HP.nav.setActiveSection(state.section);
      return;
    }
    state.section = sectionId;
    var all = HP.api.getComplaints(session);
    if (sectionId === 'overview') renderOverview();
    else if (sectionId === 'complaints') {
      mainEl.innerHTML =
        '<section class="page-header"><div class="page-header-copy"><h1 class="page-title">My Complaints</h1><p class="page-subtitle">All active and submitted requests.</p></div><div class="page-actions"><button type="button" class="btn btn--lime btn--pill" id="btn-raise-2">' + HP.icon('plusCircle', '', 17) + 'Raise New Complaint</button></div></section>' +
        '<article class="card">' + renderComplaintList(all, 'No complaints filed yet.') + '</article>';
      document.getElementById('btn-raise-2').addEventListener('click', openRaiseModal);
    } else if (sectionId === 'history') {
      var past = all.filter(function (c) { return c.status_name === 'Resolved' || c.status_name === 'Rejected'; });
      mainEl.innerHTML =
        '<section class="page-header"><div class="page-header-copy"><h1 class="page-title">Complaint History</h1><p class="page-subtitle">Resolved and closed requests.</p></div></section>' +
        '<article class="card">' + renderComplaintList(past, 'No resolved complaints yet.') + '</article>';
    } else if (sectionId === 'room') renderRoomView();
    else if (sectionId === 'notices') renderNoticesView();
    else if (sectionId === 'profile') mainEl.innerHTML = HP.shared.renderProfileView(session);
  }

  refreshNavCounts();
  renderOverview();
  });
})(window);
