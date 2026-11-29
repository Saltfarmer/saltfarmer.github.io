/* Bubu Copter: a Flappy-Bird-style game. Tap / click / Space to give the rotor a push,
   fly through the gaps between candy poles, don't touch the ground or the poles.
   No dependencies; best score stays in this browser (localStorage "bw-arcade-copter"). */
(function () {
  'use strict';

  var cv = document.getElementById('game'), ctx = cv.getContext('2d');
  var VW = 640, VH = 360, RES = 2;
  ctx.setTransform(RES, 0, 0, RES, 0, 0);
  var TOUCH = window.matchMedia && matchMedia('(pointer: coarse)').matches;

  /* ---------- tuning ---------- */
  var GRAV = 1250, LIFT = -360, MAX_FALL = 520;
  var GROUND = VH - 34;
  var POLE_W = 58, SPACING = 230;
  function gapSize() { return Math.max(112, 150 - score * 1.4); }      // gap shrinks slowly
  function speed() { return Math.min(230, 165 + score * 2.2); }        // and the world speeds up

  /* ---------- sprite ---------- */
  var sprite = new Image(), FRAMES = 9, FW = 139, FH = 128, ready = false;
  sprite.onload = function () { ready = true; };
  sprite.src = 'copter.webp';
  var SH = 58, SW = SH * FW / FH;                                       // drawn size of the copter

  /* ---------- sound (tiny synth) ---------- */
  var ac = null, muted = false;
  try { muted = localStorage.getItem('copter-mute') === '1'; } catch (e) {}
  var soundBtn = document.getElementById('btn-sound');
  function paintSound() { soundBtn.innerHTML = muted ? '&#x1F507;' : '&#x1F50A;'; soundBtn.setAttribute('aria-label', muted ? 'Sound off' : 'Sound on'); }
  paintSound();
  function audio() { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (ac && ac.state === 'suspended') ac.resume(); }
  function tone(f, d, type, vol, slide, delay) {
    if (!ac || muted) return;
    var t = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
    g.gain.setValueAtTime(vol || 0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + d + 0.02);
  }
  function whoosh() {                                                    // rotor puff = short filtered noise
    if (!ac || muted) return;
    var n = ac.sampleRate * 0.12, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.8; g.gain.value = 0.22;
    s.buffer = b; s.connect(f); f.connect(g); g.connect(ac.destination); s.start();
  }
  var sfx = {
    lift: whoosh,
    point: function () { tone(988, 0.07, 'square', 0.04); tone(1319, 0.12, 'square', 0.04, 0, 0.07); },
    medal: function () { [784, 988, 1175, 1568].forEach(function (f, i) { tone(f, 0.12, 'triangle', 0.05, 0, i * 0.08); }); },
    hit: function () { tone(160, 0.25, 'sawtooth', 0.07, 50); },
    fall: function () { tone(500, 0.5, 'triangle', 0.05, 90, 0.1); },
    start: function () { tone(523, 0.08, 'triangle', 0.05); tone(784, 0.12, 'triangle', 0.05, 0, 0.08); }
  };
  soundBtn.addEventListener('click', function () { muted = !muted; try { localStorage.setItem('copter-mute', muted ? '1' : '0'); } catch (e) {} paintSound(); soundBtn.blur(); });

  /* ---------- state ---------- */
  var state = 'title', paused = false, t = 0, anim = 0;
  var bubu, poles, score, best = 0, flash = 0, shake = 0, deadT = 0, newBest = false, puffs = [];
  try { best = +localStorage.getItem('bw-arcade-copter') || 0; } catch (e) {}
  var clouds = [], hills = [], groundX = 0;
  for (var i = 0; i < 6; i++) clouds.push({ x: Math.random() * VW, y: 20 + Math.random() * 120, s: 0.6 + Math.random() * 0.7 });

  function reset() {
    bubu = { x: 150, y: VH * 0.42, vy: 0, rot: 0 };
    poles = []; score = 0; deadT = 0; newBest = false; puffs = [];
    var x = VW + 60;
    for (var k = 0; k < 4; k++) { poles.push(newPole(x)); x += SPACING; }
  }
  function newPole(x) {
    var g = gapSize(), top = 40 + Math.random() * (GROUND - 40 - g - 30);
    return { x: x, top: top, gap: g, passed: false, hue: Math.floor(Math.random() * 3) };
  }
  reset();

  function lift() {
    audio();
    if (paused) return;
    if (state === 'title') { state = 'play'; sfx.start(); }
    if (state === 'over') { if (deadT > 0.6) { reset(); state = 'play'; sfx.start(); } else return; }
    if (state !== 'play') return;
    bubu.vy = LIFT; sfx.lift();
    for (var k = 0; k < 4; k++) puffs.push({ x: bubu.x - 22, y: bubu.y + 18, vx: -60 - Math.random() * 60, vy: 20 + Math.random() * 40, t: 0.45 });
  }

  /* ---------- input ---------- */
  cv.addEventListener('pointerdown', function (e) { e.preventDefault(); cv.focus(); lift(); });
  window.addEventListener('keydown', function (e) {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Enter') { e.preventDefault(); if (!e.repeat) lift(); }
    else if (e.code === 'KeyP' && state === 'play') { paused = !paused; }
    else if (e.code === 'KeyM') soundBtn.click();
    else if (e.code === 'KeyF' && !e.repeat) toggleFull();
  });
  window.addEventListener('blur', function () { if (state === 'play') paused = true; });

  /* ---------- update ---------- */
  function hits() {
    // forgiving hitbox: an ellipse around the cabin, not the rotor or skids
    var cx = bubu.x + 4, cy = bubu.y + 3, rx = SW * 0.30, ry = SH * 0.30;
    if (cy + ry >= GROUND) return 'ground';
    for (var k = 0; k < poles.length; k++) {
      var p = poles[k];
      if (cx + rx < p.x || cx - rx > p.x + POLE_W) continue;
      var nx = Math.max(p.x, Math.min(cx, p.x + POLE_W));
      // test against the top pole rectangle and the bottom pole rectangle
      var ny1 = Math.min(cy, p.top), ny2 = Math.max(cy, p.top + p.gap);
      var d1 = Math.pow((nx - cx) / rx, 2) + Math.pow((ny1 - cy) / ry, 2);
      var d2 = Math.pow((nx - cx) / rx, 2) + Math.pow((ny2 - cy) / ry, 2);
      if ((cy - ry < p.top && d1 <= 1) || (cy + ry > p.top + p.gap && d2 <= 1)) return 'pole';
    }
    return null;
  }

  function update(dt) {
    t += dt; anim += dt * (state === 'over' ? 4 : 14);
    flash = Math.max(0, flash - dt * 3); shake = Math.max(0, shake - dt * 40);
    clouds.forEach(function (c) { c.x -= (state === 'play' ? speed() : 40) * 0.15 * c.s * dt; if (c.x < -80) { c.x = VW + 60; c.y = 20 + Math.random() * 120; } });
    puffs.forEach(function (p) { p.x += p.vx * dt; p.y += p.vy * dt; p.t -= dt; });
    puffs = puffs.filter(function (p) { return p.t > 0; });

    if (state === 'title') { bubu.y = VH * 0.42 + Math.sin(t * 3) * 8; bubu.rot = Math.sin(t * 3) * 0.05; groundX -= 60 * dt; return; }
    if (paused) return;

    if (state === 'over') {
      deadT += dt;
      if (bubu.y + SH * 0.3 < GROUND) { bubu.vy = Math.min(MAX_FALL * 1.4, bubu.vy + GRAV * 1.2 * dt); bubu.y += bubu.vy * dt; bubu.rot = Math.min(1.4, bubu.rot + dt * 4); }
      else bubu.y = GROUND - SH * 0.3;
      return;
    }

    var sp = speed();
    groundX -= sp * dt;
    bubu.vy = Math.min(MAX_FALL, bubu.vy + GRAV * dt);
    bubu.y += bubu.vy * dt;
    if (bubu.y < SH * 0.3) { bubu.y = SH * 0.3; if (bubu.vy < 0) bubu.vy = 0; }   // soft ceiling, like the top of the screen in Flappy Bird
    bubu.rot = Math.max(-0.35, Math.min(0.6, bubu.vy / 900));

    poles.forEach(function (p) {
      p.x -= sp * dt;
      if (!p.passed && p.x + POLE_W < bubu.x) {
        p.passed = true; score++;
        if (score === 10 || score === 25 || score === 50) { sfx.medal(); flash = 0.6; } else sfx.point();
      }
    });
    if (poles[0].x + POLE_W < -10) { poles.shift(); poles.push(newPole(poles[poles.length - 1].x + SPACING)); }

    var h = hits();
    if (h) {
      state = 'over'; shake = 10; flash = 0.35; sfx.hit(); if (h !== 'ground') sfx.fall();
      if (score > best) { best = score; newBest = true; try { localStorage.setItem('bw-arcade-copter', String(best)); } catch (e) {} }
    }
  }

  /* ---------- drawing ---------- */
  var INK = '#5A3A2E';
  var POLE_COL = [['#ffd1dc', '#ff9fb8'], ['#cdeefa', '#8fd3f0'], ['#fff1c2', '#ffd36b']];
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function txt(s, x, y, size, col, stroke, align) {
    ctx.font = '700 ' + size + 'px Inter, system-ui, sans-serif'; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    if (stroke !== false) { ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, size / 6); ctx.strokeStyle = INK; ctx.strokeText(s, x, y); }
    ctx.fillStyle = col || '#fff'; ctx.fillText(s, x, y);
  }
  function cloud(x, y, s) {
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.beginPath();                                                   // one path, one fill: no overlapping seams
    ctx.moveTo(x + 18 * s, y); ctx.arc(x, y, 18 * s, 0, 7);
    ctx.moveTo(x + 42 * s, y - 10 * s); ctx.arc(x + 20 * s, y - 10 * s, 22 * s, 0, 7);
    ctx.moveTo(x + 62 * s, y); ctx.arc(x + 44 * s, y, 18 * s, 0, 7);
    ctx.rect(x, y, 44 * s, 18 * s);
    ctx.fill('nonzero');
  }
  function pole(x, y, h, cap, col) {
    // candy-striped pole with a rounded cap on the gap side
    ctx.save(); rr(x, y, POLE_W, h, 10); ctx.clip();
    ctx.fillStyle = col[0]; ctx.fillRect(x, y, POLE_W, h);
    ctx.fillStyle = col[1];
    var off = (y % 28 + 28) % 28;
    for (var s = y - 40 - off; s < y + h + 40; s += 28) { ctx.beginPath(); ctx.moveTo(x, s); ctx.lineTo(x + POLE_W, s - 18); ctx.lineTo(x + POLE_W, s - 6); ctx.lineTo(x, s + 12); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x + 8, y, 7, h);
    ctx.restore();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; rr(x, y, POLE_W, h, 10); ctx.stroke();
    var cy = cap === 'down' ? y + h - 16 : y;                          // cap at the open end
    ctx.fillStyle = col[1]; rr(x - 6, cy, POLE_W + 12, 16, 8); ctx.fill(); ctx.stroke();
  }

  function draw() {
    ctx.save();
    if (shake) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    // sky
    var g = ctx.createLinearGradient(0, 0, 0, VH);
    g.addColorStop(0, '#bfe6fb'); g.addColorStop(0.55, '#f8e1ee'); g.addColorStop(1, '#ffe9d6');
    ctx.fillStyle = g; ctx.fillRect(-20, -20, VW + 40, VH + 40);
    ctx.fillStyle = '#fff3a8'; ctx.beginPath(); ctx.arc(VW - 80, 62, 30, 0, 7); ctx.fill();
    clouds.forEach(function (c) { cloud(c.x, c.y, c.s); });
    // far hills (parallax)
    var hx = (groundX * 0.3) % 220;
    ctx.fillStyle = '#d9c8ee';
    for (var k = -1; k < 5; k++) { ctx.beginPath(); ctx.ellipse(hx + k * 220 + 110, GROUND + 10, 140, 80, 0, Math.PI, 0); ctx.fill(); }
    // poles
    poles.forEach(function (p) {
      var col = POLE_COL[p.hue];
      pole(p.x, -20, p.top + 20, 'down', col);
      pole(p.x, p.top + p.gap, GROUND - (p.top + p.gap) + 10, 'up', col);
    });
    // ground
    ctx.fillStyle = '#9edc8c'; ctx.fillRect(-20, GROUND, VW + 40, 10);
    ctx.fillStyle = '#e8c39e'; ctx.fillRect(-20, GROUND + 10, VW + 40, VH - GROUND);
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-20, GROUND); ctx.lineTo(VW + 20, GROUND); ctx.stroke();
    ctx.fillStyle = '#d6a985';
    var gx = groundX % 32;
    for (var q = gx - 32; q < VW + 32; q += 32) ctx.fillRect(q, GROUND + 18, 16, 5);
    // rotor puffs
    puffs.forEach(function (p) { ctx.fillStyle = 'rgba(255,255,255,' + (p.t * 1.6) + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, 4 + (0.45 - p.t) * 14, 0, 7); ctx.fill(); });
    // Bubu
    ctx.save(); ctx.translate(bubu.x, bubu.y); ctx.rotate(bubu.rot);
    if (ready) {
      var f = Math.floor(anim) % FRAMES;
      ctx.drawImage(sprite, f * FW, 0, FW, FH, -SW / 2, -SH / 2, SW, SH);
    } else { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 20, 0, 7); ctx.fill(); }
    ctx.restore();
    ctx.restore();

    if (flash) { ctx.fillStyle = 'rgba(255,255,255,' + flash + ')'; ctx.fillRect(0, 0, VW, VH); }

    // HUD / screens
    if (state === 'play' || state === 'over') txt(String(score), VW / 2, 42, 40, '#fff');
    if (state === 'title') {
      txt('Bubu Copter', VW / 2, 92, 44, '#fff');
      txt(TOUCH ? 'Tap to lift' : 'Space / click to lift', VW / 2, 146, 18, '#ffd36b');
      txt('Fly through the gaps between the candy poles', VW / 2, 176, 13, '#fff');
      if (best) txt('Best: ' + best, VW / 2, 206, 14, '#fff');
    }
    if (paused && state === 'play') { ctx.fillStyle = 'rgba(4,42,97,.35)'; ctx.fillRect(0, 0, VW, VH); txt('Paused', VW / 2, VH / 2 - 10, 34, '#fff'); txt('P to continue', VW / 2, VH / 2 + 26, 14, '#fff'); }
    if (state === 'over' && deadT > 0.35) {
      var a = Math.min(1, (deadT - 0.35) * 4);
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(255,255,255,.92)'; rr(VW / 2 - 150, 86, 300, 176, 18); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
      txt('Oops!', VW / 2, 116, 28, '#ff8fab');
      var medal = score >= 50 ? ['Gold', '#f6c445'] : score >= 25 ? ['Silver', '#c9d2dc'] : score >= 10 ? ['Bronze', '#d79a62'] : null;
      if (medal) { ctx.fillStyle = medal[1]; ctx.beginPath(); ctx.arc(VW / 2 - 90, 178, 26, 0, 7); ctx.fill(); ctx.stroke(); txt(medal[0], VW / 2 - 90, 178, 11, '#fff'); }
      var sx = medal ? VW / 2 + 30 : VW / 2;
      txt('Score  ' + score, sx, 164, 20, '#0857C3', false);
      txt((newBest ? 'New best!  ' : 'Best  ') + best, sx, 192, 16, newBest ? '#C37408' : '#307FE2', false);
      if (deadT > 0.6) txt(TOUCH ? 'Tap to fly again' : 'Space / click to fly again', VW / 2, 236, 14, INK, false);
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- full screen (real, or maximised fallback e.g. iPhone) ---------- */
  var fullBtn = document.getElementById('btn-full'), root = document.documentElement;
  function realFull() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function syncFull() {
    var on = realFull() || root.classList.contains('is-max');
    root.classList.toggle('is-full', on);
    fullBtn.setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen');
    fullBtn.querySelector('.ico').textContent = on ? '✕' : '⛶';
    fullBtn.querySelector('.lbl').textContent = on ? 'Exit' : 'Full screen';
  }
  function toggleFull() {
    if (realFull()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
    if (root.classList.contains('is-max')) { root.classList.remove('is-max'); syncFull(); return; }
    var req = root.requestFullscreen || root.webkitRequestFullscreen;
    var maximise = function () { root.classList.add('is-max'); syncFull(); window.scrollTo(0, 1); };
    if (!req) return maximise();
    Promise.resolve(req.call(root)).then(function () {
      if (TOUCH && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(function () {});
    }).catch(maximise);
  }
  document.addEventListener('fullscreenchange', syncFull);
  document.addEventListener('webkitfullscreenchange', syncFull);
  fullBtn.addEventListener('click', function () { fullBtn.blur(); toggleFull(); });

  /* ---------- loop ---------- */
  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.033, (now - last) / 1000); last = now;
    update(dt); draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
