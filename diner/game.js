/* Dinner Dudu: Bubu cooks at a warung tenda, you play Dudu the server.
   Seat guests (tap guest, then table), take orders, bring tickets to Bubu, carry dishes, collect the bill.
   Design: claude/dinner-dudu-design.md. No dependencies; progress saved in localStorage. */
(function () {
  'use strict';

  /* ================= setup ================= */
  var cv = document.getElementById('game'), ctx = cv.getContext('2d');
  var VW = 960, VH = 540, RES = 2;
  ctx.setTransform(RES, 0, 0, RES, 0, 0);
  var TOUCH = window.matchMedia && matchMedia('(pointer: coarse)').matches;
  var INK = '#5A3A2E';
  var SPR = {"dudu-walk-front":{"w":113,"h":150,"n":8,"ms":110,"stride":0.022},"dudu-carry":{"w":135,"h":150,"n":2,"ms":110,"stride":0.097},"dudu-back":{"w":113,"h":150,"n":6,"ms":120,"stride":0.09},"dudu-happy":{"w":144,"h":150,"n":7,"ms":90},"dudu-dance":{"w":155,"h":150,"n":10,"ms":70},"dudu-dancing":{"w":128,"h":150,"n":6,"ms":100},"dudu-clap":{"w":127,"h":150,"n":12,"ms":90},"dudu-sad":{"w":124,"h":150,"n":12,"ms":90},"dudu-cry":{"w":152,"h":150,"n":3,"ms":100},"dudu-cry2":{"w":195,"h":150,"n":3,"ms":100},"dudu-tired":{"w":157,"h":150,"n":16,"ms":160},"dudu-butler":{"w":110,"h":170,"n":9,"ms":140},"bubu-cook":{"w":173,"h":170,"n":14,"ms":110},"bubu-noodle":{"w":196,"h":170,"n":14,"ms":83},"bubu-dough":{"w":172,"h":170,"n":4,"ms":70},"bubu-happy":{"w":130,"h":150,"n":10,"ms":160},"bubu-dance":{"w":125,"h":150,"n":12,"ms":93},"bubu-panic":{"w":107,"h":150,"n":12,"ms":90},"bubu-panic2":{"w":166,"h":150,"n":6,"ms":80},"bubu-angry":{"w":120,"h":150,"n":2,"ms":130},"bubu-cry":{"w":191,"h":150,"n":3,"ms":133},"bubu-tired":{"w":156,"h":150,"n":16,"ms":160},"bubu-wave":{"w":164,"h":150,"n":7,"ms":114},"hug":{"w":159,"h":150,"n":8,"ms":90},"peach-think":{"w":128,"h":120,"n":6,"ms":160},"peach-wave":{"w":149,"h":120,"n":10,"ms":100},"peach-eat":{"w":121,"h":120,"n":14,"ms":66},"peach-angry":{"w":125,"h":120,"n":15,"ms":133},"peach-happy":{"w":111,"h":120,"n":10,"ms":100},"peach-tired":{"w":96,"h":120,"n":16,"ms":200},"goma-think":{"w":124,"h":120,"n":11,"ms":200},"goma-wave":{"w":128,"h":120,"n":10,"ms":200},"goma-eat":{"w":133,"h":120,"n":11,"ms":100},"goma-angry":{"w":114,"h":120,"n":16,"ms":133},"goma-happy":{"w":156,"h":120,"n":16,"ms":200},"goma-tired":{"w":120,"h":120,"n":11,"ms":160},"dudu-side-r":{"w":106,"h":150,"n":6,"ms":110,"stride":0.079},"dudu-side-l":{"w":110,"h":150,"n":6,"ms":110,"stride":0.078}};
  var img = {};
  Object.keys(SPR).forEach(function (k) { var i = new Image(); i.src = 'sprites/' + k + '.webp'; img[k] = i; });

  /* ================= data ================= */
  var DISH = {
    esteh:    { name: 'Es teh manis',  t: 0,  price: 3,  st: 'drink' },
    esjeruk:  { name: 'Es jeruk',      t: 0,  price: 4,  st: 'drink' },
    indomie:  { name: 'Indomie telor', t: 4,  price: 7,  st: 'noodle' },
    nasgor:   { name: 'Nasi goreng',   t: 6,  price: 10, st: 'wok' },
    gorengan: { name: 'Gorengan',      t: 3,  price: 5,  st: 'dough' },
    sate:     { name: 'Sate ayam',     t: 8,  price: 14, st: 'dough' },
    soto:     { name: 'Soto ayam',     t: 7,  price: 12, st: 'noodle' },
    kopi:     { name: 'Kopi tubruk',   t: 2,  price: 5,  st: 'noodle' },
    martabak: { name: 'Martabak manis', t: 10, price: 18, st: 'dough' },
    pisgor:   { name: 'Pisang goreng', t: 3,  price: 5,  st: 'dough' },
    bakso:    { name: 'Bakso',         t: 6,  price: 11, st: 'noodle' },
    miayam:   { name: 'Mie ayam',      t: 6,  price: 11, st: 'noodle' },
    cendol:   { name: 'Es cendol',     t: 0,  price: 5,  st: 'drink' },
    roti:     { name: 'Roti bakar',    t: 5,  price: 9,  st: 'dough' },
    kelapa:   { name: 'Es kelapa muda', t: 0, price: 6,  st: 'drink' },
    geprek:   { name: 'Ayam geprek',   t: 7,  price: 13, st: 'wok' }
  };
  var TYPES = {
    anak:    { label: 'Anak',    secs: 6,  tip: 0, scale: 0.82, size: 1 },
    pegawai: { label: 'Pegawai', secs: 8,  tip: 1, scale: 1,    size: 1 },
    pasangan:{ label: 'Pasangan', secs: 8, tip: 1, scale: 1,    size: 2 },
    ojol:    { label: 'Ojol',    secs: 5,  tip: 4, scale: 1,    size: 1, takeaway: true },
    blogger: { label: 'Blogger', secs: 12, tip: 10, scale: 1,   size: 1 }
  };
  var NIGHTS = [
    { tables: 3, types: ['anak', 'pegawai'], menu: ['esteh', 'indomie', 'nasgor', 'pisgor'], goals: [50, 80, 110], every: 11.5, rush: 30 },
    { tables: 4, types: ['anak', 'pegawai', 'pasangan'], menu: ['esteh', 'indomie', 'nasgor', 'pisgor', 'esjeruk', 'gorengan', 'sate', 'bakso'], goals: [75, 120, 165], every: 10.5, rush: 30 },
    { tables: 5, types: ['anak', 'pegawai', 'pasangan', 'ojol'], menu: ['esteh', 'indomie', 'nasgor', 'pisgor', 'esjeruk', 'gorengan', 'sate', 'bakso', 'soto', 'kopi', 'miayam', 'cendol'], goals: [85, 135, 185], every: 10, rush: 35 },
    { tables: 6, types: ['anak', 'pegawai', 'pasangan', 'ojol', 'blogger'], menu: ['esteh', 'indomie', 'nasgor', 'pisgor', 'esjeruk', 'gorengan', 'sate', 'bakso', 'soto', 'kopi', 'miayam', 'cendol', 'martabak', 'roti', 'kelapa'], goals: [95, 150, 210], every: 9.5, rush: 40 },
    { tables: 6, types: ['anak', 'pegawai', 'pasangan', 'ojol', 'blogger'], menu: Object.keys(DISH), goals: [110, 175, 245], every: 9, rush: 40, rain: true }
  ];
  var UPG = [
    { id: 'kompor', icon: '🔥', name: 'Kompor kedua', desc: 'Bubu bisa masak 2 pesanan sekaligus.', cost: 150 },
    { id: 'sandal', icon: '🛼', name: 'Sandal roda', desc: 'Dudu jalan 25% lebih cepat.', cost: 80 },
    { id: 'bantal', icon: '🪑', name: 'Bantal empuk', desc: 'Hati tamu di meja berkurang 20% lebih lambat.', cost: 80 },
    { id: 'toples', icon: '🫙', name: 'Toples tip', desc: '+1 koin di setiap tagihan.', cost: 60 },
    { id: 'lampu', icon: '🏮', name: 'Lampu hias', desc: 'Antrean sabar 30% lebih lama.', cost: 60 },
    { id: 'nampan', icon: '\uD83C\uDF7D\uFE0F', name: 'Nampan besar', desc: 'Dudu bisa membawa 3 piring sekaligus.', cost: 160 },
    { id: 'kipas', icon: '\uD83C\uDF2C\uFE0F', name: 'Kipas angin', desc: 'Tamu makan 30% lebih cepat, meja cepat kosong.', cost: 90 },
    { id: 'termos', icon: '\uD83E\uDDCA', name: 'Termos besar', desc: 'Menuang minuman jadi instan.', cost: 70 },
    { id: 'papan', icon: '\uD83D\uDCCB', name: 'Papan menu', desc: 'Tamu memilih menu 50% lebih cepat.', cost: 70 },
    { id: 'radio', icon: '\uD83D\uDCFB', name: 'Radio dangdut', desc: '+1 koin di setiap bonus kombo.', cost: 90 }
  ];
  var HINTS = [
    'Ikuti panah warna-warni. Panah menunjuk ke tempat Dudu harus pergi.',
    'Dudu bisa bawa 2 piring sekaligus. Ambil dua, lalu antar.',
    'Kamu boleh ketuk 3 tempat berturut-turut. Dudu kerjakan satu per satu.',
    'Taruh tamu di bantal yang warnanya sama dengan titik di dekatnya. Tamu jadi lebih senang!',
    'Makanan yang goyang-goyang hampir gosong. Cepat ambil!',
    'Jangan biarkan tamu menunggu lama di antrean. Cepat dudukkan ya.',
    'Mau belajar lagi? Tekan Menu, lalu Belajar main.'
  ];
  var CUSH = ['#ff9fb8', '#8fd3a8', '#ffd36b', '#8fc3f0', '#c9a6f0', '#ffb38a'];
  var TABLES = [{ x: 370, y: 290 }, { x: 545, y: 290 }, { x: 720, y: 290 }, { x: 370, y: 462 }, { x: 545, y: 462 }, { x: 720, y: 462 }];
  var LAYOUT = { 3: [0, 2, 4], 4: [0, 2, 3, 5], 5: [0, 1, 2, 3, 5], 6: [0, 1, 2, 3, 4, 5] };
  var QUEUE = [{ x: 900, y: 175 }, { x: 900, y: 275 }, { x: 900, y: 375 }, { x: 900, y: 475 }];
  var SLOTS = [{ x: 52, y: 322 }, { x: 108, y: 322 }, { x: 164, y: 322 }, { x: 220, y: 322 }];
  var STAND = { board: { x: 300, y: 250 }, counter: { x: 300, y: 345 }, cooler: { x: 170, y: 470 } };
  var NIGHT_LEN = 180, CLOSE_MAX = 40;

  /* ================= save ================= */
  var COS = [
    { id: 'lampion', name: '\uD83C\uDFEE Lampion merah', need: 100 },
    { id: 'tenda', name: '\u26FA Tenda oranye', need: 200 },
    { id: 'topi', name: '\uD83E\uDDD1\u200D\uD83C\uDF73 Topi koki Dudu', need: 300 },
    { id: 'pelangi', name: '\uD83C\uDF08 Lampu pelangi', need: 400 },
    { id: 'salju', name: '\u2744\uFE0F Malam bersalju', need: 500 },
    { id: 'kembang', name: '\uD83C\uDF86 Kembang api', need: 650 },
    { id: 'bulan', name: '\uD83C\uDF15 Bulan purnama', need: 800 },
    { id: 'mahkota', name: '\uD83D\uDC51 Mahkota Dudu', need: 1000 }
  ];
  var save = { stars: [0, 0, 0, 0, 0], bank: 0, upg: {}, endless: 0, cos: {} };
  try { var s0 = JSON.parse(localStorage.getItem('diner-save') || 'null'); if (s0) save = Object.assign(save, s0); if (!save.cos) save.cos = {}; } catch (e) {}
  function persist() {
    try {
      localStorage.setItem('diner-save', JSON.stringify(save));
      var best = Math.max(+localStorage.getItem('bw-arcade-diner') || 0, lastBest || 0);
      localStorage.setItem('bw-arcade-diner', String(best));
    } catch (e) {}
  }
  var lastBest = 0;

  /* ================= sound ================= */
  var ac = null, master = null, musicGain = null, buf = {}, muted = false, musicOn = true, loops = {};
  try { muted = localStorage.getItem('diner-mute') === '1'; musicOn = localStorage.getItem('diner-music') !== '0'; } catch (e) {}
  var SND = ['bell', 'coins', 'ding', 'giggle', 'ice', 'nom', 'plate', 'step', 'yay', 'sizzle', 'ambience', 'rain', 'lofi'];
  function audio() {
    if (!ac) {
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
      master = ac.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ac.destination);
      musicGain = ac.createGain(); musicGain.gain.value = musicOn ? 0.12 : 0; musicGain.connect(master);
      SND.forEach(function (k) { load(k, 'sounds/' + k + '.mp3'); });
      load('dudidamdam', '../bubu/sounds/dudidamdam.mp3'); load('tatalala', '../bubu/sounds/tatalala.mp3');
    }
    if (ac.state === 'suspended') ac.resume();
  }
  function load(k, url) {
    fetch(url).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); })
      .then(function (a) { return new Promise(function (ok, no) { ac.decodeAudioData(a, ok, no); }); })
      .then(function (b) { buf[k] = b; syncLoops(); }).catch(function () {});
  }
  var lastPlay = {};
  function play(k, vol, gap) {
    if (!ac || !buf[k]) return;
    var now = ac.currentTime; if (gap && lastPlay[k] && now - lastPlay[k] < gap) return; lastPlay[k] = now;
    var s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf[k]; g.gain.value = vol == null ? 0.7 : vol;
    s.connect(g); g.connect(master); s.start();
  }
  function loop(k, want, vol, bus) {
    if (!ac) return;
    var L = loops[k];
    if (want && !L && buf[k]) {
      var s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf[k]; s.loop = true; g.gain.value = 0;
      s.connect(g); g.connect(bus || master); s.start(); L = loops[k] = { s: s, g: g };
    }
    if (L) {
      var target = want ? vol : 0;
      L.g.gain.setTargetAtTime(target, ac.currentTime, 0.4);
      if (!want) { L.s.stop(ac.currentTime + 2); delete loops[k]; }
    }
  }
  function syncLoops() {
    var playing = state === 'play' || state === 'closing';
    loop('ambience', playing, 1.6);
    loop('lofi', (state !== 'title' || true) && playing, 1, musicGain);
    loop('sizzle', playing && kitchen && kitchen.cooking.length > 0, 1.2);
    loop('rain', playing && night && night.rainOn, 0.8);
  }
  var soundBtn = document.getElementById('btn-sound'), musicBtn = document.getElementById('btn-music');
  function paintAudio() {
    soundBtn.innerHTML = muted ? '&#x1F507;' : '&#x1F50A;';
    musicBtn.classList.toggle('off', !musicOn);
  }
  paintAudio();
  soundBtn.addEventListener('click', function () {
    muted = !muted; audio(); if (master) master.gain.value = muted ? 0 : 1; if (muted) hush();
    try { localStorage.setItem('diner-mute', muted ? '1' : '0'); } catch (e) {} paintAudio(); soundBtn.blur();
  });
  musicBtn.addEventListener('click', function () {
    musicOn = !musicOn; audio(); if (musicGain) musicGain.gain.value = musicOn ? 0.12 : 0;
    try { localStorage.setItem('diner-music', musicOn ? '1' : '0'); } catch (e) {} paintAudio(); musicBtn.blur();
  });

  /* ================= game state ================= */
  var state = 'title', paused = false, T = 0;
  var night, nightIdx = 0, endless = false;
  var groups, tables, dudu, kitchen, counter, drinkQ, floats, combo, stats, selected, tutorial, bubuMood;
  var lesson = null;   // guided practice round (Belajar main), see LESSON below
  var gid = 0;
  bubuMood = { k: null, t: 0 }; floats = [];

  function startNight(i, isEndless, isLesson) {
    endless = !!isEndless; nightIdx = i;
    var cfg = isLesson ? { tables: 3, types: ['anak'], menu: ['esteh', 'indomie'], goals: [0, 0, 0], every: 999, rush: 0 }
      : endless ? { tables: 6, types: Object.keys(TYPES), menu: Object.keys(DISH), goals: [0, 0, 0], every: 9, rush: 0 } : NIGHTS[i];
    night = { cfg: cfg, t: 0, coins: 0, spawnT: 1.5, closing: false, closeT: 0, rainOn: false, lost: 0, every: cfg.every };
    groups = []; floats = []; drinkQ = []; selected = null; combo = { kind: '', n: 0 };
    stats = { served: 0, angry: 0, best: 0 };
    tables = LAYOUT[cfg.tables].map(function (ti, k) { var p = TABLES[ti]; return { x: p.x, y: p.y, cush: CUSH[k], g: null }; });
    dudu = { x: 300, y: 330, tx: 300, ty: 330, queue: [], hands: [], tickets: [], busy: 0, react: null, reactT: 0, face: 1, stepT: 0, pour: 0 };
    kitchen = { q: [], cooking: [], burners: save.upg.kompor ? 2 : 1 };
    counter = [null, null, null, null];
    bubuMood = { k: null, t: 0 };
    tutorial = (!endless && !isLesson && i === 0) ? { seen: {} } : null;
    state = 'play'; paused = false;
    hidePanels(); syncLoops();
    lesson = null; $('btn-skip').hidden = !isLesson;
    if (isLesson) { lesson = { i: -1, anyT: 0, tapped: false, nudgeT: 0, nudgeSaid: -9 }; nextStep(); return; }
    toast(endless ? 'Mode tanpa batas! Jangan sampai 3 tamu marah.' : 'Malam ' + (i + 1) + ' · target ' + cfg.goals[0] + ' koin');
  }

  /* ---------- guests ---------- */
  function spawnGroup() {
    if (groups.filter(function (g) { return g.st === 'queue'; }).length >= 4) return;
    var types = night.cfg.types, type = types[Math.floor(Math.random() * types.length)], ty = TYPES[type];
    var who = ty.size === 2 ? ['peach', 'goma'] : [Math.random() < 0.5 ? 'peach' : 'goma'];
    var g = {
      id: ++gid, type: type, who: who, st: 'queue', hearts: 5, drain: 0, qT: 36 * (save.upg.lampu ? 1.3 : 1), qMax: 0,
      color: Math.floor(Math.random() * tables.length), table: null, orders: [], served: [], t: 0, x: 980, y: 0, alpha: 1, hop: 0
    };
    g.qMax = g.qT;
    groups.push(g); play('bell', 0.35, 0.6);
    tip('arrive', 'Ada tamu! Tarik tamunya ke meja kosong.');
  }
  function queueIndex(g) { return groups.filter(function (o) { return o.st === 'queue'; }).indexOf(g); }
  var EASE = [2.1, 1.85, 1.6, 1.45, 1.3];
  function secsPerHeart(g) { return TYPES[g.type].secs * (endless ? 1.3 : EASE[nightIdx]) * (g.table && save.upg.bantal ? 1.25 : 1); }

  function seat(g, t) {
    if (t.g || g.st !== 'queue') return false;
    t.g = g; g.table = t; g.st = 'read'; g.t = (2 + Math.random() * 2) * (save.upg.papan ? 0.5 : 1); g.drain = 0; g.fromX = g.x; g.fromY = g.y + 20; g.walk = 0.55;
    if (CUSH[g.color] === t.cush) { addHeart(g, 1); floatAt(t.x, t.y - 120, '+1 ♥ warna cocok!', '#ff6b8b'); }
    doCombo('seat');
    return true;
  }
  function makeOrders(g) {
    var menu = night.cfg.menu, n = g.who.length;
    g.orders = []; g.served = [];
    if (g.forced) { g.orders = [g.forced]; g.served = [false]; return; }
    for (var k = 0; k < n; k++) {
      var drinkChance = 0.3, d;
      var drinks = menu.filter(function (m) { return DISH[m].st === 'drink'; }), foods = menu.filter(function (m) { return DISH[m].st !== 'drink'; });
      d = (Math.random() < drinkChance && drinks.length) ? drinks[Math.floor(Math.random() * drinks.length)] : foods[Math.floor(Math.random() * foods.length)];
      g.orders.push(d); g.served.push(false);
    }
  }
  function addHeart(g, n) { g.hearts = Math.max(0, Math.min(5, g.hearts + n)); g.drain = 0; }
  function stormOut(g) {
    g.st = 'angry'; g.t = 1.4; stats.angry++; night.lost++;
    floatAt(g.table ? g.table.x : g.x, (g.table ? g.table.y : g.y) - 120, 'Huh! Kelamaan!', '#ff5a5a');
    purge(g); setReact(Math.random() < 0.5 ? 'dudu-sad' : 'dudu-cry2', 1.6); if (Math.random() < 0.4) setBubu('bubu-cry', 1.2);
    if (endless && night.lost >= 3) night.closing = true, night.closeT = CLOSE_MAX;
  }
  function purge(g) {
    kitchen.q = kitchen.q.filter(function (o) { return o.g !== g; });
    kitchen.cooking = kitchen.cooking.filter(function (o) { return o.g !== g; });
    counter = counter.map(function (o) { return o && o.g === g ? null : o; });
    drinkQ = drinkQ.filter(function (o) { return o.g !== g; });
    dudu.hands = dudu.hands.filter(function (o) { return o.g !== g; });
    dudu.tickets = dudu.tickets.filter(function (o) { return o.g !== g; });
  }
  function leave(g) {
    if (g.table && g.table.g === g) g.table.g = null;
    groups.splice(groups.indexOf(g), 1);
    if (selected === g) selected = null;
  }

  function stepGroups(dt) {
    groups.slice().forEach(function (g) {
      g.hop = Math.max(0, g.hop - dt * 3); if (g.walk > 0) g.walk = Math.max(0, g.walk - dt);
      if (g.st === 'queue') {
        var i = queueIndex(g), q = QUEUE[i] || QUEUE[3];
        var mv = (q.x - g.x) * Math.min(1, dt * 5); g.x += mv; g.y = q.y; g.stepping = Math.abs(mv) > 0.15;
        if (!lesson) g.qT -= dt;
        if (g.qT <= 0) { g.st = 'gone'; g.t = 1; night.lost += 0; floatAt(g.x, g.y - 80, 'Pergi...', '#ffffff'); if (selected === g) selected = null; }
        return;
      }
      if (g.st === 'gone' || g.st === 'angry' || g.st === 'happy') {
        g.t -= dt; g.alpha = Math.max(0, g.t);
        if (g.t <= 0) leave(g);
        return;
      }
      g.t -= dt;
      var waiting = g.st === 'order' || g.st === 'food' || g.st === 'bill';
      if (waiting && !lesson) {
        g.drain += dt;
        if (g.drain >= secsPerHeart(g)) { g.drain = 0; g.hearts--; if (g.hearts <= 0) { stormOut(g); return; } }
      }
      if (g.st === 'read' && g.t <= 0) { g.st = 'order'; makeOrders(g); tip('order', 'Tamu mau pesan. Ketuk mejanya!'); }
      if (g.st === 'eat' && g.t <= 0) {
        g.st = 'bill'; tip('bill', 'Tamu mau bayar. Ketuk mejanya!');
      }
    });
  }

  /* ---------- kitchen ---------- */
  function dropTickets() {
    if (!dudu.tickets.length) return;
    dudu.tickets.forEach(function (o) {
      if (DISH[o.d].st === 'drink') drinkQ.push(o); else kitchen.q.push(o);
    });
    dudu.tickets = [];
    floatAt(STAND.board.x - 70, STAND.board.y - 130, 'Tiket diterima!', '#ffd36b');
    tip('cook', 'Bubu masak. Kalau makanan sudah jadi, ketuk makanannya.');
    if (drinkQ.length) tip('drink', 'Ada pesanan minum! Ketuk termos ES.');
  }
  function stepKitchen(dt) {
    while (kitchen.cooking.length < kitchen.burners && kitchen.q.length) { var o = kitchen.q.shift(); o.left = DISH[o.d].t; kitchen.cooking.push(o); }
    kitchen.cooking.slice().forEach(function (o) {
      o.left -= dt;
      if (o.left <= 0) {
        var free = counter.indexOf(null);
        if (free < 0) { o.left = 0; return; }
        counter[free] = { d: o.d, g: o.g, age: 0 };
        kitchen.cooking.splice(kitchen.cooking.indexOf(o), 1);
        play('ding', 0.45, 0.2);
      }
    });
    var shaking = false;
    counter.forEach(function (c, k) {
      if (!c) return;
      if (!lesson) c.age += dt;
      if (c.age > 10) shaking = true;
      if (c.age > 15) {                                   // burnt: throw away and cook again
        counter[k] = null;
        floatAt(SLOTS[k].x, SLOTS[k].y - 40, 'Gosong!', '#ff5a5a');
        setBubu('bubu-angry', 1.2);
        if (groups.indexOf(c.g) >= 0) { var lose = Math.random() < 0.5 ? 1 : 2; c.g.hearts = Math.max(1, c.g.hearts - lose); c.g.drain = 0; kitchen.q.unshift({ d: c.d, g: c.g }); if (c.g.table) floatAt(c.g.table.x, c.g.table.y - 140, '-' + lose + ' \u2665', '#ff5a5a'); }
      }
    });
    if (shaking && !bubuMood.k) setBubu(Math.floor(T / 3) % 2 ? 'bubu-panic2' : 'bubu-panic', 0.5);
  }

  /* ---------- Dudu ---------- */
  function cap() { return save.upg.nampan ? 3 : 2; }
  function speed() { return 250 * (save.upg.sandal ? 1.25 : 1); }
  function enqueue(a) {
    if (dudu.queue.length >= 3) { toast('Dudu sudah punya 3 tugas'); return; }
    var last = dudu.queue[dudu.queue.length - 1];
    if (last && last.k === a.k && last.ref === a.ref) return;
    dudu.queue.push(a);
  }
  function standFor(a) {
    if (a.k === 'table') return { x: a.ref.x - 92, y: a.ref.y + 18 };
    return STAND[a.k] || STAND.counter;
  }
  function stepDudu(dt) {
    if (dudu.reactT > 0) { dudu.reactT -= dt; if (dudu.reactT <= 0) dudu.react = null; }
    if (dudu.busy > 0) { dudu.busy -= dt; return; }
    var a = dudu.queue[0];
    dudu.moving = false;
    if (!a) return;
    var p = standFor(a), dx = p.x - dudu.x, dy = p.y - dudu.y, l = Math.hypot(dx, dy), s = speed() * dt;
    if (l > 2) {
      if (Math.abs(dx) > 4) dudu.face = dx < 0 ? -1 : 1;
      dudu.moving = true;
      dudu.dir = dy < -Math.abs(dx) * 1.2 ? 'up' : dy > Math.abs(dx) * 1.2 ? 'down' : 'side';
      var k = Math.min(1, s / l); dudu.x += dx * k; dudu.y += dy * k; dudu.dist = (dudu.dist || 0) + Math.min(s, l);
      dudu.stepT -= dt; if (dudu.stepT <= 0) { dudu.stepT = 0.32; play('step', 0.25); }
      return;
    }
    dudu.queue.shift(); act(a);
  }
  function act(a) {
    dudu.busy = 0.2;
    if (a.k === 'board' || a.k === 'counter' || a.k === 'cooler') dropTickets();
    if (a.k === 'counter') {
      var c = counter[a.slot];
      if (c && dudu.hands.length < cap()) {
        dudu.hands.push({ d: c.d, g: c.g }); counter[a.slot] = null;
        if (c.age <= 10) setBubu('bubu-happy', 1);
        tip('serve', 'Antar ke meja yang warnanya sama dengan bendera.');
      } else if (c) toast('Tangan Dudu penuh (maks. ' + cap() + ')');
      return;
    }
    if (a.k === 'cooler') {
      if (!drinkQ.length) { wrong('Belum ada pesanan minuman'); return; }
      if (dudu.hands.length >= cap()) { toast('Tangan Dudu penuh (maks. ' + cap() + ')'); return; }
      var o = drinkQ.shift(), fast = !!save.upg.termos; dudu.busy = fast ? 0.2 : 0.8; play('ice', 0.6);
      setTimeout(function () { if (groups.indexOf(o.g) >= 0) dudu.hands.push(o); }, fast ? 100 : 700);
      return;
    }
    if (a.k === 'table') {
      var t = a.ref, g = t.g;
      if (!g) return;
      if (g.st === 'order') {
        g.orders.forEach(function (d) { dudu.tickets.push({ d: d, g: g }); });
        g.st = 'food'; addHeart(g, 1); doCombo('order');
        if (TYPES[g.type].takeaway) floatAt(t.x, t.y - 120, 'Bungkus ya!', '#ffd36b');
        tip('ticket', 'Kasih kertas pesanan ke Bubu. Ketuk papan PESANAN.');
        return;
      }
      if (g.st === 'food') {
        var did = false;
        for (var i = 0; i < dudu.hands.length; i++) {
          var h = dudu.hands[i];
          if (h.g !== g) continue;
          var k = g.orders.findIndex(function (d, j) { return d === h.d && !g.served[j]; });
          if (k < 0) continue;
          g.served[k] = true; dudu.hands.splice(i, 1); i--; did = true; play('plate', 0.5);
        }
        if (!did) { floatAt(t.x, t.y - 120, '?', '#ffffff'); wrong('Makanan untuk meja ini belum dibawa'); return; }
        addHeart(g, 1); doCombo('serve');
        if (g.served.every(Boolean)) {
          if (TYPES[g.type].takeaway) { pay(g); return; }
          g.st = 'eat'; g.t = (4 + Math.random() * 2) * (save.upg.kipas ? 0.7 : 1); play('nom', 0.6);
        }
        return;
      }
      if (g.st === 'bill') { pay(g); return; }
      floatAt(t.x, t.y - 120, '...', '#ffffff'); wrong();
    }
  }
  function pay(g) {
    var bill = g.orders.reduce(function (s, d) { return s + DISH[d].price; }, 0);
    var tipc = g.hearts + TYPES[g.type].tip + (save.upg.toples ? 1 : 0);
    night.coins += bill + tipc; stats.served++;
    floatAt(g.table.x, g.table.y - 130, '+' + (bill + tipc) + ' koin', '#ffd36b', 18);
    play('coins', 0.6); if (tipc >= 6) play('giggle', 0.5);
    doCombo('bill');
    g.st = 'happy'; g.t = 0.9;
  }
  function doCombo(kind) {
    if (combo.kind === kind) combo.n++; else { combo.kind = kind; combo.n = 1; }
    stats.best = Math.max(stats.best, combo.n);
    if (combo.n >= 2 && kind !== 'seat') {
      var bonus = Math.min(4, combo.n - 1) + (save.upg.radio ? 1 : 0);
      night.coins += bonus;
      floatAt(dudu.x, dudu.y - 110, 'Kombo x' + combo.n + '  +' + bonus, '#71C5E8', 16);
      if (combo.n >= 3) { play('yay', 0.55, 1); setReact(Math.random() < 0.5 ? 'dudu-dance' : 'dudu-dancing', 1.3); }
      else setReact('dudu-happy', 0.8);
    }
  }
  function setReact(k, t) { dudu.react = k; dudu.reactT = t; }
  function setBubu(k, t) { bubuMood.k = k; bubuMood.t = t; }

  /* ---------- tutorial tips (night 1) ---------- */
  var tipT = 0, tipText = '';
  function tip(key, text) {
    if (!tutorial || tutorial.seen[key]) return;
    tutorial.seen[key] = true; tipText = text; tipT = 7; say(text);
  }

  /* ---------- Belajar main: a guided practice round for small kids ----------
     One guest at a time, nothing burns, nobody gets angry and the clock stands still.
     A big hand shows where to tap, everything else is dimmed, and each line is read aloud in Indonesian.
     A wrong tap never resets anything: the hand just wiggles and points again. */
  var voice = null;
  function pickVoice() {
    try { voice = speechSynthesis.getVoices().filter(function (v) { return /^(id|in)[-_]/i.test(v.lang); })[0] || null; } catch (e) {}
  }
  if ('speechSynthesis' in window) { pickVoice(); try { speechSynthesis.addEventListener('voiceschanged', pickVoice); } catch (e) {} }
  function say(text) {
    if (muted || !('speechSynthesis' in window)) return;
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text.replace(/[^\w\s.,!?'-]/g, ' '));
      u.lang = 'id-ID'; if (voice) u.voice = voice; u.rate = 0.92; u.pitch = 1.15;
      speechSynthesis.speak(u);
    } catch (e) {}
  }
  function hush() { try { if ('speechSynthesis' in window) speechSynthesis.cancel(); } catch (e) {} }

  function lessonGuest(who, order, ti) {
    spawnGroup();
    var g = groups[groups.length - 1];
    g.type = 'anak'; g.who = [who]; g.forced = order; g.lt = tables[ti]; g.color = ti;
    return g;
  }
  function L(k) { return lesson[k]; }
  function tableAim(ti) { var t = tables[ti]; return { x: t.x, y: t.y - 30, r: 78, hx: t.x, hy: t.y + 22, up: true }; }
  function isTable(h, ti) { return !!h && h.k === 'table' && h.t === tables[ti]; }
  function gone(g) { return g.st === 'happy' || groups.indexOf(g) < 0; }
  function slotOf(g) { for (var j = 0; j < counter.length; j++) if (counter[j] && counter[j].g === g) return j; return -1; }

  // each step: say = what Dudu says; any = tap anywhere to go on; wait = just watch;
  // aim = where the hand points; ok = which tap is allowed; done = when the step is finished
  var LESSON = [
    { say: 'Halo! Aku Dudu. Ayo bantu aku jualan! Ketuk yang ditunjuk tangan ya.', any: true,
      enter: function () { setReact('dudu-happy', 2.5); } },
    { say: 'Ada tamu datang! Ketuk tamunya.',
      enter: function () { lesson.gA = lessonGuest('peach', 'indomie', 0); },
      ready: function () { return L('gA').x < 915; },
      aim: function () { var g = L('gA'); return { x: g.x, y: g.y - 20, r: 62, hx: g.x, hy: g.y + 30, up: true }; },
      ok: function (h) { return !!h && h.k === 'guest' && h.g === L('gA'); },
      done: function () { return selected === L('gA') || L('gA').st !== 'queue'; } },
    { say: 'Sekarang ketuk meja ini. Tamu duduk di sini.',
      aim: function () { return tableAim(0); }, ok: function (h) { return isTable(h, 0); },
      done: function () { return !!L('gA').table; } },
    { say: 'Tamu sedang lihat menu. Tunggu sebentar ya.', wait: true,
      done: function () { return L('gA').st === 'order'; } },
    { say: 'Tamu mau pesan! Ketuk mejanya.',
      aim: function () { return tableAim(0); }, ok: function (h) { return isTable(h, 0); },
      done: function () { return L('gA').st !== 'order'; } },
    { say: 'Dudu bawa kertas pesanan. Ketuk papan, kasih ke Bubu.',
      aim: function () { return { x: 218, y: 190, r: 62, hx: 218, hy: 232, up: true }; },
      ok: function (h) { return !!h && (h.k === 'board' || (h.k === 'slot' && !counter[h.j])); },
      done: function () { return !dudu.tickets.length; } },
    { say: 'Bubu sedang masak Indomie. Tunggu ya.', wait: true,
      done: function () { return slotOf(L('gA')) >= 0; } },
    { say: 'Makanannya sudah jadi! Ketuk makanannya.',
      aim: function () { var j = slotOf(L('gA')); return j < 0 ? null : { x: SLOTS[j].x, y: SLOTS[j].y - 6, r: 40 }; },
      ok: function (h) { return !!h && h.k === 'slot' && !!counter[h.j] && counter[h.j].g === L('gA'); },
      done: function () { return dudu.hands.some(function (o) { return o.g === L('gA'); }); } },
    { say: 'Antar makanannya ke meja tamu.',
      aim: function () { return tableAim(0); }, ok: function (h) { return isTable(h, 0); },
      done: function () { return L('gA').st === 'eat'; } },
    { say: 'Nyam nyam! Tamu sedang makan.', wait: true,
      done: function () { return L('gA').st === 'bill'; } },
    { say: 'Tamu sudah kenyang dan mau bayar. Ketuk mejanya!',
      aim: function () { return tableAim(0); }, ok: function (h) { return isTable(h, 0); },
      done: function () { return gone(L('gA')); } },
    { say: 'Hore! Kamu dapat koin! Makin cepat, makin banyak koinnya.', any: true,
      enter: function () { setReact('dudu-dance', 2.5); play('yay', 0.6); } },
    { say: 'Ada tamu lagi! Kali ini tarik tamunya ke meja pakai jari.', drag: true,
      enter: function () { lesson.gB = lessonGuest('goma', 'esteh', 1); },
      ready: function () { return L('gB').x < 915; },
      aim: function () { var g = L('gB'); return selected === g ? tableAim(1) : { x: g.x, y: g.y - 20, r: 62, hx: g.x, hy: g.y + 30, up: true, to: tableAim(1) }; },
      ok: function (h) { var g = L('gB'); return !!h && ((h.k === 'guest' && h.g === g) || (selected === g && isTable(h, 1))); },
      done: function () { return !!L('gB').table; } },
    { say: 'Lihat hati merah di atas tamu. Kalau tamu menunggu lama, hatinya habis dan tamu marah. Jadi harus cepat ya!', any: true,
      aim: function () { var t = tables[1]; return { x: t.x, y: t.y - 108, r: 56, noHand: true }; } },
    { say: 'Tunggu tamu pilih menu.', wait: true,
      done: function () { return L('gB').st === 'order'; } },
    { say: 'Tamu mau pesan. Ketuk mejanya!',
      aim: function () { return tableAim(1); }, ok: function (h) { return isTable(h, 1); },
      done: function () { return L('gB').st !== 'order'; } },
    { say: 'Tamu pesan es teh. Minuman dibuat Dudu sendiri. Ketuk termos ES.',
      aim: function () { return { x: 83, y: 432, r: 58 }; }, ok: function (h) { return !!h && h.k === 'cooler'; },
      done: function () { return dudu.hands.some(function (o) { return o.g === L('gB'); }); } },
    { say: 'Antar es tehnya ke meja tamu.',
      aim: function () { return tableAim(1); }, ok: function (h) { return isTable(h, 1); },
      done: function () { return L('gB').st === 'eat'; } },
    { say: 'Segarnya! Tamu sedang minum.', wait: true,
      done: function () { return L('gB').st === 'bill'; } },
    { say: 'Ketuk mejanya untuk terima uangnya.',
      aim: function () { return tableAim(1); }, ok: function (h) { return isTable(h, 1); },
      done: function () { return gone(L('gB')); } },
    { say: 'Kamu hebat! Sekarang kamu siap buka warung sendiri. Kalau bingung, ikuti panah warna-warni ya!', any: true, last: true,
      enter: function () { setReact('hug', 3); setBubu('bubu-dance', 3); play('dudidamdam', 0.6); } }
  ];

  function aimOf(st) { return st && st.aim && (!st.ready || st.ready()) ? st.aim() : null; }
  function nextStep() {
    lesson.i++; lesson.anyT = 0; lesson.tapped = false; selected = selected && lesson.i === 2 ? selected : null;
    var st = LESSON[lesson.i];
    if (st.enter) st.enter();
    say(st.say);
  }
  function stepLesson(dt) {
    lesson.anyT += dt; if (lesson.nudgeT > 0) lesson.nudgeT -= dt;
    var st = LESSON[lesson.i];
    if (st.done && st.done()) nextStep();
  }
  function nudge() {
    if (!lesson) return;
    lesson.nudgeT = 0.7; lesson.tapped = false; play('step', 0.5);
    if (T - lesson.nudgeSaid > 4) { lesson.nudgeSaid = T; say('Bukan itu. Ketuk yang ditunjuk tangan ya.'); }
  }
  function finishLesson() {
    if (!lesson) return;
    save.tut = true; persist(); hush();
    lesson = null; $('btn-skip').hidden = true; state = 'lessonEnd'; syncLoops(); if (night) night.t = 0;
    show('p-lesson');
  }
  var BUBBLE = { x: 150, y: 52, w: 660, h: 88 };
  // returns true when the lesson used up the tap; false lets the game handle it as usual
  function lessonTap(p, h) {
    var st = LESSON[lesson.i];
    if (p.x > BUBBLE.x && p.x < BUBBLE.x + BUBBLE.w && p.y > BUBBLE.y && p.y < BUBBLE.y + BUBBLE.h) { say(st.say); return true; }
    if (st.any) { if (lesson.anyT > 0.8) { if (st.last) finishLesson(); else nextStep(); } return true; }
    if (st.wait || lesson.tapped || (st.ready && !st.ready())) return true;
    if (st.ok(h)) { if (!st.drag) lesson.tapped = true; return false; }
    nudge(); return true;
  }

  function wrapLines(s, size, maxW) {
    ctx.font = '700 ' + size + 'px Inter, system-ui, sans-serif';
    var words = s.split(' '), lines = [], cur = '';
    words.forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; });
    if (cur) lines.push(cur);
    return lines;
  }
  // a white cartoon glove pointing down, fingertip at (0, 0)
  function drawHand(x, y, press, up) {
    var sc = 1.25 - press * 0.12;
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, up ? -sc : sc);
    ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
    rr(-7, -46, 14, 44, 7); ctx.fill(); ctx.stroke();                               // pointing finger
    rr(-20, -78, 40, 38, 13); ctx.fill(); ctx.stroke();                             // palm
    [-13, 13].forEach(function (fx) { ctx.beginPath(); ctx.arc(fx, -40, 7, 0, 7); ctx.fill(); ctx.stroke(); });   // curled fingers
    ctx.save(); ctx.translate(20, -62); ctx.rotate(-0.5); rr(-5, -4, 11, 22, 5); ctx.fill(); ctx.stroke(); ctx.restore();   // thumb
    ctx.fillStyle = '#71C5E8'; ctx.fillRect(-20, -82, 40, 8); ctx.strokeRect(-20, -82, 40, 8);                       // cuff
    ctx.restore();
  }
  function drawLesson() {
    var st = LESSON[lesson.i], a = aimOf(st);
    var showHand = a && !lesson.tapped && !st.wait;
    // dim everything except the spot to tap
    if (a && (showHand || a.noHand)) {
      ctx.save(); ctx.fillStyle = 'rgba(4,26,64,.5)'; ctx.beginPath(); ctx.rect(0, 0, VW, VH);
      ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2, true);
      if (a.to) { ctx.moveTo(a.to.x + a.to.r, a.to.y); ctx.arc(a.to.x, a.to.y, a.to.r, 0, Math.PI * 2, true); }
      ctx.fill('evenodd'); ctx.restore();
      var pulse = (T * 1.6) % 1;
      ctx.strokeStyle = 'rgba(255,211,107,' + (1 - pulse) + ')'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(a.x, a.y, a.r * (0.7 + pulse * 0.4), 0, 7); ctx.stroke();
    }
    if (showHand && !a.noHand) {
      var nx = lesson.nudgeT > 0 ? Math.sin(T * 40) * 8 : 0;
      if (a.to) {                                   // drag demo: the hand slides from the guest to the table
        var k = Math.min(1, ((T * 0.6) % 1) * 1.4), e = k * k * (3 - 2 * k);
        var gx = a.x + (a.to.x - a.x) * e, gy = a.y + (a.to.y - a.y) * e;
        if (k > 0.02 && k < 1) { ctx.globalAlpha = 0.55; spr(guestSprite(L('gB'), 'goma'), gx, gy + 40, 66); ctx.globalAlpha = 1; }
        drawHand(gx + nx, gy + 50, k > 0.02 && k < 1 ? 1 : 0, true);
      } else {
        var press = Math.max(0, Math.sin(T * 5)), dir = a.up ? -1 : 1;
        drawHand((a.hx != null ? a.hx : a.x) + nx, (a.hy != null ? a.hy : a.y) - dir * (10 - press * 10), press, a.up);
      }
    }
    // speech bubble with Dudu
    var B = BUBBLE;
    ctx.fillStyle = '#fff7f0'; rr(B.x, B.y, B.w, B.h, 18); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    spr('dudu-happy', B.x + 46, B.y + B.h - 4, 78);
    var lines = wrapLines(st.say, 19, B.w - 150), lh = 24, y0 = B.y + B.h / 2 - (lines.length - 1) * lh / 2;
    lines.slice(0, 3).forEach(function (s, i) { txt(s, B.x + 94, y0 + i * lh, 19, INK, 'left', false); });
    // speaker icon: tap the bubble to hear it again
    var sx = B.x + B.w - 34, sy = B.y + B.h / 2;
    ctx.fillStyle = '#0857C3'; ctx.beginPath(); ctx.arc(sx, sy, 20, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(sx - 9, sy - 5); ctx.lineTo(sx - 4, sy - 5); ctx.lineTo(sx + 3, sy - 11); ctx.lineTo(sx + 3, sy + 11); ctx.lineTo(sx - 4, sy + 5); ctx.lineTo(sx - 9, sy + 5); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sx + 4, sy, 7, -0.8, 0.8); ctx.stroke(); ctx.beginPath(); ctx.arc(sx + 4, sy, 12, -0.8, 0.8); ctx.stroke();
    if (st.wait) txt('Tunggu ya...', B.x + B.w / 2, B.y + B.h + 18, 15, '#fff', 'center');
    if (st.any && lesson.anyT > 0.8) txt('Ketuk di mana saja untuk lanjut  ▶', VW / 2, 512 - Math.abs(Math.sin(T * 3)) * 6, 20, '#ffd36b', 'center');
  }

  /* ================= update ================= */
  function update(dt) {
    T += dt;
    if (bubuMood.t > 0) { bubuMood.t -= dt; if (bubuMood.t <= 0) bubuMood.k = null; }
    floats.forEach(function (f) { f.t -= dt; f.y -= 26 * dt; }); floats = floats.filter(function (f) { return f.t > 0; });
    if (tipT > 0) tipT -= dt;
    if (state !== 'play' && state !== 'closing') return;
    if (paused) return;
    night.t += dt;
    if (lesson) stepLesson(dt);
    else if (!night.closing) {
      var minute = night.t / NIGHT_LEN * 240;               // 18:00 -> 22:00
      var rush = !endless && minute > 120 && minute < 120 + night.cfg.rush / NIGHT_LEN * 240;
      if (night.cfg.rain && minute > 180 && !night.rainOn) { night.rainOn = true; toast('Hujan! Semua orang berteduh di warung...'); syncLoops(); }
      var every = endless ? Math.max(3, night.every - Math.floor(night.t / 60) * 0.8) : night.every;
      if (rush) every /= 1.5; if (night.rainOn && minute < 200) every /= 1.5;
      if (rush && !night.rushSaid) { night.rushSaid = true; toast('Jam ramai! Tamu datang lebih cepat'); play('bell', 0.5); }
      night.spawnT -= dt;
      if (night.spawnT <= 0) { spawnGroup(); night.spawnT = every * (0.75 + Math.random() * 0.5); }
      if (!endless && night.t >= NIGHT_LEN) {
        night.closing = true; night.closeT = 0; toast('Jam 22:00, warung tutup! Layani tamu yang tersisa.');
        groups.filter(function (g) { return g.st === 'queue'; }).forEach(function (g) { g.st = 'gone'; g.t = 1; });
      }
    } else {
      night.closeT += dt;
      var busy = groups.some(function (g) { return g.st !== 'gone' && g.st !== 'angry' && g.st !== 'happy'; });
      if (!busy || night.closeT >= CLOSE_MAX) { endNight(); return; }
    }
    stepGroups(dt); stepKitchen(dt); stepDudu(dt);
    if (Math.floor(T * 2) !== Math.floor((T - dt) * 2)) syncLoops();
    if (Math.random() < dt / 25 && kitchen.cooking.length) play('tatalala', 0.35, 20);
  }

  function endNight() {
    state = 'end'; syncLoops();
    var c = night.coins, stars = 0;
    if (!endless) { night.cfg.goals.forEach(function (gl) { if (c >= gl) stars++; }); }
    lastBest = c;
    save.bank += c;
    if (endless) {
      var before = save.endless; save.endless = Math.max(save.endless, c);
      COS.forEach(function (o) { if (before < o.need && save.endless >= o.need) { save.cos[o.id] = true; bgCache = null; setTimeout(function () { toast('Hiasan baru terbuka: ' + o.name + '!'); }, 900); } });
    }
    else save.stars[nightIdx] = Math.max(save.stars[nightIdx], stars);
    persist();
    $('end-title').textContent = endless ? 'Mode tanpa batas selesai' : (stars === 3 ? 'Malam sempurna!' : stars ? 'Warung tutup!' : 'Belum mencapai target...');
    $('end-stars').innerHTML = endless ? c + ' koin' : '★★★'.slice(0, stars) + '<span style="color:#d9c7bf">' + '★★★'.slice(stars) + '</span>';
    $('st-coins').textContent = c; $('st-served').textContent = stats.served; $('st-angry').textContent = stats.angry; $('st-combo').textContent = stats.best;
    var hint = $('end-hint');
    if (!endless && stars === 0) { hint.hidden = false; hint.innerHTML = '<b>Tips:</b> ' + HINTS[Math.floor(Math.random() * HINTS.length)]; }
    else hint.hidden = true;
    $('btn-next').hidden = !endless && stars === 0;
    $('btn-next').textContent = endless || nightIdx === 4 ? 'Ke menu' : 'Lanjut';
    $('btn-retry').textContent = stars === 0 && !endless ? 'Coba lagi' : 'Ulangi malam ini';
    endPose = stars === 3 ? 'win3' : stars ? 'win' : 'lose';
    if (stars === 3) play('dudidamdam', 0.6); else if (stars) play('yay', 0.6);
    show('p-end');
  }
  var endPose = 'win';

  /* ================= drawing ================= */
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function txt(s, x, y, size, col, align, stroke, weight) {
    ctx.font = (weight || 700) + ' ' + size + 'px Inter, system-ui, sans-serif'; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    if (stroke !== false) { ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, size / 5); ctx.strokeStyle = stroke || INK; ctx.strokeText(s, x, y); }
    ctx.fillStyle = col || '#fff'; ctx.fillText(s, x, y);
  }
  // draw an animated sprite, bottom-centre at (x, y), height h
  function spr(k, x, y, h, flip, alpha, phase) {
    var s = SPR[k], im = img[k]; if (!s || !im || !im.complete || !im.naturalWidth) return;
    var f = Math.floor((T * 1000 + (phase || 0)) / s.ms) % s.n, w = h * s.w / s.h;
    ctx.save(); if (alpha != null) ctx.globalAlpha = alpha;
    ctx.translate(x, y); if (flip) ctx.scale(-1, 1);
    ctx.drawImage(im, f * s.w, 0, s.w, s.h, -w / 2, -h, w, h);
    ctx.restore();
  }

  function drawFood(d, x, y, s) {
    s = s || 1; ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.lineWidth = 2; ctx.strokeStyle = INK;
    function bowl(col) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-15, -4); ctx.quadraticCurveTo(0, 16, 15, -4); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    function plate() { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, 4, 17, 6, 0, 0, 7); ctx.fill(); ctx.stroke(); }
    function glass(col) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-8, -14); ctx.lineTo(8, -14); ctx.lineTo(6, 10); ctx.lineTo(-6, 10); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillRect(-5, -10, 4, 4); ctx.fillRect(1, -6, 4, 4); }
    switch (d) {
      case 'esteh': glass('#b5651d'); break;
      case 'esjeruk': glass('#ffa53b'); break;
      case 'kopi': ctx.fillStyle = '#fff'; rr(-10, -8, 18, 16, 3); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(10, 0, 5, -1.4, 1.4); ctx.stroke(); ctx.fillStyle = '#3b2314'; ctx.fillRect(-8, -6, 14, 4); break;
      case 'indomie': bowl('#fff'); ctx.strokeStyle = '#f0c040'; ctx.lineWidth = 2.5; for (var i = -9; i <= 9; i += 6) { ctx.beginPath(); ctx.moveTo(i - 3, -5); ctx.quadraticCurveTo(i, -12, i + 3, -5); ctx.stroke(); } ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(5, -8, 4, 0, 7); ctx.fill(); ctx.fillStyle = '#ffcc33'; ctx.beginPath(); ctx.arc(5, -8, 2, 0, 7); ctx.fill(); break;
      case 'nasgor': plate(); ctx.fillStyle = '#c9783a'; ctx.beginPath(); ctx.ellipse(0, -1, 12, 7, 0, Math.PI, 0); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(3, -6, 5, 0, 7); ctx.fill(); ctx.fillStyle = '#ffcc33'; ctx.beginPath(); ctx.arc(3, -6, 2.4, 0, 7); ctx.fill(); break;
      case 'soto': bowl('#fff'); ctx.fillStyle = '#f2c94c'; ctx.beginPath(); ctx.ellipse(0, -4, 13, 3, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#7bc47f'; ctx.fillRect(-6, -6, 3, 2); ctx.fillRect(4, -5, 3, 2); break;
      case 'gorengan': plate(); ctx.fillStyle = '#e0a33c'; [[-7, -2], [5, -3], [-1, -7]].forEach(function (p) { ctx.beginPath(); ctx.ellipse(p[0], p[1], 7, 4.5, 0.3, 0, 7); ctx.fill(); ctx.stroke(); }); break;
      case 'sate': plate(); ctx.strokeStyle = '#8b5a2b'; for (var k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(-16, k * 5 - 1); ctx.lineTo(16, k * 5 - 5); ctx.stroke(); } ctx.fillStyle = '#9c4a1c'; for (var m = -1; m <= 1; m++) for (var n = 0; n < 3; n++) { ctx.beginPath(); ctx.arc(-6 + n * 6, m * 5 - 2 - n * 0.6, 2.8, 0, 7); ctx.fill(); } break;
      case 'pisgor': plate(); ctx.fillStyle = '#e8a63a'; [[-6, -3, 0.5], [6, -3, -0.5]].forEach(function (p) { ctx.beginPath(); ctx.ellipse(p[0], p[1], 9, 4, p[2], 0, 7); ctx.fill(); ctx.stroke(); }); break;
      case 'bakso': bowl('#fff'); ctx.fillStyle = '#e8d28a'; ctx.beginPath(); ctx.ellipse(0, -4, 13, 3, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#8a5a3c'; [[-6, -6], [1, -8], [7, -5]].forEach(function (p) { ctx.beginPath(); ctx.arc(p[0], p[1], 4, 0, 7); ctx.fill(); ctx.stroke(); }); break;
      case 'miayam': bowl('#fff'); ctx.strokeStyle = '#f0c040'; ctx.lineWidth = 2.5; for (var u = -9; u <= 9; u += 6) { ctx.beginPath(); ctx.moveTo(u - 3, -5); ctx.quadraticCurveTo(u, -10, u + 3, -5); ctx.stroke(); } ctx.fillStyle = '#a0522d'; ctx.fillRect(-8, -10, 7, 4); ctx.fillStyle = '#5cb85c'; ctx.fillRect(3, -10, 6, 3); break;
      case 'cendol': glass('#7ac46b'); ctx.fillStyle = '#6b3e1f'; ctx.fillRect(-6, 4, 12, 5); ctx.fillStyle = '#2e7d32'; ctx.fillRect(-4, -2, 2, 4); ctx.fillRect(2, 0, 2, 4); break;
      case 'kelapa': ctx.fillStyle = '#6aa84f'; ctx.beginPath(); ctx.arc(0, 0, 11, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, -7, 7, 3, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#e06666'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(3, -8); ctx.lineTo(9, -18); ctx.stroke(); break;
      case 'roti': plate(); ctx.fillStyle = '#d99a4e'; rr(-12, -10, 24, 11, 3); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#5b3416'; ctx.fillRect(-12, -6, 24, 2); ctx.fillStyle = '#7b4a9e'; ctx.fillRect(-9, -9, 18, 2); break;
      case 'geprek': plate(); ctx.fillStyle = '#d9822b'; ctx.beginPath(); ctx.ellipse(-3, -3, 10, 6, 0.2, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#e53935'; ctx.beginPath(); ctx.arc(7, -5, 4, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-4, -9, 3, 0, 7); ctx.fill(); break;
      case 'martabak': plate(); ctx.fillStyle = '#e8b04a'; rr(-12, -9, 24, 10, 3); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#5b3416'; ctx.fillRect(-10, -6, 20, 3); break;
    }
    ctx.restore();
  }

  var bgCache = null;
  function drawBg() {
    if (!bgCache) {
      bgCache = document.createElement('canvas'); bgCache.width = VW * RES; bgCache.height = VH * RES;
      var g = bgCache.getContext('2d'); g.setTransform(RES, 0, 0, RES, 0, 0);
      var sky = g.createLinearGradient(0, 0, 0, 200); sky.addColorStop(0, '#1d2a5b'); sky.addColorStop(1, '#3d3a7a');
      g.fillStyle = sky; g.fillRect(0, 0, VW, 200);
      g.fillStyle = 'rgba(255,255,255,.8)'; for (var i = 0; i < 40; i++) { g.fillRect((i * 97) % VW, (i * 53) % 120 + 6, 2, 2); }
      if (save.cos.bulan) { g.fillStyle = 'rgba(255,214,107,.25)'; g.beginPath(); g.arc(905, 82, 30, 0, 7); g.fill(); g.fillStyle = '#ffd66b'; g.beginPath(); g.arc(905, 82, 20, 0, 7); g.fill(); g.fillStyle = 'rgba(200,150,60,.35)'; g.beginPath(); g.arc(898, 77, 5, 0, 7); g.arc(912, 88, 4, 0, 7); g.fill(); }
      else { g.fillStyle = '#fff6c9'; g.beginPath(); g.arc(780, 52, 22, 0, 7); g.fill(); g.fillStyle = '#3d3a7a'; g.beginPath(); g.arc(790, 46, 20, 0, 7); g.fill(); }
      // street + floor
      g.fillStyle = '#d9b99b'; g.fillRect(0, 170, VW, VH - 170);
      g.fillStyle = 'rgba(90,58,46,.08)'; for (var y = 190; y < VH; y += 40) for (var x = (y / 40 % 2) * 40; x < VW; x += 80) g.fillRect(x, y, 40, 40);
      // tent (tenda biru) over the whole warung
      var tA = save.cos.tenda ? '#C37408' : '#2f6fd0', tB = save.cos.tenda ? '#E8A271' : '#5b93e6';
      g.fillStyle = tA; g.beginPath(); g.moveTo(0, 60); g.lineTo(VW - 140, 60); g.lineTo(VW - 120, 110); g.lineTo(0, 110); g.closePath(); g.fill();
      for (var s = 0; s < VW - 140; s += 60) { g.fillStyle = s / 60 % 2 ? tA : tB; g.beginPath(); g.moveTo(s, 110); g.lineTo(s + 60, 110); g.quadraticCurveTo(s + 30, 132, s, 110); g.fill(); }
      g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 60); g.lineTo(VW - 140, 60); g.lineTo(VW - 120, 110); g.stroke();
      g.fillStyle = '#7a5130'; g.fillRect(4, 110, 8, VH - 110); g.fillRect(VW - 150, 110, 8, VH - 110);
      // banner
      g.fillStyle = '#fff7f0'; rrc(g, 300, 66, 280, 36, 8); g.fill(); g.strokeStyle = INK; g.lineWidth = 2.5; g.stroke();
      g.font = '800 20px Inter, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#C30857'; g.fillText('WARUNG BUBU & DUDU', 440, 85);
      // stall back wall + menu board
      g.fillStyle = '#f2d4b0'; g.fillRect(0, 132, 262, 170); g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(0, 132, 262, 170);
      // queue sign
      g.fillStyle = '#fff7f0'; rrc(g, 856, 118, 88, 26, 8); g.fill(); g.strokeStyle = INK; g.stroke();
      g.font = '700 13px Inter, system-ui, sans-serif'; g.fillStyle = INK; g.fillText('ANTREAN', 900, 131);
    }
    ctx.drawImage(bgCache, 0, 0, VW, VH);
    // string lights (twinkle); endless cosmetics swap them for lanterns and/or rainbow colours
    for (var i = 0; i < 18; i++) {
      var x = 20 + i * 45, y = 122 + Math.sin(i * 0.9) * 4, on = (Math.sin(T * 2 + i) + 1) / 2;
      var col = save.cos.pelangi ? 'hsl(' + Math.floor((i * 28 + T * 80) % 360) + ',85%,65%)' : save.cos.lampion ? '#e0393e' : ['#ffd36b', '#ff9fb8', '#8fd3f0', '#a7e39b'][i % 4];
      ctx.fillStyle = col;
      if (save.cos.lampion) {
        ctx.globalAlpha = 0.85 + on * 0.15; rr(x - 7, y - 6, 14, 15, 6); ctx.fill();
        ctx.fillStyle = '#ffd36b'; ctx.fillRect(x - 4, y - 8, 8, 3); ctx.fillRect(x - 4, y + 8, 8, 3);
        ctx.globalAlpha = 0.16 * on; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y + 2, 16, 0, 7); ctx.fill();
      } else {
        ctx.globalAlpha = 0.55 + on * 0.45; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill();
        ctx.globalAlpha = 0.18 * on; ctx.beginPath(); ctx.arc(x, y, 13, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    if (save.cos.kembang && state !== 'title') {
      if (!drawBg.fw) drawBg.fw = [];
      if (Math.random() < 0.012) { var cx0 = 40 + Math.random() * 880, cy0 = 15 + Math.random() * 30, hue = Math.floor(Math.random() * 360); for (var q = 0; q < 18; q++) drawBg.fw.push({ x: cx0, y: cy0, vx: Math.cos(q / 18 * 6.28) * 40, vy: Math.sin(q / 18 * 6.28) * 40, t: 1, c: 'hsl(' + hue + ',90%,65%)' }); }
      drawBg.fw = drawBg.fw.filter(function (p) { p.t -= 1 / 60; p.x += p.vx / 60; p.y += p.vy / 60; p.vy += 0.5; ctx.globalAlpha = Math.max(0, p.t); ctx.fillStyle = p.c; ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3); return p.t > 0; });
      ctx.globalAlpha = 1;
    }
    if (night && night.rainOn) {
      ctx.strokeStyle = 'rgba(200,220,255,.5)'; ctx.lineWidth = 1.5;
      for (var r = 0; r < 70; r++) { var rx = (r * 137 + T * 600) % VW, ry = (r * 71 + T * 900) % 200; ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 4, ry + 12); ctx.stroke(); }
    }
  }
  function rrc(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  function drawStall() {
    // menu board (ticket board)
    ctx.fillStyle = '#2d3b2f'; rr(178, 140, 80, 98, 8); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    txt('PESANAN', 218, 154, 11, '#ffd36b', 'center', false);
    var tk = kitchen ? kitchen.q.length + kitchen.cooking.length : 0;
    for (var i = 0; i < Math.min(tk, 6); i++) { ctx.fillStyle = '#fff'; ctx.fillRect(186 + (i % 3) * 23, 166 + Math.floor(i / 3) * 28, 18, 22); }
    if (tk > 6) txt('+' + (tk - 6), 218, 226, 11, '#fff', 'center', false);
    // Bubu
    var k;
    if (state === 'end') k = endPose === 'win3' ? 'bubu-dance' : endPose === 'win' ? 'bubu-happy' : 'bubu-cry';
    else if (state === 'title') k = 'bubu-wave';
    else if (night && night.closing && !kitchen.cooking.length) k = 'bubu-tired';
    else if (bubuMood.k) k = bubuMood.k;
    else if (kitchen && kitchen.cooking.length) { var st = DISH[kitchen.cooking[0].d].st; k = st === 'noodle' ? 'bubu-noodle' : st === 'dough' ? 'bubu-dough' : 'bubu-cook'; }
    else k = 'bubu-wave';
    spr(k, 96, 304, k === 'bubu-cook' || k === 'bubu-noodle' || k === 'bubu-dough' ? 150 : 130);
    // cooking progress
    if (kitchen) kitchen.cooking.forEach(function (o, j) {
      var x = 30 + j * 70, y = 150, p = 1 - Math.max(0, o.left) / Math.max(0.1, DISH[o.d].t);
      drawFood(o.d, x, y, 0.8);
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x - 18, y + 14, 36, 5); ctx.fillStyle = '#8fd3a8'; ctx.fillRect(x - 18, y + 14, 36 * p, 5);
    });
    // counter
    ctx.fillStyle = '#b07a4f'; ctx.fillRect(0, 300, 262, 46); ctx.fillStyle = '#c98f5f'; ctx.fillRect(0, 300, 262, 8);
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(0, 300, 262, 46);
    counter && counter.forEach(function (c, j) {
      var s = SLOTS[j];
      ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.ellipse(s.x, s.y + 6, 22, 7, 0, 0, 7); ctx.fill();
      if (!c) return;
      var shake = c.age > 10 ? Math.sin(T * 50) * 2.5 : 0;
      drawFood(c.d, s.x + shake, s.y, 1.05);
      if (c.age <= 10) { ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; for (var q = -1; q <= 1; q++) { ctx.beginPath(); var yy = s.y - 18 - ((T * 20 + q * 7) % 14); ctx.moveTo(s.x + q * 6, yy + 6); ctx.quadraticCurveTo(s.x + q * 6 + 4, yy + 2, s.x + q * 6, yy - 3); ctx.stroke(); } }
      else { ctx.fillStyle = 'rgba(60,60,60,' + Math.min(0.7, (c.age - 10) / 5) + ')'; ctx.beginPath(); ctx.arc(s.x + 4, s.y - 22 - (T * 30 % 10), 6, 0, 7); ctx.fill(); }
      flag(c.g, s.x + 18, s.y - 6);
      if (dudu && dudu.queue.some(function (a) { return a.k === 'counter' && a.slot === j; })) marker(s.x, s.y - 30, dudu.queue.findIndex(function (a) { return a.k === 'counter' && a.slot === j; }) + 1);
    });
    // drink cooler (termos es)
    ctx.fillStyle = '#ff7a59'; rr(40, 400, 86, 70, 12); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#fff7f0'; rr(50, 410, 66, 22, 6); ctx.fill(); txt('ES', 83, 421, 12, '#C30857', 'center', false);
    ctx.fillStyle = '#ffd36b'; ctx.fillRect(74, 470, 18, 8);
    if (drinkQ && drinkQ.length) { ctx.fillStyle = '#C37408'; ctx.beginPath(); ctx.arc(124, 402, 12, 0, 7); ctx.fill(); txt(String(drinkQ.length), 124, 402, 13, '#fff', 'center', false); }
    if (dudu) {
      var bi = dudu.queue.findIndex(function (a) { return a.k === 'board'; }); if (bi >= 0) marker(218, 132, bi + 1);
      var ci = dudu.queue.findIndex(function (a) { return a.k === 'cooler'; }); if (ci >= 0) marker(83, 392, ci + 1);
    }
  }
  function flag(g, x, y) {
    if (!g || !g.table) return;
    ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y + 10); ctx.lineTo(x, y - 8); ctx.stroke();
    ctx.fillStyle = g.table.cush; ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x + 11, y - 4); ctx.lineTo(x, y); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  function marker(x, y, n) {
    ctx.fillStyle = '#0857C3'; ctx.beginPath(); ctx.arc(x, y, 10, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    txt(String(n), x, y + 1, 12, '#fff', 'center', false);
  }
  function hearts(g, x, y) {
    for (var i = 0; i < 5; i++) {
      ctx.fillStyle = i < g.hearts ? '#ff5a7a' : 'rgba(255,255,255,.55)';
      var hx = x - 32 + i * 16; ctx.beginPath(); ctx.moveTo(hx, y + 4); ctx.bezierCurveTo(hx - 8, y - 3, hx - 4, y - 9, hx, y - 4); ctx.bezierCurveTo(hx + 4, y - 9, hx + 8, y - 3, hx, y + 4); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke();
    }
  }
  function chip(label, x, y) {
    ctx.font = '700 10px Inter, system-ui, sans-serif'; var w = ctx.measureText(label).width + 12;
    ctx.fillStyle = '#fff7f0'; rr(x - w / 2, y - 8, w, 16, 8); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke();
    txt(label, x, y, 10, INK, 'center', false);
  }
  function guestSprite(g, who) {
    var base = who; // peach | goma
    if (g.st === 'angry') return base + '-angry';
    if (g.st === 'happy') return base + '-happy';
    if (g.st === 'gone') return base + '-tired';
    if (g.st === 'queue') return g.qT < g.qMax * 0.35 ? base + '-tired' : base + '-think';
    if (g.st === 'read') return base + '-think';
    if (g.st === 'order' || g.st === 'bill') return g.hearts <= 1 ? base + '-angry' : base + '-wave';
    if (g.st === 'eat') return base + '-eat';
    if (g.st === 'food') return g.hearts <= 1 ? base + '-angry' : base + '-think';
    return base + '-think';
  }
  function drawGroup(g, x, y) {
    var sc = TYPES[g.type].scale, h = 84 * sc, a = g.st === 'gone' || g.st === 'angry' || g.st === 'happy' ? Math.min(1, g.t) : 1;
    var hop = Math.sin(g.hop * Math.PI) * 10 + (g.stepping ? Math.abs(Math.sin(T * 13)) * 6 : 0);
    if (g.who.length === 2) { spr(guestSprite(g, 'peach'), x - 26, y - hop, h, false, a, 0); spr(guestSprite(g, 'goma'), x + 26, y - hop, h, true, a, 300); }
    else spr(guestSprite(g, g.who[0]), x, y - hop, h, false, a, g.id * 137);
    // shirt colour dot (colour match)
    ctx.fillStyle = CUSH[g.color]; ctx.beginPath(); ctx.arc(x + (g.who.length === 2 ? 52 : 30), y - 18, 7, 0, 7); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
  }

  function drawTables() {
    var list = [];
    tables.forEach(function (t) { list.push({ y: t.y, f: function () { drawTable(t); } }); });
    list.push({ y: dudu.y, f: drawDudu });
    list.sort(function (a, b) { return a.y - b.y; }).forEach(function (o) { o.f(); });
  }
  function drawTable(t) {
    var g = t.g;
    // stools with cushions
    [-1, 1].forEach(function (s) { ctx.fillStyle = t.cush; ctx.beginPath(); ctx.ellipse(t.x + s * 48, t.y + 10, 20, 9, 0, 0, 7); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke(); });
    if (g && g.st !== 'queue') {
      if (g.walk > 0) { var k0 = g.walk / 0.55; g.stepping = true; drawGroup(g, t.x + (g.fromX - t.x) * k0, t.y - 4 + (g.fromY - t.y + 4) * k0); g.stepping = false; }
      else drawGroup(g, t.x, t.y - 4);
    }
    // table top
    ctx.fillStyle = '#9a6a43'; ctx.fillRect(t.x - 6, t.y, 12, 28);
    ctx.fillStyle = '#c98f5f'; ctx.beginPath(); ctx.ellipse(t.x, t.y, 52, 16, 0, 0, 7); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    if (g && (g.st === 'food' || g.st === 'eat')) g.orders.forEach(function (d, j) { if (g.served[j]) drawFood(d, t.x + (j - (g.orders.length - 1) / 2) * 34, t.y - 2, 0.9); });
    if (selected && !g) { ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 3; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.ellipse(t.x, t.y, 64, 24, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
    if (!g) return;
    if (g.st === 'angry' || g.st === 'happy' || g.st === 'gone') return;
    hearts(g, t.x, t.y - 108);
    chip(TYPES[g.type].label, t.x, t.y - 126);
    // what they want
    var bx = t.x + 62, by = t.y - 92;
    if (g.st === 'order' || g.st === 'bill' || g.st === 'food') {
      ctx.fillStyle = '#fff'; rr(bx - 4, by - 18, g.st === 'food' ? 22 + g.orders.length * 28 : 34, 34, 10); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
      if (g.st === 'order') txt('✍', bx + 13, by, 16, INK, 'center', false);
      else if (g.st === 'bill') txt('$', bx + 13, by + 1, 18, '#C37408', 'center', false);
      else g.orders.forEach(function (d, j) { ctx.globalAlpha = g.served[j] ? 0.3 : 1; drawFood(d, bx + 14 + j * 28, by + 2, 0.62); ctx.globalAlpha = 1; });
    }
    var qi = dudu.queue.findIndex(function (a) { return a.k === 'table' && a.ref === t; });
    if (qi >= 0) marker(t.x - 60, t.y - 70, qi + 1);
  }
  function drawQueue() {
    groups.forEach(function (g) {
      if (g.st !== 'queue' && !(g.st === 'gone' && !g.table)) return;
      drawGroup(g, g.x, g.y + 20);
      if (g.st !== 'queue') return;
      var p = g.qT / g.qMax;
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(g.x - 34, g.y + 26, 68, 6);
      ctx.fillStyle = p > 0.5 ? '#8fd3a8' : p > 0.25 ? '#ffd36b' : '#ff5a7a'; ctx.fillRect(g.x - 34, g.y + 26, 68 * p, 6);
      chip(TYPES[g.type].label, g.x, g.y - 72);
      if (selected === g) { ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 3; rr(g.x - 46, g.y - 84, 92, 120, 14); ctx.stroke(); }
    });
  }
  function drawDudu() {
    var k, h = 96, moving = !!dudu.moving;
    if (state === 'end') k = endPose === 'win3' ? 'hug' : endPose === 'win' ? 'dudu-clap' : (nightIdx % 2 ? 'dudu-cry2' : 'dudu-cry');
    else if (state === 'title') k = 'dudu-butler';
    else if (dudu.react) k = dudu.react;
    else if (moving) k = dudu.dir === 'up' ? 'dudu-back' : dudu.dir === 'down' ? 'dudu-walk-front' : dudu.face < 0 ? 'dudu-side-l' : 'dudu-side-r';
    else if (dudu.hands.length) k = 'dudu-carry';
    else if (night && night.closing) k = 'dudu-tired';
    else k = 'dudu-walk-front';
    // Walk cycles advance by distance walked (about one frame per 16 px), so the feet keep pace with the ground
    // and stop when Dudu stops. Side walks have their own left and right art: nothing is mirrored.
    var WALK = { 'dudu-side-l': 1, 'dudu-side-r': 1, 'dudu-walk-front': 1, 'dudu-back': 1, 'dudu-carry': 1 };
    if (WALK[k]) {
      var s = SPR[k], im = img[k];
      if (im && im.complete && im.naturalWidth) {
        var f = moving ? Math.floor((dudu.dist || 0) / 16) % s.n : 0, w = h * s.w / s.h, bob = moving ? Math.abs(Math.sin((dudu.dist || 0) / 16 * Math.PI / 2)) * 2 : 0;
        ctx.drawImage(im, f * s.w, 0, s.w, s.h, dudu.x - w / 2, dudu.y - h - bob, w, h);
      }
    } else spr(k, dudu.x, dudu.y, k === 'hug' ? 120 : h);
    if (save.cos.mahkota && k !== 'hug' && state !== 'title') {
      var cy = dudu.y - h + (save.cos.topi ? -22 : 4);
      ctx.fillStyle = '#f6c343'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(dudu.x - 14, cy); ctx.lineTo(dudu.x - 14, cy - 14); ctx.lineTo(dudu.x - 7, cy - 7); ctx.lineTo(dudu.x, cy - 17); ctx.lineTo(dudu.x + 7, cy - 7); ctx.lineTo(dudu.x + 14, cy - 14); ctx.lineTo(dudu.x + 14, cy); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e53935'; ctx.beginPath(); ctx.arc(dudu.x, cy - 5, 2.5, 0, 7); ctx.fill();
    }
    if (save.cos.topi && k !== 'hug' && state !== 'title') {
      var hy = dudu.y - h + 2;
      ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.fillRect(dudu.x - 12, hy - 8, 24, 10); ctx.strokeRect(dudu.x - 12, hy - 8, 24, 10);
      [[-9, -14], [0, -19], [9, -14]].forEach(function (c) { ctx.beginPath(); ctx.arc(dudu.x + c[0], hy + c[1], 9, 0, 7); ctx.fill(); ctx.stroke(); });
      ctx.fillRect(dudu.x - 11, hy - 12, 22, 6);
    }
    // what Dudu holds
    if (dudu.hands.length) {
      var n = dudu.hands.length, tw = 26 + n * 30, ty = dudu.y - h - 2;
      ctx.fillStyle = '#c0c6cc'; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(dudu.x, ty, tw / 2, 5, 0, 0, 7); ctx.fill(); ctx.stroke();
      dudu.hands.forEach(function (o, j) { var fx = dudu.x + (j - (n - 1) / 2) * 30; drawFood(o.d, fx, ty - 10, 0.8); flag(o.g, fx + 14, ty - 18); });
    }
    if (dudu.tickets.length) { ctx.fillStyle = '#fff'; rr(dudu.x + 24, dudu.y - 60, 20, 24, 3); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke(); txt(String(dudu.tickets.length), dudu.x + 34, dudu.y - 48, 11, INK, 'center', false); }
  }
  // coloured bouncing arrows over where Dudu should go next for each table (arrow colour = table cushion)
  function arrow(x, y, col, n) {
    var b = Math.sin(T * 6 + n) * 4;
    ctx.save(); ctx.translate(x, y + b);
    ctx.fillStyle = col; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-6, -16); ctx.lineTo(6, -16); ctx.lineTo(6, -7); ctx.lineTo(12, -7); ctx.lineTo(0, 4); ctx.lineTo(-12, -7); ctx.lineTo(-6, -7); ctx.closePath();
    ctx.fill(); ctx.stroke(); ctx.restore();
  }
  function drawNext() {
    if ((state !== 'play' && state !== 'closing') || lesson) return;
    var spots = {};
    function add(key, x, y, col) { if (!spots[key]) spots[key] = { x: x, y: y, cols: [] }; if (spots[key].cols.indexOf(col) < 0) spots[key].cols.push(col); }
    tables.forEach(function (t) {
      var g = t.g; if (!g || g.walk > 0) return;
      if (g.st === 'order' || g.st === 'bill') { add('t' + t.x + t.y, t.x, t.y - 138, t.cush); return; }
      if (g.st !== 'food') return;
      if (dudu.hands.some(function (h) { return h.g === g; })) add('t' + t.x + t.y, t.x, t.y - 138, t.cush);
      counter.forEach(function (c, j) { if (c && c.g === g) add('s' + j, SLOTS[j].x, SLOTS[j].y - 34, t.cush); });
      if (dudu.tickets.some(function (o) { return o.g === g; })) add('board', 218, 196, t.cush);
      if (drinkQ.some(function (o) { return o.g === g; })) add('cooler', 83, 390, t.cush);
    });
    var n = 0;
    Object.keys(spots).forEach(function (k) { var sp = spots[k]; sp.cols.forEach(function (c, i) { arrow(sp.x + (i - (sp.cols.length - 1) / 2) * 18, sp.y, c, n++); }); });
  }
  function drawHud() {
    ctx.fillStyle = 'rgba(4,26,64,.78)'; rr(8, 8, VW - 16, 40, 12); ctx.fill();
    if (!night) return;
    var goals = night.cfg.goals, top = endless ? Math.max(100, night.coins * 1.2) : goals[2] * 1.08;
    var bx = 140, bw = 330;
    if (lesson) {
      txt('Latihan', 20, 28, 15, '#fff', 'left', false);
      ctx.fillStyle = 'rgba(255,255,255,.18)'; rr(bx, 20, bw, 16, 8); ctx.fill();
      ctx.fillStyle = '#8fd3a8'; rr(bx, 20, Math.max(16, bw * Math.max(0, lesson.i) / (LESSON.length - 1)), 16, 8); ctx.fill();
      txt(night.coins + ' koin', bx + bw + 12, 28, 14, '#ffd36b', 'left', false);
      return;
    }
    txt(endless ? 'Tanpa batas' : 'Malam ' + (nightIdx + 1), 20, 28, 15, '#fff', 'left', false);
    ctx.fillStyle = 'rgba(255,255,255,.18)'; rr(bx, 20, bw, 16, 8); ctx.fill();
    ctx.fillStyle = '#ffd36b'; rr(bx, 20, Math.max(16, bw * Math.min(1, night.coins / top)), 16, 8); ctx.fill();
    if (!endless) goals.forEach(function (gl, i) { var x = bx + bw * gl / top; txt('★', x, 28, 15, night.coins >= gl ? '#f6b93b' : 'rgba(255,255,255,.5)', 'center', INK); });
    txt(night.coins + ' koin', bx + bw + 12, 28, 14, '#ffd36b', 'left', false);
    var min = endless ? Math.floor(night.t / 60 * 10) : Math.min(240, Math.floor(night.t / NIGHT_LEN * 240));
    var clock = endless ? 'Lewat ' + Math.floor(night.t) + ' dtk' : (18 + Math.floor(min / 60)) + ':' + ('0' + min % 60).slice(-2);
    txt(night.closing ? 'TUTUP' : clock, 690, 28, 16, '#fff', 'center', false);
    txt(endless ? 'Marah ' + night.lost + '/3' : 'Marah ' + stats.angry, VW - 22, 28, 13, '#ffc9c0', 'right', false);
  }

  function draw() {
    drawBg();
    if (!tables) { drawStallTitle(); return; }
    drawStall(); drawQueue(); drawTables();
    floats.forEach(function (f) { ctx.globalAlpha = Math.min(1, f.t * 1.5); txt(f.s, f.x, f.y, f.size, f.c); ctx.globalAlpha = 1; });
    if (save.cos.salju) {
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      for (var sn = 0; sn < 60; sn++) { var sx = (sn * 157 + Math.sin(T + sn) * 20 + T * 12) % VW, sy = (sn * 89 + T * (30 + sn % 5 * 8)) % VH; ctx.beginPath(); ctx.arc(sx, sy, 1.5 + sn % 3, 0, 7); ctx.fill(); }
    }
    drawNext();
    drawHud();
    if (lesson) drawLesson();
    drawDrag();
    if (tipT > 0 && tipText) {
      ctx.globalAlpha = Math.min(1, tipT); ctx.font = '700 17px Inter, system-ui, sans-serif';
      var w = Math.min(700, ctx.measureText(tipText).width + 34);
      ctx.fillStyle = '#fff7f0'; rr(VW / 2 - w / 2, 54, w, 36, 14); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
      txt(tipText, VW / 2, 72, 17, INK, 'center', false); ctx.globalAlpha = 1;
    }
    if (paused && state === 'play') { ctx.fillStyle = 'rgba(4,26,64,.35)'; ctx.fillRect(0, 0, VW, VH); }
  }
  function drawStallTitle() {
    kitchen = null; drawStall();
    spr('dudu-butler', 470, 470, 150); spr('hug', 640, 470, 110);
  }

  /* ================= input ================= */
  function toLocal(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * VW, y: (e.clientY - r.top) / r.height * VH }; }
  cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  // what is under a point
  function hit(p, pad) {
    for (var i = 0; i < groups.length; i++) {
      var g = groups[i];
      if (g.st === 'queue' && Math.abs(p.x - g.x) < 46 + pad && p.y > g.y - 84 - pad && p.y < g.y + 36 + pad) return { k: 'guest', g: g };
    }
    for (var k = 0; k < tables.length; k++) {
      var t = tables[k];
      if (Math.abs(p.x - t.x) < 70 + pad && p.y > t.y - 120 - pad && p.y < t.y + 34 + pad) return { k: 'table', t: t };
    }
    for (var j = 0; j < SLOTS.length; j++) { var s = SLOTS[j]; if (Math.abs(p.x - s.x) < 27 + pad / 2 && Math.abs(p.y - s.y) < 26 + pad) return { k: 'slot', j: j }; }
    if (p.x > 34 - pad && p.x < 132 + pad && p.y > 392 - pad && p.y < 480 + pad) return { k: 'cooler' };
    if (p.x < 262 && p.y > 130 && p.y < 350) return { k: 'board' };
    return null;
  }
  // a wrong tap clears the selection and every task Dudu has not started, so the player starts fresh
  function wrong(msg) {
    if (lesson) { nudge(); return; }
    var had = selected || dudu.queue.length;
    selected = null; dudu.queue = [];
    if (had || msg) toast((msg || 'Perintah salah') + ', ulangi lagi ya');
  }
  function queuedFor(g) { return dudu.queue.some(function (a) { return a.k === 'counter' && counter[a.slot] && counter[a.slot].g === g; }); }
  function tableUseful(t) {
    var g = t.g; if (!g || g.walk > 0) return false;
    if (g.st === 'order' || g.st === 'bill') return true;
    if (g.st === 'food') return dudu.hands.some(function (h) { return h.g === g; }) || queuedFor(g);
    return false;
  }
  function drinkPending() {
    if (drinkQ.length || dudu.tickets.some(function (o) { return DISH[o.d].st === 'drink'; })) return true;
    return dudu.queue.some(function (a) { return a.k === 'table' && a.ref.g && a.ref.g.st === 'order' && a.ref.g.orders.some(function (d) { return DISH[d].st === 'drink'; }); });
  }
  function boardUseful() { return dudu.tickets.length > 0 || dudu.queue.some(function (a) { return a.k === 'table' && a.ref.g && a.ref.g.st === 'order'; }); }
  function tapTable(t) {
    if (selected) {
      if (seat(selected, t)) { selected = null; return; }
      wrong('Meja ini sudah terisi'); return;
    }
    if (!tableUseful(t)) { wrong(t.g ? (t.g.st === 'food' ? 'Ambil makanannya dulu' : 'Tamu ini belum butuh apa-apa') : 'Meja kosong'); return; }
    enqueue({ k: 'table', ref: t });
  }
  function tap(h) {
    if (!h) { wrong(); return; }
    if (h.k === 'guest') { selected = selected === h.g ? null : h.g; return; }
    if (h.k === 'table') { tapTable(h.t); return; }
    if (selected) { wrong('Pilih meja kosong untuk tamu'); return; }
    if (h.k === 'slot') {
      if (counter[h.j]) { if (dudu.hands.length + dudu.queue.filter(function (a) { return a.k === 'counter'; }).length >= cap()) { wrong('Dudu hanya bisa bawa ' + cap()); return; } enqueue({ k: 'counter', slot: h.j }); }
      else if (boardUseful()) enqueue({ k: 'board' }); else wrong('Belum ada makanan siap');
      return;
    }
    if (h.k === 'cooler') { if (drinkPending()) enqueue({ k: 'cooler' }); else wrong('Belum ada pesanan minuman'); return; }
    if (h.k === 'board') { if (boardUseful()) enqueue({ k: 'board' }); else wrong('Belum ada tiket pesanan'); }
  }

  // drag & drop: drag a waiting guest onto a table, or a ready dish onto its table. A short press is a tap.
  var drag = null;
  cv.addEventListener('pointerdown', function (e) {
    audio(); e.preventDefault(); cv.focus();
    if ((state !== 'play' && state !== 'closing') || paused) return;
    var p = toLocal(e), pad = e.pointerType === 'touch' ? 14 : 4, h = hit(p, pad);
    if (lesson && lessonTap(p, h)) return;
    if (h && (h.k === 'guest' || (h.k === 'slot' && counter[h.j]))) {
      drag = { h: h, x: p.x, y: p.y, x0: p.x, y0: p.y, moved: false, pad: pad, id: e.pointerId };
      try { cv.setPointerCapture(e.pointerId); } catch (er) {}
      return;
    }
    tap(h);
  });
  cv.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var p = toLocal(e); drag.x = p.x; drag.y = p.y;
    if (Math.hypot(p.x - drag.x0, p.y - drag.y0) > 12) drag.moved = true;
  });
  function endDrag(e, cancel) {
    if (!drag || e.pointerId !== drag.id) return;
    var d = drag; drag = null;
    if (cancel || state === 'end' || state === 'title') return;
    if (!d.moved) { tap(d.h); return; }
    var target = hit({ x: d.x, y: d.y }, d.pad);
    if (!target || target.k !== 'table') { wrong('Lepaskan di atas meja'); return; }
    if (lesson && d.h.k === 'guest' && d.h.g.lt && target.t !== d.h.g.lt) { nudge(); return; }
    if (d.h.k === 'guest') { if (d.h.g.st !== 'queue') return; selected = d.h.g; tapTable(target.t); return; }
    var c = counter[d.h.j]; if (!c) return;
    if (target.t.g !== c.g) { wrong('Itu bukan pesanan meja ini'); return; }
    if (dudu.queue.length > 1) { wrong('Antrean tugas Dudu penuh'); return; }
    if (dudu.hands.length >= cap()) { wrong('Dudu hanya bisa bawa ' + cap()); return; }
    enqueue({ k: 'counter', slot: d.h.j }); enqueue({ k: 'table', ref: target.t });
  }
  cv.addEventListener('pointerup', function (e) { endDrag(e, false); });
  cv.addEventListener('pointercancel', function (e) { endDrag(e, true); });
  function drawDrag() {
    if (!drag || !drag.moved) return;
    var over = hit({ x: drag.x, y: drag.y }, drag.pad);
    if (over && over.k === 'table') {
      var ok = drag.h.k === 'guest' ? !over.t.g : counter[drag.h.j] && over.t.g === counter[drag.h.j].g;
      ctx.strokeStyle = ok ? '#8fd3a8' : '#ff5a7a'; ctx.lineWidth = 4; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.ellipse(over.t.x, over.t.y, 68, 26, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.globalAlpha = 0.8;
    if (drag.h.k === 'guest') {
      var g = drag.h.g;
      if (g.who.length === 2) { spr(guestSprite(g, 'peach'), drag.x - 22, drag.y + 30, 70); spr(guestSprite(g, 'goma'), drag.x + 22, drag.y + 30, 70, true); }
      else spr(guestSprite(g, g.who[0]), drag.x, drag.y + 30, 70);
    } else if (counter[drag.h.j]) drawFood(counter[drag.h.j].d, drag.x, drag.y, 1.2);
    ctx.globalAlpha = 1;
  }
  window.addEventListener('keydown', function (e) {
    if (e.code === 'KeyF' && !e.repeat) toggleFull();
    else if (e.code === 'KeyM') soundBtn.click();
    else if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  });
  window.addEventListener('blur', function () { if (state === 'play' && !paused) togglePause(); });

  /* ================= panels ================= */
  function $(id) { return document.getElementById(id); }
  function hidePanels() { ['p-title', 'p-end', 'p-shop', 'p-pause', 'p-lesson'].forEach(function (id) { $(id).hidden = true; }); }
  function show(id) { hidePanels(); $(id).hidden = false; }
  var toastT = null;
  function toast(s) { var el = $('toast'); el.textContent = s; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { el.classList.remove('on'); }, 2600); }
  function floatAt(x, y, s, c, size) { floats.push({ x: x, y: y, s: s, c: c, size: size || 14, t: 1.4 }); }

  function togglePause() {
    if (state !== 'play' && state !== 'closing') return;
    paused = !paused; if (paused) { show('p-pause'); hush(); } else hidePanels();
  }
  $('btn-pause').addEventListener('click', function () { this.blur(); togglePause(); });
  $('btn-resume').addEventListener('click', togglePause);
  $('btn-quit').addEventListener('click', function () { paused = false; goTitle(); });

  function goTitle() {
    lesson = null; hush(); $('btn-skip').hidden = true;
    state = 'title'; tables = null; night = null; counter = null; dudu = null; syncLoops(); renderNights(); show('p-title');
  }
  function unlocked(i) { return i === 0 || save.stars[i - 1] > 0; }
  function renderNights() {
    var box = $('nights'); box.innerHTML = '';
    for (var i = 0; i < 5; i++) (function (i) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'night'; b.disabled = !unlocked(i);
      b.innerHTML = 'Malam ' + (i + 1) + '<small>' + '★★★'.slice(0, save.stars[i]) + '☆☆☆'.slice(save.stars[i]) + '</small>';
      b.addEventListener('click', function () { audio(); openShop(i, false); });
      box.appendChild(b);
    })(i);
    var cb = $('cos'); cb.innerHTML = '';
    if (save.stars[4] > 0) {
      var lab = document.createElement('span'); lab.textContent = 'Hiasan (rekor tanpa batas):'; cb.appendChild(lab);
      COS.forEach(function (o) {
        var b = document.createElement('button'), open = save.endless >= o.need; b.type = 'button';
        b.textContent = open ? o.name : '\uD83D\uDD12 ' + o.need + ' koin'; b.title = o.name; b.disabled = !open;
        b.classList.toggle('on', open && !!save.cos[o.id]);
        b.addEventListener('click', function () { save.cos[o.id] = !save.cos[o.id]; bgCache = null; persist(); renderNights(); });
        cb.appendChild(b);
      });
    }
    var e = $('btn-endless'); e.disabled = !(save.stars[4] > 0);
    e.textContent = save.stars[4] > 0 ? 'Mode Tanpa Batas' + (save.endless ? ' (rekor ' + save.endless + ')' : '') : 'Mode Tanpa Batas (selesaikan malam 5)';
  }
  var pending = { i: 0, endless: false };
  function openShop(i, isEndless) {
    pending = { i: i, endless: isEndless };
    if (i === 0 && !isEndless && !save.stars[0]) { if (save.tut) startNight(0, false); else startNight(0, false, true); return; }   // first night: practice first, then straight in
    $('bank').textContent = save.bank;
    var box = $('shop'); box.innerHTML = '';
    UPG.forEach(function (u) {
      var own = !!save.upg[u.id], row = document.createElement('div'); row.className = 'item';
      row.innerHTML = '<span class="ic">' + u.icon + '</span><span class="tx"><b>' + u.name + '</b>' + u.desc + '</span>';
      var b = document.createElement('button'); b.type = 'button'; b.className = 'btn' + (own ? ' ghost' : '');
      b.textContent = own ? 'Sudah punya' : u.cost + ' koin'; b.disabled = own || save.bank < u.cost;
      b.addEventListener('click', function () { save.bank -= u.cost; save.upg[u.id] = true; persist(); play('coins', 0.6); openShop(i, isEndless); });
      row.appendChild(b); box.appendChild(row);
    });
    $('btn-start').textContent = isEndless ? 'Mulai tanpa batas' : 'Buka warung malam ' + (i + 1);
    show('p-shop');
  }
  $('btn-learn').addEventListener('click', function () { audio(); startNight(0, false, true); });
  $('btn-skip').addEventListener('click', function () { this.blur(); finishLesson(); });
  $('btn-lesson-go').addEventListener('click', function () { startNight(0, false); });
  $('btn-lesson-again').addEventListener('click', function () { startNight(0, false, true); });
  $('btn-start').addEventListener('click', function () { startNight(pending.i, pending.endless); });
  $('btn-home').addEventListener('click', goTitle);
  $('btn-endless').addEventListener('click', function () { audio(); openShop(0, true); });
  $('btn-reset').addEventListener('click', function () {
    if (!confirm('Hapus semua bintang, tabungan dan perlengkapan?')) return;
    save = { stars: [0, 0, 0, 0, 0], bank: 0, upg: {}, endless: 0, cos: {} }; bgCache = null; persist(); renderNights();
  });
  $('btn-next').addEventListener('click', function () {
    if (endless || nightIdx === 4) { goTitle(); return; }
    openShop(nightIdx + 1, false);
  });
  $('btn-retry').addEventListener('click', function () { startNight(nightIdx, endless); });
  $('btn-share').addEventListener('click', function () {
    var c = night ? night.coins : 0, st = endless ? '' : ' dan ' + '⭐'.repeat(Math.max(0, save.stars[nightIdx])) + ' di malam ' + (nightIdx + 1);
    var text = 'Aku dapat ' + c + ' koin' + st + ' di Dinner Dudu! Bisa kalahkan? https://saltfarmer.github.io/diner/';
    if (navigator.share && TOUCH) { navigator.share({ title: 'Dinner Dudu', text: text }).catch(function () {}); return; }
    var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
    var ok = false; try { ok = document.execCommand('copy'); } catch (e) {} document.body.removeChild(ta);
    if (!ok && navigator.clipboard) navigator.clipboard.writeText(text);
    toast('Skor disalin! Tempel di chat atau medsos.');
  });

  /* ================= full screen ================= */
  var fullBtn = $('btn-full'), root = document.documentElement;
  function realFull() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function syncFull() {
    var on = realFull() || root.classList.contains('is-max');
    root.classList.toggle('is-full', on);
    fullBtn.querySelector('.ico').textContent = on ? '✕' : '⛶';
    fullBtn.querySelector('.lbl').textContent = on ? 'Keluar' : 'Layar penuh';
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

  /* ================= loop ================= */
  var SPEED = 1;
  if (/[?&]test\b/.test(location.search)) {           // automated play-test hook (not used by players)
    SPEED = +(location.search.match(/speed=(\d+)/) || [0, 1])[1];
    window.__diner = function () { return { lesson: lesson && { i: lesson.i, n: LESSON.length, tapped: lesson.tapped, aim: aimOf(LESSON[lesson.i]) }, state: state, night: night, groups: groups, tables: tables, dudu: dudu, counter: counter, drinkQ: drinkQ, kitchen: kitchen, stats: stats }; };
  }
  goTitle();
  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    for (var n = 0; n < SPEED; n++) update(dt); draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
