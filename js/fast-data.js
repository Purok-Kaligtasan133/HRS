/* FastData: parallel table loading + instant "last known data" cache.
   The cache is tied to the current login session id: logging out (or another user logging in) makes it unusable. */
(function () {
  var DB = 'alitagtag-fast', ST = 'c';
  function sid() { try { return localStorage.getItem('sessionId') || ''; } catch (e) { return ''; } }
  function open() {
    return new Promise(function (res, rej) {
      if (!window.indexedDB) return rej(new Error('no idb'));
      var r = indexedDB.open(DB, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore(ST); };
      r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); };
    });
  }
  function get(key) {
    var s = sid(); if (!s) return Promise.resolve(null);
    return open().then(function (db) { return new Promise(function (res) {
      var q = db.transaction(ST).objectStore(ST).get(key);
      q.onsuccess = function () { var v = q.result; res(v && v.sid === s ? v.data : null); }; q.onerror = function () { res(null); };
    }); }).catch(function () { return null; });
  }
  function set(key, data) {
    var s = sid(); if (!s) return Promise.resolve();
    return open().then(function (db) { return new Promise(function (res) {
      var tx = db.transaction(ST, 'readwrite'); tx.objectStore(ST).put({ sid: s, at: Date.now(), data: data }, key);
      tx.oncomplete = tx.onerror = tx.onabort = function () { res(); };
    }); }).catch(function () {});
  }
  function clear() { return open().then(function (db) { return new Promise(function (res) { var tx = db.transaction(ST, 'readwrite'); tx.objectStore(ST).clear(); tx.oncomplete = tx.onerror = function () { res(); }; }); }).catch(function () {}); }

  /* Whole table: page 1 gives the total, remaining pages are fetched in parallel (max 6 at once), ordered by id so pages never overlap. */
  var running = 0, waiting = [];
  function slot() { return new Promise(function (res) { var go = function () { running++; res(); }; running < 6 ? go() : waiting.push(go); }); }
  function release() { running--; var n = waiting.shift(); if (n) n(); }
  function page(client, table, p, size) {
    return slot().then(function () {
      var q = client.from(table).select('*', p === 0 ? { count: 'exact' } : undefined).order('id', { ascending: true }).range(p * size, p * size + size - 1);
      return Promise.resolve(q).then(function (r) { release(); if (r.error) throw r.error; return r; }, function (e) { release(); throw e; });
    });
  }
  function fetchAll(client, table, size) {
    size = size || 1000;
    return page(client, table, 0, size).then(function (first) {
      var rows = first.data || [], total = first.count == null ? rows.length : first.count;
      if (rows.length < size || total <= size) return rows;
      var n = Math.ceil(total / size), jobs = [];
      for (var i = 1; i < n; i++) jobs.push(page(client, table, i, size));
      return Promise.all(jobs).then(function (rest) { rest.forEach(function (r) { rows = rows.concat(r.data || []); }); return rows; });
    });
  }
  window.FastData = { get: get, set: set, clear: clear, fetchAll: fetchAll };
})();
