/* Saltfarmer Arcade: the game menu. Every game (Last Hit Trainer, Bubu Copter, Dinner Dudu, Barista, Bubu Adventure) has its own page.
   Loaded on demand by easter.js (arrow code, 5 logo clicks, or the 404 page).
   No dependencies, no network, scores stay in this browser (localStorage). */
(function () {
  'use strict';
  if (window.SaltArcade) return;

  var doc = document;
  var W = 640, H = 400; // logical canvas size; scaled to fit the screen
  var C = {
    navy: '#042A61', deep: '#0B1F45', blue: '#0857C3', sky: '#307FE2', mentari: '#71C5E8',
    ice: '#D6EFFB', amber: '#C37408', gold: '#E8A271', red: '#C32A08', green: '#08C316',
    teal: '#08C3AD', white: '#ffffff', muted: '#93A4C3'
  };

  /* ---------- storage ---------- */
  function getBest(key) { try { return +localStorage.getItem('bw-arcade-' + key) || 0; } catch (e) { return 0; } }
  function setBest(key, v) { try { localStorage.setItem('bw-arcade-' + key, String(v)); } catch (e) {} }

  /* ---------- styles (injected only when the arcade opens) ---------- */
  var css = '' +
    '.arc-overlay{position:fixed;inset:0;z-index:1000;background:rgba(4,12,30,.82);display:flex;align-items:center;justify-content:center;padding:16px;font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}' +
    '.arc-box{width:100%;max-width:700px;max-height:100%;overflow:auto;background:' + C.deep + ';color:#fff;border:1px solid rgba(113,197,232,.35);border-radius:18px;box-shadow:0 24px 60px rgba(0,0,0,.5);padding:18px}' +
    '.arc-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}' +
    '.arc-title{font-weight:700;font-size:1.1rem;letter-spacing:.02em;margin:0}' +
    '.arc-title span{color:' + C.mentari + '}' +
    '.arc-x{background:none;border:1px solid rgba(255,255,255,.25);color:#fff;border-radius:10px;width:36px;height:36px;font-size:18px;cursor:pointer}' +
    '.arc-x:hover,.arc-btn:hover,.arc-card:hover{border-color:' + C.mentari + '}' +
    '.arc-menu{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}' +
    '.arc-card{text-align:left;cursor:pointer;color:#fff;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.16);border-radius:14px;padding:16px;font:inherit}' +
    '.arc-card b{display:block;font-size:1rem;margin-bottom:4px}' +
    '.arc-card small{display:block;color:' + C.muted + ';line-height:1.45}' +
    '.arc-card em{display:block;font-style:normal;color:' + C.gold + ';font-size:.8rem;margin-top:8px;font-weight:600}' +
    '.arc-stage{position:relative}' +
    '.arc-canvas{display:block;width:100%;height:auto;border-radius:12px;background:' + C.navy + ';touch-action:none;cursor:crosshair}' +
    '.arc-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-top:10px;font-size:.85rem;color:' + C.muted + '}' +
    '.arc-btn{cursor:pointer;color:#fff;background:' + C.blue + ';border:1px solid ' + C.blue + ';border-radius:999px;padding:7px 14px;font:600 .85rem Inter,system-ui,sans-serif}' +
    '.arc-btn.ghost{background:transparent;border-color:rgba(255,255,255,.25)}' +
    '.arc-help{font-size:.82rem;color:' + C.muted + ';margin:10px 0 0;line-height:1.5}' +
    '.arc-help kbd{background:rgba(255,255,255,.1);border-radius:4px;padding:0 5px;font:inherit;color:#fff}' +
    '@media (max-width:640px){.arc-menu{grid-template-columns:1fr}.arc-box{padding:14px}}';

  function injectCss() {
    if (doc.getElementById('arc-css')) return;
    var s = doc.createElement('style'); s.id = 'arc-css'; s.textContent = css; doc.head.appendChild(s);
  }

  /* ---------- shell: overlay, menu, canvas ---------- */
  var overlay, box, current, lastFocus;

  function el(tag, cls, html) { var e = doc.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  function open() {
    injectCss();
    if (overlay) { overlay.style.display = 'flex'; showMenu(); return; }
    lastFocus = doc.activeElement;
    overlay = el('div', 'arc-overlay');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Saltfarmer Arcade');
    box = el('div', 'arc-box');
    overlay.appendChild(box);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    doc.addEventListener('keydown', onKey, true);
    doc.body.appendChild(overlay);
    showMenu();
  }

  function close() {
    stopGame();
    if (overlay) { overlay.remove(); overlay = null; }
    doc.removeEventListener('keydown', onKey, true);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); if (current) showMenu(); else close(); return; }
    if (current && current.key) current.key(e);
  }

  function header(title, back) {
    var h = el('div', 'arc-head');
    var t = el('h2', 'arc-title', title);
    var right = el('div');
    if (back) {
      var b = el('button', 'arc-btn ghost', '&larr; Games'); b.type = 'button';
      b.style.marginRight = '8px';
      b.addEventListener('click', showMenu);
      right.appendChild(b);
    }
    var x = el('button', 'arc-x', '&times;'); x.type = 'button'; x.setAttribute('aria-label', 'Close arcade');
    x.addEventListener('click', close);
    right.appendChild(x);
    h.appendChild(t); h.appendChild(right);
    return h;
  }

  function showMenu() {
    stopGame();
    box.innerHTML = '';
    box.appendChild(header('🕹️ Saltfarmer <span>Arcade</span>', false));
    var p = el('p', 'arc-help', 'You found the secret arcade. Pick a game. Scores are saved in this browser only.');
    p.style.margin = '0 0 12px';
    box.appendChild(p);
    var menu = el('div', 'arc-menu');
    [
      { id: 'lasthit', name: '⚔️ Last Hit Trainer', desc: 'A Dota-style mid lane. Pick Radiant or Dire, last hit and deny with right-click, pull creep aggro, and out-farm the enemy mid.', href: '/lasthit/', bestKey: 'bw-arcade-lasthit' },
      { id: 'copter', name: '🚁 Bubu Copter', desc: 'Flappy-style flying. Tap to keep Bubu’s little helicopter in the air and slip through the candy poles.', href: '/copter/', bestKey: 'bw-arcade-copter' },
      { id: 'diner', name: '🍜 Dinner Dudu', desc: 'Jadi Dudu si pelayan warung tenda: dudukkan tamu, catat pesanan, antar masakan Bubu, dan tagih sebelum mereka marah.', href: '/diner/', bestKey: 'bw-arcade-diner' },
      { id: 'barista', name: '☕ Barista', desc: 'Racik kopi sesuai pesanan, dari kopi sachet warkop sampai es kopi susu gula aren. Satu pelanggan satu pesanan, plus fakta kopi Indonesia.', href: '/barista/', bestKey: 'bw-arcade-barista' },
      { id: 'bubu', name: '🐼 Bubu Adventure', desc: 'A 3-level platformer. Throw stones, kick, and jump on the Dudu monsters, then face the boss.', href: '/bubu/' }
    ].forEach(function (g) {
      var best = g.bestKey ? getBest(g.id) : g.href ? (function () { try { var b = JSON.parse(localStorage.getItem('bubu-best') || 'null'); return b && b.score ? b.score : 0; } catch (e) { return 0; } })() : getBest(g.id);
      var c = el('button', 'arc-card', '<b>' + g.name + '</b><small>' + g.desc + '</small><em>' + (g.href ? 'Opens its own page · best ' + best : 'Best: ' + best) + '</em>');
      c.type = 'button';
      c.addEventListener('click', function () { if (g.href) location.href = g.href; else startGame(g); });
      menu.appendChild(c);
    });
    box.appendChild(menu);
    var first = menu.querySelector('button'); if (first) first.focus();
  }

  function startGame(g) {
    stopGame();
    box.innerHTML = '';
    box.appendChild(header(g.name, true));
    var stage = el('div', 'arc-stage');
    var canvas = el('canvas', 'arc-canvas');
    canvas.width = W; canvas.height = H;
    stage.appendChild(canvas);
    box.appendChild(stage);
    var bar = el('div', 'arc-bar');
    var info = el('span');
    var again = el('button', 'arc-btn', 'Restart'); again.type = 'button';
    bar.appendChild(info); bar.appendChild(again);
    box.appendChild(bar);
    var help = el('p', 'arc-help');
    box.appendChild(help);
    current = g.start(canvas, info, help, g.id);
    again.addEventListener('click', function () { current.restart(); canvas.focus(); });
    canvas.tabIndex = 0;
    canvas.focus();
  }

  function stopGame() { if (current) { current.stop(); current = null; } }

  window.SaltArcade = { open: open, close: close };
})();
