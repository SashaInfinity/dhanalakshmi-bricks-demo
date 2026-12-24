// Runs before the page draws, so neither the wrong theme nor the wrong language flashes.
// Everyone starts in the light look. "system" follows the device, including a request for more contrast.
(function () {
  var BAR = { light: '#FCFBF9', dark: '#1D1714', contrast: '#000000' }, page = document.documentElement;
  var ask = function (q) { return !!(window.matchMedia && matchMedia(q).matches); };
  function read() { var v = null; try { v = localStorage.getItem('dlb-theme'); } catch (e) {} return ['system', 'dark', 'contrast'].indexOf(v) < 0 ? 'light' : v; }
  function show(choice) {
    var t = choice !== 'system' ? choice : ask('(prefers-contrast: more)') ? 'contrast' : ask('(prefers-color-scheme: dark)') ? 'dark' : 'light', bar = document.querySelector('meta[name="theme-color"]');
    page.dataset.theme = t; page.dataset.choice = choice; if (bar) bar.content = BAR[t];
    window.dispatchEvent(new Event('theme'));
  }
  window.dlbTheme = function (choice) { try { localStorage.setItem('dlb-theme', choice); } catch (e) {} show(choice); };
  show(read());
  if (window.matchMedia) ['(prefers-color-scheme: dark)', '(prefers-contrast: more)'].forEach(function (q) { matchMedia(q).addEventListener('change', function () { if (page.dataset.choice === 'system') show('system'); }); });
  var lang = null; try { lang = localStorage.getItem('dlb-lang'); } catch (e) {}
  if (lang === 'ta') page.lang = 'ta-IN';
})();
