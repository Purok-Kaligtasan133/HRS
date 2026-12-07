/* positions the round notch of the mobile bottom bar under the active tab */
(function () {
  function place(first) {
    var nav = document.querySelector('nav.mobile-bottom-nav'); if (!nav) return;
    var act = nav.querySelector('.mobile-nav-item.active'); if (!act || !act.offsetWidth) return;
    var n = nav.getBoundingClientRect(), a = act.getBoundingClientRect();
    nav.style.setProperty('--nx', (a.left - n.left + a.width / 2) + 'px');
    if (first) requestAnimationFrame(function () { nav.classList.add('nx-anim'); });
  }
  function init() {
    place(true);
    window.addEventListener('resize', function () { place(false); });
    window.addEventListener('orientationchange', function () { setTimeout(place, 200); });
    var nav = document.querySelector('nav.mobile-bottom-nav');
    if (nav && window.MutationObserver) new MutationObserver(function () { place(false); }).observe(nav, { attributes: true, subtree: true, attributeFilter: ['class', 'style'] });
    setTimeout(place, 400);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
