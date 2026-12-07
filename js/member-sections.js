/* adds the numbered chip (1, 2, 3 …) in front of every section title of the member form,
   and lets a quick swipe to the right close the member panel on phones (Data Entry) */
(function () {
  function chips() {
    var secs = document.querySelectorAll('#memberPanel .form-section');
    Array.prototype.forEach.call(secs, function (sec, i) {
      if (sec.querySelector('.ms-chip, .dmm-chip')) return;
      var c = document.createElement('span'); c.className = 'ms-chip'; c.textContent = String(i + 1);
      sec.insertBefore(c, sec.firstChild);
    });
  }
  function swipe() {
    var panel = document.getElementById('memberPanel');
    var closeBtn = document.getElementById('panelClose');
    if (!panel || !closeBtn || panel._swipeBound) return;      // Data Entry only (Records has its own handler)
    panel._swipeBound = true;
    var sx = 0, sy = 0, ok = false;
    panel.addEventListener('touchstart', function (e) {
      var t = e.touches[0]; sx = t.clientX; sy = t.clientY;
      // do not treat sliders / sideways-scrolling areas as a swipe
      ok = !(e.target.closest && e.target.closest('input[type="range"], .no-swipe'));
    }, { passive: true });
    panel.addEventListener('touchend', function (e) {
      if (!ok || window.innerWidth > 768) return;
      var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (dx > 50 && Math.abs(dy) < 100 && typeof window.closePanel === 'function' && panel.classList.contains('open')) window.closePanel();
    }, { passive: true });
  }
  function init() { chips(); swipe(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
