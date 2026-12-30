(function () {
  // Runs before first paint (blocking, tiny) so the saved theme never flashes. Themes mirror the desktop app.
  var themes = ['glass-dark', 'glass-light', 'tide-dark', 'tide-light', 'material-dark', 'material-light', 'fluent-dark', 'fluent-light'];
  var t = '';
  try { t = localStorage.getItem('site-theme') || ''; } catch (e) { /* storage blocked */ }
  t = t.replace(/^docker-/, 'tide-'); // ids saved by earlier versions
  if (themes.indexOf(t) < 0) t = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'glass-light' : 'glass-dark';
  document.documentElement.setAttribute('data-theme', t);
})();
