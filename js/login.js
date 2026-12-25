/* ==========================================================================
   HostelPortal — Login Page Controller
   Handles quick-fill pills, password toggle, validation, simulated auth,
   forgot-password modal notice, and multi-role selection.
   ========================================================================== */
(function (window) {
  'use strict';

  var HP = window.HP;
  var REMEMBER_KEY = 'hostelportal_remember_email';

  var form = document.getElementById('login-form');
  var emailInput = document.getElementById('email');
  var passwordInput = document.getElementById('password');
  var emailError = document.getElementById('email-error');
  var passwordError = document.getElementById('password-error');
  var errorBox = document.getElementById('login-error');
  var errorText = document.getElementById('login-error-text');
  var statusBox = document.getElementById('login-status');
  var statusText = document.getElementById('login-status-text');
  var togglePwd = document.getElementById('toggle-password');
  var submitBtn = document.getElementById('login-submit');
  var submitLabel = document.getElementById('login-submit-label');
  var rememberBox = document.getElementById('remember-email');
  var forgotBtn = document.getElementById('forgot-password-btn');
  var quickPills = document.querySelectorAll('.role-pill');
  var demoItems = document.querySelectorAll('.demo-item');
  var demoDetails = document.getElementById('demo-accounts');

  var roleModalBackdrop = document.getElementById('role-select-backdrop');
  var roleModalClose = document.getElementById('role-select-close');
  var roleModalDesc = document.getElementById('role-select-desc');
  var roleModalOptions = document.getElementById('role-select-options');

  function clearAlerts() {
    errorBox.hidden = true;
    errorText.textContent = '';
    statusBox.hidden = true;
    statusText.textContent = '';
    emailError.hidden = true;
    emailError.textContent = '';
    passwordError.hidden = true;
    passwordError.textContent = '';
    emailInput.removeAttribute('aria-invalid');
    passwordInput.removeAttribute('aria-invalid');
  }

  function showError(msg) {
    statusBox.hidden = true;
    errorText.textContent = msg;
    errorBox.hidden = false;
  }

  function showStatus(msg) {
    errorBox.hidden = true;
    statusText.textContent = msg;
    statusBox.hidden = false;
  }

  function fillRole(roleKey, announce) {
    var entry = HP.store.DEMO_QUICKFILL[roleKey];
    if (!entry) return;
    clearAlerts();
    emailInput.value = entry.email;
    passwordInput.value = entry.pass;
    quickPills.forEach(function (pill) {
      var match = pill.getAttribute('data-role') === roleKey;
      pill.classList.toggle('is-active', match);
      pill.setAttribute('aria-pressed', match ? 'true' : 'false');
    });
    if (announce) {
      showStatus('Quick-filled demo credentials for ' + entry.label + '. Click "Login to Dashboard" to continue.');
    }
  }

  // Initialize saved email or default Admin quick-fill
  var savedEmail = '';
  try { savedEmail = window.localStorage.getItem(REMEMBER_KEY) || ''; } catch (e) {}
  if (savedEmail) {
    emailInput.value = savedEmail;
    if (rememberBox) rememberBox.checked = true;
  } else {
    fillRole('ADMIN', false);
  }

  // Quick-fill role pills
  quickPills.forEach(function (pill) {
    pill.addEventListener('click', function () {
      fillRole(pill.getAttribute('data-role'), true);
    });
  });

  // Expandable demo account list
  demoItems.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var roleKey = btn.getAttribute('data-demo-role');
      fillRole(roleKey, true);
      if (demoDetails) demoDetails.open = false;
      submitBtn.focus();
    });
  });

  // Password visibility toggle
  togglePwd.addEventListener('click', function () {
    var showing = passwordInput.type === 'text';
    passwordInput.type = showing ? 'password' : 'text';
    togglePwd.setAttribute('aria-pressed', showing ? 'false' : 'true');
    togglePwd.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
    passwordInput.focus();
  });

  // Forgot password info notice (schema has no reset-token table)
  if (forgotBtn) forgotBtn.addEventListener('click', function () {
    HP.utils.openModal({
      title: 'Password Reset Notice',
      bodyHtml:
        '<div class="inline-alert inline-alert--warning" style="margin-bottom:12px;">' +
          '<div><strong>Schema Note:</strong> <code>hostel_management_schema_v3.sql</code> does not include a password-reset token table, so self-service reset is disabled in this MVP prototype.</div>' +
        '</div>' +
        '<p class="form-hint" style="font-size:0.88rem;color:var(--on-surface-muted);">Please contact the Hostel Administrator (<code>admin@campus.edu</code>) to reset your account password, or use any quick-fill demo account on the login screen.</p>',
      footerHtml: '<button type="button" class="btn btn--primary" data-modal-close>Understood</button>'
    });
  });

  // Multi-role selector modal
  function openRoleModal(userProfile, eligibleRoles) {
    var ignored = userProfile.ignored_mess_roles || 0;
    var description = 'Welcome, ' + userProfile.display_name + '. Select which active hostel role you want to open.' +
      (ignored > 0 ? ' (' + ignored + ' out-of-scope MESS role assignment was excluded.)' : '');

    var optionsHtml = eligibleRoles.map(function (r) {
      var scopeDesc = r.scope_type === 'GLOBAL'
        ? 'Global scope · All hostels'
        : (r.hostel_name || ('Hostel #' + r.scope_id)) + ' · Scoped access';
      return '<button type="button" class="role-select-btn" data-select-ur="' + r.user_role_id + '">' +
        '<div><strong>' + HP.utils.esc(HP.utils.roleLabel(r.role_name)) + '</strong><span>' + HP.utils.esc(scopeDesc) + '</span></div>' +
        '<span class="role-chip ' + (r.scope_type === 'GLOBAL' ? 'role-chip--lavender' : 'role-chip--lime') + '">' + HP.utils.esc(r.scope_type) + '</span>' +
      '</button>';
    }).join('');

    if (roleModalDesc && roleModalOptions && roleModalBackdrop) {
      roleModalDesc.textContent = description;
      roleModalOptions.innerHTML = optionsHtml;
      roleModalOptions.querySelectorAll('[data-select-ur]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var urId = parseInt(btn.getAttribute('data-select-ur'), 10);
          var chosen = eligibleRoles.filter(function (r) { return r.user_role_id === urId; })[0];
          if (!chosen) return;
          HP.api.activateSession(userProfile, chosen);
          window.location.href = 'pages/' + HP.api.dashboardForRole(chosen.role_name);
        });
      });
      roleModalBackdrop.hidden = false;
      var first = roleModalOptions.querySelector('button');
      if (first) first.focus();
      return;
    }

    HP.utils.openModal({
      title: 'Choose Active Role',
      bodyHtml: '<p class="form-hint" style="margin-bottom:12px;">' + HP.utils.esc(description) + '</p><div class="entity-list">' + optionsHtml + '</div>',
      footerHtml: '<button type="button" class="btn btn--outline" data-modal-close>Cancel</button>',
      onOpen: function (backdrop) {
        backdrop.querySelectorAll('[data-select-ur]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var urId = parseInt(btn.getAttribute('data-select-ur'), 10);
            var chosen = eligibleRoles.filter(function (r) { return r.user_role_id === urId; })[0];
            if (!chosen) return;
            HP.api.activateSession(userProfile, chosen);
            window.location.href = 'pages/' + HP.api.dashboardForRole(chosen.role_name);
          });
        });
      }
    });
  }

  function closeRoleModal() {
    if (roleModalBackdrop) roleModalBackdrop.hidden = true;
    submitBtn.disabled = false;
    if (submitLabel) submitLabel.textContent = 'Sign in';
  }

  if (roleModalClose) roleModalClose.addEventListener('click', closeRoleModal);
  if (roleModalBackdrop) roleModalBackdrop.addEventListener('click', function (e) {
    if (e.target === roleModalBackdrop) closeRoleModal();
  });
  document.addEventListener('keydown', function (e) {
    if (roleModalBackdrop && e.key === 'Escape' && !roleModalBackdrop.hidden) closeRoleModal();
  });

  // Form submit
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    clearAlerts();

    var email = emailInput.value.trim();
    var password = passwordInput.value;
    var valid = true;

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      emailError.textContent = 'Enter a valid college email address.';
      emailError.hidden = false;
      emailInput.setAttribute('aria-invalid', 'true');
      valid = false;
    }
    if (!password) {
      passwordError.textContent = 'Enter your password.';
      passwordError.hidden = false;
      passwordInput.setAttribute('aria-invalid', 'true');
      valid = false;
    }
    if (!valid) {
      (emailInput.getAttribute('aria-invalid') ? emailInput : passwordInput).focus();
      return;
    }

    submitBtn.disabled = true;
    if (submitLabel) submitLabel.textContent = 'Signing in...';

    window.setTimeout(function () {
      HP.api.login(email, password).then(function (result) {
        try {
          if (rememberBox && rememberBox.checked) window.localStorage.setItem(REMEMBER_KEY, email);
          else window.localStorage.removeItem(REMEMBER_KEY);
        } catch (err) {}

        if (result.eligible_roles.length === 1) {
          var singleRole = result.eligible_roles[0];
          HP.api.activateSession(result.user, singleRole);
          showStatus('Signed in as ' + HP.utils.roleLabel(singleRole.role_name) + '. Redirecting...');
          window.setTimeout(function () {
            window.location.href = 'pages/' + HP.api.dashboardForRole(singleRole.role_name);
          }, 260);
        } else {
          openRoleModal(result.user, result.eligible_roles);
        }
      }).catch(function (err) {
        submitBtn.disabled = false;
        if (submitLabel) submitLabel.textContent = 'Sign in';
        showError(err.message || 'Sign in failed.');
      });
    }, 240);
  });
})(window);
