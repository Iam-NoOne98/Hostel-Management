/* ==========================================================================
   HostelPortal — Light / Dark theme switch
   Loaded in <head> so the saved theme is applied before the page is drawn.
   ========================================================================== */
(function () {
  'use strict';

  var KEY = 'hostelportal-theme';
  var root = document.documentElement;

  function readSavedTheme() {
    try { return window.localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light'; }
    catch (e) { return 'light'; }
  }

  // css/theme.css changes the colours when <html> has data-theme="dark".
  root.setAttribute('data-theme', readSavedTheme());

  // One listener handles every button that has the data-theme-toggle attribute.
  document.addEventListener('click', function (event) {
    if (!event.target.closest('[data-theme-toggle]')) return;
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { window.localStorage.setItem(KEY, next); } catch (e) {}
  });
})();
