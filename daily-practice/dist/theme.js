/* Apply the saved theme before first paint (dark "Night shift" by default, light "Day shift" on request).
   On guide pages, also add a small toggle to the top bar. The hub renders its own toggle. */
(function () {
  'use strict';
  var KEY = 'staffquest.theme', html = document.documentElement;
  function read() { try { var v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : 'dark'; } catch (e) { return 'dark'; } }
  function apply(theme) {
    html.setAttribute('data-theme', theme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#f3f1ea' : '#0b0c0e');
  }
  apply(read());
  window.SQTheme = {
    get: read,
    toggle: function () { var next = read() === 'light' ? 'dark' : 'light'; try { localStorage.setItem(KEY, next); } catch (e) {} apply(next); return next; }
  };
  document.addEventListener('DOMContentLoaded', function () {
    var bar = document.querySelector('.guide-top');
    if (!bar || bar.querySelector('.theme-toggle')) return;
    var b = document.createElement('button');
    b.className = 'theme-toggle'; b.type = 'button';
    var label = function () { var t = read(); b.textContent = t === 'light' ? '☾ Night shift' : '☀ Day shift'; b.setAttribute('aria-label', 'Switch to ' + (t === 'light' ? 'dark' : 'light') + ' theme'); };
    label(); b.addEventListener('click', function () { window.SQTheme.toggle(); label(); });
    bar.appendChild(b);
  });
})();
