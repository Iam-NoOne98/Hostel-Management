/* ==========================================================================
   HostelPortal — Shared Reusable View Helpers & Modals
   Profile panel, Assign Maintenance Staff modal, Status Update modal,
   CSV Export, and Publish Notice modal.
   ========================================================================== */
(function (window) {
  'use strict';

  var HP = window.HP;
  var u = HP.utils;

  function renderProfileView(session) {
    var state = HP.api.getStateSnapshot();
    var userRoles = state.user_roles.filter(function (ur) { return ur.user_id === session.user_id; });

    var roleRows = userRoles.map(function (ur) {
      var role = state.roles.filter(function (r) { return r.role_id === ur.role_id; })[0];
      var hostel = ur.scope_type === 'HOSTEL'
        ? state.hostels.filter(function (h) { return h.hostel_id === ur.scope_id; })[0]
        : null;
      var expired = ur.expires_at && Date.parse(ur.expires_at.replace(' ', 'T')) <= Date.now();
      var badge = !ur.is_active || ur.revoked_at
        ? '<span class="badge status-rejected">Revoked</span>'
        : (expired
          ? '<span class="badge status-reopened">Expired</span>'
          : (role && !role.in_scope
            ? '<span class="tag">Out of MVP Scope</span>'
            : '<span class="badge status-resolved">Active</span>'));
      return '<tr>' +
        '<td><strong>' + u.esc(role ? role.role_name : ur.role_id) + '</strong></td>' +
        '<td>' + u.esc(ur.scope_type + (hostel ? ' · ' + hostel.hostel_name : '')) + '</td>' +
        '<td class="mono">' + u.esc(u.formatDate(ur.assigned_at)) + '</td>' +
        '<td class="mono">' + u.esc(ur.expires_at ? u.formatDate(ur.expires_at) : 'No Expiry') + '</td>' +
        '<td>' + badge + '</td>' +
      '</tr>';
    }).join('');

    return (
      '<section class="page-header">' +
        '<div class="page-header-copy">' +
          '<h1 class="page-title">My Profile</h1>' +
          '<p class="page-subtitle">Account details derived from <code>USER</code>, profile tables, and <code>USER_ROLE</code> assignments.</p>' +
        '</div>' +
      '</section>' +
      '<div class="grid-asymmetric">' +
        '<article class="card">' +
          '<div style="display:flex;align-items:center;gap:16px;margin-bottom:20px;">' +
            '<span class="avatar avatar--lg">' + u.esc(u.initials(session.display_name)) + '</span>' +
            '<div>' +
              '<h2 style="font-size:1.35rem;">' + u.esc(session.display_name) + '</h2>' +
              '<p class="cell-secondary">' + u.esc(session.email) + '</p>' +
            '</div>' +
          '</div>' +
          '<div class="grid-2">' +
            '<div class="room-spec-box"><span>User Account ID</span><strong class="mono">USER-' + session.user_id + '</strong></div>' +
            '<div class="room-spec-box"><span>Active Role</span><strong>' + u.esc(u.roleLabel(session.active_role.role_name)) + '</strong></div>' +
            (session.student_id ? '<div class="room-spec-box"><span>Roll Number (PK)</span><strong class="mono">' + u.esc(session.student_id) + '</strong></div>' : '') +
            (session.staff_id ? '<div class="room-spec-box"><span>Staff ID</span><strong class="mono">STF-' + session.staff_id + '</strong></div>' : '') +
            (session.designation ? '<div class="room-spec-box"><span>Designation</span><strong>' + u.esc(session.designation) + '</strong></div>' : '') +
            (session.department ? '<div class="room-spec-box"><span>Department / Year</span><strong>' + u.esc(session.department + ' · Year ' + session.year) + '</strong></div>' : '') +
            (session.room_number ? '<div class="room-spec-box"><span>Active Room</span><strong class="mono">' + u.esc(session.room_number) + '</strong></div>' : '') +
            (session.caretaker_shift ? '<div class="room-spec-box"><span>Assigned Shift</span><strong>' + u.esc(session.caretaker_shift) + '</strong></div>' : '') +
          '</div>' +
        '</article>' +
        '<article class="card">' +
          '<div class="card-header">' +
            '<div class="card-title-group"><h2 class="card-title">Schema Note</h2><p class="card-subtitle">Avatar &amp; Password Reset</p></div>' +
          '</div>' +
          '<p class="form-hint" style="font-size:0.86rem;line-height:1.55;">The finalized <code>USER</code> table has no avatar image column, so this portal renders generated initials badges. Self-service password reset is omitted because no reset-token table exists.</p>' +
        '</article>' +
      '</div>' +
      '<article class="card">' +
        '<div class="card-header">' +
          '<div class="card-title-group">' +
            '<h2 class="card-title">Role Assignment History (<code>USER_ROLE</code>)</h2>' +
            '<p class="card-subtitle">Includes active, expired, revoked, and excluded MESS roles for transparency.</p>' +
          '</div>' +
        '</div>' +
        '<div class="table-wrap">' +
          '<table class="data-table">' +
            '<thead><tr><th>Role</th><th>Scope</th><th>Assigned</th><th>Expires</th><th>Status</th></tr></thead>' +
            '<tbody>' + roleRows + '</tbody>' +
          '</table>' +
        '</div>' +
      '</article>'
    );
  }

  function openAssignModal(session, complaint, onDone) {
    var staffList = HP.api.getMaintenanceStaffForHostel(complaint.hostel_id);
    if (!staffList.length) {
      u.toast('No active maintenance staff available for this hostel.', 'error');
      return;
    }

    var optionsHtml = staffList.map(function (s) {
      var sel = s.staff_id === complaint.assigned_staff_id ? ' selected' : '';
      var specText = s.specializations.length ? ' · ' + s.specializations.join(', ') : '';
      return '<option value="' + s.staff_id + '"' + sel + '>' +
        u.esc(s.staff_name + ' — ' + s.designation + specText + ' (' + s.active_tasks + ' active)') +
      '</option>';
    }).join('');

    u.openModal({
      title: (complaint.assigned_staff_id ? 'Reassign Staff — ' : 'Assign Staff — ') + complaint.display_code,
      bodyHtml:
        '<form id="assign-staff-form" class="form-grid">' +
          '<div class="inline-alert inline-alert--info">' +
            '<div><strong>' + u.esc(complaint.title) + '</strong><br>' + u.esc(complaint.hostel_name + ' · ' + complaint.room_number + ' · ' + complaint.category_name) + '</div>' +
          '</div>' +
          '<div class="form-field">' +
            '<label class="form-label" for="assign-staff-select">Maintenance Staff (active MAINTENANCE role)</label>' +
            '<select id="assign-staff-select" class="select-control" required>' + optionsHtml + '</select>' +
          '</div>' +
          '<div class="form-field">' +
            '<label class="form-label" for="assign-remarks">Assignment Remarks</label>' +
            '<textarea id="assign-remarks" class="textarea-control" placeholder="Add dispatch notes or urgency instructions..."></textarea>' +
          '</div>' +
        '</form>',
      footerHtml:
        '<button type="button" class="btn btn--outline" data-modal-close>Cancel</button>' +
        '<button type="submit" form="assign-staff-form" class="btn btn--primary">' + (complaint.assigned_staff_id ? 'Confirm Reassign' : 'Assign Staff') + '</button>',
      onOpen: function (backdrop) {
        var form = backdrop.querySelector('#assign-staff-form');
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var staffId = backdrop.querySelector('#assign-staff-select').value;
          var remarks = backdrop.querySelector('#assign-remarks').value;
          HP.api.assignStaff(session, complaint.complaint_id, staffId, remarks)
            .then(function () {
              u.closeModal();
              u.toast('Maintenance staff updated for ' + complaint.display_code + '.', 'success');
              if (typeof onDone === 'function') onDone();
            })
            .catch(function (err) {
              u.toast(err.message, 'error');
            });
        });
      }
    });
  }

  function openStatusModal(session, complaint, allowedStatuses, onDone) {
    var opts = allowedStatuses.map(function (st) {
      var sel = st.status_id === complaint.status_id ? ' selected' : '';
      return '<option value="' + st.status_id + '"' + sel + '>' + u.esc(st.status_name) + '</option>';
    }).join('');

    u.openModal({
      title: 'Update Status — ' + complaint.display_code,
      bodyHtml:
        '<form id="status-update-form" class="form-grid">' +
          '<div class="form-field">' +
            '<label class="form-label" for="new-status-select">New Status</label>' +
            '<select id="new-status-select" class="select-control" required>' + opts + '</select>' +
          '</div>' +
          '<div class="form-field">' +
            '<label class="form-label" for="status-remarks">Remarks (logged to <code>COMPLAINT_HISTORY</code>)</label>' +
            '<textarea id="status-remarks" class="textarea-control" required placeholder="Describe the action taken or reason for change..."></textarea>' +
          '</div>' +
        '</form>',
      footerHtml:
        '<button type="button" class="btn btn--outline" data-modal-close>Cancel</button>' +
        '<button type="submit" form="status-update-form" class="btn btn--primary">Update Status</button>',
      onOpen: function (backdrop) {
        backdrop.querySelector('#status-update-form').addEventListener('submit', function (e) {
          e.preventDefault();
          var stId = backdrop.querySelector('#new-status-select').value;
          var remarks = backdrop.querySelector('#status-remarks').value;
          HP.api.updateStatus(session, complaint.complaint_id, stId, remarks)
            .then(function () {
              u.closeModal();
              u.toast('Status updated for ' + complaint.display_code + '.', 'success');
              if (typeof onDone === 'function') onDone();
            })
            .catch(function (err) {
              u.toast(err.message, 'error');
            });
        });
      }
    });
  }

  function openAddCommentModal(session, complaint, onDone) {
    u.openModal({
      title: 'Add Remark — ' + complaint.display_code,
      bodyHtml:
        '<form id="modal-comment-form" class="form-grid">' +
          '<p class="form-hint"><strong>' + u.esc(complaint.title) + '</strong> · ' + u.esc(complaint.hostel_name + ' · ' + complaint.room_number) + '</p>' +
          '<div class="form-field">' +
            '<label class="form-label" for="modal-comment-text">Inspection Remark / Coordination Note</label>' +
            '<textarea id="modal-comment-text" class="textarea-control" required placeholder="e.g., Inspected room circuit and informed maintenance staff."></textarea>' +
          '</div>' +
        '</form>',
      footerHtml:
        '<button type="button" class="btn btn--outline" data-modal-close>Cancel</button>' +
        '<button type="submit" form="modal-comment-form" class="btn btn--primary">Post Remark</button>',
      onOpen: function (backdrop) {
        backdrop.querySelector('#modal-comment-form').addEventListener('submit', function (e) {
          e.preventDefault();
          var txt = backdrop.querySelector('#modal-comment-text').value;
          HP.api.addComment(session, complaint.complaint_id, txt)
            .then(function () {
              u.closeModal();
              u.toast('Remark posted to ' + complaint.display_code + '.', 'success');
              if (typeof onDone === 'function') onDone();
            })
            .catch(function (err) {
              u.toast(err.message, 'error');
            });
        });
      }
    });
  }

  function exportComplaintsCsv(complaints, filename) {
    var header = ['Complaint ID', 'Title', 'Student Roll No', 'Student Name', 'Hostel', 'Room', 'Category', 'Priority', 'Status', 'Assigned Staff', 'Created At'];
    var rows = complaints.map(function (c) {
      return [
        c.display_code, c.title, c.student_id, c.student_name, c.hostel_name,
        c.room_number, c.category_name, c.priority, c.status_name,
        c.assigned_staff_name || 'Unassigned', c.created_at
      ].map(function (v) {
        return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
      }).join(',');
    });
    var csv = [header.join(',')].concat(rows).join('\n');
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename || 'hostel-complaints.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    u.toast('Exported ' + complaints.length + ' complaints to CSV.', 'success');
  }

  window.HP.shared = {
    renderProfileView: renderProfileView,
    openAssignModal: openAssignModal,
    openStatusModal: openStatusModal,
    openAddCommentModal: openAddCommentModal,
    exportComplaintsCsv: exportComplaintsCsv
  };
})(window);
