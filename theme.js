// Runs before the page draws so the wrong theme never flashes. Light is the design's own look; dark is a choice.
(function () {
  var saved = null;
  try { saved = localStorage.getItem('dlb-theme'); } catch (e) {}
  var dark = saved === 'dark', bar = document.querySelector('meta[name="theme-color"]');
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  if (bar) bar.content = dark ? '#0E1228' : '#F6F7FC';
})();
