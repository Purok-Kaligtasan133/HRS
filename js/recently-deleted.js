/* Recently Deleted (records.html): list deleted households for 30 days, restore or purge. */
(function () {
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var isAdmin = function () { try { return (localStorage.getItem('userRole') || '').toLowerCase() === 'admin'; } catch (e) { return false; } };
  var client = function () { try { return typeof db !== 'undefined' ? db : null; } catch (e) { return null; } };
  var KEEP_DAYS = 30;

  function ago(ts) {
    var s = Math.max(0, (Date.now() - new Date(ts).getTime()) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return Math.floor(s / 60) + ' min ago';
    if (s < 86400) return Math.floor(s / 3600) + ' h ago';
    return Math.floor(s / 86400) + ' d ago';
  }
  function daysLeft(ts) { return Math.max(0, KEEP_DAYS - Math.floor((Date.now() - new Date(ts).getTime()) / 86400000)); }
  function toast(msg, kind) {
    if (kind === 'error' && typeof showError === 'function') return showError(msg);
    if (kind !== 'error' && typeof showSuccess === 'function') return showSuccess(msg);
    alert(msg);
  }

  function injectStyle() {
    if (document.getElementById('rdStyle')) return;
    var st = document.createElement('style'); st.id = 'rdStyle';
    st.textContent =
      '#rdOverlay{position:fixed;inset:0;background:rgba(0,0,0,.4);backdrop-filter:blur(2px);display:none;align-items:center;justify-content:center;z-index:10050;padding:14px}' +
      '#rdOverlay.open{display:flex}' +
      '.rd-card{background:#fff;border-radius:16px;width:100%;max-width:560px;max-height:80vh;display:flex;flex-direction:column;box-shadow:0 20px 50px rgba(0,0,0,.3);overflow:hidden}' +
      '.rd-head{display:flex;align-items:center;justify-content:space-between;padding:14px 16px;border-bottom:1px solid #eef0f2}' +
      '.rd-head h3{margin:0;font-size:1rem;display:flex;gap:8px;align-items:center}' +
      '.rd-close{background:none;border:0;font-size:1.1rem;cursor:pointer;color:#6b7280;width:32px;height:32px;border-radius:8px}' +
      '.rd-close:hover{background:#f3f4f6}' +
      '.rd-note{padding:8px 16px;font-size:.75rem;color:#6b7280;background:#f9fafb;border-bottom:1px solid #eef0f2}' +
      '.rd-list{overflow-y:auto;overscroll-behavior:contain}' +
      '.rd-item{display:flex;gap:10px;align-items:center;padding:12px 16px;border-bottom:1px solid #f3f4f6}' +
      '.rd-info{flex:1;min-width:0}' +
      '.rd-name{font-weight:700;font-size:.9rem;color:#1f2937;word-break:break-word}' +
      '.rd-meta{font-size:.72rem;color:#6b7280;margin-top:2px}' +
      '.rd-left{color:#b45309;font-weight:600}' +
      '.rd-actions{display:flex;gap:6px;flex-shrink:0}' +
      '.rd-btn{border:0;border-radius:8px;padding:7px 10px;font-size:.75rem;font-weight:600;cursor:pointer}' +
      '.rd-restore{background:#dcfce7;color:#166534}.rd-restore:hover{background:#bbf7d0}' +
      '.rd-purge{background:#fee2e2;color:#b91c1c}.rd-purge:hover{background:#fecaca}' +
      '.rd-btn:disabled{opacity:.5;cursor:wait}' +
      '.rd-empty{padding:34px 16px;text-align:center;color:#9ca3af;font-size:.85rem}' +
      '@media(max-width:560px){.rd-item{flex-wrap:wrap}.rd-actions{width:100%}.rd-btn{flex:1}}';
    document.head.appendChild(st);
  }

  function buildModal() {
    if (document.getElementById('rdOverlay')) return;
    injectStyle();
    var o = document.createElement('div'); o.id = 'rdOverlay';
    o.innerHTML = '<div class="rd-card" role="dialog" aria-label="Recently deleted">' +
      '<div class="rd-head"><h3><i class="fas fa-trash-restore"></i> Recently Deleted</h3><button class="rd-close" id="rdClose" aria-label="Close"><i class="fas fa-times"></i></button></div>' +
      '<div class="rd-note">Deleted households are kept for ' + KEEP_DAYS + ' days, then removed for good.</div>' +
      '<div class="rd-list" id="rdList"></div></div>';
    document.body.appendChild(o);
    o.addEventListener('click', function (e) { if (e.target === o) close(); });
    document.getElementById('rdClose').addEventListener('click', close);
    document.getElementById('rdList').addEventListener('click', onListClick);
  }
  function close() { var o = document.getElementById('rdOverlay'); if (o) o.classList.remove('open'); }

  async function load() {
    var list = document.getElementById('rdList');
    list.innerHTML = '<div class="rd-empty"><i class="fas fa-spinner fa-spin"></i> Loading...</div>';
    var c = client();
    var r = await c.from('deleted_households')
      .select('id, household_id, head_name, barangay, deleted_by_name, deleted_at')
      .order('deleted_at', { ascending: false }).limit(200);
    if (r.error) {
      list.innerHTML = '<div class="rd-empty">Recently Deleted is not available yet.<br><small>Run sql/07-recently-deleted.sql in Supabase.</small></div>';
      return;
    }
    if (!r.data.length) { list.innerHTML = '<div class="rd-empty"><i class="far fa-folder-open" style="font-size:1.6rem;display:block;margin-bottom:6px"></i>Nothing deleted recently</div>'; return; }
    list.innerHTML = r.data.map(function (it) {
      return '<div class="rd-item" data-id="' + esc(it.id) + '" data-name="' + esc(it.head_name) + '">' +
        '<div class="rd-info"><div class="rd-name">' + esc(it.head_name || 'Unnamed household') + '</div>' +
        '<div class="rd-meta">' + esc(it.barangay || '') + ' · deleted by ' + esc(it.deleted_by_name || 'unknown') + ' · ' + ago(it.deleted_at) +
        ' · <span class="rd-left">' + daysLeft(it.deleted_at) + ' days left</span></div></div>' +
        '<div class="rd-actions"><button class="rd-btn rd-restore" data-act="restore"><i class="fas fa-undo"></i> Restore</button>' +
        (isAdmin() ? '<button class="rd-btn rd-purge" data-act="purge"><i class="fas fa-trash"></i></button>' : '') + '</div></div>';
    }).join('');
  }

  async function onListClick(e) {
    var btn = e.target.closest('button[data-act]'); if (!btn) return;
    var row = btn.closest('.rd-item'), id = row.getAttribute('data-id'), name = row.getAttribute('data-name') || 'this household';
    var c = client();
    if (btn.getAttribute('data-act') === 'restore') {
      btn.disabled = true;
      var r = await c.rpc('restore_household', { p_id: id });
      if (r.error) { btn.disabled = false; toast(r.error.message || 'Restore failed', 'error'); return; }
      toast('Restored "' + name + '".');
      row.remove();
      if (!document.querySelector('#rdList .rd-item')) load();
      var rb = document.getElementById('refreshBtn'); if (rb) rb.click();     // reload the records table
    } else {
      if (!confirm('Permanently delete "' + name + '"? This cannot be undone.')) return;
      btn.disabled = true;
      var d = await c.from('deleted_households').delete().eq('id', id);
      if (d.error) { btn.disabled = false; toast('Could not delete permanently', 'error'); return; }
      row.remove();
      if (!document.querySelector('#rdList .rd-item')) load();
    }
  }

  function open() { buildModal(); document.getElementById('rdOverlay').classList.add('open'); load(); }

  function init() {
    var refresh = document.getElementById('refreshBtn');
    if (!refresh || document.getElementById('recentlyDeletedBtn')) return;
    var b = document.createElement('button');
    b.id = 'recentlyDeletedBtn'; b.className = 'btn'; b.type = 'button';
    b.innerHTML = '<i class="fas fa-trash-restore"></i> <span class="rd-btn-text">Deleted</span>';
    b.title = 'Recently deleted households';
    refresh.parentNode.insertBefore(b, refresh.nextSibling);
    b.addEventListener('click', open);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
