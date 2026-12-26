/* ==========================================================================
   HostelPortal — Shared Shell Navigation (Sidebar, Mobile Drawer, Topbar)
   Renders role-specific menus, active highlight, role switcher, logout.
   ========================================================================== */
(function (window) {
  'use strict';

  var HP = window.HP;
  var u = HP.utils;

  function buildNavItems(roleName, counts) {
    counts = counts || {};
    switch (roleName) {
      case 'ADMIN':
        return [
          { id: 'overview', label: 'Dashboard', icon: 'dashboard' },
          { id: 'complaints', label: 'Complaints', icon: 'alertSquare', count: counts.open },
          { id: 'hostels', label: 'Hostels', icon: 'building' },
          { id: 'rooms', label: 'Rooms', icon: 'bed' },
          { id: 'students', label: 'Students', icon: 'users' },
          { id: 'staff', label: 'Staff & Roles', icon: 'shield' },
          { id: 'notices', label: 'Notices', icon: 'megaphone' },
          { id: 'profile', label: 'Profile', icon: 'user' }
        ];
      case 'STUDENT':
        return [
          { id: 'overview', label: 'Dashboard', icon: 'dashboard' },
          { id: 'raise', label: 'Raise Complaint', icon: 'plusCircle' },
          { id: 'complaints', label: 'My Complaints', icon: 'list', count: counts.active },
          { id: 'history', label: 'History', icon: 'history' },
          { id: 'room', label: 'My Room', icon: 'bed' },
          { id: 'notices', label: 'Notices', icon: 'megaphone' },
          { id: 'profile', label: 'My Profile', icon: 'user' }
        ];
      case 'WARDEN':
        return [
          { id: 'overview', label: 'Dashboard', icon: 'dashboard' },
          { id: 'complaints', label: 'Complaints', icon: 'alertSquare', count: counts.open },
          { id: 'staff', label: 'Maintenance Staff', icon: 'wrench' },
          { id: 'students', label: 'Students', icon: 'users' },
          { id: 'rooms', label: 'Rooms', icon: 'bed' },
          { id: 'caretakers', label: 'Caretakers & Shifts', icon: 'calendar' },
          { id: 'notices', label: 'Notices', icon: 'megaphone' },
          { id: 'profile', label: 'Profile', icon: 'user' }
        ];
      case 'CARETAKER':
        return [
          { id: 'overview', label: 'Dashboard', icon: 'dashboard' },
          { id: 'complaints', label: 'Hostel Complaints', icon: 'building', count: counts.open },
          { id: 'categories', label: 'By Category', icon: 'layers' },
          { id: 'shifts', label: 'Shift Schedule', icon: 'calendar' },
          { id: 'staff', label: 'Staff Contact', icon: 'wrench' },
          { id: 'profile', label: 'Profile', icon: 'user' }
        ];
      case 'MAINTENANCE':
        return [
          { id: 'overview', label: 'Dashboard', icon: 'dashboard' },
          { id: 'tasks', label: 'My Tasks', icon: 'wrench', count: counts.open },
          { id: 'in-progress', label: 'In Progress', icon: 'clock', count: counts.inProgress },
          { id: 'completed', label: 'Completed', icon: 'checkCircle' },
          { id: 'profile', label: 'Profile', icon: 'user' }
        ];
      case 'HOSTEL_SECRETARY':
        return [
          { id: 'overview', label: 'Dashboard', icon: 'dashboard' },
          { id: 'notices', label: 'Notices', icon: 'megaphone' },
          { id: 'rules', label: 'Rules & Facilities', icon: 'book' },
          { id: 'summary', label: 'Complaint Summary', icon: 'chart' },
          { id: 'profile', label: 'Profile', icon: 'user' }
        ];
      default:
        return [{ id: 'overview', label: 'Dashboard', icon: 'dashboard' }];
    }
  }

  function renderShell(config) {
    var session = config.session;
    var role = session.active_role.role_name;
    var scopeLabel = session.active_role.scope_type === 'GLOBAL'
      ? u.roleLabel(role) + ' · Global'
      : u.roleLabel(role) + ' · ' + (session.active_role.hostel_name || 'Hostel');

    if (role === 'STUDENT' && session.room_number) {
      scopeLabel = (session.active_role.hostel_name || 'Hostel') + ' · Room ' + session.room_number;
    } else if (role === 'CARETAKER' && session.caretaker_shift) {
      scopeLabel = (session.active_role.hostel_name || 'Hostel') + ' · ' + session.caretaker_shift + ' Shift';
    } else if (role === 'MAINTENANCE' && session.designation) {
      scopeLabel = session.designation;
    }

    var navItems = config.customNav || buildNavItems(role, config.counts);
    var activeSection = config.activeSection || (navItems[0] ? navItems[0].id : 'overview');

    var navHtml = navItems.map(function (item) {
      var isAct = item.id === activeSection;
      var countHtml = (item.count !== undefined && item.count > 0)
        ? '<span class="nav-count">' + item.count + '</span>'
        : '';
      if (item.href) {
        return '<a class="nav-item' + (isAct ? ' is-active' : '') + '" href="' + u.esc(item.href) + '"' + (isAct ? ' aria-current="page"' : '') + '>' +
          HP.icon(item.icon, '', 18) + '<span>' + u.esc(item.label) + '</span>' + countHtml + '</a>';
      }
      return '<button type="button" class="nav-item' + (isAct ? ' is-active' : '') + '" data-nav-section="' + u.esc(item.id) + '"' + (isAct ? ' aria-current="page"' : '') + '>' +
        HP.icon(item.icon, '', 18) + '<span>' + u.esc(item.label) + '</span>' + countHtml + '</button>';
    }).join('');

    var hasMultiRole = Array.isArray(session.available_roles) && session.available_roles.length > 1;
    var sidebarMount = document.getElementById('sidebar-mount');
    if (sidebarMount) {
      sidebarMount.innerHTML =
        '<aside class="sidebar" id="app-sidebar" aria-label="Primary navigation">' +
          '<div class="sidebar-header">' +
            '<a class="brand-link" href="' + u.esc(HP.api.dashboardForRole(role)) + '">' +
              '<span class="brand-badge">' + HP.icon('logo', '', 20) + '</span>' +
              '<span class="brand-text">' +
                '<span class="brand-name">HOSTEL</span>' +
                '<span class="brand-sub">Complaints Portal</span>' +
              '</span>' +
            '</a>' +
            '<button type="button" class="sidebar-close" id="sidebar-close-btn" aria-label="Close navigation menu">' + HP.icon('close', '', 18) + '</button>' +
          '</div>' +
          '<nav class="sidebar-nav" id="sidebar-nav">' + navHtml + '</nav>' +
          '<svg class="sidebar-art" viewBox="0 0 220 180" fill="none" aria-hidden="true">' +
            '<rect x="28" y="28" width="110" height="110" rx="22" stroke="#D9F36A" stroke-width="1.2" transform="rotate(-14 83 83)"/>' +
            '<rect x="64" y="48" width="110" height="110" rx="22" stroke="#C9B1F0" stroke-width="1.1" transform="rotate(11 119 103)"/>' +
          '</svg>' +
          '<div class="sidebar-footer">' +
            (hasMultiRole
              ? '<button type="button" class="sidebar-role-btn" id="switch-role-btn">' + HP.icon('switchRole', '', 18) + '<span>Switch Role</span></button>'
              : '') +
            '<button type="button" class="sidebar-logout-btn" id="sidebar-logout-btn">' + HP.icon('logout', '', 18) + '<span>Logout</span></button>' +
          '</div>' +
        '</aside>' +
        '<div class="drawer-backdrop" id="drawer-backdrop"></div>';
    }

    var topbarMount = document.getElementById('topbar-mount');
    if (topbarMount) {
      var showSearch = config.showSearch !== false;
      topbarMount.innerHTML =
        '<header class="topbar">' +
          '<div class="topbar-left">' +
            '<button type="button" class="menu-toggle" id="menu-toggle-btn" aria-label="Open navigation menu" aria-expanded="false" aria-controls="app-sidebar">' + HP.icon('menu', '', 20) + '</button>' +
            '<div class="topbar-mobile-title">' +
              '<strong>' + u.esc(config.mobileTitle || (u.roleLabel(role) + ' Portal')) + '</strong>' +
              '<span>' + u.esc(config.mobileSubtitle || session.display_name) + '</span>' +
            '</div>' +
            (showSearch
              ? '<label class="search-box">' +
                  '<span class="sr-only">Search</span>' +
                  HP.icon('search', '', 17) +
                  '<input type="search" id="global-search" class="search-input" placeholder="' + u.esc(config.searchPlaceholder || 'Search complaints, IDs, rooms...') + '">' +
                '</label>'
              : '') +
          '</div>' +
          '<div class="topbar-right">' +
            '<span class="scope-pill ' + u.roleChipTone(role) + '">' + HP.icon(role === 'ADMIN' ? 'shield' : 'building', '', 14) + u.esc(scopeLabel) + '</span>' +
            '<button type="button" class="icon-btn" data-theme-toggle aria-label="Change light or dark theme" title="Change theme">' +
              HP.icon('moon', 'theme-icon-light', 18) + HP.icon('sun', 'theme-icon-dark', 18) +
            '</button>' +
            '<button type="button" class="icon-btn" id="notif-btn" aria-label="Recent notices">' +
              HP.icon('bell', '', 18) +
              '<span class="notif-dot" aria-hidden="true"></span>' +
            '</button>' +
            '<div class="profile-chip">' +
              '<button type="button" class="profile-trigger" id="profile-menu-btn" aria-expanded="false" aria-haspopup="menu">' +
                '<span class="avatar">' + u.esc(u.initials(session.display_name)) + '</span>' +
                '<span class="profile-name">' + u.esc(session.display_name) + '</span>' +
              '</button>' +
              '<div class="profile-menu" id="profile-menu" role="menu" hidden>' +
                '<div class="profile-menu-head">' +
                  '<strong>' + u.esc(session.display_name) + '</strong>' +
                  '<span>' + u.esc(session.email) + '</span>' +
                '</div>' +
                (hasMultiRole
                  ? '<button type="button" class="profile-menu-item" role="menuitem" id="menu-switch-role">' + HP.icon('switchRole', '', 16) + '<span>Switch Active Role</span></button>'
                  : '') +
                '<button type="button" class="profile-menu-item" role="menuitem" id="menu-reset-demo">' + HP.icon('refresh', '', 16) + '<span>Refresh from Database</span></button>' +
                '<button type="button" class="profile-menu-item profile-menu-item--danger" role="menuitem" id="menu-logout-btn">' + HP.icon('logout', '', 16) + '<span>Logout</span></button>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</header>';
    }

    wireShellEvents(session, config);
  }

  function wireShellEvents(session, config) {
    var sidebar = document.getElementById('app-sidebar');
    var backdrop = document.getElementById('drawer-backdrop');
    var menuToggle = document.getElementById('menu-toggle-btn');
    var closeBtn = document.getElementById('sidebar-close-btn');

    function setDrawer(open) {
      if (!sidebar || !backdrop) return;
      sidebar.classList.toggle('is-open', open);
      backdrop.classList.toggle('is-open', open);
      if (menuToggle) menuToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    if (menuToggle) menuToggle.addEventListener('click', function () { setDrawer(true); });
    if (closeBtn) closeBtn.addEventListener('click', function () { setDrawer(false); });
    if (backdrop) backdrop.addEventListener('click', function () { setDrawer(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        setDrawer(false);
        var pm = document.getElementById('profile-menu');
        var pBtn = document.getElementById('profile-menu-btn');
        if (pm && !pm.hidden) {
          pm.hidden = true;
          if (pBtn) pBtn.setAttribute('aria-expanded', 'false');
        }
      }
    });

    // Section navigation
    var navButtons = document.querySelectorAll('[data-nav-section]');
    navButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var section = btn.getAttribute('data-nav-section');
        navButtons.forEach(function (b) {
          var active = b === btn;
          b.classList.toggle('is-active', active);
          if (active) b.setAttribute('aria-current', 'page');
          else b.removeAttribute('aria-current');
        });
        setDrawer(false);
        if (typeof config.onSectionChange === 'function') {
          config.onSectionChange(section);
        }
      });
    });

    // Global search hook
    var searchEl = document.getElementById('global-search');
    if (searchEl && typeof config.onSearch === 'function') {
      searchEl.addEventListener('input', function () {
        config.onSearch(searchEl.value);
      });
    }

    // Profile dropdown
    var pBtn = document.getElementById('profile-menu-btn');
    var pMenu = document.getElementById('profile-menu');
    if (pBtn && pMenu) {
      pBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        var next = pMenu.hidden;
        pMenu.hidden = !next;
        pBtn.setAttribute('aria-expanded', next ? 'true' : 'false');
      });
      document.addEventListener('click', function (e) {
        if (!pMenu.hidden && !e.target.closest('.profile-chip')) {
          pMenu.hidden = true;
          pBtn.setAttribute('aria-expanded', 'false');
        }
      });
    }

    // Notifications modal (active notices)
    var notifBtn = document.getElementById('notif-btn');
    if (notifBtn) {
      notifBtn.addEventListener('click', function () {
        var notices = HP.api.getNotices(session, false);
        var html = notices.length
          ? '<div class="entity-list">' + notices.map(function (n) {
              return '<div class="notice-item' + (n.is_pinned ? ' notice-item--pinned' : '') + '">' +
                '<div class="notice-head">' +
                  '<strong class="notice-title">' + u.esc(n.title) + '</strong>' +
                  '<span class="priority-badge priority-' + u.esc(n.priority.toLowerCase()) + '">' + u.esc(n.priority) + '</span>' +
                '</div>' +
                '<p class="notice-body">' + u.esc(n.body) + '</p>' +
                '<span class="form-hint">' + u.esc(n.hostel_name) + ' · ' + u.esc(u.formatDate(n.published_at)) + '</span>' +
              '</div>';
            }).join('') + '</div>'
          : u.renderEmptyState('No active notices', 'There are no current hostel notices.', 'megaphone');
        u.openModal({
          title: 'Active Notices',
          bodyHtml: html,
          footerHtml: '<button type="button" class="btn btn--primary" data-modal-close>Close</button>'
        });
      });
    }

    // Switch role modal (multi-role USER_ROLE)
    function openRoleSwitcher() {
      var listHtml = session.available_roles.map(function (r) {
        var isCurr = r.user_role_id === session.active_role.user_role_id;
        return '<button type="button" class="entity-item" style="width:100%;border:1px solid var(--outline-variant);text-align:left;background:' + (isCurr ? 'var(--selected-bg)' : 'var(--surface)') + ';" data-switch-role-id="' + r.user_role_id + '">' +
          '<div class="entity-item-info">' +
            '<strong>' + u.esc(u.roleLabel(r.role_name)) + '</strong>' +
            '<span>' + u.esc(r.scope_type === 'GLOBAL' ? 'Global Scope (All Hostels)' : (r.hostel_name || ('Hostel #' + r.scope_id))) + '</span>' +
          '</div>' +
          '<span class="tag ' + (isCurr ? 'tag--lime' : '') + '">' + (isCurr ? 'Active' : 'Switch') + '</span>' +
        '</button>';
      }).join('');

      u.openModal({
        title: 'Switch Active Role',
        bodyHtml: '<p class="form-hint" style="margin-bottom:12px;">Your account holds multiple active, non-expired <code>USER_ROLE</code> assignments (MESS roles excluded).</p><div class="entity-list">' + listHtml + '</div>',
        footerHtml: '<button type="button" class="btn btn--outline" data-modal-close>Cancel</button>',
        onOpen: function (backdrop) {
          backdrop.querySelectorAll('[data-switch-role-id]').forEach(function (btn) {
            btn.addEventListener('click', function () {
              var id = parseInt(btn.getAttribute('data-switch-role-id'), 10);
              var target = session.available_roles.filter(function (r) { return r.user_role_id === id; })[0];
              if (!target) return;
              HP.api.activateSession(session, target).then(function () {
                window.location.href = HP.api.dashboardForRole(target.role_name);
              }).catch(function (err) {
                u.toast(err.message || 'Could not switch role.', 'error');
              });
            });
          });
        }
      });
    }

    var sw1 = document.getElementById('switch-role-btn');
    var sw2 = document.getElementById('menu-switch-role');
    if (sw1) sw1.addEventListener('click', openRoleSwitcher);
    if (sw2) sw2.addEventListener('click', openRoleSwitcher);

    // Refresh from MySQL database
    var resetBtn = document.getElementById('menu-reset-demo');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        HP.api.resetDemoData().then(function () {
          u.toast('Refreshed live data from hostel_management2.', 'success');
          window.setTimeout(function () { window.location.reload(); }, 300);
        }).catch(function (err) {
          u.toast(err.message || 'Failed to refresh database.', 'error');
        });
      });
    }

    // Logout
    function doLogout() {
      HP.api.logout().then(function () {
        window.location.href = '../index.html';
      });
    }
    var lo1 = document.getElementById('sidebar-logout-btn');
    var lo2 = document.getElementById('menu-logout-btn');
    if (lo1) lo1.addEventListener('click', doLogout);
    if (lo2) lo2.addEventListener('click', doLogout);
  }

  function setActiveSection(sectionId) {
    var navButtons = document.querySelectorAll('[data-nav-section]');
    navButtons.forEach(function (b) {
      var active = b.getAttribute('data-nav-section') === sectionId;
      b.classList.toggle('is-active', active);
      if (active) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
  }

  window.HP.nav = {
    renderShell: renderShell,
    setActiveSection: setActiveSection
  };
})(window);
