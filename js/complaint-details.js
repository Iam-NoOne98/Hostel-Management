/* ==========================================================================
   HostelPortal — Complaint Details & Status Tracking Controller
   Reused across roles; visible actions strictly reflect role permissions.
   ========================================================================== */
(function (window) {
  'use strict';

  var HP = window.HP;
  var u = HP.utils;

  HP.api.initPage().then(function (session) {
  if (!session) return;

  var role = session.active_role.role_name;
  var backUrl = HP.api.dashboardForRole(role);
  var mainEl = document.getElementById('main-content');

  var params = new URLSearchParams(window.location.search);
  var complaintId = params.get('id');

  // Role-aware sidebar navigation links back to dashboards
  var customNav = [
    { id: 'back', label: 'Back to Dashboard', icon: 'arrowLeft', href: backUrl },
    { id: 'tracking', label: 'Complaint Tracking', icon: 'activity' }
  ];

  HP.nav.renderShell({
    session: session,
    activeSection: 'tracking',
    customNav: customNav,
    showSearch: false,
    mobileTitle: 'Complaint Tracking',
    mobileSubtitle: u.roleLabel(role) + ' View'
  });

  function renderComplaint() {
    if (!complaintId) {
      mainEl.innerHTML = '<article class="card">' + u.renderEmptyState('Missing complaint ID', 'Open a complaint from your dashboard to track its timeline and remarks.', 'alertCircle') +
        '<div style="text-align:center;margin-top:8px;"><a class="btn btn--primary" href="' + backUrl + '">Return to Dashboard</a></div></article>';
      return;
    }

    var comp = HP.api.getComplaintById(session, complaintId);
    if (!comp) {
      mainEl.innerHTML = '<article class="card">' + u.renderEmptyState('Complaint not found', 'No complaint matches ID "' + u.esc(complaintId) + '".', 'alertCircle') +
        '<div style="text-align:center;margin-top:8px;"><a class="btn btn--primary" href="' + backUrl + '">Return to Dashboard</a></div></article>';
      return;
    }

    if (comp.forbidden) {
      mainEl.innerHTML = '<article class="card">' + u.renderEmptyState('Access restricted', 'Your current role (' + u.roleLabel(role) + ') is not authorized to view this complaint.', 'shield') +
        '<div style="text-align:center;margin-top:8px;"><a class="btn btn--primary" href="' + backUrl + '">Return to Dashboard</a></div></article>';
      return;
    }

    var snap = HP.api.getStateSnapshot();
    var canAssign = role === 'ADMIN' || role === 'WARDEN';
    var canUpdateStatus = role === 'ADMIN' || role === 'WARDEN' || role === 'MAINTENANCE';
    var canReopen = role === 'STUDENT' && comp.status_name === 'Resolved';
    var canComment = role !== 'HOSTEL_SECRETARY';

    var latestEscalation = comp.history.filter(function (h) { return h.remarks; }).slice(-1)[0];

    // Build timeline from COMPLAINT_HISTORY
    var timelineHtml = comp.history.map(function (h, idx) {
      var isLast = idx === comp.history.length - 1;
      var cls = h.new_status_name === 'Rejected'
        ? 'is-rejected'
        : (isLast && h.new_status_name !== 'Resolved' ? 'is-current' : 'is-done');
      return '<li class="timeline-item ' + cls + '">' +
        '<span class="timeline-dot" aria-hidden="true"></span>' +
        '<div>' +
          '<div class="timeline-title">' + u.esc(h.new_status_name) + (h.old_status_name ? ' <span style="font-weight:400;color:var(--on-surface-muted);">from ' + u.esc(h.old_status_name) + '</span>' : ' — Complaint Submitted') + '</div>' +
          '<div class="timeline-meta">' + u.esc(h.changed_by_name) + ' · <span class="mono">' + u.esc(u.formatDate(h.changed_at, true)) + '</span></div>' +
          (h.remarks ? '<div class="timeline-remark">' + u.esc(h.remarks) + '</div>' : '') +
        '</div>' +
      '</li>';
    }).join('');

    if (comp.status_name !== 'Resolved' && comp.status_name !== 'Rejected') {
      timelineHtml += '<li class="timeline-item"><span class="timeline-dot" aria-hidden="true"></span><div><div class="timeline-title" style="color:var(--on-surface-muted);">Resolved &amp; Verified</div><div class="timeline-meta">Awaiting completion</div></div></li>';
    }

    var commentsHtml = comp.comments.length
      ? comp.comments.map(function (cm) {
          return '<div class="comment-item">' +
            '<div class="comment-head"><strong>' + u.esc(cm.author_name) + ' <span style="font-weight:400;color:var(--on-surface-muted);">(' + u.esc(cm.author_role) + ')</span></strong><span>' + u.esc(u.formatDate(cm.created_at, true)) + '</span></div>' +
            '<p class="comment-body">' + u.esc(cm.comment_text) + '</p>' +
          '</div>';
        }).join('')
      : '<p class="form-hint" style="margin-bottom:14px;">No comments yet. Use the box below to post an update.</p>';

    var attachmentsHtml = comp.attachments.length
      ? '<div class="attachment-list">' + comp.attachments.map(function (at) {
          return '<span class="attachment-chip">' + HP.icon('paperclip', '', 14) + u.esc(at.file_name) + '</span>';
        }).join('') + '</div>'
      : '';

    mainEl.innerHTML =
      '<section class="detail-topbar">' +
        '<div class="detail-topbar-left">' +
          '<a class="btn btn--outline btn--sm btn--pill" href="' + backUrl + '">' + HP.icon('arrowLeft', '', 15) + 'Back</a>' +
          '<div class="detail-title-stack">' +
            '<span class="detail-code">' + u.esc(comp.display_code) + '</span>' +
            '<h1 class="detail-heading">' + u.esc(comp.title) + '</h1>' +
          '</div>' +
        '</div>' +
        '<div class="action-bar">' +
          u.priorityBadge(comp.priority) +
          u.statusBadge(comp.status_name) +
        '</div>' +
      '</section>' +

      '<section class="grid-asymmetric">' +
        '<div class="form-grid">' +
          '<article class="card">' +
            '<div class="card-header">' +
              '<h2 class="card-title">Complaint Details</h2>' +
              '<div class="action-bar">' +
                (canAssign ? '<button type="button" class="btn btn--lime btn--sm btn--pill" id="detail-assign-btn">' + HP.icon('userPlus', '', 15) + (comp.assigned_staff_id ? 'Reassign Staff' : 'Assign Staff') + '</button>' : '') +
                (canUpdateStatus ? '<button type="button" class="btn btn--primary btn--sm btn--pill" id="detail-status-btn">Update Status</button>' : '') +
                (canReopen ? '<button type="button" class="btn btn--danger-soft btn--sm btn--pill" id="detail-reopen-btn">' + HP.icon('refresh', '', 15) + 'Reopen</button>' : '') +
              '</div>' +
            '</div>' +
            '<div class="detail-meta-grid">' +
              '<div class="detail-meta-item"><span>Student</span><strong>' + u.esc(comp.student_name) + '</strong><span class="mono" style="font-size:0.74rem;">' + u.esc(comp.student_id) + '</span></div>' +
              '<div class="detail-meta-item"><span>Hostel &amp; Room</span><strong>' + u.esc(comp.hostel_name) + '</strong><span class="mono" style="font-size:0.76rem;">' + u.esc(comp.room_number) + '</span></div>' +
              '<div class="detail-meta-item"><span>Category</span><strong>' + u.esc(comp.category_name) + '</strong></div>' +
              '<div class="detail-meta-item"><span>Priority</span><div>' + u.priorityBadge(comp.priority) + '</div></div>' +
              '<div class="detail-meta-item"><span>Date Submitted</span><strong class="mono" style="font-size:0.84rem;">' + u.esc(u.formatDate(comp.created_at, true)) + '</strong></div>' +
              '<div class="detail-meta-item"><span>Assigned Staff</span><strong>' + u.esc(comp.assigned_staff_name || 'Unassigned') + '</strong>' + (comp.assigned_staff_designation ? '<span style="font-size:0.74rem;">' + u.esc(comp.assigned_staff_designation) + '</span>' : '') + '</div>' +
            '</div>' +
            '<div style="display:grid;gap:6px;">' +
              '<span style="font-size:0.78rem;color:var(--on-surface-muted);font-weight:600;">Description</span>' +
              '<p class="detail-description">' + u.esc(comp.description) + '</p>' +
              (comp.location_details ? '<p class="form-hint" style="margin-top:6px;"><strong>Location:</strong> ' + u.esc(comp.location_details) + '</p>' : '') +
              attachmentsHtml +
            '</div>' +
          '</article>' +

          (latestEscalation
            ? '<article class="card">' +
                '<div class="card-header"><h2 class="card-title">Latest Status Remark</h2></div>' +
                '<div class="remark-highlight">' +
                  '<span class="remark-highlight-meta">' + u.esc(latestEscalation.changed_by_name) + ' · ' + u.esc(u.formatDate(latestEscalation.changed_at, true)) + '</span>' +
                  '<p class="detail-description">' + u.esc(latestEscalation.remarks) + '</p>' +
                '</div>' +
              '</article>'
            : '') +

          '<article class="card">' +
            '<div class="card-header"><h2 class="card-title">Comments &amp; Updates</h2></div>' +
            '<div class="comment-list">' + commentsHtml + '</div>' +
            (canComment
              ? '<form id="detail-comment-form" class="comment-form">' +
                  '<label class="sr-only" for="detail-comment-input">Add a comment or status update</label>' +
                  '<input id="detail-comment-input" class="input-control" placeholder="Add a comment or status update..." required>' +
                  '<button type="submit" class="btn btn--primary btn--pill">' + HP.icon('send', '', 15) + 'Post</button>' +
                '</form>'
              : '<p class="form-hint">Read-only view: Hostel Secretary cannot post comments.</p>') +
          '</article>' +
        '</div>' +

        '<div class="form-grid">' +
          '<article class="card">' +
            '<div class="card-header"><div class="card-title-group"><h2 class="card-title">Status Timeline</h2><p class="card-subtitle">Audit trail from <code>COMPLAINT_HISTORY</code></p></div></div>' +
            '<ol class="timeline">' + timelineHtml + '</ol>' +
          '</article>' +
          (comp.assignment_history.length
            ? '<article class="card">' +
                '<div class="card-header"><h2 class="card-title">Assignment History</h2></div>' +
                '<div class="entity-list">' + comp.assignment_history.map(function (asg) {
                  return '<div class="entity-item"><div class="entity-item-info"><strong>' + u.esc(asg.staff_name) + '</strong><span>' + u.esc(asg.designation + ' · ' + u.formatDate(asg.assigned_at)) + '</span></div>' +
                    '<span class="tag ' + (asg.unassigned_at ? '' : 'tag--lime') + '">' + (asg.unassigned_at ? 'Previous' : 'Active') + '</span></div>';
                }).join('') + '</div>' +
              '</article>'
            : '') +
        '</div>' +
      '</section>';

    // Wire role-authorized actions
    var assignBtn = document.getElementById('detail-assign-btn');
    if (assignBtn) {
      assignBtn.addEventListener('click', function () {
        HP.shared.openAssignModal(session, comp, renderComplaint);
      });
    }

    var statusBtn = document.getElementById('detail-status-btn');
    if (statusBtn) {
      statusBtn.addEventListener('click', function () {
        var allowed = role === 'MAINTENANCE'
          ? snap.statuses.filter(function (s) { return s.status_id === 3 || s.status_id === 4; })
          : snap.statuses.filter(function (s) { return s.status_id === 2 || s.status_id === 3 || s.status_id === 4 || s.status_id === 5; });
        HP.shared.openStatusModal(session, comp, allowed, renderComplaint);
      });
    }

    var reopenBtn = document.getElementById('detail-reopen-btn');
    if (reopenBtn) {
      reopenBtn.addEventListener('click', function () {
        HP.shared.openStatusModal(session, comp, snap.statuses.filter(function (s) { return s.status_id === 6; }), renderComplaint);
      });
    }

    var commentForm = document.getElementById('detail-comment-form');
    if (commentForm) {
      commentForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var input = document.getElementById('detail-comment-input');
        HP.api.addComment(session, comp.complaint_id, input.value).then(function () {
          u.toast('Comment posted.', 'success');
          renderComplaint();
        }).catch(function (err) { u.toast(err.message, 'error'); });
      });
    }
  }

  renderComplaint();
  });
})(window);
