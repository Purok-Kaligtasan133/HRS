/* Modern select popup for every <select> (all pages).
   The real <select> stays in place (layout, value, change events, programmatic changes all unchanged);
   only the ugly native popup is replaced with a styled list / mobile bottom sheet.
   Opt out for one select with data-native="true". */
(function () {
  var CHECK = '<svg class="ms-check" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>';
  var state = null;   // {select, panel, backdrop, items, active}
  var touchMoved = false;

  function eligible(el) {
    return el && el.tagName === 'SELECT' && !el.multiple && !(el.size > 1) && el.dataset.native !== 'true' && !el.disabled;
  }
  function isMobile() { return window.matchMedia('(max-width: 768px)').matches; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function close(refocus) {
    if (!state) return;
    var s = state; state = null;
    s.panel.classList.remove('open'); if (s.backdrop) s.backdrop.classList.remove('open');
    setTimeout(function () { s.panel.remove(); if (s.backdrop) s.backdrop.remove(); }, 140);
    document.documentElement.classList.remove('ms-lock');
    window.removeEventListener('resize', onWinChange);
    if (window.visualViewport) window.visualViewport.removeEventListener('resize', fitSheet);
    window.removeEventListener('scroll', onScroll, true);
    if (refocus) { try { s.select.focus({ preventScroll: true }); } catch (e) {} }
  }
  // The phone keyboard opening shrinks the window height; that must not close the list while the person types in its search box.
  var lastW = window.innerWidth;
  function onWinChange() {
    var w = window.innerWidth, widthChanged = Math.abs(w - lastW) > 40; lastW = w;
    if (isMobile() && state) {
      var typing = state.panel.contains(document.activeElement);
      if (typing || !widthChanged) { fitSheet(); return; }
    }
    close();
  }
  // keep the bottom sheet above the keyboard
  function fitSheet() {
    if (!state || !state.panel) return;
    var vv = window.visualViewport, h = vv ? vv.height : window.innerHeight;
    var list = state.panel.querySelector('.ms-list');
    if (list) list.style.maxHeight = Math.max(120, Math.min(h * 0.6, h - 120)) + 'px';
  }
  function onScroll(e) { if (state && !state.panel.contains(e.target)) { if (!isMobile()) close(); } }

  function choose(index) {
    if (!state) return;
    var sel = state.select, opt = sel.options[index];
    if (!opt || opt.disabled) return;
    var changed = sel.selectedIndex !== index;
    sel.selectedIndex = index;
    try { sel.title = opt.value === '' ? '' : opt.textContent; } catch (e) {}
    close(true);
    if (changed) {
      sel.dispatchEvent(new Event('input', { bubbles: true }));
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  function setActive(i, scroll) {
    if (!state) return;
    var items = state.items;
    if (state.active >= 0 && items[state.active]) items[state.active].el.classList.remove('active');
    state.active = i;
    if (i >= 0 && items[i]) {
      items[i].el.classList.add('active');
      if (scroll !== false) items[i].el.scrollIntoView({ block: 'nearest' });
    }
  }
  function move(dir) {
    var items = state.items, i = state.active;
    for (var n = 0; n < items.length; n++) {
      i = (i + dir + items.length) % items.length;
      if (!items[i].el.classList.contains('hidden') && !items[i].disabled) return setActive(i);
    }
  }

  function open(sel) {
    if (state) close();
    var mobile = isMobile();
    var panel = document.createElement('div');
    panel.className = 'ms-panel' + (mobile ? ' ms-sheet' : '');
    panel.setAttribute('role', 'listbox');
    var opts = Array.prototype.slice.call(sel.options);
    var searchable = opts.length > 10;
    var html = '';
    if (mobile) html += '<div class="ms-grab"></div><div class="ms-title">' + esc(sel.getAttribute('aria-label') || sel.title || 'Select') + '</div>';
    if (searchable) html += '<div class="ms-search"><input type="text" placeholder="Search..." autocomplete="off" inputmode="search"></div>';
    html += '<div class="ms-list">';
    var items = [], lastGroup = null;
    opts.forEach(function (o, i) {
      if (o.hidden) return;
      var g = o.parentElement && o.parentElement.tagName === 'OPTGROUP' ? o.parentElement.label : null;
      if (g && g !== lastGroup) html += '<div class="ms-group">' + esc(g) + '</div>';
      lastGroup = g;
      html += '<div class="ms-item' + (i === sel.selectedIndex ? ' selected' : '') + (o.disabled ? ' disabled' : '') + (o.value === '' ? ' placeholder' : '') +
              '" role="option" data-i="' + i + '"><span class="ms-label">' + esc(o.textContent) + '</span>' + (i === sel.selectedIndex ? CHECK : '') + '</div>';
    });
    html += '</div>';
    panel.innerHTML = html;
    document.body.appendChild(panel);

    var backdrop = null;
    if (mobile) { backdrop = document.createElement('div'); backdrop.className = 'ms-backdrop'; document.body.appendChild(backdrop); backdrop.addEventListener('click', function () { close(true); }); document.documentElement.classList.add('ms-lock'); }

    items = Array.prototype.map.call(panel.querySelectorAll('.ms-item'), function (el) {
      return { el: el, index: +el.getAttribute('data-i'), disabled: el.classList.contains('disabled') };
    });
    state = { select: sel, panel: panel, backdrop: backdrop, items: items, active: -1 };

    if (!mobile) {                                   // position under the field, flip up when there is no room
      var r = sel.getBoundingClientRect(), vh = window.innerHeight, vw = window.innerWidth;
      // wide enough for the longest option (long names such as "Persons with Disability (PWD)" must not be cut)
      var longest = 0;
      try {
        var cv = document.createElement('canvas').getContext('2d');
        cv.font = '14px ' + (getComputedStyle(panel).fontFamily || 'sans-serif');
        opts.forEach(function (o) { if (!o.hidden) longest = Math.max(longest, cv.measureText(o.textContent).width); });
      } catch (e) {}
      var w = Math.max(r.width, 190, Math.min(longest + 64, 420)); w = Math.min(w, vw - 16);
      var left = Math.min(Math.max(8, r.left), vw - w - 8);
      panel.style.width = w + 'px'; panel.style.left = left + 'px';
      var below = vh - r.bottom - 12, above = r.top - 12;
      var list = panel.querySelector('.ms-list');
      var want = Math.min(items.length * 38 + (searchable ? 52 : 0) + 12, 320);
      if (below >= Math.min(want, 200) || below >= above) { panel.style.top = (r.bottom + 6) + 'px'; list.style.maxHeight = Math.max(120, Math.min(280, below - (searchable ? 52 : 0))) + 'px'; panel.classList.add('down'); }
      else { panel.style.bottom = (vh - r.top + 6) + 'px'; list.style.maxHeight = Math.max(120, Math.min(280, above - (searchable ? 52 : 0))) + 'px'; panel.classList.add('up'); }
    }
    requestAnimationFrame(function () { panel.classList.add('open'); if (backdrop) backdrop.classList.add('open'); });

    var sIdx = items.findIndex ? items.findIndex(function (it) { return it.index === sel.selectedIndex; }) : -1;
    setActive(sIdx, true);

    panel.addEventListener('mousedown', function (e) { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
    panel.addEventListener('click', function (e) {
      var it = e.target.closest('.ms-item'); if (it && !it.classList.contains('disabled')) choose(+it.getAttribute('data-i'));
    });
    panel.addEventListener('mousemove', function (e) {
      var it = e.target.closest('.ms-item'); if (!it) return;
      var k = items.findIndex(function (x) { return x.el === it; }); if (k !== state.active) setActive(k, false);
    });
    var input = panel.querySelector('.ms-search input');
    if (input) {
      input.addEventListener('input', function () {
        var q = input.value.trim().toLowerCase(), first = -1;
        items.forEach(function (it, k) {
          var hit = !q || it.el.textContent.toLowerCase().indexOf(q) !== -1;
          it.el.classList.toggle('hidden', !hit);
          if (hit && first < 0 && !it.disabled) first = k;
        });
        setActive(first);
      });
      if (!mobile) setTimeout(function () { input.focus(); }, 30);
    }
    lastW = window.innerWidth;
    window.addEventListener('resize', onWinChange);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', fitSheet);
    window.addEventListener('scroll', onScroll, true);
  }

  // ---- intercept the native popup ----
  document.addEventListener('mousedown', function (e) {
    var sel = e.target.closest && e.target.closest('select');
    if (state && !(state.panel.contains(e.target)) && sel !== state.select) close();
    if (!eligible(sel) || e.button !== 0) return;
    e.preventDefault(); sel.focus({ preventScroll: true });
    state && state.select === sel ? close() : open(sel);
  }, true);

  document.addEventListener('touchstart', function () { touchMoved = false; }, { passive: true, capture: true });
  document.addEventListener('touchmove', function () { touchMoved = true; }, { passive: true, capture: true });
  document.addEventListener('touchend', function (e) {
    var sel = e.target.closest && e.target.closest('select');
    if (!eligible(sel) || touchMoved || !e.cancelable) return;
    e.preventDefault();                                  // stops the emulated click that would open the OS picker
    sel.focus({ preventScroll: true });
    state && state.select === sel ? close() : open(sel);
  }, { passive: false, capture: true });

  document.addEventListener('keydown', function (e) {
    if (state) {
      var k = e.key;
      if (k === 'Escape') { e.preventDefault(); close(true); }
      else if (k === 'ArrowDown') { e.preventDefault(); move(1); }
      else if (k === 'ArrowUp') { e.preventDefault(); move(-1); }
      else if (k === 'Enter') { e.preventDefault(); if (state.active >= 0) choose(state.items[state.active].index); }
      else if (k === 'Tab') close();
      return;
    }
    var sel = document.activeElement;
    if (!eligible(sel)) return;
    if (e.key === ' ' || e.key === 'Enter' || (e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp'))) { e.preventDefault(); open(sel); }
  }, true);

  // safety net: if some browser still shows the native list, a click on a select never leaks through
  document.addEventListener('click', function (e) {
    var sel = e.target.closest && e.target.closest('select');
    if (eligible(sel)) e.preventDefault();
  }, true);
})();
