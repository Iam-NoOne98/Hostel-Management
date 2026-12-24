/* ==========================================================================
   HostelPortal — Shared Application Utilities
   Auth guard, formatters, badge renderers, toasts, modals, escaping.
   ========================================================================== */
(function (window) {
  'use strict';

  var HP = window.HP;

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function initials(name) {
    if (!name) return 'HP';
    var cleaned = String(name).replace(/^(Dr\.?|Mr\.?|Ms\.?|Mrs\.?)\s+/i, '').trim();
    var parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function formatDate(sqlDate, includeTime) {
    if (!sqlDate) return '—';
    var parsed = new Date(String(sqlDate).replace(' ', 'T'));
    if (isNaN(parsed.getTime())) return String(sqlDate);
    var opts = { day: '2-digit', month: 'short', year: 'numeric' };
    var out = parsed.toLocaleDateString('en-GB', opts);
    if (includeTime) {
      out += ', ' + parsed.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
    }
    return out;
  }

  function statusClass(name) {
    var map = {
      'New': 'status-new',
      'Assigned': 'status-assigned',
      'In Progress': 'status-in-progress',
      'Resolved': 'status-resolved',
      'Rejected': 'status-rejected',
      'Reopened': 'status-reopened'
    };
    return map[name] || 'status-new';
  }

  function statusBadge(name) {
    return '<span class="badge ' + statusClass(name) + '"><span class="badge-dot" aria-hidden="true"></span>' + esc(name) + '</span>';
  }

  function priorityBadge(priority) {
    var key = String(priority || 'Medium').toLowerCase();
    return '<span class="priority-badge priority-' + esc(key) + '">' + esc(priority) + '</span>';
  }

  function roleLabel(roleName) {
    var map = {
      ADMIN: 'Admin',
      STUDENT: 'Student',
      WARDEN: 'Warden',
      CARETAKER: 'Caretaker',
      MAINTENANCE: 'Maintenance',
      HOSTEL_SECRETARY: 'Hostel Secretary'
    };
    return map[roleName] || roleName;
  }

  function roleChipTone(roleName) {
    var map = {
      ADMIN: 'scope-pill--lavender',
      STUDENT: 'scope-pill--sky',
      WARDEN: 'scope-pill--lime',
      CARETAKER: 'scope-pill--lavender',
      MAINTENANCE: 'scope-pill--lime',
      HOSTEL_SECRETARY: 'scope-pill--sky'
    };
    return map[roleName] || 'scope-pill--sky';
  }

  function toast(message, type) {
    var container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      container.setAttribute('aria-live', 'polite');
      document.body.appendChild(container);
    }
    var el = document.createElement('div');
    var tone = type === 'error' ? 'toast--error' : (type === 'info' ? 'toast--info' : 'toast--success');
    el.className = 'toast ' + tone;
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.innerHTML =
      '<span class="toast-msg">' + esc(message) + '</span>' +
      '<button type="button" class="toast-close" aria-label="Dismiss notification">' + HP.icon('close', '', 16) + '</button>';
    var closeBtn = el.querySelector('.toast-close');
    function remove() {
      if (el.parentNode) el.parentNode.removeChild(el);
    }
    closeBtn.addEventListener('click', remove);
    container.appendChild(el);
    window.setTimeout(remove, 4200);
  }

  var activeModalCleanup = null;

  function closeModal() {
    var existing = document.getElementById('hp-modal-backdrop');
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
    if (typeof activeModalCleanup === 'function') {
      activeModalCleanup();
      activeModalCleanup = null;
    }
  }

  function openModal(opts) {
    closeModal();
    var prevFocus = document.activeElement;
    var backdrop = document.createElement('div');
    backdrop.id = 'hp-modal-backdrop';
    backdrop.className = 'modal-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-labelledby', 'hp-modal-title');

    backdrop.innerHTML =
      '<div class="modal-dialog">' +
        '<div class="modal-header">' +
          '<h2 id="hp-modal-title" class="modal-title">' + esc(opts.title || 'Dialog') + '</h2>' +
          '<button type="button" class="icon-btn" data-modal-close aria-label="Close dialog">' + HP.icon('close', '', 18) + '</button>' +
        '</div>' +
        '<div class="modal-body" id="hp-modal-body">' + (opts.bodyHtml || '') + '</div>' +
        (opts.footerHtml !== false ? '<div class="modal-footer" id="hp-modal-footer">' + (opts.footerHtml || '') + '</div>' : '') +
      '</div>';

    document.body.appendChild(backdrop);

    function onKey(e) {
      if (e.key === 'Escape') closeModal();
    }
    document.addEventListener('keydown', onKey);
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop || e.target.closest('[data-modal-close]')) {
        closeModal();
      }
    });

    activeModalCleanup = function () {
      document.removeEventListener('keydown', onKey);
      if (prevFocus && typeof prevFocus.focus === 'function') {
        prevFocus.focus();
      }
    };

    var firstInput = backdrop.querySelector('input, select, textarea, button:not([data-modal-close])');
    if (firstInput) firstInput.focus();

    if (typeof opts.onOpen === 'function') {
      opts.onOpen(backdrop);
    }
    return backdrop;
  }

  /**
   * Client-side auth guard for prototype pages.
   * NOTE: Real authorization must always be enforced on the backend.
   */
  function requireSession(allowedRoles, options) {
    options = options || {};
    var session = HP.store.getSession();
    if (!session || !session.active_role) {
      // Allow graceful redirect to login
      var loginUrl = options.inPagesDir !== false ? '../index.html' : 'index.html';
      window.location.replace(loginUrl);
      return null;
    }
    if (Array.isArray(allowedRoles) && allowedRoles.length > 0 &&
        allowedRoles.indexOf(session.active_role.role_name) === -1) {
      // Redirect gracefully to the user's own dashboard
      var dest = HP.api.dashboardForRole(session.active_role.role_name);
      if (window.location.pathname.indexOf(dest) === -1) {
        window.location.replace(dest);
        return null;
      }
    }
    return session;
  }

  function renderEmptyState(title, subtitle, iconName) {
    return (
      '<div class="empty-state">' +
        '<div class="empty-state-icon">' + HP.icon(iconName || 'list', '', 22) + '</div>' +
        '<strong>' + esc(title) + '</strong>' +
        '<p>' + esc(subtitle) + '</p>' +
      '</div>'
    );
  }

  function complaintDetailUrl(complaintId) {
    return 'complaint-details.html?id=' + encodeURIComponent(complaintId);
  }

  function avgResolutionHours(complaints) {
    var resolved = complaints.filter(function (c) { return c.status_name === 'Resolved' && c.resolved_at; });
    if (!resolved.length) return 0;
    var totalHrs = resolved.reduce(function (sum, c) {
      var start = Date.parse(String(c.created_at).replace(' ', 'T'));
      var end = Date.parse(String(c.resolved_at).replace(' ', 'T'));
      if (isNaN(start) || isNaN(end) || end < start) return sum;
      return sum + (end - start) / 3600000;
    }, 0);
    return Math.round(totalHrs / resolved.length);
  }

  window.HP.utils = {
    esc: esc,
    initials: initials,
    formatDate: formatDate,
    statusClass: statusClass,
    statusBadge: statusBadge,
    priorityBadge: priorityBadge,
    roleLabel: roleLabel,
    roleChipTone: roleChipTone,
    toast: toast,
    openModal: openModal,
    closeModal: closeModal,
    requireSession: requireSession,
    renderEmptyState: renderEmptyState,
    complaintDetailUrl: complaintDetailUrl,
    avgResolutionHours: avgResolutionHours
  };
})(window);
