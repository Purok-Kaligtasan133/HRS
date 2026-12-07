/* =====================================================================
   OFFLINE SUPPORT
   - registers the service worker (pages open without internet)
   - OfflineQueue: new households saved while offline are kept on this phone
     (IndexedDB) and uploaded automatically when the internet comes back
   - small status pill: "Offline" / "N waiting to upload"
   ===================================================================== */
(function () {
  if (window.OfflineQueue) return;

  // ---------- service worker + manifest ----------
  try {
    if (!document.querySelector('link[rel="manifest"]')) {
      var l = document.createElement('link'); l.rel = 'manifest'; l.href = 'manifest.webmanifest'; document.head.appendChild(l);
    }
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
    }
  } catch (e) {}

  // ask the phone not to clear the saved offline data when storage runs low
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}

  // ---------- tiny IndexedDB wrapper ----------
  var DBN = 'alitagtag-offline';
  var dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise(function (res, rej) {
      var r = indexedDB.open(DBN, 1);
      r.onupgradeneeded = function () {
        var d = r.result;
        if (!d.objectStoreNames.contains('queue')) d.createObjectStore('queue', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('files')) d.createObjectStore('files', { keyPath: 'id' });
      };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
    return dbp;
  }
  function tx(store, mode, fn) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var t = d.transaction(store, mode), s = t.objectStore(store), out = fn(s);
        t.oncomplete = function () { res(out && out.result !== undefined ? out.result : undefined); };
        t.onerror = t.onabort = function () { rej(t.error); };
      });
    });
  }
  function uid() { return 'o' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

  var Q = window.OfflineQueue = {};
  var getClient = function () { return window.supabaseClient || null; };
  var flushing = false;
  var listeners = [];

  Q.useClient = function (fn) { getClient = fn; setTimeout(function () { Q.flush(); }, 1500); };
  Q.onchange = function (fn) { listeners.push(fn); };
  function changed() { Q.count().then(function (n) { listeners.forEach(function (f) { try { f(n); } catch (e) {} }); drawPill(n); }); }

  Q.isNetworkError = function (err) {
    if (!err) return false;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
    var m = String(err.message || err.details || err).toLowerCase();
    return err.name === 'TypeError' || /failed to fetch|networkerror|network request failed|load failed|timed out|timeout|fetch failed|err_internet|offline/.test(m);
  };

  // keep a photo/file on the device; the returned text goes into the data where the web address would be
  Q.putFile = function (file) {
    var id = uid();
    return tx('files', 'readwrite', function (s) { return s.put({ id: id, blob: file, name: file.name || 'file', type: file.type || '' }); }).then(function () { return 'offline-file:' + id; });
  };
  Q.add = function (entry) {
    entry.id = entry.id || uid();
    entry.createdAt = entry.createdAt || new Date().toISOString();
    entry.status = entry.status || 'waiting';
    return tx('queue', 'readwrite', function (s) { return s.put(entry); }).then(function () { changed(); return entry.id; });
  };
  Q.list = function () {
    return tx('queue', 'readonly', function (s) { return s.getAll(); }).then(function (a) { return (a || []).sort(function (x, y) { return x.createdAt < y.createdAt ? -1 : 1; }); });
  };
  Q.count = function () { return Q.list().then(function (a) { return a.length; }).catch(function () { return 0; }); };
  function put(e) { return tx('queue', 'readwrite', function (s) { return s.put(e); }); }
  Q.remove = function (id) {
    return Q.list().then(function (a) {
      var e = a.filter(function (x) { return x.id === id; })[0];
      var ids = [];
      (function walk(v) { if (typeof v === 'string') { if (v.indexOf('offline-file:') === 0) ids.push(v.slice(13)); } else if (v && typeof v === 'object') Object.keys(v).forEach(function (k) { walk(v[k]); }); })(e && e.rpc);
      return tx('files', 'readwrite', function (s) { ids.forEach(function (i) { s.delete(i); }); });
    }).then(function () { return tx('queue', 'readwrite', function (s) { return s.delete(id); }); }).then(changed);
  };

  // ---------- upload when online ----------
  function getFile(id) { return tx('files', 'readonly', function (s) { return s.get(id); }); }

  async function resolveFiles(client, v, cache) {
    if (typeof v === 'string' && v.indexOf('offline-file:') === 0) {
      var id = v.slice(13);
      if (cache[id]) return cache[id];
      var rec = await getFile(id);
      if (!rec) return null;                                   // file lost: save the record without it
      var ext = (rec.name.split('.').pop() || 'jpg').replace(/[^a-zA-Z0-9]/g, '');
      var name = 'offline_' + id + '_' + Date.now() + '.' + ext;
      var up = await client.storage.from('calamity-documents').upload(name, rec.blob, { cacheControl: '3600', upsert: false, contentType: rec.type || undefined });
      if (up.error) throw up.error;
      cache[id] = client.storage.from('calamity-documents').getPublicUrl(name).data.publicUrl;
      return cache[id];
    }
    if (Array.isArray(v)) { var a = []; for (var i = 0; i < v.length; i++) a.push(await resolveFiles(client, v[i], cache)); return a; }
    if (v && typeof v === 'object') { var o = {}; for (var k in v) o[k] = await resolveFiles(client, v[k], cache); return o; }
    return v;
  }

  async function sendOne(client, e) {
    var rpcArgs = await resolveFiles(client, e.rpc, {});
    var dataId = null;
    // an earlier attempt may have reached the server even though the phone never heard back
    if (e.attempts > 0) {
      var h = e.rpc.p_household_data || {};
      var chk = await client.from('households').select('id, data_id').eq('head_name', h.head_name).eq('barangay', h.barangay).gte('submitted_on', e.createdAt.slice(0, 10)).limit(1);
      if (!chk.error && chk.data && chk.data.length) dataId = chk.data[0].data_id;
    }
    if (dataId === null) {
      e.attempts = (e.attempts || 0) + 1; await put(e);
      var r = await client.rpc('create_household_transaction', rpcArgs);
      if (r.error) throw r.error;
      if (!r.data || !r.data.success) { var er = new Error((r.data && r.data.message) || 'Save failed'); er.server = true; throw er; }
      dataId = r.data.data_id;
    }
    if (window.AppSettings && AppSettings.saveCustomData && (e.custom_head || (e.custom_members || []).length)) {
      try { await AppSettings.saveCustomData(client, { dataId: dataId }, e.custom_head || {}, e.custom_members || []); } catch (x) { console.warn('custom data', x); }
    }
    try {
      var h2 = e.rpc.p_household_data || {};
      await client.from('audit_logs').insert([{ action: 'CREATE', actor: e.actor || 'Unknown', target_table: 'households',
        details: 'Created household "' + (h2.head_name || '') + '" in ' + (h2.barangay || '') + ' (saved offline)', created_at: new Date().toISOString() }]);
    } catch (x) {}
    return dataId;
  }

  Q.flush = async function () {
    if (flushing || navigator.onLine === false) return;
    var client = getClient(); if (!client) return;
    flushing = true; var done = 0, failed = 0;
    try {
      var list = await Q.list();
      for (var i = 0; i < list.length; i++) {
        var e = list[i];
        if (e.status === 'failed') continue;
        setPill('Uploading ' + (i + 1) + ' of ' + list.length + '…');
        try { await sendOne(client, e); await Q.remove(e.id); done++; }
        catch (err) {
          if (!err.server && Q.isNetworkError(err)) break;       // lost signal again: try later
          e.status = 'failed'; e.error = String(err.message || err); await put(e); failed++;
        }
      }
    } finally { flushing = false; changed(); }
    if (done) toast(done + ' household' + (done > 1 ? 's' : '') + ' saved offline ' + (done > 1 ? 'were' : 'was') + ' uploaded.');
    if (failed) toast(failed + ' offline record' + (failed > 1 ? 's' : '') + ' could not be uploaded. Tap the orange badge to review.', true);
  };

  // ---------- small UI ----------
  var pill, panel, pillText = null;
  function css() {
    if (document.getElementById('offlineCss')) return;
    var s = document.createElement('style'); s.id = 'offlineCss';
    s.textContent = '#offlinePill{position:fixed;left:12px;bottom:12px;z-index:99998;display:none;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;font:600 12px system-ui,sans-serif;color:#fff;background:#475569;box-shadow:0 4px 14px rgba(0,0,0,.2);cursor:pointer}' +
      '#offlinePill.q{background:#ff7a00}#offlinePill.f{background:#dc2626}' +
      '#offlinePanel{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.35);display:none;align-items:center;justify-content:center;padding:16px}' +
      '#offlinePanel .box{background:#fff;border-radius:14px;max-width:420px;width:100%;max-height:80vh;overflow:auto;padding:16px;font:13px system-ui,sans-serif;color:#1e293b}' +
      '#offlinePanel h3{margin:0 0 4px;font-size:15px}#offlinePanel .it{border:1px solid #e2e8f0;border-radius:10px;padding:8px 10px;margin-top:8px}' +
      '#offlinePanel .it small{color:#64748b;display:block}#offlinePanel .er{color:#b91c1c}' +
      '#offlinePanel button{border:1px solid #e2e8f0;background:#fff;border-radius:8px;padding:5px 10px;font:600 12px system-ui;cursor:pointer;margin:6px 6px 0 0}' +
      '#offlinePanel button.p{background:#0f7a4a;color:#fff;border-color:#0f7a4a}#offlinePanel button.d{color:#b91c1c}' +
      '#offlineToast{position:fixed;left:50%;transform:translateX(-50%);bottom:56px;z-index:99999;background:#0f7a4a;color:#fff;padding:9px 14px;border-radius:10px;font:600 12px system-ui;box-shadow:0 6px 20px rgba(0,0,0,.25);max-width:90vw;display:none}';
    document.head.appendChild(s);
  }
  function setPill(t) { if (pill) { pill.lastChild.textContent = ' ' + t; pill.style.display = 'flex'; } }
  function drawPill(n) {
    if (!document.body) return; css();
    if (!pill) {
      pill = document.createElement('div'); pill.id = 'offlinePill';
      pill.innerHTML = '<i class="fas fa-cloud-upload-alt"></i><span></span>';
      pill.onclick = openPanel; document.body.appendChild(pill);
    }
    var off = navigator.onLine === false;
    Q.list().then(function (a) {
      var failed = a.some(function (x) { return x.status === 'failed'; });
      pill.className = failed ? 'f' : (a.length ? 'q' : '');
      var slow = !off && Q.isSlow && Q.isSlow();
      if (!a.length && !off && !slow) { pill.style.display = 'none'; return; }
      if (!a.length && !off && slow) { pill.className = 'q'; pill.style.display = 'flex'; pill.lastChild.textContent = ' Slow internet'; return; }
      var t = a.length ? (a.length + ' waiting to upload' + (off ? ' · offline' : '')) : 'Offline – saved data will upload later';
      pill.style.display = 'flex'; pill.lastChild.textContent = ' ' + t;
    });
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  async function openPanel() {
    css();
    if (!panel) { panel = document.createElement('div'); panel.id = 'offlinePanel'; panel.onclick = function (e) { if (e.target === panel) panel.style.display = 'none'; }; document.body.appendChild(panel); }
    var list = await Q.list();
    panel.innerHTML = '<div class="box"><h3>Saved on this phone</h3><div>' + (navigator.onLine === false ? 'No internet right now. These upload automatically when you are back online.' : 'Online – uploading…') + '</div>' +
      (list.length ? list.map(function (e) {
        var h = (e.rpc && e.rpc.p_household_data) || {};
        return '<div class="it"><b>' + esc(h.head_name || 'Household') + '</b> · ' + esc(h.barangay || '') + '<small>Saved ' + esc(new Date(e.createdAt).toLocaleString()) + ' · ' + ((e.rpc.p_members || []).length) + ' member(s)</small>' +
          (e.status === 'failed' ? '<small class="er">Could not upload: ' + esc(e.error) + '</small><button data-retry="' + e.id + '" class="p">Retry</button><button data-del="' + e.id + '" class="d">Discard</button>' : '') + '</div>';
      }).join('') : '<div class="it">Nothing waiting.</div>') +
      '<div><button class="p" id="offUpNow">Upload now</button><button id="offClose">Close</button></div></div>';
    panel.style.display = 'flex';
    panel.querySelector('#offClose').onclick = function () { panel.style.display = 'none'; };
    panel.querySelector('#offUpNow').onclick = async function () { await Q.flush(); openPanel(); };
    panel.querySelectorAll('[data-retry]').forEach(function (b) { b.onclick = async function () { var l = await Q.list(); var e = l.filter(function (x) { return x.id === b.dataset.retry; })[0]; if (e) { e.status = 'waiting'; await put(e); } await Q.flush(); openPanel(); }; });
    panel.querySelectorAll('[data-del]').forEach(function (b) { b.onclick = async function () { if (confirm('Discard this household? It has not been uploaded and will be lost.')) { await Q.remove(b.dataset.del); openPanel(); } }; });
  }
  function toast(t, warn) {
    css(); var el = document.getElementById('offlineToast');
    if (!el) { el = document.createElement('div'); el.id = 'offlineToast'; document.body.appendChild(el); }
    el.textContent = t; el.style.background = warn ? '#dc2626' : '#0f7a4a'; el.style.display = 'block';
    clearTimeout(el._t); el._t = setTimeout(function () { el.style.display = 'none'; }, 5000);
  }
  Q.toast = toast;


  /* =================================================================
     CONNECTION MONITOR – tells the person when the internet is slow
     (logging in, creating, updating, viewing) or gone.
     Watches the app's own requests to the database; nothing is changed or retried here.
     ================================================================= */
  (function monitor() {
    if (!window.fetch || window.__connMon) return; window.__connMon = true;
    var origFetch = window.fetch.bind(window);
    var SLOW_MS = 3000;
    var pending = {}, seq = 0, lat = [], bar = null, hideT = null;
    var path = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
    var onLogin = path === '' || path === 'index.html';
    var onForm = path === 'dataform.html';

    function isBackground(url, method) {
      return /user_sessions|force_logout|notification|audit_logs|app_settings|last_activity|\/users\?.*last_activity|rpc\/app_notification|rpc\/app_notify|heartbeat/i.test(url) ||
             (method !== 'GET' && /\/rest\/v1\/users\?/.test(url));
    }
    function kindOf(url, method) {
      if (onLogin || /\/auth\/v1\//.test(url)) return 'login';
      if (/create_household_transaction|\/storage\//.test(url)) return 'create';
      if (method !== 'GET') return 'update';
      return 'view';
    }
    var MSG = {
      login:  'Slow internet – logging in may take a while. Please wait…',
      create: 'Slow internet – saving this household may take a while. Keep this page open. If the connection drops, it is saved on this phone.',
      update: 'Slow internet – saving your changes. Please wait and do not close the page…',
      view:   'Slow internet – still loading the data. Please wait…'
    };
    var FAIL = {
      login:  'No internet connection. Logging in needs internet.',
      create: 'No internet connection.',
      update: 'No internet connection. Your change was NOT saved – try again when you are online.',
      view:   'No internet connection. This data cannot be loaded right now.'
    };
    function ui() {
      css();
      if (bar) return bar;
      bar = document.createElement('div'); bar.id = 'slowBar';
      bar.style.cssText = 'position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:99997;max-width:92vw;background:#fff7ed;color:#9a3412;border:1px solid #fdba74;border-radius:12px;padding:8px 14px;font:600 12px/1.4 system-ui,sans-serif;box-shadow:0 8px 22px rgba(0,0,0,.18);display:none;align-items:center;gap:8px';
      bar.innerHTML = '<i class="fas fa-spinner fa-spin"></i><span></span>';
      document.body.appendChild(bar); return bar;
    }
    function refresh() {
      if (!document.body) return;
      var kinds = Object.keys(pending).map(function (k) { return pending[k]; });
      var slow = Object.keys(pending).filter(function (k) { return Date.now() - pending[k].t0 >= SLOW_MS; }).map(function (k) { return pending[k].kind; });
      var b = ui();
      if (!slow.length) { clearTimeout(hideT); hideT = setTimeout(function () { if (!Object.keys(pending).length || !slow.length) b.style.display = 'none'; }, 500); return; }
      clearTimeout(hideT);
      var k = ['login', 'create', 'update', 'view'].filter(function (x) { return slow.indexOf(x) >= 0; })[0];
      b.lastChild.textContent = MSG[k]; b.style.display = 'flex';
    }
    var tick = setInterval(refresh, 800);
    var lastFail = 0;
    function fail(kind, url) {
      if (Date.now() - lastFail < 4000) return; lastFail = Date.now();
      if (kind === 'create' && onForm && window.OfflineQueue) return;      // the form handles this itself (saved on the phone)
      toast(FAIL[kind], true);
    }
    function done(id, t0) {
      delete pending[id];
      var ms = Date.now() - t0; lat.push(ms); if (lat.length > 6) lat.shift();
      refresh(); drawPill();
    }
    window.fetch = function (input, init) {
      var url = typeof input === 'string' ? input : (input && input.url) || '';
      if (url.indexOf('.supabase.co') < 0 || /\/storage\/v1\/object\/public\//.test(url)) return origFetch.apply(null, arguments);
      var method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
      var bg = isBackground(url, method), kind = kindOf(url, method), id = ++seq, t0 = Date.now();
      if (!bg) pending[id] = { kind: kind, t0: t0 };
      return origFetch.apply(null, arguments).then(function (r) { if (bg) lat.push(Date.now() - t0); else done(id, t0); return r; },
        function (e) { if (!bg) { done(id, t0); if (navigator.onLine === false || (e && e.name === 'TypeError')) fail(kind, url); } throw e; });
    };
    // "slow" status for the little badge
    Q.isSlow = function () {
      var c = navigator.connection || {};
      if (/(^|-)2g$/.test(c.effectiveType || '')) return true;
      if (lat.length >= 2) { var a = lat.slice().sort(function (x, y) { return x - y; }); return a[Math.floor(a.length / 2)] > SLOW_MS; }
      return false;
    };
    if (navigator.connection && navigator.connection.addEventListener) navigator.connection.addEventListener('change', function () { drawPill(); });
  })();


  // ---------- "Install app" button on the login page ----------
  (function installButton() {
    var deferred = null;
    var standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
    var ua = navigator.userAgent || '';
    var ios = /iphone|ipad|ipod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
    function els() { return { box: document.getElementById('installApp'), btn: document.getElementById('installAppBtn'), help: document.getElementById('installHelp') }; }
    function show() { var e = els(); if (e.box && !standalone) e.box.style.display = 'block'; }
    window.addEventListener('beforeinstallprompt', function (ev) { ev.preventDefault(); deferred = ev; show(); });
    window.addEventListener('appinstalled', function () { var e = els(); if (e.box) e.box.style.display = 'none'; deferred = null; });
    function wire() {
      var e = els(); if (!e.btn) return;
      if (ios && !standalone) show();
      e.btn.onclick = function () {
        if (deferred) { deferred.prompt(); deferred.userChoice.finally(function () { deferred = null; var x = els(); if (x.box) x.box.style.display = 'none'; }); return; }
        if (e.help) {
          e.help.style.display = 'block';
          e.help.innerHTML = ios ? 'On iPhone/iPad: open this page in <b>Safari</b>, tap the <b>Share</b> button, then <b>Add to Home Screen</b>.'
                                 : 'Open your browser menu and choose <b>Install app</b> (or <b>Add to Home screen</b>).';
        }
      };
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
  })();

  window.addEventListener('online', function () { drawPill(); setTimeout(function () { Q.flush(); }, 1500); });
  window.addEventListener('offline', function () { drawPill(); });
  setInterval(function () { if (navigator.onLine !== false) Q.flush(); }, 60000);
  function boot() { drawPill(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
