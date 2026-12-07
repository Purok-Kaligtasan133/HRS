/* Remembers the desktop sidebar (collapsed / expanded) between pages.
   - The collapsed class is applied by a tiny inline script placed right after <div class="page-container">,
     so the page never flashes expanded first.
   - This file saves the state whenever the sidebar is toggled, keeps the toggle icon in step, and
     wires the toggle button on pages that did not have a handler (Data Entry). */
(function () {
  var KEY = 'sidebarCollapsed';
  var isDesktop = function () { return window.innerWidth > 768; };
  function read() { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } }
  function write(v) { try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) {} }

  function syncIcon(pc) {
    var btn = document.getElementById('sidebarToggle');
    var icon = btn && btn.querySelector('i');
    if (!icon) return;
    // only pages whose own toggle swaps the icon (Charts, Users) use the arrow
    var fn = window.toggleSidebar && String(window.toggleSidebar);
    var swapsIcon = fn && fn.indexOf('chevron-right') !== -1;
    if (swapsIcon) {
      icon.className = pc.classList.contains('collapsed') ? 'fas fa-chevron-right' : 'fas fa-bars';
      btn.title = pc.classList.contains('collapsed') ? 'Expand sidebar' : 'Collapse sidebar';
    }
  }

  function init() {
    var pc = document.querySelector('.page-container');
    if (!pc) return;

    if (isDesktop()) {
      pc.classList.toggle('collapsed', read());   // in case the inline script did not run
    }
    syncIcon(pc);

    // Pages without their own toggle handler (Data Entry)
    var btn = document.getElementById('sidebarToggle');
    if (btn && typeof window.toggleSidebar !== 'function' && !btn.onclick) {
      btn.addEventListener('click', function () {
        pc.classList.toggle('collapsed');
        syncIcon(pc);
      });
    }

    // Save every change made on desktop
    new MutationObserver(function () {
      if (isDesktop()) write(pc.classList.contains('collapsed'));
    }).observe(pc, { attributes: true, attributeFilter: ['class'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
