// Language preference: remembers the visitor's choice and, when they arrive at the site from elsewhere,
// takes them to the same page in their language. Runs in <head> before rendering.
(function () {
  var LANGS = ['en', 'fr', 'de', 'es', 'pt'];
  var root = document.documentElement;
  var current = root.getAttribute('data-lang') || 'en';
  var stored = null;
  try { stored = localStorage.getItem('kc-lang'); } catch (e) { /* storage unavailable */ }
  var external = true;
  try { external = !document.referrer || new URL(document.referrer).origin !== location.origin; } catch (e) { /* keep default */ }
  var target = null;
  if (stored && LANGS.indexOf(stored) >= 0) {
    if (stored !== current && external) target = stored;
  } else if (external && current === 'en' && navigator.language) {
    var nav = navigator.language.slice(0, 2).toLowerCase();
    if (nav !== 'en' && LANGS.indexOf(nav) >= 0) target = nav;
  }
  if (!target || /bot|crawl|spider|slurp/i.test(navigator.userAgent)) return;
  var path = location.pathname.replace(/^\/(fr|de|es|pt)(?=\/|$)/, '') || '/';
  location.replace((target === 'en' ? '' : '/' + target) + path + location.search + location.hash);
})();
