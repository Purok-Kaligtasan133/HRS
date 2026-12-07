/* Turns the plain #disc note of each page into an icon + title + text card */
(function () {
  var MAP = {
    'dashboard.html': ['fa-tachometer-alt', 'Summary of all records'],
    'charts.html':    ['fa-chart-bar', 'Visual insights'],
    'records.html':   ['fa-database', 'All household data in one place'],
    'dataform.html':  ['fa-edit', 'Household head details'],
    'users.html':     ['fa-users-cog', 'Who can access the system'],
    'settings.html':  ['fa-sliders-h', 'Settings']
  };
  function init() {
    var d = document.getElementById('disc');
    if (!d || d.classList.contains('pi')) return;
    var page = (location.pathname.split('/').pop() || '').toLowerCase();
    var m = MAP[page] || ['fa-info-circle', ''];
    var text = d.textContent.trim();
    d.classList.add('pi');
    d.innerHTML = '<div class="pi-icon"><i class="fas ' + m[0] + '"></i></div><div class="pi-body">' +
      (m[1] ? '<div class="pi-title"></div>' : '') + '<p class="pi-text"></p><button type="button" class="pi-more">Read more</button></div>';
    if (m[1]) d.querySelector('.pi-title').textContent = m[1];
    d.querySelector('.pi-text').textContent = text;
    var btn = d.querySelector('.pi-more');
    btn.onclick = function () { var o = d.classList.toggle('open'); btn.textContent = o ? 'Show less' : 'Read more'; };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
