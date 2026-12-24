/* ==========================================================================
   HostelPortal — Hostel Secretary Dashboard Controller
   Covers the 6th MVP role in hostel_management_schema_v3.sql & PDF Blueprint.
   (No Stitch mockup existed for this role; styled consistently with tokens.)
   ========================================================================== */
(function (window) {
  'use strict';

  var HP = window.HP;
  var u = HP.utils;

  var session = u.requireSession(['HOSTEL_SECRETARY']);
  if (!session) return;

  var hostelId = session.active_role.scope_id;
  var hostelName = session.active_role.hostel_name || 'Assigned Hostel';
  var mainEl = document.getElementById('main-content');
  var state = { section: 'overview' };

  function openPublishModal() {
    u.openModal({
      title: 'Publish Hostel Notice',
      bodyHtml:
        '<form id="sec-notice-form" class="form-grid">' +
          '<div class="form-field"><label class="form-label" for="sn-title">Notice Title</label><input id="sn-title" class="input-control" required maxlength="150"></div>' +
          '<div class="form-row-2">' +
            '<div class="form-field"><label class="form-label" for="sn-priority">Priority</label><select id="sn-priority" class="select-control"><option>Normal</option><option>Important</option><option>Urgent</option></select></div>' +
            '<div class="form-field"><label class="form-label" for="sn-exp">Expiry Date (optional)</label><input id="sn-exp" type="date" class="input-control"></div>' +
          '</div>' +
          '<div class="form-field"><label class="form-label" for="sn-body">Announcement Body</label><textarea id="sn-body" class="textarea-control" required></textarea></div>' +
          '<label class="checkbox-label" style="display:flex;align-items:center;gap:8px;font-size:0.86rem;"><input type="checkbox" id="sn-pin"> Pin notice at top</label>' +
        '</form>',
      footerHtml: '<button type="button" class="btn btn--outline" data-modal-close>Cancel</button><button type="submit" form="sec-notice-form" class="btn btn--lime">Publish Notice</button>',
      onOpen: function (backdrop) {
        backdrop.querySelector('#sec-notice-form').addEventListener('submit', function (e) {
          e.preventDefault();
          HP.api.createNotice(session, {
            title: backdrop.querySelector('#sn-title').value,
            priority: backdrop.querySelector('#sn-priority').value,
            expires_at: backdrop.querySelector('#sn-exp').value,
            body: backdrop.querySelector('#sn-body').value,
            is_pinned: backdrop.querySelector('#sn-pin').checked
          }).then(function () {
            u.closeModal();
            u.toast('Notice published to ' + hostelName + '.', 'success');
            renderSection(state.section);
          }).catch(function (err) { u.toast(err.message, 'error'); });
        });
      }
    });
  }

  function renderOverview() {
    var snap = HP.api.getStateSnapshot();
    var notices = HP.api.getNotices(session, false);
    var rules = snap.rules.filter(function (r) { return r.hostel_id === hostelId; });
    var complaints = HP.api.getComplaints(session);
    var openCount = complaints.filter(function (c) { return c.status_name !== 'Resolved' && c.status_name !== 'Rejected'; }).length;
    var resolvedCount = complaints.filter(function (c) { return c.status_name === 'Resolved'; }).length;

    mainEl.innerHTML =
      '<section class="page-header">' +
        '<div class="page-header-copy">' +
          '<h1 class="page-title">Hostel Secretary — ' + u.esc(hostelName) + '</h1>' +
          '<p class="page-subtitle">Publish announcements, review hostel rules &amp; facilities, and monitor summary complaint counts.</p>' +
        '</div>' +
        '<div class="page-actions"><button type="button" class="btn btn--lime btn--pill" id="sec-publish-btn">' + HP.icon('plusCircle', '', 17) + 'Publish Notice</button></div>' +
      '</section>' +

      '<div class="inline-alert inline-alert--info">' +
        '<div><strong>Architecture Gap Note:</strong> No Stitch mockup was included for <code>HOSTEL_SECRETARY</code>; this view was built directly from the PDF blueprint and <code>hostel_management_schema_v3.sql</code> permissions.</div>' +
      '</div>' +

      '<section class="grid-kpi-4">' +
        '<article class="kpi-card kpi-card--sky"><span class="kpi-icon">' + HP.icon('megaphone', '', 20) + '</span><div class="kpi-meta"><span class="kpi-label">Active Notices</span><strong class="kpi-value">' + notices.length + '</strong></div></article>' +
        '<article class="kpi-card kpi-card--lime"><span class="kpi-icon">' + HP.icon('book', '', 20) + '</span><div class="kpi-meta"><span class="kpi-label">Hostel Rules</span><strong class="kpi-value">' + rules.length + '</strong></div></article>' +
        '<article class="kpi-card kpi-card--lavender"><span class="kpi-icon">' + HP.icon('alertCircle', '', 20) + '</span><div class="kpi-meta"><span class="kpi-label">Open Complaints</span><strong class="kpi-value">' + openCount + '</strong></div></article>' +
        '<article class="kpi-card kpi-card--surface"><span class="kpi-icon">' + HP.icon('checkCircle', '', 20) + '</span><div class="kpi-meta"><span class="kpi-label">Resolved Summary</span><strong class="kpi-value kpi-value--resolved">' + resolvedCount + '</strong></div></article>' +
      '</section>' +

      '<section class="grid-asymmetric">' +
        '<article class="card">' +
          '<div class="card-header"><h2 class="card-title">Active Notices</h2></div>' +
          '<div class="entity-list">' + notices.map(function (n) {
            return '<div class="notice-item' + (n.is_pinned ? ' notice-item--pinned' : '') + '"><div class="notice-head"><strong class="notice-title">' + u.esc(n.title) + '</strong><span class="priority-badge priority-' + u.esc(n.priority.toLowerCase()) + '">' + u.esc(n.priority) + '</span></div><p class="notice-body">' + u.esc(n.body) + '</p><span class="form-hint">' + u.esc(n.hostel_name + ' · ' + u.formatDate(n.published_at)) + '</span></div>';
          }).join('') + '</div>' +
        '</article>' +
        '<article class="card">' +
          '<div class="card-header"><h2 class="card-title">Hostel Rules</h2></div>' +
          '<div class="entity-list">' + rules.map(function (r) {
            return '<div class="rule-card"><strong>' + u.esc(r.rule_title) + '</strong><p>' + u.esc(r.rule_description) + '</p></div>';
          }).join('') + '</div>' +
        '</article>' +
      '</section>';

    document.getElementById('sec-publish-btn').addEventListener('click', openPublishModal);
  }

  function renderRulesAndFacilities() {
    var snap = HP.api.getStateSnapshot();
    var rules = snap.rules.filter(function (r) { return r.hostel_id === hostelId; });
    var hFacs = snap.hostel_facilities.filter(function (hf) { return hf.hostel_id === hostelId; });

    mainEl.innerHTML =
      '<section class="page-header"><div class="page-header-copy"><h1 class="page-title">Rules &amp; Facilities</h1><p class="page-subtitle">Read-only availability from <code>HOSTEL_FACILITY</code> and <code>HOSTEL_RULES</code>.</p></div></section>' +
      '<article class="card"><div class="card-header"><h2 class="card-title">Facilities Availability</h2></div><div class="facility-grid">' +
        hFacs.map(function (hf) {
          var f = snap.facilities.filter(function (x) { return x.facility_id === hf.facility_id; })[0];
          return '<div class="facility-tile"><strong>' + u.esc(f ? f.facility_name : 'Facility') + '</strong>' +
            (hf.availability_status ? '<span class="badge status-resolved">Available</span>' : '<span class="badge status-rejected">Unavailable</span>') + '</div>';
        }).join('') +
      '</div></article>' +
      '<article class="card"><div class="card-header"><h2 class="card-title">Hostel Rulebook</h2></div><div class="entity-list">' +
        rules.map(function (r) { return '<div class="rule-card"><strong>' + u.esc(r.rule_title) + '</strong><p>' + u.esc(r.rule_description) + '</p></div>'; }).join('') +
      '</div></article>';
  }

  function renderSummary() {
    var list = HP.api.getComplaints(session);
    mainEl.innerHTML =
      '<section class="page-header"><div class="page-header-copy"><h1 class="page-title">Complaint Summary</h1><p class="page-subtitle">Read-only overview for ' + u.esc(hostelName) + ' (no edit/comment permissions per blueprint).</p></div></section>' +
      '<article class="card"><div class="table-wrap"><table class="data-table"><thead><tr><th>ID</th><th>Category</th><th>Priority</th><th>Status</th><th>Date</th></tr></thead><tbody>' +
        list.map(function (c) {
          return '<tr><td class="mono">' + u.esc(c.display_code) + '</td><td>' + u.esc(c.category_name) + '</td><td>' + u.priorityBadge(c.priority) + '</td><td>' + u.statusBadge(c.status_name) + '</td><td class="mono">' + u.esc(u.formatDate(c.created_at)) + '</td></tr>';
        }).join('') +
      '</tbody></table></div></article>';
  }

  function renderSection(sectionId) {
    state.section = sectionId;
    if (sectionId === 'overview' || sectionId === 'notices') renderOverview();
    else if (sectionId === 'rules') renderRulesAndFacilities();
    else if (sectionId === 'summary') renderSummary();
    else if (sectionId === 'profile') mainEl.innerHTML = HP.shared.renderProfileView(session);
  }

  HP.nav.renderShell({
    session: session,
    activeSection: 'overview',
    showSearch: false,
    mobileTitle: 'Secretary Portal',
    mobileSubtitle: hostelName + ' · ' + session.display_name,
    onSectionChange: renderSection
  });

  renderOverview();
})(window);
