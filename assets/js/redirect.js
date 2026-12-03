// redirect.js — GitHub Pages servește 404.html pentru orice cale necunoscută.
// Linkul de partajare  https://victorrosca89.github.io/cloudify/shrid=123456789
// ajunge aici; îl mutăm în aplicație:  .../cloudify/#/code?shrid=123456789
// (aplicația completează singură ShareID-ul și cere doar PIN-ul, sau descarcă direct).
(function () {
  var m = location.pathname.match(/^(.*\/)shrid=(\d{9})\/?$/);
  if (m) { location.replace(m[1] + '#/code?shrid=' + m[2]); return; }
  var msg = document.getElementById('msg');
  if (msg) msg.textContent = 'Pagina nu există.';
})();
