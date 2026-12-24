// Runs first, on any Android WebView, so it is written in old JavaScript (it is not compiled). It fills one small gap of
// WebViews before Chrome 92 and stops with a plain message where the app cannot be drawn at all (before Chrome 88).
(function (root) {
  'use strict';
  function at(index) { var i = Math.trunc(index) || 0; return this[i < 0 ? this.length + i : i]; }
  [Array.prototype, String.prototype].forEach(function (p) {
    if (!p.at) Object.defineProperty(p, 'at', { configurable: true, writable: true, value: at });
  });
  function stop(title, text, button) {
    var box = document.createElement('div'), b = document.createElement('b'), p = document.createElement('span'), go;
    box.className = 'stop'; b.textContent = title; p.textContent = text; box.setAttribute('role', 'alert');
    box.appendChild(b); box.appendChild(p);
    if (button) { go = document.createElement('button'); go.type = 'button'; go.textContent = button; go.onclick = function () { root.location.reload(); }; box.appendChild(go); }
    document.body.appendChild(box);
  }
  root.OstojaBoot = {
    old: !(root.CSS && CSS.supports && CSS.supports('inset', '0') && CSS.supports('aspect-ratio', '1') && Array.prototype.flatMap && Object.fromEntries),
    stop: stop
  };
})(window);
