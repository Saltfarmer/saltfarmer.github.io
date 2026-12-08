/* Saltfarmer gate: living night sky, typing roles, tilt cards, latest blog post,
   arcade shelf, wandering Dudu, command bar (press /) and background music.
   No libraries. Respects prefers-reduced-motion. */
(function () {
  'use strict';
  var doc = document, win = window;
  var RM = win.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var TOUCH = win.matchMedia && matchMedia('(pointer: coarse)').matches;
  function $(id) { return doc.getElementById(id); }

  /* ================= time of day in Jakarta ================= */
  function jakarta() {
    var f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false });
    var p = f.format(new Date()).split(':'), h = +p[0] % 24;
    var phase = h >= 5 && h < 7 ? 'dawn' : h >= 7 && h < 16 ? 'day' : h >= 16 && h < 19 ? 'dusk' : 'night';
    return { text: p[0] + ':' + p[1], h: h, phase: phase };
  }
  var ICON = { dawn: '🌅', day: '☀️', dusk: '🌇', night: '🌙' };
  var clock = $('clock');
  var WX = { kind: 'clear', cover: 0, rain: 0, wind: 8, temp: null, live: false };
  var WX_ICON = { partly: '\u26C5', cloudy: '\u2601\uFE0F', fog: '\uD83C\uDF2B\uFE0F', drizzle: '\uD83C\uDF26\uFE0F', rain: '\uD83C\uDF27\uFE0F', heavy: '\uD83C\uDF27\uFE0F', storm: '\u26C8\uFE0F', snow: '\u2744\uFE0F' };
  function tickClock() {
    var j = jakarta(), icon = WX_ICON[WX.kind] || ICON[j.phase];
    clock.textContent = icon + ' ' + j.text + (WX.temp != null ? ' \u00B7 ' + Math.round(WX.temp) + '\u00B0C' : '') + ' in Jakarta';
    clock.title = 'Jakarta time' + (WX.live ? ' \u00B7 live weather: ' + WX.kind + ' (Open-Meteo)' : WX.kind !== 'clear' ? ' \u00B7 weather preview: ' + WX.kind : '');
    return j;
  }
  var now = tickClock();
  setInterval(function () { now = tickClock(); }, 20000);

  /* ================= sky ================= */
  var cv = $('sky'), ctx = cv.getContext('2d'), W = 0, H = 0, DPR = 1;
  var stars = [], shooters = [], sparks = [], ripples = [];
  var ptr = { x: -9999, y: -9999, on: false }, par = { x: 0, y: 0 };
  var SKY = {
    night: ['#020b1f', '#042A61', '#0a3d8f', 1],
    dawn: ['#0b1f45', '#3b3a8f', '#E8A271', 0.6],
    day: ['#0857C3', '#307FE2', '#9fd8f0', 0.35],
    dusk: ['#042A61', '#5D30E2', '#C37408', 0.75]
  };
  function resize() {
    DPR = Math.min(2, win.devicePixelRatio || 1); W = win.innerWidth; H = win.innerHeight;
    cv.width = W * DPR; cv.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    var n = Math.min(320, Math.round(W * H / 5200)); stars = [];
    for (var i = 0; i < n; i++) stars.push({ x: Math.random() * W, y: Math.random() * H, z: 0.25 + Math.random() * 0.75, r: Math.random() * 1.3 + 0.3, p: Math.random() * 6.28 });
    if (RM) draw(0);
  }
  function draw(t) {
    var s = SKY[now.phase], g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, s[0]); g.addColorStop(0.62, s[1]); g.addColorStop(1, s[2]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // moon (or sun in the day)
    var small = W < 600, mx = (small ? W * 0.86 : W * 0.82) - par.x * 0.3, my = (small ? 96 : H * 0.2) - par.y * 0.3;
    ctx.globalAlpha = 1 - WX.cover / 100 * 0.85;           // clouds hide the moon/sun
    if (now.phase === 'day') { ctx.fillStyle = 'rgba(255,236,170,.15)'; ctx.beginPath(); ctx.arc(mx, my, small ? 44 : 70, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,236,170,.9)'; ctx.beginPath(); ctx.arc(mx, my, small ? 22 : 34, 0, 7); ctx.fill(); }
    else { var hr = small ? 40 : 64, hg = ctx.createRadialGradient(mx, my, 0, mx, my, hr); hg.addColorStop(0, 'rgba(255,246,201,.16)'); hg.addColorStop(1, 'rgba(255,246,201,0)'); ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(mx, my, hr, 0, 7); ctx.fill(); var mc = moon(small ? 18 : 26); ctx.drawImage(mc, mx - mc.width / 2, my - mc.height / 2); }
    ctx.globalAlpha = 1;
    // stars with parallax + twinkle
    var near = [];
    for (var i = 0; i < stars.length; i++) {
      var st = stars[i], x = st.x - par.x * st.z, y = st.y - par.y * st.z;
      var a = (0.55 + 0.45 * Math.sin(t / 900 * st.z + st.p)) * s[3] * (1 - WX.cover / 100 * 0.85);
      ctx.fillStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(x, y, st.r * st.z + 0.2, 0, 7); ctx.fill();
      if (ptr.on) { var d = Math.hypot(x - ptr.x, y - ptr.y); if (d < 160) near.push([x, y, d]); }
    }
    drawClouds(t); drawFog(t);
    // constellation: cursor to nearby stars, and nearby stars to each other
    if (near.length) {
      ctx.lineWidth = 1;
      near.sort(function (a, b) { return a[2] - b[2]; }); near = near.slice(0, 14);
      near.forEach(function (n, k) {
        ctx.strokeStyle = 'rgba(113,197,232,' + (0.55 * (1 - n[2] / 160)).toFixed(3) + ')';
        ctx.beginPath(); ctx.moveTo(ptr.x, ptr.y); ctx.lineTo(n[0], n[1]); ctx.stroke();
        for (var j = k + 1; j < near.length; j++) {
          var m = near[j], dd = Math.hypot(n[0] - m[0], n[1] - m[1]);
          if (dd < 90) { ctx.strokeStyle = 'rgba(214,239,251,' + (0.3 * (1 - dd / 90)).toFixed(3) + ')'; ctx.beginPath(); ctx.moveTo(n[0], n[1]); ctx.lineTo(m[0], m[1]); ctx.stroke(); }
        }
      });
      ctx.fillStyle = 'rgba(113,197,232,.9)'; ctx.beginPath(); ctx.arc(ptr.x, ptr.y, 2.4, 0, 7); ctx.fill();
    }
    // shooting stars
    shooters = shooters.filter(function (o) {
      o.life += 16; var k = o.life / o.max, x = o.x + o.vx * o.life, y = o.y + o.vy * o.life;
      var gr = ctx.createLinearGradient(x, y, x - o.vx * 180, y - o.vy * 180);
      gr.addColorStop(0, 'rgba(255,255,255,' + (1 - k) + ')'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = gr; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - o.vx * 180, y - o.vy * 180); ctx.stroke();
      return o.life < o.max;
    });
    // click sparks and ripples
    ripples = ripples.filter(function (r) { r.r += 3; r.a -= 0.025; ctx.strokeStyle = 'rgba(113,197,232,' + Math.max(0, r.a) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, 7); ctx.stroke(); return r.a > 0; });
    sparks = sparks.filter(function (p) { p.x += p.vx; p.y += p.vy; p.vy += 0.06; p.a -= 0.02; ctx.fillStyle = 'rgba(' + p.c + ',' + Math.max(0, p.a) + ')'; ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3); return p.a > 0; });
    drawPrecip(t); drawLightning(t);
  }
  /* ================= weather in Jakarta (live, Open-Meteo: free, no key) ================= */
  // WMO weather code -> what the sky shows
  function fromCode(c) {
    if (c === 0) return ['clear', 0];
    if (c === 1) return ['partly', 25]; if (c === 2) return ['partly', 50]; if (c === 3) return ['cloudy', 90];
    if (c === 45 || c === 48) return ['fog', 70];
    if (c >= 51 && c <= 57) return ['drizzle', 85];
    if (c === 61 || c === 80) return ['rain', 90]; if (c === 63 || c === 81) return ['rain', 95];
    if (c === 65 || c === 66 || c === 67 || c === 82) return ['heavy', 100];
    if (c >= 95) return ['storm', 100];
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return ['snow', 90];
    return ['cloudy', 80];
  }
  var RAIN = { drizzle: 0.25, rain: 0.6, heavy: 1, storm: 1 };
  function setWeather(kind, cover, wind, temp, live) {
    WX.kind = kind; WX.cover = cover; WX.rain = RAIN[kind] || 0; WX.wind = wind == null ? 8 : wind;
    WX.temp = temp == null ? null : temp; WX.live = !!live;
    clouds = []; drops = []; now = tickClock();
    if (RM) draw(0);
  }
  var WX_URL = 'https://api.open-meteo.com/v1/forecast?latitude=-6.2088&longitude=106.8456&current=temperature_2m,weather_code,cloud_cover,wind_speed_10m&timezone=Asia%2FJakarta';
  function applyLive(c) { var k = fromCode(c.weather_code); setWeather(k[0], Math.max(k[1], c.cloud_cover || 0) * (k[0] === 'clear' ? 0.3 : 1), c.wind_speed_10m, c.temperature_2m, true); }
  function loadWeather() {
    var cached = null;
    try { cached = JSON.parse(localStorage.getItem('gate-weather') || 'null'); } catch (e) {}
    if (cached && Date.now() - cached.t < 15 * 60 * 1000) { applyLive(cached.c); return; }
    fetch(WX_URL).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) {
      if (!d || !d.current) return;
      try { localStorage.setItem('gate-weather', JSON.stringify({ t: Date.now(), c: d.current })); } catch (e) {}
      if (!forced) applyLive(d.current);
    }).catch(function () {});              // offline or blocked: keep the plain sky
  }
  var forced = (location.search.match(/[?&]weather=([a-z]+)/) || [])[1];
  var PRESET = { clear: 0, partly: 40, cloudy: 90, fog: 70, drizzle: 85, rain: 95, heavy: 100, storm: 100, snow: 90 };
  function preview(kind) { forced = kind; setWeather(kind, PRESET[kind], kind === 'storm' ? 30 : 12, null, false); }
  function goLive() { forced = null; try { localStorage.removeItem('gate-weather'); } catch (e) {} setWeather('clear', 0, 8, null, false); loadWeather(); }

  var clouds = [], drops = [], flash = 0, nextBolt = 0, bolt = null, lastT = 0, cloudImg = {};
  function cloudSprite(dark) {
    var key = dark ? 'd' : 'l'; if (cloudImg[key]) return cloudImg[key];
    var c = doc.createElement('canvas'); c.width = 360; c.height = 150; var g = c.getContext('2d');
    [[90, 95, 55], [150, 70, 70], [220, 85, 60], [270, 100, 45], [180, 105, 60]].forEach(function (b) {
      var rg = g.createRadialGradient(b[0], b[1], 0, b[0], b[1], b[2]);
      rg.addColorStop(0, dark ? 'rgba(70,82,108,.9)' : 'rgba(255,255,255,.85)'); rg.addColorStop(1, dark ? 'rgba(70,82,108,0)' : 'rgba(255,255,255,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(b[0], b[1], b[2], 0, 7); g.fill();
    });
    return (cloudImg[key] = c);
  }
  function drawClouds(t) {
    if (WX.cover < 5) return;
    var want = Math.round(WX.cover / 9) + (WX.rain ? 3 : 0);
    while (clouds.length < want) clouds.push({ x: Math.random() * (W + 400) - 200, y: Math.random() * H * 0.5 - 40, s: 0.8 + Math.random() * 1.4, v: 4 + Math.random() * 10 });
    var dark = WX.rain > 0 || WX.cover > 85 || now.phase === 'night' || now.phase === 'dusk';
    var img = cloudSprite(dark), alpha = (now.phase === 'day' ? 0.8 : 0.62) * (0.5 + WX.cover / 150), dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 0;
    clouds.forEach(function (c) {
      c.x += (c.v + WX.wind * 0.6) * dt; if (c.x > W + 200) { c.x = -360 * c.s; c.y = Math.random() * H * 0.5 - 40; }
      ctx.globalAlpha = alpha; ctx.drawImage(img, c.x - par.x * 0.15, c.y, 360 * c.s, 150 * c.s);
    });
    ctx.globalAlpha = 1;
    if (WX.cover > 80) { ctx.fillStyle = 'rgba(40,50,70,' + ((WX.cover - 80) / 100).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }   // overcast gloom
  }
  function drawFog(t) {
    if (WX.kind !== 'fog') return;
    for (var i = 0; i < 3; i++) {
      var y = H * (0.45 + i * 0.18), x = ((t / 60 * (i + 1)) % (W + 600)) - 300;
      var g = ctx.createRadialGradient(x, y, 0, x, y, W * 0.6);
      g.addColorStop(0, 'rgba(214,239,251,.22)'); g.addColorStop(1, 'rgba(214,239,251,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
  }
  function drawPrecip(t) {
    var dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 0.016; lastT = t;
    if (!WX.rain && WX.kind !== 'snow') return;
    var snow = WX.kind === 'snow', want = Math.round((snow ? 160 : WX.rain * 380) * Math.min(1.4, W / 1300));
    var slant = Math.min(0.45, WX.wind / 70);
    while (drops.length < want) drops.push({ x: Math.random() * (W + 200) - 100, y: Math.random() * H, l: 8 + Math.random() * (WX.kind === 'drizzle' ? 6 : 16), v: snow ? 40 + Math.random() * 50 : (WX.kind === 'drizzle' ? 380 : 700) + Math.random() * 400, p: Math.random() * 6.28 });
    if (drops.length > want) drops.length = want;
    ctx.strokeStyle = 'rgba(200,222,255,' + (WX.kind === 'drizzle' ? 0.35 : 0.5) + ')'; ctx.lineWidth = WX.kind === 'heavy' || WX.kind === 'storm' ? 1.4 : 1;
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.beginPath();
    drops.forEach(function (d) {
      d.y += d.v * dt; d.x += (snow ? Math.sin(t / 700 + d.p) * 18 : d.v * slant) * dt;
      if (d.y > H + 20) { d.y = -20; d.x = Math.random() * (W + 200) - 100; }
      if (snow) { ctx.moveTo(d.x + 2, d.y); ctx.arc(d.x, d.y, 1.6 + (d.p % 1.2), 0, 7); }
      else { ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - d.l * slant, d.y - d.l); }
    });
    if (snow) ctx.fill(); else ctx.stroke();
  }
  function drawLightning(t) {
    if (WX.kind !== 'storm') return;
    if (!nextBolt) nextBolt = t + 3000;
    if (t > nextBolt) {
      flash = 1; nextBolt = t + 5000 + Math.random() * 9000;
      var x = W * (0.15 + Math.random() * 0.7), y = 0; bolt = [[x, y]];
      while (y < H * 0.6) { x += (Math.random() - 0.5) * 70; y += 30 + Math.random() * 40; bolt.push([x, y]); }
    }
    if (flash > 0) {
      ctx.fillStyle = 'rgba(230,240,255,' + (flash * 0.35).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H);
      if (bolt && flash > 0.4) { ctx.strokeStyle = 'rgba(255,255,255,' + flash + ')'; ctx.lineWidth = 2.5; ctx.beginPath(); bolt.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.stroke(); }
      flash -= 0.04;
    }
  }

  // crescent moon drawn once on its own canvas, so the cut-out is truly transparent
  var moonCache = {};
  function moon(r) {
    if (moonCache[r]) return moonCache[r];
    var c = doc.createElement('canvas'); c.width = c.height = r * 2 + 4; var g = c.getContext('2d');
    g.fillStyle = 'rgba(255,246,201,.95)'; g.beginPath(); g.arc(r + 2, r + 2, r, 0, 7); g.fill();
    g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(r + 2 + r * 0.42, r + 2 - r * 0.27, r * 0.88, 0, 7); g.fill();
    return (moonCache[r] = c);
  }
  function shoot(x, y) {
    var ang = 0.35 + Math.random() * 0.4, sp = 0.6 + Math.random() * 0.5;
    shooters.push({ x: x == null ? Math.random() * W * 0.7 : x, y: y == null ? Math.random() * H * 0.35 : y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: 0, max: 900 });
  }
  function burst(x, y) {
    ripples.push({ x: x, y: y, r: 4, a: 0.8 });
    for (var i = 0; i < 18; i++) { var a = i / 18 * 6.28, v = 1.5 + Math.random() * 2.2; sparks.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, a: 1, c: i % 3 ? '214,239,251' : '255,211,107' }); }
  }
  win.addEventListener('resize', resize);
  win.addEventListener('pointermove', function (e) { ptr.x = e.clientX; ptr.y = e.clientY; ptr.on = true; });
  doc.addEventListener('pointerleave', function () { ptr.on = false; });
  win.addEventListener('blur', function () { ptr.on = false; });
  // a click on empty sky makes a little starburst (and sometimes a shooting star)
  doc.addEventListener('pointerdown', function (e) {
    if (e.target.closest('a, button, input, .walker, .sticker, .cmd-box')) return;
    burst(e.clientX, e.clientY); if (Math.random() < 0.4) shoot(e.clientX, e.clientY);
    if (TOUCH) { ptr.x = e.clientX; ptr.y = e.clientY; ptr.on = true; clearTimeout(burst.t); burst.t = setTimeout(function () { ptr.on = false; }, 1500); }
  });
  resize();
  if (forced && PRESET[forced] != null) preview(forced); else loadWeather();
  setInterval(function () { if (!forced) loadWeather(); }, 15 * 60 * 1000);
  if (!RM) {
    var nextShot = 2500;
    (function loop(t) {
      var tx = ptr.on ? (ptr.x - W / 2) / W * 30 : 0, ty = ptr.on ? (ptr.y - H / 2) / H * 20 : 0;
      par.x += (tx - par.x) * 0.05; par.y += (ty - par.y) * 0.05;
      if (t > nextShot) { if (WX.cover < 60 && !WX.rain) shoot(); nextShot = t + 4000 + Math.random() * 6000; }
      draw(t); requestAnimationFrame(loop);
    })(0);
  }

  /* ================= typing roles ================= */
  var ROLES = ['a data analyst', 'a writer', 'a Dota player', 'a tiny-game maker', 'an auditor', 'a programmer'];
  var typed = $('typed');
  if (!RM) (function () {
    var i = 0, j = ROLES[0].length, del = true;
    setTimeout(function step() {
      var word = ROLES[i];
      if (del) { j--; if (j <= 0) { del = false; i = (i + 1) % ROLES.length; } }
      else { j++; if (j >= ROLES[i].length) { del = true; typed.textContent = ROLES[i]; return setTimeout(step, 1800); } }
      typed.textContent = ROLES[i].slice(0, Math.max(0, j)) || '​';
      setTimeout(step, del ? 35 : 75);
    }, 2200);
  })();

  /* ================= tilt cards ================= */
  if (!RM && !TOUCH) doc.querySelectorAll('[data-tilt]').forEach(function (c) {
    c.addEventListener('pointermove', function (e) {
      var r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.classList.add('tilting');
      c.style.setProperty('--ry', ((x - 0.5) * 18).toFixed(2) + 'deg'); c.style.setProperty('--rx', ((0.5 - y) * 18).toFixed(2) + 'deg');
      c.style.setProperty('--gx', (x * 100).toFixed(1) + '%'); c.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
    });
    c.addEventListener('pointerleave', function () { c.classList.remove('tilting'); c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); });
  });

  /* ================= latest blog posts (same-site RSS) ================= */
  var latest = $('latest'), ltitle = $('latest-title'), posts = [];
  fetch('/blog/feed.xml').then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (xml) {
    var d = new DOMParser().parseFromString(xml, 'application/xml');
    posts = Array.prototype.slice.call(d.getElementsByTagName('entry'), 0, 3).map(function (e) {
      var l = e.getElementsByTagName('link')[0];
      return { title: (e.getElementsByTagName('title')[0] || {}).textContent || '', href: l ? l.getAttribute('href') : '/blog/' };
    }).filter(function (p) { return p.title; });
    if (!posts.length) return;
    var k = 0;
    function show() { ltitle.textContent = posts[k].title; latest.href = posts[k].href; }
    show(); latest.hidden = false;
    if (posts.length > 1 && !RM) setInterval(function () {
      ltitle.classList.add('out');
      setTimeout(function () { k = (k + 1) % posts.length; show(); ltitle.classList.remove('out'); }, 350);
    }, 5000);
  }).catch(function () {});

  /* ================= arcade shelf ================= */
  function strip(src, w, h, n, ms, scale) {
    return '<div class="spr" style="--w:' + Math.round(w * scale) + 'px;--h:' + Math.round(h * scale) + 'px;--n:' + n + ';--t:' + (n * ms / 1000) + 's;background-image:url(' + src + ')"></div>';
  }
  var GAMES = [
    { id: 'diner', name: 'Dinner Dudu', desc: 'Run Bubu’s warung tenda: seat, serve and bill before guests lose patience.', href: '/diner/', best: 'bw-arcade-diner', unit: 'coins', accent: '#C37408',
      art: strip('diner/sprites/bubu-cook.webp', 173, 170, 14, 110, 0.72) },
    { id: 'barista', name: 'Barista', desc: 'Brew Indonesian coffee to order, from warkop sachets to es kopi susu.', href: '/barista/', best: 'bw-arcade-barista', unit: 'pts', accent: '#E8A271',
      art: '<img class="float" src="barista/img/sprites/hot_cappuccino_reg.png" alt="" style="height:100px;width:auto">' },
    { id: 'copter', name: 'Bubu Copter', desc: 'Tap to keep Bubu’s little helicopter up and slip through the poles.', href: '/copter/', best: 'bw-arcade-copter', unit: 'pts', accent: '#71C5E8',
      art: '<div class="float">' + strip('copter/copter.webp', 139, 128, 9, 65, 0.8) + '</div>' },
    { id: 'lasthit', name: 'Last Hit Trainer', desc: 'A Dota-style mid lane: last hit, deny, pull aggro, out-farm the enemy.', href: '/lasthit/', best: 'bw-arcade-lasthit', unit: 'CS', accent: '#8fd3a8',
      art: '<div class="creep"><div class="hp"></div><div class="gold">+45</div><div class="body"></div></div>' },
    { id: 'bubu', name: 'Bubu Adventure', desc: 'A 3-level platformer: throw, kick, jump on Dudu monsters, beat the boss.', href: '/bubu/', best: '', accent: '#C30857',
      art: strip('bubu/sprites/walk.webp', 86, 118, 16, 45, 0.95) }
  ];
  function best(key) { try { return +localStorage.getItem(key) || 0; } catch (e) { return 0; } }
  $('shelf').innerHTML = GAMES.map(function (g) {
    var b = g.best ? best(g.best) : 0;
    return '<a class="game" href="' + g.href + '" style="--accent:' + g.accent + '">' +
      '<div class="game-art">' + g.art + '</div>' +
      '<div class="game-body"><b>' + g.name + '</b><small>' + g.desc + '</small>' +
      '<div class="game-foot"><span class="game-best">' + (b ? '🏆 ' + b + ' ' + g.unit : '') + '</span><span class="game-play">Play ▶</span></div></div></a>';
  }).join('');
  $('arcade-menu').addEventListener('click', function () { if (win.openSaltArcade) win.openSaltArcade(); });

  /* ================= Dudu wanders ================= */
  var SP = {
    r: { src: 'diner/sprites/dudu-side-r.webp', w: 106, h: 150, n: 6, ms: 110 },
    l: { src: 'diner/sprites/dudu-side-l.webp', w: 110, h: 150, n: 6, ms: 110 },
    idle: { src: 'diner/sprites/dudu-walk-front.webp', w: 113, h: 150, n: 8, ms: 110 },
    dance: { src: 'diner/sprites/dudu-dance.webp', w: 155, h: 150, n: 10, ms: 70 },
    clap: { src: 'diner/sprites/dudu-clap.webp', w: 127, h: 150, n: 12, ms: 90 },
    pick: { src: 'img/dudu-pick.webp', w: 176, h: 150, n: 16, ms: 160 },      // held by chopsticks (they enter from the left edge)
    sad: { src: 'diner/sprites/dudu-sad.webp', w: 124, h: 150, n: 12, ms: 90 },
    happy: { src: 'diner/sprites/dudu-happy.webp', w: 144, h: 150, n: 7, ms: 90 }
  };
  var walker = $('walker'), dudu = $('dudu'), bubble = $('bubble');
  var DH = TOUCH || win.innerWidth < 600 ? 62 : 84;
  var dd = { x: 40, target: 300, mode: 'idle', until: 0, pose: '' };
  function pose(k, still) {
    var s = SP[k], sc = DH / s.h;
    if (dd.pose !== k + still) {
      dd.pose = k + still;
      dudu.style.cssText = '--w:' + Math.round(s.w * sc) + 'px;--h:' + DH + 'px;--n:' + s.n + ';--t:' + (s.n * s.ms / 1000) + 's;background-image:url(' + s.src + ')';
      dudu.classList.toggle('still', !!still);
    }
  }
  var TIPS = ['Halo! 👋', 'Press / for commands', 'Try Dinner Dudu 🍜', 'Bubu is cooking…', 'New post on the blog!', 'Click the sky ✨', 'Psst: ↑↑↓↓←→←→', 'Mau kopi? ☕'];
  function say(text, ms) {
    bubble.textContent = text; bubble.classList.add('on');
    clearTimeout(say.t); say.t = setTimeout(function () { bubble.classList.remove('on'); }, ms || 2200);
  }
  function poke() {
    dd.mode = Math.random() < 0.5 ? 'dance' : 'clap'; dd.until = performance.now() + 2400;
    say(TIPS[Math.floor(Math.random() * TIPS.length)], 2400);
    var r = walker.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + 10);
  }
  // Pick Dudu up: press on him and drag (chopsticks hold him from the left), let go to drop or fling him.
  // A quick tap without dragging still makes him dance.
  var GROUND = 6, hold = null, lastPtr = [], dropMsg = ['Aduh! \uD83D\uDE35', 'Again! Again!', 'Pelan-pelan dong\u2026', 'I can fly?!', 'Hehe \uD83D\uDE0A'];
  var HOLD_MSG = ['Wee! \uD83E\uDD62', 'Turunin aku! \uD83D\uDE2D', 'Where are we going?', 'Not the soup!'];
  dd.y = 0; dd.vx = 0; dd.vy = 0;
  function place() { walker.style.transform = 'translate(' + dd.x.toFixed(1) + 'px,' + (-dd.y).toFixed(1) + 'px)'; }
  function grabTo(px, py) {
    // the chopsticks' end (left edge, middle height of the sprite) follows the pointer
    dd.x = Math.max(-20, Math.min(win.innerWidth - 40, px));
    dd.y = Math.max(0, (win.innerHeight - GROUND) - (py + DH * 0.5));
    place();
  }
  walker.style.touchAction = 'none';
  walker.addEventListener('pointerdown', function (e) {
    if (RM || e.button > 0) return;
    e.preventDefault();
    try { walker.setPointerCapture(e.pointerId); } catch (er) {}
    hold = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: performance.now(), up: false };
    lastPtr = [[e.clientX, e.clientY, performance.now()]];
  });
  walker.addEventListener('pointermove', function (e) {
    if (!hold || e.pointerId !== hold.id) return;
    lastPtr.push([e.clientX, e.clientY, performance.now()]); if (lastPtr.length > 6) lastPtr.shift();
    if (!hold.up && (Math.hypot(e.clientX - hold.x0, e.clientY - hold.y0) > 6 || performance.now() - hold.t0 > 260)) {
      hold.up = true; dd.mode = 'held'; walker.classList.add('held'); pose('pick');
      say(HOLD_MSG[Math.floor(Math.random() * HOLD_MSG.length)], 1600);
    }
    if (hold.up) grabTo(e.clientX, e.clientY);
  });
  function release(e, cancel) {
    if (!hold || e.pointerId !== hold.id) return;
    var h = hold; hold = null; walker.classList.remove('held');
    if (!h.up) { if (!cancel) poke(); return; }
    // fling: speed of the last few pointer moves
    var a = lastPtr[0], b = lastPtr[lastPtr.length - 1], dt = Math.max(16, b[2] - a[2]) / 1000;
    dd.vx = Math.max(-900, Math.min(900, (b[0] - a[0]) / dt * 0.6));
    dd.vy = Math.max(-200, Math.min(900, -(b[1] - a[1]) / dt * 0.6));
    dd.mode = 'fall'; pose('idle', true);
  }
  walker.addEventListener('pointerup', function (e) { release(e, false); });
  walker.addEventListener('pointercancel', function (e) { release(e, true); });
  walker.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); poke(); } });
  if (RM) { pose('idle', true); walker.style.transform = 'translateX(40px)'; }
  else {
    var last = performance.now();
    pose('idle', true);
    (function walk(t) {
      var dt = Math.min(0.05, (t - last) / 1000); last = t;
      var maxX = Math.max(60, win.innerWidth - DH - 120);
      if (dd.mode === 'held') { /* the pointer moves him */ }
      else if (dd.mode === 'fall') {
        dd.vy -= 2400 * dt; dd.y += dd.vy * dt; dd.x += dd.vx * dt; dd.vx *= 0.985;
        if (dd.x < 0) { dd.x = 0; dd.vx = Math.abs(dd.vx) * 0.5; }
        if (dd.x > maxX + 60) { dd.x = maxX + 60; dd.vx = -Math.abs(dd.vx) * 0.5; }
        if (dd.y <= 0) {
          dd.y = 0;
          if (dd.vy < -520) { dd.vy = -dd.vy * 0.32; }                       // one small bounce
          else {
            var hard = dd.vy < -300 || Math.abs(dd.vx) > 250;
            dd.vy = 0; dd.vx = 0; dd.mode = hard ? 'sad' : 'happy'; dd.until = t + 1800;
            say(dropMsg[Math.floor(Math.random() * dropMsg.length)], 1800);
            var r = walker.getBoundingClientRect(); burst(r.left + r.width / 2, r.bottom - 6);
          }
        }
      }
      else if (dd.mode === 'dance' || dd.mode === 'clap' || dd.mode === 'sad' || dd.mode === 'happy') { pose(dd.mode); if (t > dd.until) { dd.mode = 'idle'; dd.until = t + 1200; } }
      else if (dd.mode === 'idle') {
        pose('idle', true);
        if (t > dd.until) { dd.target = 40 + Math.random() * maxX; dd.mode = 'walk'; }
      } else {
        var dx = dd.target - dd.x, step = 70 * dt;
        if (Math.abs(dx) <= step) { dd.x = dd.target; dd.mode = 'idle'; dd.until = t + 1500 + Math.random() * 3500; if (Math.random() < 0.25) say(TIPS[Math.floor(Math.random() * TIPS.length)]); }
        else { dd.x += Math.sign(dx) * step; pose(dx > 0 ? 'r' : 'l'); }
      }
      place();
      requestAnimationFrame(walk);
    })(last);
  }

  /* ================= Bubu & Dudu scooter drives around ================= */
  // The art faces left. It drives to a random spot, waits a moment, and turns around when it heads right.
  var scooter = doc.querySelector('.sticker--right');
  if (scooter && !RM) (function () {
    var sx = null, tx = 0, dir = -1, wait = 0, prev = performance.now();
    function bounds() { var w = scooter.offsetWidth || 150; return [16, Math.max(16, win.innerWidth - w - 84)]; }   // 84: keep clear of the music button
    (function drive(t) {
      var dt = Math.min(0.05, (t - prev) / 1000); prev = t;
      if (getComputedStyle(scooter).position === 'fixed') {          // only on wide screens, where the stickers are shown
        var b = bounds();
        if (sx === null) { sx = b[1]; tx = sx; wait = 1.5; }
        sx = Math.min(Math.max(sx, b[0]), b[1]);
        if (wait > 0) wait -= dt;
        else if (Math.abs(tx - sx) < 2) { tx = b[0] + Math.random() * (b[1] - b[0]); wait = 0.8 + Math.random() * 2.2; }
        else {
          var d = tx > sx ? 1 : -1, v = 110 * dt;
          if (d !== dir) { dir = d; scooter.style.scale = dir > 0 ? '-1 1' : '1 1'; }
          sx += d * Math.min(v, Math.abs(tx - sx));
        }
        scooter.style.translate = sx.toFixed(1) + 'px 0';
      }
      requestAnimationFrame(drive);
    })(prev);
  })();

  /* ================= music ================= */
  var audio = $('hover-sound'), sbtn = $('sound-toggle'), sicon = sbtn.querySelector('i'), muted = false;
  try { muted = localStorage.getItem('gate-muted') === '1'; } catch (e) {}
  function paint() {
    sbtn.setAttribute('aria-pressed', String(!muted));
    sbtn.setAttribute('aria-label', muted ? 'Turn background music on' : 'Turn background music off');
    sicon.className = muted ? 'fa-solid fa-volume-xmark' : 'fa-solid fa-volume-high';
  }
  function playMusic() {
    if (muted) return;
    var p = audio.play();
    if (p && p.catch) p.catch(function () {
      var retry = function () { if (!muted) audio.play().catch(function () {}); };
      ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) { win.addEventListener(ev, retry, { once: true }); });
    });
  }
  function toggleMusic() {
    muted = !muted;
    try { localStorage.setItem('gate-muted', muted ? '1' : '0'); } catch (e) {}
    if (muted) audio.pause(); else audio.play().catch(function () {});
    paint();
  }
  sbtn.addEventListener('click', toggleMusic);
  doc.querySelectorAll('.card').forEach(function (c) { c.addEventListener('mouseenter', function () { if (!muted && audio.paused) audio.play().catch(function () {}); }); });
  paint(); playMusic();

  /* ================= command bar ================= */
  function go(url) { location.href = url; }
  function email() { var a = doc.querySelector('[data-contact="email"]'); if (a) a.click(); }
  var CMDS = [
    { k: 'blog', icon: 'fa-blog', hint: 'Read the blog', run: function () { go('https://saltfarmer.github.io/blog/'); } },
    { k: 'latest', icon: 'fa-newspaper', hint: 'Newest blog post', run: function () { go(posts[0] ? posts[0].href : '/blog/'); } },
    { k: 'micro', icon: 'fa-feather', hint: 'Micro Salt short notes', run: function () { go('https://saltfarmer.github.io/micro-salt/'); } },
    { k: 'arcade', icon: 'fa-gamepad', hint: 'Jump to the games', run: function () { close(); $('arcade').scrollIntoView({ behavior: RM ? 'auto' : 'smooth' }); } },
    { k: 'random game', icon: 'fa-dice', hint: 'Surprise me', run: function () { go(GAMES[Math.floor(Math.random() * GAMES.length)].href); } },
    { k: 'whoami', icon: 'fa-user-astronaut', hint: 'The longer story', run: function () { go('whoami/'); } },
    { k: 'cv', icon: 'fa-file', hint: 'Resume', run: function () { go('cv/'); } },
    { k: 'dota', icon: 'fa-shield-halved', hint: 'My OpenDota profile', run: function () { go('https://www.opendota.com/players/296360583'); } },
    { k: 'github', icon: 'fa-code-branch', hint: 'github.com/Saltfarmer', run: function () { go('https://github.com/Saltfarmer'); } },
    { k: 'linkedin', icon: 'fa-briefcase', hint: 'Connect on LinkedIn', run: function () { go('https://www.linkedin.com/in/gama-candra-tri-kartika-18b735106/'); } },
    { k: 'email', icon: 'fa-envelope', hint: 'Write me an email', run: function () { close(); email(); } },
    { k: 'music', icon: 'fa-music', hint: 'Music on / off', run: function () { close(); toggleMusic(); } },
    { k: 'weather live', icon: 'fa-cloud-sun', hint: 'Show the real weather in Jakarta', run: function () { close(); goLive(); } },
    { k: 'weather rain', icon: 'fa-cloud-rain', hint: 'Preview: rain', run: function () { close(); preview('rain'); } },
    { k: 'weather storm', icon: 'fa-cloud-bolt', hint: 'Preview: thunderstorm', run: function () { close(); preview('storm'); } },
    { k: 'weather cloudy', icon: 'fa-cloud', hint: 'Preview: cloudy', run: function () { close(); preview('cloudy'); } },
    { k: 'weather fog', icon: 'fa-smog', hint: 'Preview: fog / haze', run: function () { close(); preview('fog'); } },
    { k: 'weather snow', icon: 'fa-snowflake', hint: 'Preview: snow (never in Jakarta, sadly)', run: function () { close(); preview('snow'); } },
    { k: 'weather clear', icon: 'fa-moon', hint: 'Preview: clear sky', run: function () { close(); preview('clear'); } },
    { k: 'stars', icon: 'fa-star', hint: 'Make it rain shooting stars', run: function () { close(); for (var i = 0; i < 12; i++) setTimeout(shoot, i * 160); } },
    { k: 'dudu', icon: 'fa-paw', hint: 'Make Dudu dance', run: function () { close(); poke(); } }
  ].concat(GAMES.map(function (g) {
    return { k: 'play ' + g.id, icon: 'fa-play', hint: g.name, run: function () { go(g.href); } };
  }));
  var cmd = $('cmd'), q = $('cmd-q'), list = $('cmd-list'), sel = 0, shown = [], lastFocus = null;
  function score(c, s) {
    if (!s) return 1;
    var hay = (c.k + ' ' + c.hint).toLowerCase();
    if (c.k.indexOf(s) === 0) return 3;
    if (hay.indexOf(s) >= 0) return 2;
    var i = 0; for (var j = 0; j < hay.length && i < s.length; j++) if (hay[j] === s[i]) i++;   // loose subsequence match
    return i === s.length ? 1 : 0;
  }
  function render() {
    var s = q.value.trim().toLowerCase();
    shown = CMDS.map(function (c) { return [c, score(c, s)]; }).filter(function (p) { return p[1]; })
      .sort(function (a, b) { return b[1] - a[1]; }).map(function (p) { return p[0]; });
    sel = Math.min(sel, Math.max(0, shown.length - 1));
    list.innerHTML = shown.length ? shown.map(function (c, i) {
      return '<li role="option" data-i="' + i + '" class="' + (i === sel ? 'on' : '') + '"><i class="fa-solid ' + c.icon + '" aria-hidden="true"></i><b>' + c.k + '</b><small>' + c.hint + '</small></li>';
    }).join('') : '<li class="empty">No command. Try <b>help</b>-ish words like blog, play, music.</li>';
  }
  function open() { lastFocus = doc.activeElement; cmd.hidden = false; q.value = ''; sel = 0; render(); q.focus(); }
  function close() { cmd.hidden = true; if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  function run(i) { var c = shown[i]; if (c) c.run(); }
  $('cmd-open').addEventListener('click', open);
  q.addEventListener('input', function () { sel = 0; render(); });
  q.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = (sel + 1) % Math.max(1, shown.length); render(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = (sel - 1 + shown.length) % Math.max(1, shown.length); render(); }
    else if (e.key === 'Enter') { e.preventDefault(); run(sel); }
    else if (e.key === 'Escape') { close(); }
  });
  list.addEventListener('click', function (e) { var li = e.target.closest('li[data-i]'); if (li) run(+li.getAttribute('data-i')); });
  cmd.addEventListener('pointerdown', function (e) { if (e.target === cmd) close(); });
  doc.addEventListener('keydown', function (e) {
    var t = e.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    if (doc.querySelector('.arc-overlay[style*="flex"], .arc-overlay:not([style])')) return;   // the arcade overlay owns the keys
    if (!cmd.hidden) return;
    if ((e.key === '/' && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); open(); }
  });
})();
