/* Guest mode extras: "View only" badge, "Log in as staff" link, automatic end of the guest session.
   Only runs for guests. */
(function () {
  try { if (localStorage.getItem('isGuest') !== 'true') return; } catch (e) { return; }

  // guest is logged out after N min without activity (Settings > Security, default 30); warning 5 min before
  var IDLE_MS = 30 * 60 * 1000;
  var WARN_MS = 25 * 60 * 1000;
  function applySettings() {
    try {
      var sec = window.AppSettings && AppSettings.get('security'); if (!sec) return;
      var m = parseInt(sec.guestIdleMinutes, 10);
      if (m >= 5) { IDLE_MS = m * 60000; WARN_MS = Math.max(60000, IDLE_MS - 5 * 60000); }
      if (sec.guestEnabled === false) leave('index.html?guest=off');
    } catch (e) {}
  }
  document.addEventListener('appsettings:ready', applySettings);
  document.addEventListener('appsettings:changed', applySettings);
  var MAX_MS  = 8 * 60 * 60 * 1000;  // and never longer than 8 hours in total
  var last = Date.now();
  var started = parseInt(localStorage.getItem('loginTime'), 10) || Date.now();
  var banner = null;

  function leave(toUrl) {
    try { if (typeof supabaseClient !== 'undefined' && supabaseClient) supabaseClient.auth.signOut({ scope: 'local' }); } catch (e) {}
    try { localStorage.clear(); } catch (e) {}
    window.location.replace(toUrl);
  }

  function ui() {
    if (!document.getElementById('guestPillStyle')) {
      var st = document.createElement('style'); st.id = 'guestPillStyle';
      st.textContent =
        '.guest-pill{display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border-radius:999px;background:#e9f7f2;color:#0b5d38;border:1px solid #cfe9df;font-size:.72rem;font-weight:600;margin-right:10px;white-space:nowrap}' +
        '@media(max-width:480px){.guest-pill span{display:none}.guest-pill{padding:5px 8px;margin-right:6px}}' +
        '#guestIdleBanner{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:100000;background:#1e293b;color:#fff;padding:10px 16px;border-radius:12px;font-size:.82rem;box-shadow:0 10px 25px rgba(0,0,0,.25);display:none;max-width:92vw;text-align:center;cursor:pointer}';
      document.head.appendChild(st);
    }
    var box = document.querySelector('.user-info');
    if (box && !document.getElementById('guestPill')) {
      var pill = document.createElement('span');
      pill.id = 'guestPill'; pill.className = 'guest-pill'; pill.title = 'Guests can only view dashboard totals';
      pill.innerHTML = '<i class="fas fa-eye"></i><span>View only</span>';
      box.insertBefore(pill, box.firstChild);
    }
    var menu = document.querySelector('#userDropdown .dropdown-menu');
    if (menu && !document.getElementById('guestStaffLogin')) {
      var a = document.createElement('a');
      a.href = '#'; a.id = 'guestStaffLogin';
      a.innerHTML = '<i class="fas fa-user-shield"></i> Log in as staff';
      a.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); leave('index.html'); });
      var lo = menu.querySelector('#logoutBtn');
      menu.insertBefore(a, lo || null);
    }
    if (!banner) {
      banner = document.createElement('div'); banner.id = 'guestIdleBanner';
      banner.addEventListener('click', function () { last = Date.now(); check(); });
      document.body.appendChild(banner);
    }
  }

  function check() {
    var now = Date.now(), idle = now - last;
    if (idle >= IDLE_MS || now - started >= MAX_MS) { leave('index.html?guest=expired'); return; }
    if (!banner) return;
    if (idle >= WARN_MS) {
      var mins = Math.max(1, Math.ceil((IDLE_MS - idle) / 60000));
      banner.textContent = 'Guest session ends in ' + mins + ' min. Tap here to stay.';
      banner.style.display = 'block';
    } else banner.style.display = 'none';
  }

  function activity() { if (!banner || banner.style.display === 'none') last = Date.now(); }
  ['mousemove', 'keydown', 'touchstart', 'scroll', 'click'].forEach(function (ev) { window.addEventListener(ev, activity, { passive: true }); });
  document.addEventListener('visibilitychange', check);
  setInterval(check, 15000);

  applySettings();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ui); else ui();
})();
