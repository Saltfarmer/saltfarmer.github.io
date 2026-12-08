/* Barista: game logic. Plain script, no modules, no build. v3 */
(function () {
  'use strict';
  var D = BARISTA_DATA;
  var SHIFT_LEN = 8;
  var TUT_COUNT = 4;              // first customers of each shift that get the wall recipe note
  var PATIENCE = 150;             // seconds per customer (paused during tutorial customers)
  var TAP_ML = 10;                // one tap on a pour tool = exactly 10 ml
  var HOLD_DELAY = 320;           // ms before a press turns into a continuous pour
  var HOLD_STEP = 5;              // ml per tick while holding
  var HOLD_MS = 75;               // tick interval while holding (about 67 ml/s)
  var BEST_KEY = 'bw-arcade-barista';     // plain number, read by the gate arcade menu
  var SET_KEY = 'barista-settings';

  function $(id) { return document.getElementById(id); }
  function rnd(a) { return a[Math.floor(Math.random() * a.length)]; }
  function sprite(n) { return n.indexOf('/') >= 0 ? n : 'img/sprites/' + n + '.png'; }
  function restart(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

  /* ---------- scale stage to screen ---------- */
  var SCALE = 1;
  function fit() {
    SCALE = Math.min(window.innerWidth / 960, window.innerHeight / 540);
    $('stage').style.transform = 'scale(' + SCALE + ')';
  }
  window.addEventListener('resize', fit); fit();
  function stagePos(el) {           // element box in stage coordinates
    var s = $('stage').getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: (r.left - s.left) / SCALE, y: (r.top - s.top) / SCALE, w: r.width / SCALE, h: r.height / SCALE };
  }

  /* ---------- preload sprites (no flicker on first use) ---------- */
  ['moka_pot', 'thermos', 'milk_fullcream', 'milk_oat', 'spoon', 'ice_bucket', 'jar_sugar', 'jar_gula_aren', 'jar_ground_coffee',
   'tin_matcha', 'tin_chocolate', 'emote_heart', 'emote_star', 'emote_sweat', 'emote_confused', 'emote_raincloud',
   'steam_0', 'steam_1', 'steam_2', 'steam_3'].forEach(function (n) { var i = new Image(); i.src = sprite(n); });

  /* ---------- audio ---------- */
  var store = load();
  var audio = {
    music: new Audio('audio/lofi.mp3'), amb: new Audio('audio/ambience.mp3'), pour: new Audio('audio/pour.mp3'),
    musicOn: store.musicOn !== false, sfxOn: store.sfxOn !== false, started: false
  };
  audio.music.loop = true; audio.music.volume = 0.10;
  audio.amb.loop = true; audio.amb.volume = 0.15;
  audio.pour.loop = true; audio.pour.volume = 0.45;
  function startAudio() { if (audio.started) return; audio.started = true; applyAudio(); }
  function applyAudio() {
    $('btnMusic').classList.toggle('off', !audio.musicOn);
    $('btnSfx').classList.toggle('off', !audio.sfxOn);
    if (!audio.started) return;
    if (audio.musicOn) audio.music.play().catch(function () {}); else audio.music.pause();
    if (audio.sfxOn) audio.amb.play().catch(function () {}); else { audio.amb.pause(); audio.pour.pause(); }
  }
  function sfx(name, vol) {
    if (!audio.sfxOn) return;
    var a = new Audio('audio/' + name + '.mp3'); a.volume = vol == null ? 0.7 : vol; a.play().catch(function () {});
  }

  /* ---------- storage ---------- */
  function load() {
    var o = {};
    try { o = JSON.parse(localStorage.getItem(SET_KEY)) || {}; } catch (e) {}
    try { o.best = +localStorage.getItem(BEST_KEY) || 0; } catch (e) { o.best = 0; }
    return o;
  }
  function save() {
    try {
      localStorage.setItem(BEST_KEY, String(store.best || 0));
      localStorage.setItem(SET_KEY, JSON.stringify({ musicOn: store.musicOn, sfxOn: store.sfxOn, bestMoney: store.bestMoney, tutorial: store.tutorial }));
    } catch (e) {}
  }
  function tutorialOn() { return store.tutorial !== false; }

  /* ---------- scene ---------- */
  function setWindow() {
    var h = new Date().getHours(), day = h >= 6 && h < 18, w = $('window');
    w.src = day ? 'img/sprites/window_day.png' : 'img/bg/window.webp';
    w.classList.toggle('night', !day);
  }
  setWindow(); setInterval(setWindow, 60000);

  /* ---------- cup geometry (interior of each 32 px sprite, drawn at 3x) ---------- */
  var INTERIOR = {
    demitasse: [13, 21, 18, 26], gelas: [10, 9, 21, 28], reg: [11, 17, 20, 26], large: [10, 13, 21, 26],
    es_reg: [11, 9, 20, 28], es_large: [11, 9, 20, 28]
  };

  /* ---------- tools ---------- */
  var TOOLS = [
    { id: 'cup', label: 'Cangkir', icon: 'cup_regular', act: 'pickCup' },
    { id: 'moka', label: 'Moka', icon: 'moka_pot', act: 'shot' },
    { id: 'sachet', label: 'Sachet', icon: 'sachet_fireships', act: 'pickSachet' },
    { id: 'bubuk', label: 'Kopi bubuk', icon: 'jar_ground_coffee', act: 'add', key: 'bubuk' },
    { id: 'matcha', label: 'Matcha', icon: 'tin_matcha', act: 'add', key: 'matcha' },
    { id: 'cokelat', label: 'Cokelat', icon: 'tin_chocolate', act: 'add', key: 'cokelat' },
    { id: 'book', label: 'Buku resep', icon: 'cup_enamel', act: 'book' },
    { id: 'water', label: 'Termos', icon: 'thermos', act: 'pour', key: 'water' },
    { id: 'fc', label: 'Susu full cream', icon: 'milk_fullcream', act: 'pour', key: 'fullcream' },
    { id: 'oat', label: 'Susu oat', icon: 'milk_oat', act: 'pour', key: 'oat' },
    { id: 'gula', label: 'Gula', icon: 'jar_sugar', act: 'add', key: 'gula' },
    { id: 'aren', label: 'Gula aren', icon: 'jar_gula_aren', act: 'add', key: 'aren' },
    { id: 'ice', label: 'Es batu', icon: 'ice_bucket', act: 'ice' },
    { id: 'stir', label: 'Aduk', icon: 'spoon', act: 'stir' }
  ];
  var TOOL_BY_ID = {}; TOOLS.forEach(function (t) { TOOL_BY_ID[t.id] = t; });
  var UNIT = { bubuk: 'sdt', matcha: 'sdt', cokelat: 'sdm', gula: 'sdt', aren: 'pump' };
  var LABEL = { bubuk: 'Kopi bubuk', matcha: 'Matcha', cokelat: 'Cokelat', gula: 'Gula', aren: 'Gula aren' };
  var POUR_NAME = { water: 'Air panas', fullcream: 'Susu full cream', oat: 'Susu oat' };
  var POUR_COLOR = { water: '#bfe3f2', fullcream: '#f4ead2', oat: '#e6d3a8' };

  function toolEl(t) {
    var b = document.createElement('div'); b.className = 'tool'; b.id = 'tool-' + t.id;
    b.innerHTML = '<img class="px" src="' + sprite(t.icon) + '" alt=""><span>' + t.label + '</span><span class="cnt"></span>';
    b.addEventListener('pointerdown', function () { restart(b, 'press'); setTimeout(function () { b.classList.remove('press'); }, 140); });
    return b;
  }
  TOOLS.forEach(function (t) {
    var b = toolEl(t); $('tools').appendChild(b);
    if (t.act === 'pour') {
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); startPour(t.key, b); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { b.addEventListener(ev, stopPour); });
    } else {
      b.addEventListener('click', function () { act(t, b); });
    }
  });

  /* ---------- state ---------- */
  var G = { shift: 0, stars: 0, money: 0, order: null, cup: null, busy: false, timer: null, patience: 0, lastCust: 0, tut: false };
  function emptyCup(c) {
    return { cup: c, shots: 0, sachet: null, sachetExtra: 0, bubuk: 0, matcha: 0, cokelat: 0, gula: 0, aren: 0,
             water: 0, fullcream: 0, oat: 0, ice: 0, stir: false };
  }
  function vol(c) { return c.water + c.fullcream + c.oat + c.shots * 30; }

  /* ---------- small animations ---------- */
  function wiggleCup() { restart($('cupWrap'), 'wiggle'); }
  function shake(el) { restart(el, 'shake'); }
  function warn(msg) { toast(msg); shake($('cupArea')); sfx('tap', 0.3); }
  function flyToCup(fromEl, icon, done) {
    var a = stagePos(fromEl.querySelector('img') || fromEl), b = stagePos($('cupWrap'));
    var img = document.createElement('img'); img.className = 'fly px'; img.src = sprite(icon);
    img.style.left = a.x + 'px'; img.style.top = a.y + 'px'; $('stage').appendChild(img);
    var dx = b.x + b.w / 2 - 20 - a.x, dy = b.y - 26 - a.y;
    var anim = img.animate([
      { transform: 'translate(0,0) scale(1) rotate(0deg)' },
      { transform: 'translate(' + dx * 0.5 + 'px,' + (dy * 0.5 - 50) + 'px) scale(1.1) rotate(-12deg)', offset: 0.5 },
      { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.9) rotate(-35deg)' }
    ], { duration: 380, easing: 'cubic-bezier(.3,.7,.4,1)' });
    anim.onfinish = function () {
      img.animate([{ opacity: 1 }, { opacity: 0, transform: 'translate(' + dx + 'px,' + (dy + 14) + 'px) scale(.7) rotate(-35deg)' }],
        { duration: 160 }).onfinish = function () { img.remove(); };
      if (done) done();
    };
  }
  function floatText(txt, el) {
    var p = stagePos(el), d = document.createElement('div'); d.className = 'floatText'; d.textContent = txt;
    d.style.left = p.x + 'px'; d.style.top = p.y + 'px'; $('stage').appendChild(d);
    setTimeout(function () { d.remove(); }, 1200);
  }
  function streamOn(color) {
    var s = $('stream'), lv = liquidTop();
    s.style.backgroundColor = color; s.style.height = Math.max(8, lv + 46) + 'px'; s.classList.add('on');
  }
  function streamOff() { $('stream').classList.remove('on'); }
  function vesselOn(icon) { var v = $('vessel'); v.src = sprite(icon); v.classList.add('on'); }
  function vesselOff() { $('vessel').classList.remove('on'); }
  function liquidTop() {               // y of the liquid surface inside cupWrap (px)
    var c = G.cup; if (!c) return 60;
    var r = INTERIOR[c.cup], top = r[1] * 3, bot = (r[3] + 1) * 3;
    return bot - (bot - top) * Math.min(1, vol(c) / D.CUPS[c.cup].cap);
  }

  /* ---------- actions ---------- */
  function act(t, btn) {
    if (!G.order || G.busy) return;
    startAudio(); sfx('tap', 0.35);
    if (t.act === 'pickCup') return pickCup();
    if (t.act === 'book') return showBook();
    if (!G.cup) return warn('Pilih cangkir dulu.');
    var c = G.cup;
    switch (t.act) {
      case 'shot':
        if (vol(c) + 30 > D.CUPS[c.cup].cap) return warn('Cangkir penuh!');
        G.busy = true; btn.classList.add('busy'); sfx('moka', 0.6); steam(btn);
        vesselOn('moka_pot'); streamOn('#4a2a18');
        setTimeout(function () {
          c.shots++; G.busy = false; btn.classList.remove('busy'); streamOff(); vesselOff(); wiggleCup(); render();
        }, 900);
        return;
      case 'pickSachet': return pickSachet();
      case 'add':
        G.busy = true;
        flyToCup(btn, t.icon, function () {
          c[t.key]++; c.stir = false; G.busy = false; wiggleCup(); sfx(t.key === 'aren' ? 'pour' : 'spoon', 0.4); render();
        });
        return;
      case 'ice':
        G.busy = true;
        flyToCup(btn, 'ice_bucket', function () { c.ice++; G.busy = false; sfx('ice'); wiggleCup(); render(); });
        return;
      case 'stir':
        if (vol(c) === 0 && !c.sachet) return warn('Masih kosong, belum bisa diaduk.');
        stirAnim(); c.stir = true; sfx('stir'); break;
    }
    render();
  }
  function stirAnim() {
    var w = $('cupWrap'), sp = document.createElement('img'); sp.className = 'px'; sp.src = sprite('spoon');
    sp.style.cssText = 'position:absolute;width:44px;height:44px;left:30px;top:-18px;pointer-events:none;z-index:3';
    w.appendChild(sp);
    sp.animate([
      { transform: 'translate(0,0) rotate(0deg)' }, { transform: 'translate(10px,4px) rotate(10deg)' },
      { transform: 'translate(0,8px) rotate(0deg)' }, { transform: 'translate(-10px,4px) rotate(-10deg)' },
      { transform: 'translate(0,0) rotate(0deg)' }
    ], { duration: 300, iterations: 2 }).onfinish = function () { sp.remove(); };
    restart($('liquid'), 'swirl');
  }

  /* pouring: tap = exactly 10 ml, hold = steady stream */
  var pour = { key: null, btn: null, holdT: null, tickT: null, poured: 0 };
  function startPour(key, btn) {
    if (!G.order || G.busy) return;
    startAudio();
    if (!G.cup) return warn('Pilih cangkir dulu.');
    stopPour();
    pour.key = key; pour.btn = btn; pour.poured = 0; btn.classList.add('pouring');
    vesselOn(TOOL_BY_ID[{ water: 'water', fullcream: 'fc', oat: 'oat' }[key]].icon);
    addPour(TAP_ML);
    if (audio.sfxOn) { audio.pour.currentTime = 0; audio.pour.play().catch(function () {}); }
    pour.holdT = setTimeout(function () {
      pour.tickT = setInterval(function () { addPour(HOLD_STEP); }, HOLD_MS);
    }, HOLD_DELAY);
  }
  function addPour(ml) {
    var c = G.cup; if (!c || !pour.key) return stopPour();
    var room = D.CUPS[c.cup].cap - vol(c);
    if (room <= 0) { stopPour(); return warn('Penuh! Hampir tumpah.'); }
    ml = Math.min(ml, room);
    c[pour.key] += ml; pour.poured += ml; c.stir = false;
    render();
    streamOn(POUR_COLOR[pour.key]);
    var r = $('readout'); r.textContent = POUR_NAME[pour.key] + ': ' + c[pour.key] + ' ml'; r.classList.add('on');
  }
  function stopPour() {
    if (!pour.key && !pour.btn) return;
    clearTimeout(pour.holdT); clearInterval(pour.tickT); pour.holdT = pour.tickT = null;
    if (pour.btn) pour.btn.classList.remove('pouring');
    pour.key = null; pour.btn = null;
    audio.pour.pause(); streamOff(); vesselOff();
    setTimeout(function () { if (!pour.key) $('readout').classList.remove('on'); }, 900);
  }

  function steam(el) {
    var img = document.createElement('img'); img.className = 'px';
    img.style.cssText = 'position:absolute;left:50%;top:-30px;width:32px;height:48px;margin-left:-16px;pointer-events:none';
    el.appendChild(img); var f = 0;
    var iv = setInterval(function () { img.src = sprite('steam_' + (f++ % 4)); }, 150);
    setTimeout(function () { clearInterval(iv); img.remove(); }, 900);
  }

  /* ---------- pickers ---------- */
  function picker(title, items, onPick) {
    $('pickerTitle').textContent = title; var box = $('pickerItems'); box.innerHTML = '';
    items.forEach(function (it) {
      var b = toolEl({ id: 'p-' + it.id, label: it.label, icon: it.icon });
      b.addEventListener('click', function () { $('picker').classList.add('hidden'); sfx('tap', 0.4); onPick(it.id, b); });
      box.appendChild(b);
    });
    var x = document.createElement('button'); x.textContent = 'Batal'; x.className = 'small';
    x.onclick = function () { $('picker').classList.add('hidden'); }; box.appendChild(x);
    restart($('picker'), 'x'); $('picker').classList.remove('hidden');
  }
  function pickCup() {
    var items = Object.keys(D.CUPS).map(function (k) { return { id: k, label: D.CUPS[k].name, icon: D.CUPS[k].sprite }; });
    picker('Pilih cangkir', items, function (k) {
      if (G.cup && (vol(G.cup) > 0 || G.cup.sachet)) toast('Minuman lama dibuang.');
      G.cup = emptyCup(k); render();
      $('cupWrap').animate([{ transform: 'translateY(-30px)', opacity: 0 }, { transform: 'translateY(4px)', opacity: 1, offset: .7 }, { transform: 'none' }],
        { duration: 300, easing: 'ease-out' });
      sfx('spoon', 0.3);
    });
  }
  function pickSachet() {
    var items = Object.keys(D.SACHETS).map(function (k) { return { id: k, label: D.SACHETS[k].name, icon: 'sachet_' + k }; });
    picker('Pilih sachet', items, function (k) {
      var c = G.cup; G.busy = true; sfx('tear');
      flyToCup($('tool-sachet'), 'sachet_' + k, function () {
        if (c.sachet) c.sachetExtra++; else c.sachet = k;
        c.stir = false; G.busy = false; wiggleCup(); render();
      });
    });
  }

  /* ---------- render ---------- */
  function mixColor(c) {
    var milk = c.fullcream + c.oat, total = vol(c) || 1, base;
    if (c.matcha) base = [120, 170, 70];
    else if (c.cokelat && !c.shots) base = [105, 60, 38];
    else if (c.shots || c.sachet || c.bubuk) base = [70, 40, 25];
    else if (c.cokelat) base = [90, 50, 32];
    else base = [191, 227, 242];
    var m = milk / total, milkC = c.oat > c.fullcream ? [230, 211, 168] : [244, 234, 210];
    if (base[0] === 191 && milk) base = milkC;
    var k = (base[0] === 191) ? 0 : Math.min(.8, m * 0.85);
    return 'rgb(' + base.map(function (v, i) { return Math.round(v * (1 - k) + milkC[i] * k); }).join(',') + ')';
  }
  function render() {
    var c = G.cup;
    $('cupWrap').classList.toggle('hidden', !c); $('cupEmpty').classList.toggle('hidden', !!c);
    TOOLS.forEach(function (t) { $('tool-' + t.id).querySelector('.cnt').textContent = ''; });
    if (!c) { $('contents').innerHTML = ''; $('gaugeFill').style.height = '0'; $('gaugeTicks').innerHTML = ''; updateTut(); return; }
    var cup = D.CUPS[c.cup];
    $('cupImg').src = sprite(cup.sprite);
    var v = vol(c), pct = Math.min(100, v / cup.cap * 100);
    $('gaugeFill').style.height = pct + '%'; $('gaugeFill').classList.toggle('over', pct > 95);
    // ticks every 50 ml
    if ($('gaugeTicks').dataset.cup !== c.cup) {
      var t = ''; for (var ml = 50; ml < cup.cap; ml += 50) t += '<i style="bottom:' + (ml / cup.cap * 100) + '%"></i>';
      $('gaugeTicks').innerHTML = t; $('gaugeTicks').dataset.cup = c.cup;
    }
    // liquid inside the cup
    var r = INTERIOR[c.cup], L = $('liquid'), top = r[1] * 3, bot = (r[3] + 1) * 3, lt = liquidTop();
    L.style.left = r[0] * 3 + 'px'; L.style.width = (r[2] - r[0] + 1) * 3 + 'px';
    L.style.top = lt + 'px'; L.style.height = (bot - lt) + 'px';
    L.style.backgroundColor = mixColor(c);
    L.style.display = (v > 0 || c.sachet || c.bubuk || c.matcha || c.cokelat) ? 'block' : 'none';
    if (!v && (c.sachet || c.bubuk || c.matcha || c.cokelat)) { L.style.top = (bot - 6) + 'px'; L.style.height = '6px'; }
    // ice cubes
    var ice = $('iceLayer'), n = Math.min(c.ice * 2, 6), h = '';
    for (var i = 0; i < n; i++) h += '<i style="left:' + (6 + (i * 11) % 22) + 'px;top:' + (Math.floor(i / 2) * 9) + 'px;transform:rotate(' + (i * 23 % 30 - 15) + 'deg)"></i>';
    ice.style.left = r[0] * 3 + 'px'; ice.style.top = Math.max(top, lt - 6) + 'px'; ice.innerHTML = h;
    // text list
    var Lines = ['<b>' + cup.name + '</b> (' + v + '/' + cup.cap + ' ml)'];
    if (c.shots) Lines.push('Espresso: ' + c.shots + ' shot');
    if (c.sachet) Lines.push('Sachet: ' + D.SACHETS[c.sachet].name + (c.sachetExtra ? ' +' + c.sachetExtra : ''));
    ['bubuk', 'matcha', 'cokelat', 'gula', 'aren'].forEach(function (k) { if (c[k]) Lines.push(LABEL[k] + ': ' + c[k] + ' ' + UNIT[k]); });
    if (c.water) Lines.push('Air panas: ' + c.water + ' ml');
    if (c.fullcream) Lines.push('Susu full cream: ' + c.fullcream + ' ml');
    if (c.oat) Lines.push('Susu oat: ' + c.oat + ' ml');
    if (c.ice) Lines.push('Es batu: ' + c.ice + 'x');
    if (c.stir) Lines.push('✓ diaduk');
    $('contents').innerHTML = Lines.join('<br>');
    var counts = { moka: c.shots, bubuk: c.bubuk, matcha: c.matcha, cokelat: c.cokelat, gula: c.gula, aren: c.aren, ice: c.ice,
                   water: c.water, fc: c.fullcream, oat: c.oat };
    Object.keys(counts).forEach(function (k) { if (counts[k]) $('tool-' + k).querySelector('.cnt').textContent = counts[k]; });
    updateTut();
  }
  function hud() {
    $('hudShift').textContent = 'Pelanggan ' + Math.min(G.shift + 1, SHIFT_LEN) + '/' + SHIFT_LEN;
    $('hudStars').textContent = '★ ' + G.stars;
    $('hudMoney').textContent = G.money + 'k';
  }
  var toastT = null;
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.remove('hidden'); restart(t, 'x');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.add('hidden'); }, 1600);
  }

  /* ---------- tutorial: recipe note on the wall ---------- */
  function near(a, t) { return t ? Math.abs(a - t) / t <= 0.1 : a === 0; }
  function tutSteps() {
    var o = G.order, r = o.recipe, c = G.cup, S = [];
    var hasCup = !!c && c.cup === r.cup;
    S.push({ t: 'Ambil ' + D.CUPS[r.cup].name, done: hasCup, tool: 'cup' });
    if (r.shots) S.push({ t: 'Moka: ' + r.shots + ' shot espresso', done: hasCup && c.shots === r.shots, tool: 'moka' });
    if (r.sachet) S.push({ t: 'Sachet ' + D.SACHETS[r.sachet].name, done: hasCup && c.sachet === r.sachet, tool: 'sachet' });
    ['bubuk', 'matcha', 'cokelat'].forEach(function (k) {
      if (r[k]) S.push({ t: LABEL[k] + ': ' + r[k] + ' ' + UNIT[k], done: hasCup && c[k] === r[k], tool: k });
    });
    if (r.water) S.push({ t: 'Termos: ' + r.water + ' ml air panas', done: hasCup && near(c.water, r.water), tool: 'water' });
    if (r.milk) {
      var oat = r.milkType === 'oat', got = hasCup ? (oat ? c.oat : c.fullcream) : 0, wrong = hasCup ? (oat ? c.fullcream : c.oat) : 0;
      S.push({ t: (oat ? 'Susu oat' : 'Susu full cream') + ': ' + r.milk + ' ml', done: hasCup && near(got, r.milk) && !wrong, tool: oat ? 'oat' : 'fc' });
    }
    if (r.gula) S.push({ t: 'Gula: ' + r.gula + ' sdt', done: hasCup && c.gula === r.gula, tool: 'gula' });
    if (r.aren) S.push({ t: 'Gula aren: ' + r.aren + ' pump', done: hasCup && c.aren === r.aren, tool: 'aren' });
    if (D.DRINKS[o.drink].sugar && o.sugar === 'tanpa') S.push({ t: 'Tanpa gula, jangan ditambah', info: true });
    if (r.ice) S.push({ t: 'Es batu', done: hasCup && c.ice > 0, tool: 'ice' });
    if (r.stir) S.push({ t: 'Aduk', done: hasCup && c.stir, tool: 'stir' });
    S.push({ t: 'Tekan Sajikan!', done: false, tool: 'serve' });
    return S;
  }
  function updateTut() {
    document.querySelectorAll('.tool.hint, #btnServe.hint').forEach(function (e) { e.classList.remove('hint'); });
    if (!G.tut || !G.order) return;
    var S = tutSteps(), next = null, html = '', info = '';
    S.forEach(function (s) {
      if (s.info) { info += s.t + '. '; return; }
      var cls = s.done ? 'done' : '';
      if (!s.done && !next) { next = s; cls = 'next'; }
      html += '<li class="' + cls + '">' + s.t + '</li>';
    });
    $('tutSteps').innerHTML = html + (info ? '<li class="info">' + info + '</li>' : '');
    if (next) { var el = next.tool === 'serve' ? $('btnServe') : $('tool-' + next.tool); if (el) el.classList.add('hint'); }
  }

  /* ---------- orders ---------- */
  function weightedDrink() {
    var keys = Object.keys(D.WEIGHTS), tot = 0, i;
    for (i = 0; i < keys.length; i++) tot += D.WEIGHTS[keys[i]];
    var r = Math.random() * tot;
    for (i = 0; i < keys.length; i++) { r -= D.WEIGHTS[keys[i]]; if (r <= 0) return keys[i]; }
    return keys[0];
  }
  function makeOrder() {
    var d = weightedDrink(), info = D.DRINKS[d];
    var o = { drink: d, temp: rnd(info.temps), size: info.sizes ? rnd(['reg', 'reg', 'large']) : 'reg',
              milk: info.milk ? rnd(['fullcream', 'fullcream', 'oat']) : null,
              sugar: info.sugar ? rnd(['normal', 'sedikit', 'tanpa']) : null,
              sachet: d === 'sachet' ? rnd(Object.keys(D.SACHETS)) : null };
    o.recipe = D.recipe(o); o.price = D.price(o);
    return o;
  }
  function orderLines(o) {
    var info = D.DRINKS[o.drink], name = info.name, L = [];
    if (o.drink === 'sachet') name = 'Kopi ' + D.SACHETS[o.sachet].name;
    if (o.temp === 'iced' && o.drink !== 'kopisusu') name = 'Es ' + name.charAt(0).toLowerCase() + name.slice(1);
    else if (o.temp === 'hot' && info.temps.length > 1) name += ' panas';
    L.push(name);
    if (info.sizes) L.push(o.size === 'large' ? 'Large' : 'Reguler');
    if (o.milk) L.push(o.milk === 'oat' ? 'susu oat' : 'susu full cream');
    if (info.sugar === 'gula') L.push({ normal: 'gula normal', sedikit: 'gula sedikit', tanpa: 'tanpa gula' }[o.sugar]);
    if (info.sugar === 'aren') L.push({ normal: 'gula aren normal', sedikit: 'gula aren sedikit', tanpa: 'tanpa gula aren' }[o.sugar]);
    return L;
  }
  function nextCustomer() {
    if (G.shift >= SHIFT_LEN) return endShift();
    stopPour(); G.cup = null; G.order = makeOrder(); G.busy = false;
    G.tut = tutorialOn() && G.shift < TUT_COUNT;
    document.body.classList.toggle('tutorial', G.tut);
    $('tut').classList.toggle('hidden', !G.tut); if (G.tut) restart($('tut'), 'enter');
    render(); hud();
    var n; do { n = 2 + Math.floor(Math.random() * 9); } while (n === G.lastCust); G.lastCust = n;
    $('custImg').src = 'img/people/customer_' + (n < 10 ? '0' : '') + n + '.png';
    $('custName').textContent = rnd(D.NAMES);
    $('noteGreet').textContent = rnd(D.GREET);
    $('noteText').innerHTML = orderLines(G.order).join('<br>');
    $('notePrice').textContent = G.order.price + 'k';
    var cu = $('customer'), no = $('note');
    cu.classList.remove('hidden', 'leave'); restart(cu, 'enter');
    no.classList.remove('hidden'); restart(no, 'enter');
    $('emote').classList.add('hidden');
    sfx('bell', 0.4);
    G.patience = PATIENCE; tickPatience();
    $('patience').style.visibility = G.tut ? 'hidden' : 'visible';
    clearInterval(G.timer); G.timer = setInterval(function () {
      if (G.tut || !$('result').classList.contains('hidden') || !$('how').classList.contains('hidden')) return;
      var book = $('book'); if (book && !book.classList.contains('hidden')) return;
      G.patience--; tickPatience();
      if (G.patience <= 0) { clearInterval(G.timer); customerLeft(); }
    }, 1000);
  }
  function tickPatience() {
    var p = Math.max(0, G.patience / PATIENCE * 100);
    $('patienceBar').style.width = p + '%'; $('patienceBar').classList.toggle('low', p < 30);
  }

  /* ---------- scoring ---------- */
  function evaluate(c, r) {
    var s = 100, notes = [];
    function miss(p, msg) { s -= p; notes.push(msg); }
    if (c.cup !== r.cup) miss(25, 'Cangkir: ' + D.CUPS[c.cup].name + ', harusnya ' + D.CUPS[r.cup].name + '.');
    if (c.shots !== r.shots) miss(Math.min(40, 20 * Math.abs(c.shots - r.shots)), 'Espresso: ' + c.shots + ' shot, harusnya ' + r.shots + '.');
    if (r.sachet) {
      if (!c.sachet) miss(40, 'Lupa sachet ' + D.SACHETS[r.sachet].name + '.');
      else if (c.sachet !== r.sachet) miss(25, 'Sachet salah: ' + D.SACHETS[c.sachet].name + ', harusnya ' + D.SACHETS[r.sachet].name + '.');
      if (c.sachetExtra) miss(15, 'Kebanyakan sachet.');
    } else if (c.sachet) miss(30, 'Minuman ini tidak pakai sachet.');
    ['bubuk', 'matcha', 'cokelat'].forEach(function (k) {
      if (c[k] !== r[k]) miss(Math.min(30, 15 * Math.abs(c[k] - r[k])), LABEL[k] + ': ' + c[k] + ' ' + UNIT[k] + ', harusnya ' + r[k] + '.');
    });
    ['gula', 'aren'].forEach(function (k) {
      if (c[k] !== r[k]) miss(Math.min(20, 10 * Math.abs(c[k] - r[k])), LABEL[k] + ': ' + c[k] + ' ' + UNIT[k] + ', harusnya ' + r[k] + '.');
    });
    function volume(name, a, t) {
      if (!t && a) return miss(20, name + ': tidak perlu (' + a + ' ml).');
      if (!t) return;
      var e = Math.abs(a - t) / t;
      if (e <= 0.1) return;
      miss(e <= 0.25 ? 8 : 20, name + ': ' + a + ' ml, harusnya sekitar ' + t + ' ml.');
    }
    volume('Air panas', c.water, r.water);
    var milk = c.fullcream + c.oat;
    volume('Susu', milk, r.milk);
    if (r.milk && milk) {
      var wrong = r.milkType === 'oat' ? c.fullcream : c.oat;
      if (wrong > 0) miss(20, 'Jenis susu salah: pesanannya susu ' + (r.milkType === 'oat' ? 'oat' : 'full cream') + '.');
    }
    if (r.ice && !c.ice) miss(20, 'Minuman dingin, tapi lupa es batu.');
    if (!r.ice && c.ice) miss(20, 'Minuman panas tidak pakai es.');
    if (r.stir && !c.stir) miss(10, 'Lupa diaduk.');
    s = Math.max(0, s);
    var stars = s >= 90 ? 3 : s >= 70 ? 2 : s >= 45 ? 1 : 0;
    return { score: s, stars: stars, notes: notes };
  }
  function recipeParts(r, withCup) {
    var P = withCup ? [D.CUPS[r.cup].name] : [];
    if (r.shots) P.push(r.shots + ' shot espresso');
    if (r.sachet) P.push('1 sachet ' + D.SACHETS[r.sachet].name);
    ['bubuk', 'matcha', 'cokelat', 'gula', 'aren'].forEach(function (k) { if (r[k]) P.push(r[k] + ' ' + UNIT[k] + ' ' + LABEL[k].toLowerCase()); });
    if (r.water) P.push(r.water + ' ml air panas');
    if (r.milk) P.push(r.milk + ' ml susu' + (r.milkType ? ' ' + (r.milkType === 'oat' ? 'oat' : 'full cream') : ''));
    if (r.ice) P.push('es batu');
    if (r.stir) P.push('aduk');
    return P;
  }
  function recipeText(o) { return 'Resep: ' + recipeParts(o.recipe, true).join(', ') + '.'; }
  function drinkSprite(o) {
    var d = o.drink, L = o.size === 'large' ? '_lg' : '_reg';
    if (o.temp === 'iced') {
      if (d === 'matcha') return 'iced_cup_matcha';
      if (d === 'cokelat' || d === 'mocha' || d === 'americano') return 'iced_cup_chocolate';
      if (d === 'sachet' && (o.sachet === 'fireships' || o.sachet === 'liongmoon')) return 'iced_cup_chocolate';
      return 'iced_cup_kopisusu';
    }
    if (d === 'espresso') return 'hot_espresso';
    if (d === 'macchiato') return 'hot_macchiato';
    if (d === 'tubruk') return 'glass_tubruk_full';
    if (d === 'sachet') return (o.sachet === 'fireships' || o.sachet === 'liongmoon') ? 'hot_sachet_black' : 'hot_sachet_milk';
    if (d === 'cokelat') return 'hot_chocolate' + L;
    return 'hot_' + d + L;
  }
  var usedFacts = [];
  function pickFact(drink) {
    var pool = D.FACTS.filter(function (f, i) { return f.tag === drink && usedFacts.indexOf(i) < 0; });
    if (!pool.length || Math.random() < 0.45) pool = D.FACTS.filter(function (f, i) { return usedFacts.indexOf(i) < 0; });
    if (!pool.length) { usedFacts = []; pool = D.FACTS; }
    var f = rnd(pool), i = D.FACTS.indexOf(f); usedFacts.push(i); return { t: f.t, n: i + 1 };
  }
  var EMOTE = { 3: 'emote_heart', 2: 'emote_star', 1: 'emote_sweat', 0: 'emote_confused' };
  function showEmote(name) { var e = $('emote'); e.src = sprite(name); e.classList.add('hidden'); void e.offsetWidth; e.classList.remove('hidden'); }

  function serve() {
    if (!G.order || G.busy) return;
    if (!G.cup || (vol(G.cup) === 0 && !G.cup.sachet)) return warn('Cangkirnya masih kosong.');
    stopPour(); clearInterval(G.timer); G.busy = true; updateTut();
    var res = evaluate(G.cup, G.order.recipe);
    var tip = res.stars === 3 ? 2 : 0, pay = res.stars ? G.order.price + tip : 0;
    // slide the drink over to the customer
    var a = stagePos($('cupWrap')), b = stagePos($('custFrame'));
    $('cupWrap').animate([{ transform: 'none' }, { transform: 'translate(' + (b.x - a.x) + 'px,' + (b.y + 40 - a.y) + 'px) scale(.6)', opacity: 0 }],
      { duration: 450, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' });
    G.stars += res.stars; G.money += pay; G.shift++;
    setTimeout(function () {
      hud(); showEmote(EMOTE[res.stars]); sfx(res.stars ? 'success' : 'fail', 0.5);
      if (pay) { sfx('cash', 0.5); floatText('+' + pay + 'k', $('hudMoney')); }
    }, 420);
    setTimeout(function () { showResult(res, pay, tip); }, 1300);
  }
  function customerLeft() {
    stopPour(); G.busy = true; G.shift++; hud();
    showEmote('emote_raincloud'); sfx('fail', 0.5);
    $('customer').classList.add('leave');
    setTimeout(function () { showResult({ stars: 0, notes: ['Pelanggan pergi karena menunggu terlalu lama.'] }, 0, 0, true); }, 900);
  }
  function showResult(res, pay, tip, left) {
    $('cupWrap').getAnimations().forEach(function (x) { x.cancel(); });
    $('resDrink').src = sprite(left ? 'emote_raincloud' : drinkSprite(G.order));
    var st = ''; for (var i = 0; i < 3; i++) st += '<span style="animation-delay:' + (0.15 + i * 0.18) + 's">' + (i < res.stars ? '★' : '☆') + '</span>';
    $('resStars').innerHTML = st;
    $('resPay').textContent = left ? 'Tidak dibayar' : pay ? 'Dibayar ' + G.order.price + 'k' + (tip ? ' + tip ' + tip + 'k' : '') : 'Pelanggan menolak minumannya';
    $('resNotes').innerHTML = res.notes.length ? res.notes.map(function (n) { return '<li>' + n + '</li>'; }).join('') : '<li>Sempurna! Sesuai pesanan.</li>';
    $('resRecipe').textContent = recipeText(G.order);
    var f = pickFact(G.order.drink);
    document.querySelector('#fact .factHead').textContent = 'Fakta kopi #' + f.n;
    $('factText').textContent = f.t;
    $('result').classList.remove('hidden');
  }

  /* ---------- shift flow ---------- */
  function startShift() {
    startAudio();
    G.shift = 0; G.stars = 0; G.money = 0; G.busy = false;
    $('title').classList.add('hidden'); $('end').classList.add('hidden');
    nextCustomer();
  }
  function endShift() {
    clearInterval(G.timer); G.order = null; G.cup = null; G.tut = false; render();
    document.body.classList.remove('tutorial'); $('tut').classList.add('hidden');
    $('customer').classList.add('hidden'); $('note').classList.add('hidden');
    var newBest = G.stars > (store.best || 0);
    if (newBest) store.best = G.stars;
    store.bestMoney = Math.max(store.bestMoney || 0, G.money); save();
    $('endStars').textContent = '★ ' + G.stars + ' / ' + (SHIFT_LEN * 3);
    $('endMoney').textContent = 'Pendapatan: ' + G.money + 'k';
    $('endBest').textContent = newBest ? 'Rekor baru!' : 'Rekor: ★ ' + store.best;
    $('end').classList.remove('hidden');
  }
  function showBest() { $('best').textContent = store.best ? 'Rekor: ★ ' + store.best + ' / ' + (SHIFT_LEN * 3) : ''; }
  function paintTutBtn() { $('btnTut').textContent = 'Catatan resep tutorial: ' + (tutorialOn() ? 'Nyala' : 'Mati'); }

  /* ---------- recipe book: one table, hot vs iced, Reguler vs Large ---------- */
  function bookCell(k, temp, size) {
    var info = D.DRINKS[k];
    if (info.temps.indexOf(temp) < 0) return '<td class="na ' + (temp === 'iced' ? 'ice' : 'hot') + '">tidak ada</td>';
    if (size === 'large' && !info.sizes) return '<td class="na ' + (temp === 'iced' ? 'ice' : 'hot') + '">satu ukuran</td>';
    var o = { drink: k, temp: temp, size: size, milk: null, sugar: info.sugar ? 'normal' : null, sachet: 'fireships' };
    var r = D.recipe(o), parts = recipeParts(r, false);
    if (k === 'sachet') parts[0] = '1 sachet (sesuai pesanan)';
    if (r.gula) parts = parts.map(function (p) { return p.indexOf('gula') >= 0 && p.indexOf('aren') < 0 ? r.gula + ' sdt gula*' : p; });
    if (r.aren) parts = parts.map(function (p) { return p.indexOf('gula aren') >= 0 ? r.aren + ' pump gula aren*' : p; });
    return '<td class="' + (temp === 'iced' ? 'ice' : 'hot') + '"><span class="cup">' + D.CUPS[r.cup].name + '</span>' +
      parts.join('<br>') + '<span class="pr">' + D.price(o) + 'k</span></td>';
  }
  function showBook() {
    var rows = Object.keys(D.DRINKS).map(function (k) {
      var info = D.DRINKS[k];
      return '<tr><td class="name">' + info.name + '<small>' + (info.temps.length > 1 ? 'panas / es' : info.temps[0] === 'hot' ? 'panas saja' : 'es saja') +
        (info.milk ? ' · susu sesuai pesanan' : '') + '</small></td>' +
        bookCell(k, 'hot', 'reg') + bookCell(k, 'hot', 'large') + bookCell(k, 'iced', 'reg') + bookCell(k, 'iced', 'large') + '</tr>';
    }).join('');
    var ov = $('book');
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'book'; ov.className = 'overlay';
      ov.innerHTML = '<div class="card scroll"><h2>Buku resep</h2>' +
        '<div class="bookLegend"><span>🔥 Panas: cangkir keramik, tanpa es</span><span>🧊 Es: gelas es + es batu</span>' +
        '<span>Large: shot, bubuk, dan susu lebih banyak</span><span>* gula: normal 2 · sedikit 1 · tanpa 0 (aren: pump)</span>' +
        '<span>1 shot = 30 ml · ketuk termos/susu = 10 ml</span></div>' +
        '<table class="book"><thead><tr><th class="name">Minuman</th><th class="hot">🔥 Panas · Reguler</th><th class="hot">🔥 Panas · Large</th>' +
        '<th class="ice">🧊 Es · Reguler</th><th class="ice">🧊 Es · Large</th></tr></thead><tbody id="bookRows"></tbody></table>' +
        '<p style="text-align:center;margin:10px 0 0"><button class="primary close">Tutup</button></p></div>';
      $('stage').appendChild(ov); ov.querySelector('.close').onclick = function () { ov.classList.add('hidden'); };
    }
    $('bookRows').innerHTML = rows; ov.classList.remove('hidden'); restart(ov, 'x');
  }

  /* ---------- wiring ---------- */
  $('btnServe').onclick = serve;
  $('btnTrash').onclick = function () {
    if (!G.cup || G.busy) return;
    $('cupWrap').animate([{ transform: 'none' }, { transform: 'translate(-30px,20px) rotate(-70deg)', opacity: 0 }], { duration: 300 })
      .onfinish = function () { G.cup = null; render(); };
    sfx('pour', 0.3); toast('Dibuang. Pilih cangkir lagi.');
  };
  $('btnNext').onclick = function () { $('result').classList.add('hidden'); G.busy = false; nextCustomer(); };
  $('btnStart').onclick = startShift;
  $('btnAgain').onclick = startShift;
  $('btnHome').onclick = function () { $('end').classList.add('hidden'); showBest(); $('title').classList.remove('hidden'); };
  $('btnHow').onclick = function () { $('how').classList.remove('hidden'); };
  $('btnCredits').onclick = function () { $('credits').classList.remove('hidden'); };
  $('btnTut').onclick = function () { store.tutorial = !tutorialOn(); save(); paintTutBtn(); sfx('tap', 0.4); };
  Array.prototype.forEach.call(document.querySelectorAll('.overlay .close'), function (b) {
    b.onclick = function () { b.closest('.overlay').classList.add('hidden'); };
  });
  $('btnMusic').onclick = function () { audio.musicOn = !audio.musicOn; store.musicOn = audio.musicOn; save(); startAudio(); applyAudio(); };
  $('btnSfx').onclick = function () { audio.sfxOn = !audio.sfxOn; store.sfxOn = audio.sfxOn; save(); startAudio(); applyAudio(); };
  $('btnFull').onclick = function () {
    var el = document.documentElement;
    if (!document.fullscreenElement) (el.requestFullscreen || el.webkitRequestFullscreen || function () {}).call(el);
    else (document.exitFullscreen || function () {}).call(document);
  };
  document.addEventListener('pointerup', stopPour);
  window.addEventListener('blur', stopPour);
  if (location.search.indexOf('debug') >= 0) window.__B = { G: G, serve: serve, next: function () { $('btnNext').click(); }, sprite: drinkSprite, tutSteps: tutSteps };
  paintTutBtn(); showBest(); hud(); applyAudio(); render();
})();
