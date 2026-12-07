/* Modern calendar popup for every <input type="date"> (all pages).
   The real input keeps its ISO value (yyyy-mm-dd) and fires input/change as before.
   Also used by the records.html gov-assistance date buttons. Opt out: data-native="true". */
(function () {
  var MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  var MON_S = MONTHS.map(function (m) { return m.slice(0, 3); });
  var DOW = ['Su','Mo','Tu','We','Th','Fr','Sa'];
  var st = null;          // {input, anchor, panel, backdrop, view, y, m, cursor, yearBase}
  var touchMoved = false;

  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var iso = function (y, m, d) { return y + '-' + pad(m + 1) + '-' + pad(d); };
  function parse(v) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ''); return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null; }
  function isMobile() { return window.matchMedia('(max-width: 768px)').matches; }
  function eligible(el) { return el && el.tagName === 'INPUT' && el.type === 'date' && el.dataset.native !== 'true' && !el.disabled && !el.readOnly; }
  function today() { var t = new Date(); return { y: t.getFullYear(), m: t.getMonth(), d: t.getDate() }; }
  function cmp(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
  function inRange(s) {
    var mn = st.input.min, mx = st.input.max;
    return !((mn && cmp(s, mn) < 0) || (mx && cmp(s, mx) > 0));
  }

  function close(refocus) {
    if (!st) return;
    var s = st; st = null;
    s.panel.classList.remove('open'); if (s.backdrop) s.backdrop.classList.remove('open');
    setTimeout(function () { s.panel.remove(); if (s.backdrop) s.backdrop.remove(); }, 160);
    document.documentElement.classList.remove('ms-lock');
    window.removeEventListener('resize', onWin);
    window.removeEventListener('scroll', onScroll, true);
    if (refocus && s.input.offsetParent !== null) { try { s.input.focus({ preventScroll: true }); } catch (e) {} }
  }
  function onWin() { close(); }
  function onScroll(e) { if (st && !st.panel.contains(e.target) && !isMobile()) close(); }

  function commit(value) {
    var input = st.input;
    close(true);
    if (input.value === value) return;
    input.value = value;                                   // goes through any page-level value hook
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  /* ---------- rendering ---------- */
  function render() {
    var p = st.panel, h = '', sel = parse(st.input.value), t = today();
    if (st.view === 'days') {
      var first = new Date(st.y, st.m, 1).getDay(), dim = new Date(st.y, st.m + 1, 0).getDate();
      h += '<div class="mdp-head"><button type="button" class="mdp-nav" data-act="prev" aria-label="Previous month">&#8249;</button>' +
           '<button type="button" class="mdp-title" data-act="months">' + MONTHS[st.m] + ' ' + st.y + ' <span class="mdp-caret">&#9662;</span></button>' +
           '<button type="button" class="mdp-nav" data-act="next" aria-label="Next month">&#8250;</button></div>';
      h += '<div class="mdp-dow">' + DOW.map(function (d) { return '<span>' + d + '</span>'; }).join('') + '</div><div class="mdp-grid">';
      for (var i = 0; i < first; i++) h += '<span class="mdp-empty"></span>';
      for (var d = 1; d <= dim; d++) {
        var s = iso(st.y, st.m, d), cls = 'mdp-day';
        if (sel && sel.y === st.y && sel.m === st.m && sel.d === d) cls += ' selected';
        if (t.y === st.y && t.m === st.m && t.d === d) cls += ' today';
        if (st.cursor === s) cls += ' cursor';
        var ok = inRange(s);
        h += '<button type="button" class="' + cls + '"' + (ok ? '' : ' disabled') + ' data-date="' + s + '">' + d + '</button>';
      }
      h += '</div><div class="mdp-foot"><button type="button" class="mdp-link" data-act="today">Today</button>' +
           (st.input.required ? '<span></span>' : '<button type="button" class="mdp-link danger" data-act="clear">Clear</button>') + '</div>';
    } else if (st.view === 'months') {
      h += '<div class="mdp-head"><button type="button" class="mdp-nav" data-act="yprev">&#8249;</button>' +
           '<button type="button" class="mdp-title" data-act="years">' + st.y + ' <span class="mdp-caret">&#9662;</span></button>' +
           '<button type="button" class="mdp-nav" data-act="ynext">&#8250;</button></div><div class="mdp-months">';
      MON_S.forEach(function (n, i) {
        h += '<button type="button" class="mdp-cell' + (i === st.m ? ' selected' : '') + '" data-month="' + i + '">' + n + '</button>';
      });
      h += '</div>';
    } else {
      var base = st.yearBase;
      h += '<div class="mdp-head"><button type="button" class="mdp-nav" data-act="bprev">&#8249;</button>' +
           '<div class="mdp-title static">' + base + ' – ' + (base + 11) + '</div>' +
           '<button type="button" class="mdp-nav" data-act="bnext">&#8250;</button></div><div class="mdp-months">';
      for (var y = base; y < base + 12; y++) h += '<button type="button" class="mdp-cell' + (y === st.y ? ' selected' : '') + '" data-year="' + y + '">' + y + '</button>';
      h += '</div>';
    }
    p.innerHTML = (isMobile() ? '<div class="ms-grab"></div>' : '') + h;
  }

  function shiftMonth(n) { st.m += n; if (st.m < 0) { st.m = 11; st.y--; } if (st.m > 11) { st.m = 0; st.y++; } render(); }

  function onClick(e) {
    var b = e.target.closest('button'); if (!b || b.disabled) return;
    var act = b.getAttribute('data-act');
    if (b.hasAttribute('data-date')) return commit(b.getAttribute('data-date'));
    if (b.hasAttribute('data-month')) { st.m = +b.getAttribute('data-month'); st.view = 'days'; return render(); }
    if (b.hasAttribute('data-year')) { st.y = +b.getAttribute('data-year'); st.view = 'months'; return render(); }
    switch (act) {
      case 'prev': return shiftMonth(-1);
      case 'next': return shiftMonth(1);
      case 'months': st.view = 'months'; return render();
      case 'years': st.view = 'years'; st.yearBase = st.y - (st.y % 12); return render();
      case 'yprev': st.y--; return render();
      case 'ynext': st.y++; return render();
      case 'bprev': st.yearBase -= 12; return render();
      case 'bnext': st.yearBase += 12; return render();
      case 'today': var t = today(); return commit(iso(t.y, t.m, t.d));
      case 'clear': return commit('');
    }
  }

  function open(input, anchor) {
    if (st) close();
    var mobile = isMobile(), v = parse(input.value), base = v || today();
    var panel = document.createElement('div');
    panel.className = 'ms-panel mdp-panel' + (mobile ? ' ms-sheet mdp-sheet' : '');
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Choose date');
    document.body.appendChild(panel);
    var backdrop = null;
    if (mobile) { backdrop = document.createElement('div'); backdrop.className = 'ms-backdrop'; document.body.appendChild(backdrop); backdrop.addEventListener('click', function () { close(true); }); document.documentElement.classList.add('ms-lock'); }
    st = { input: input, anchor: anchor || input, panel: panel, backdrop: backdrop, view: 'days', y: base.y, m: base.m, cursor: v ? iso(v.y, v.m, v.d) : null, yearBase: 0 };
    render();
    if (!mobile) {
      var r = st.anchor.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight, w = 304;
      panel.style.width = w + 'px';
      panel.style.left = Math.min(Math.max(8, r.left), vw - w - 8) + 'px';
      var h = 380;
      if (vh - r.bottom >= h || vh - r.bottom >= r.top) { panel.style.top = Math.max(8, Math.min(r.bottom + 6, vh - h - 8)) + 'px'; panel.classList.add('down'); }
      else { panel.style.bottom = (vh - r.top + 6) + 'px'; panel.classList.add('up'); }
    }
    panel.addEventListener('mousedown', function (e) { e.preventDefault(); });
    panel.addEventListener('click', onClick);
    requestAnimationFrame(function () { panel.classList.add('open'); if (backdrop) backdrop.classList.add('open'); });
    window.addEventListener('resize', onWin);
    window.addEventListener('scroll', onScroll, true);
  }

  /* ---------- triggers ---------- */
  document.addEventListener('mousedown', function (e) {
    if (st && !st.panel.contains(e.target) && e.target !== st.input && !(e.target.closest && e.target.closest('.gov-date-btn'))) close();
    var inp = e.target.closest && e.target.closest('input[type="date"]');
    if (!eligible(inp) || e.button !== 0) return;
    var r = inp.getBoundingClientRect();
    if (e.clientX >= r.right - 38 || isMobile()) {          // calendar icon (or any tap on phones)
      e.preventDefault(); inp.focus({ preventScroll: true });
      st && st.input === inp ? close() : open(inp, inp);
    }
  }, true);

  document.addEventListener('touchstart', function () { touchMoved = false; }, { passive: true, capture: true });
  document.addEventListener('touchmove', function () { touchMoved = true; }, { passive: true, capture: true });
  document.addEventListener('touchend', function (e) {
    var inp = e.target.closest && e.target.closest('input[type="date"]');
    if (!eligible(inp) || touchMoved || !e.cancelable) return;
    e.preventDefault(); inp.focus({ preventScroll: true });
    st && st.input === inp ? close() : open(inp, inp);
  }, { passive: false, capture: true });

  // records.html calendar buttons next to the typed mm/dd/yyyy boxes
  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('.gov-date-btn');
    if (btn) {
      var wrap = btn.closest('.gov-date-wrap'), nat = wrap && wrap.querySelector('input[type="date"]');
      if (nat) { e.preventDefault(); e.stopImmediatePropagation(); st && st.input === nat ? close() : open(nat, wrap); }
      return;
    }
    var inp = e.target.closest && e.target.closest('input[type="date"]');
    if (eligible(inp)) e.preventDefault();
  }, true);

  document.addEventListener('keydown', function (e) {
    if (st) {
      if (e.key === 'Escape') { e.preventDefault(); return close(true); }
      if (st.view !== 'days') return;
      var cur = parse(st.cursor) || today(), dt = new Date(cur.y, cur.m, cur.d), moved = true;
      if (e.key === 'ArrowLeft') dt.setDate(dt.getDate() - 1);
      else if (e.key === 'ArrowRight') dt.setDate(dt.getDate() + 1);
      else if (e.key === 'ArrowUp') dt.setDate(dt.getDate() - 7);
      else if (e.key === 'ArrowDown') dt.setDate(dt.getDate() + 7);
      else if (e.key === 'Enter') { e.preventDefault(); if (st.cursor && inRange(st.cursor)) commit(st.cursor); return; }
      else moved = false;
      if (moved) { e.preventDefault(); st.y = dt.getFullYear(); st.m = dt.getMonth(); st.cursor = iso(st.y, st.m, dt.getDate()); render(); }
      return;
    }
    var a = document.activeElement;
    if (eligible(a) && e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); open(a, a); }
  }, true);
})();
