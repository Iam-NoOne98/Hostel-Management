/* ==========================================================================
   HostelPortal — Maintenance Staff Dashboard Controller
   Shows ONLY complaints actively assigned to the logged-in staff member.
   Provides Mark In Progress / Mark Resolved status updates with remarks.
   ========================================================================== */
(function (window) {
  'use strict';

  var HP = window.HP;
  var u = HP.utils;

  HP.api.initPage(['MAINTENANCE']).then(function (session) {
  if (!session) return;

  var mainEl = document.getElementById('main-content');
  var state = { section: 'overview', search: '' };

  function renderTaskCards(list) {
    if (!list.length) return u.renderEmptyState('No assigned tasks here', 'When a warden or admin assigns complaints to you, they will appear here.', 'checkCircle');

    return '<div class="task-list">' + list.map(function (c) {
      var isResolved = c.status_name === 'Resolved';
      var isInProg = c.status_name === 'In Progress';
      return '<article class="task-card">' +
        '<div class="task-card-head">' +
          '<div class="task-card-id-row">' +
            '<a class="complaint-id-link" href="' + u.complaintDetailUrl(c.complaint_id) + '">' + u.esc(c.display_code) + '</a>' +
            u.statusBadge(c.status_name) +
            u.priorityBadge(c.priority) +
          '</div>' +
          '<span class="task-card-location">' + u.esc(c.hostel_name + ' · ' + c.room_number) + '</span>' +
        '</div>' +
        '<h3 class="task-card-title">' + u.esc(c.title) + '</h3>' +
        '<p class="task-card-desc">' + u.esc(c.description) + '</p>' +
        '<div class="task-card-foot">' +
          '<a class="btn btn--ghost btn--sm" href="' + u.complaintDetailUrl(c.complaint_id) + '">View Details ' + HP.icon('arrowRight', '', 15) + '</a>' +
          '<div class="task-card-btns">' +
            (!isResolved && !isInProg
              ? '<button type="button" class="btn btn--sky btn--sm btn--pill" data-status-action="3" data-cid="' + c.complaint_id + '">Mark In Progress</button>'
              : '') +
            (!isResolved
              ? '<button type="button" class="btn btn--primary btn--sm btn--pill" data-status-action="4" data-cid="' + c.complaint_id + '">Mark Resolved</button>'
              : '<span class="tag tag--lime">' + HP.icon('check', '', 14) + 'Completed</span>') +
          '</div>' +
        '</div>' +
      '</article>';
    }).join('') + '</div>';
  }

  function wireTaskActions(all) {
    mainEl.querySelectorAll('[data-status-action]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var cid = parseInt(btn.getAttribute('data-cid'), 10);
        var targetStatus = parseInt(btn.getAttribute('data-status-action'), 10);
        var comp = all.filter(function (c) { return c.complaint_id === cid; })[0];
        if (!comp) return;
        var stLabel = targetStatus === 4 ? 'Resolved' : 'In Progress';
        u.openModal({
          title: 'Mark ' + stLabel + ' — ' + comp.display_code,
          bodyHtml:
            '<form id="maint-status-form" class="form-grid">' +
              '<p class="form-hint"><strong>' + u.esc(comp.title) + '</strong> · ' + u.esc(comp.hostel_name + ' · ' + comp.room_number) + '</p>' +
              '<div class="form-field">' +
                '<label class="form-label" for="maint-remarks">Work Remarks (logged to <code>COMPLAINT_HISTORY</code>)</label>' +
                '<textarea id="maint-remarks" class="textarea-control" required placeholder="' + (targetStatus === 4 ? 'Describe the repair completed and parts replaced...' : 'Share initial inspection note or ETA...') + '"></textarea>' +
              '</div>' +
            '</form>',
          footerHtml:
            '<button type="button" class="btn btn--outline" data-modal-close>Cancel</button>' +
            '<button type="submit" form="maint-status-form" class="btn btn--primary">Confirm ' + stLabel + '</button>',
          onOpen: function (backdrop) {
            backdrop.querySelector('#maint-status-form').addEventListener('submit', function (e) {
              e.preventDefault();
              var remarks = backdrop.querySelector('#maint-remarks').value;
              HP.api.updateStatus(session, cid, targetStatus, remarks).then(function () {
                u.closeModal();
                u.toast(comp.display_code + ' marked ' + stLabel + '.', 'success');
                refreshNav();
                renderSection(state.section);
              }).catch(function (err) { u.toast(err.message, 'error'); });
            });
          }
        });
      });
    });
  }

  function renderOverview() {
    var all = HP.api.getComplaints(session);
    var q = state.search.trim().toLowerCase();
    var filtered = all.filter(function (c) {
      if (state.section === 'in-progress' && c.status_name !== 'In Progress') return false;
      if (state.section === 'completed' && c.status_name !== 'Resolved') return false;
      if (state.section === 'overview' && c.status_name === 'Resolved') return false;
      if (q && [c.display_code, c.title, c.hostel_name, c.room_number, c.description].join(' ').toLowerCase().indexOf(q) === -1) return false;
      return true;
    });

    var assignedCount = all.length;
    var newTasks = all.filter(function (c) { return c.status_name === 'Assigned' || c.status_name === 'New'; }).length;
    var inProg = all.filter(function (c) { return c.status_name === 'In Progress'; }).length;
    var resolved = all.filter(function (c) { return c.status_name === 'Resolved'; }).length;
    var urgent = all.filter(function (c) { return c.priority === 'Urgent' && c.status_name !== 'Resolved'; }).length;
    var highCount = all.filter(function (c) { return (c.priority === 'High' || c.priority === 'Urgent') && c.status_name !== 'Resolved'; }).length;
    var medCount = all.filter(function (c) { return c.priority === 'Medium' && c.status_name !== 'Resolved'; }).length;
    var lowCount = all.filter(function (c) { return c.priority === 'Low' && c.status_name !== 'Resolved'; }).length;
    var recentResolved = all.filter(function (c) { return c.status_name === 'Resolved'; }).slice(0, 3);

    mainEl.innerHTML =
      '<section class="page-header">' +
        '<div class="page-header-copy">' +
          '<h1 class="page-title">My Maintenance Tasks</h1>' +
          '<p class="page-subtitle">Scoped strictly to complaints assigned to ' + u.esc(session.display_name) + ' (' + u.esc(session.designation || 'Staff') + ').</p>' +
        '</div>' +
      '</section>' +

      '<section class="grid-kpi-5">' +
        '<article class="kpi-card kpi-card--sky kpi-card--stack"><span class="kpi-label">Assigned Total</span><strong class="kpi-value">' + assignedCount + '</strong></article>' +
        '<article class="kpi-card kpi-card--lime kpi-card--stack"><span class="kpi-label">Awaiting Start</span><strong class="kpi-value">' + newTasks + '</strong></article>' +
        '<article class="kpi-card kpi-card--lavender kpi-card--stack"><span class="kpi-label">In Progress</span><strong class="kpi-value">' + inProg + '</strong></article>' +
        '<article class="kpi-card kpi-card--surface kpi-card--stack"><span class="kpi-label">Resolved</span><strong class="kpi-value kpi-value--resolved">' + resolved + '</strong></article>' +
        '<article class="kpi-card kpi-card--surface kpi-card--stack"><span class="kpi-label">Urgent Open</span><strong class="kpi-value kpi-value--urgent">' + urgent + '</strong></article>' +
      '</section>' +

      '<section class="grid-asymmetric">' +
        '<div>' + renderTaskCards(filtered) + '</div>' +
        '<div class="form-grid">' +
          '<article class="card">' +
            '<div class="card-header"><h2 class="card-title">Priority-wise Overview</h2></div>' +
            '<div class="entity-list">' +
              '<div class="priority-row priority-row--urgent"><span>High / Urgent</span><strong>' + highCount + '</strong></div>' +
              '<div class="priority-row priority-row--medium"><span>Medium</span><strong>' + medCount + '</strong></div>' +
              '<div class="priority-row priority-row--low"><span>Low</span><strong>' + lowCount + '</strong></div>' +
            '</div>' +
          '</article>' +
          '<article class="card">' +
            '<div class="card-header"><h2 class="card-title">Recent Updates</h2></div>' +
            (recentResolved.length
              ? '<div class="entity-list">' + recentResolved.map(function (r) {
                  return '<div class="entity-item"><div class="entity-item-info"><strong class="mono" style="font-size:0.82rem;">' + u.esc(r.display_code) + ' Resolved</strong><span>' + u.esc(r.title) + '</span></div></div>';
                }).join('') + '</div>'
              : '<p class="form-hint">Completed tasks will appear here.</p>') +
          '</article>' +
        '</div>' +
      '</section>';

    wireTaskActions(all);
  }

  function renderSection(sectionId) {
    state.section = sectionId;
    if (sectionId === 'profile') mainEl.innerHTML = HP.shared.renderProfileView(session);
    else renderOverview();
  }

  function refreshNav() {
    var all = HP.api.getComplaints(session);
    var open = all.filter(function (c) { return c.status_name !== 'Resolved'; }).length;
    var inProg = all.filter(function (c) { return c.status_name === 'In Progress'; }).length;
    HP.nav.renderShell({
      session: session,
      activeSection: state.section,
      counts: { open: open, inProgress: inProg },
      mobileTitle: 'Staff Tasks',
      mobileSubtitle: session.display_name + ' · ' + (session.designation || 'Maintenance'),
      searchPlaceholder: 'Search assigned tasks...',
      onSectionChange: renderSection,
      onSearch: function (q) {
        state.search = q;
        if (state.section !== 'profile') renderOverview();
      }
    });
  }

  refreshNav();
  renderOverview();
  });
})(window);
