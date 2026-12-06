/* Barista: game logic. Plain script, no modules, no build. */
(function () {
  'use strict';
  var D = BARISTA_DATA;
  var SHIFT_LEN = 8;
  var PATIENCE = 150;            // seconds per customer
  var POUR_STEP = 10;            // ml per tick
  var POUR_MS = 100;             // tick interval
  var BEST_KEY = 'bw-arcade-barista';     // plain number, read by the gate arcade menu
  var SET_KEY = 'barista-settings';

  function $(id) { return document.getElementById(id); }
  function rnd(a) { return a[Math.floor(Math.random() * a.length)]; }
  function sprite(n) { return n.indexOf('/') >= 0 ? n : 'img/sprites/' + n + '.png'; }

  /* ---------- scale stage to screen ---------- */
  function fit() {
    var s = Math.min(window.innerWidth / 960, window.innerHeight / 540);
    $('stage').style.transform = 'scale(' + s + ')';
  }
  window.addEventListener('resize', fit); fit();

  /* ---------- audio ---------- */
  var store = load();
  var audio = {
    music: new Audio('audio/lofi.mp3'), amb: new Audio('audio/ambience.mp3'), pour: new Audio('audio/pour.mp3'),
    musicOn: store.musicOn !== false, sfxOn: store.sfxOn !== false, started: false
  };
  audio.music.loop = true; audio.music.volume = 0.10;
  audio.amb.loop = true; audio.amb.volume = 0.15;
  audio.pour.loop = true; audio.pour.volume = 0.5;
  function startAudio() {
    if (audio.started) return; audio.started = true; applyAudio();
  }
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
      localStorage.setItem(SET_KEY, JSON.stringify({ musicOn: store.musicOn, sfxOn: store.sfxOn, bestMoney: store.bestMoney }));
    } catch (e) {}
  }

  /* ---------- scene ---------- */
  function setWindow() {
    var h = new Date().getHours(), day = h >= 6 && h < 18, w = $('window');
    w.src = day ? 'img/sprites/window_day.png' : 'img/bg/window.webp';
    w.classList.toggle('night', !day);
  }
  setWindow(); setInterval(setWindow, 60000);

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
  var UNIT = { bubuk: 'sdt', matcha: 'sdt', cokelat: 'sdm', gula: 'sdt', aren: 'pump' };

  function toolEl(t) {
    var b = document.createElement('div'); b.className = 'tool'; b.id = 'tool-' + t.id;
    b.innerHTML = '<img class="px" src="' + sprite(t.icon) + '" alt=""><span>' + t.label + '</span><span class="cnt"></span>';
    return b;
  }
  TOOLS.forEach(function (t) {
    var b = toolEl(t); $('tools').appendChild(b);
    if (t.act === 'pour') {
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); startPour(t.key, b); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { b.addEventListener(ev, stopPour); });
    } else {
      b.addEventListener('click', function () { act(t); });
    }
  });

  /* ---------- state ---------- */
  var G = { shift: 0, stars: 0, money: 0, order: null, cup: null, busy: false, timer: null, patience: 0, lastCust: 0 };
  function emptyCup(c) {
    return { cup: c, shots: 0, sachet: null, sachetExtra: 0, bubuk: 0, matcha: 0, cokelat: 0, gula: 0, aren: 0,
             water: 0, fullcream: 0, oat: 0, ice: 0, stir: false };
  }
  function vol(c) { return c.water + c.fullcream + c.oat + c.shots * 30; }

  function act(t) {
    if (!G.order || G.busy) return;
    startAudio(); sfx('tap', 0.4);
    if (t.act === 'pickCup') return pickCup();
    if (t.act === 'book') return showBook();
    if (!G.cup) return toast('Pilih cangkir dulu.');
    var c = G.cup;
    switch (t.act) {
      case 'shot':
        if (vol(c) + 30 > D.CUPS[c.cup].cap) return toast('Cangkir penuh!');
        G.busy = true; sfx('moka', 0.6); steam($('tool-moka'));
        setTimeout(function () { c.shots++; G.busy = false; render(); }, 900); break;
      case 'pickSachet': return pickSachet();
      case 'add': c[t.key]++; c.stir = false; sfx(t.key === 'aren' ? 'pour' : 'spoon', 0.4); break;
      case 'ice': c.ice++; sfx('ice'); break;
      case 'stir':
        if (vol(c) === 0) return toast('Masih kosong, belum bisa diaduk.');
        c.stir = true; sfx('stir'); toast('Diaduk!'); break;
    }
    render();
  }

  var pourT = null, pourKey = null, pourBtn = null;
  function startPour(key, btn) {
    if (!G.order || G.busy) return;
    startAudio();
    if (!G.cup) return toast('Pilih cangkir dulu.');
    stopPour(); pourKey = key; pourBtn = btn; btn.classList.add('pouring');
    if (audio.sfxOn) { audio.pour.currentTime = 0; audio.pour.play().catch(function () {}); }
    pourT = setInterval(function () {
      var c = G.cup; if (!c) return stopPour();
      if (vol(c) + POUR_STEP > D.CUPS[c.cup].cap) { stopPour(); toast('Penuh! Hampir tumpah.'); return; }
      c[pourKey] += POUR_STEP; c.stir = false; render();
    }, POUR_MS);
  }
  function stopPour() {
    if (pourT) clearInterval(pourT); pourT = null;
    if (pourBtn) pourBtn.classList.remove('pouring'); pourBtn = null;
    audio.pour.pause();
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
      b.addEventListener('click', function () { $('picker').classList.add('hidden'); sfx('tap', 0.4); onPick(it.id); });
      box.appendChild(b);
    });
    var x = document.createElement('button'); x.textContent = 'Batal'; x.className = 'small';
    x.onclick = function () { $('picker').classList.add('hidden'); }; box.appendChild(x);
    $('picker').classList.remove('hidden');
  }
  function pickCup() {
    var items = Object.keys(D.CUPS).map(function (k) { return { id: k, label: D.CUPS[k].name, icon: D.CUPS[k].sprite }; });
    picker('Pilih cangkir', items, function (k) {
      if (G.cup && vol(G.cup) > 0) toast('Minuman lama dibuang.');
      G.cup = emptyCup(k); render();
    });
  }
  function pickSachet() {
    var items = Object.keys(D.SACHETS).map(function (k) { return { id: k, label: D.SACHETS[k].name, icon: 'sachet_' + k }; });
    picker('Pilih sachet', items, function (k) {
      var c = G.cup;
      if (c.sachet) c.sachetExtra++; else c.sachet = k;
      c.stir = false; sfx('tear'); render();
    });
  }

  /* ---------- render ---------- */
  function render() {
    var c = G.cup;
    $('cupImg').classList.toggle('hidden', !c); $('cupEmpty').classList.toggle('hidden', !!c);
    TOOLS.forEach(function (t) { var el = $('tool-' + t.id).querySelector('.cnt'); el.textContent = ''; });
    if (!c) { $('contents').innerHTML = ''; $('gaugeFill').style.height = '0'; return; }
    var cup = D.CUPS[c.cup];
    $('cupImg').src = sprite(cup.sprite);
    var v = vol(c), pct = Math.min(100, v / cup.cap * 100);
    $('gaugeFill').style.height = pct + '%'; $('gaugeFill').classList.toggle('over', pct > 95);
    var L = ['<b>' + cup.name + '</b> (' + v + '/' + cup.cap + ' ml)'];
    if (c.shots) L.push('Espresso: ' + c.shots + ' shot');
    if (c.sachet) L.push('Sachet: ' + D.SACHETS[c.sachet].name + (c.sachetExtra ? ' +' + c.sachetExtra : ''));
    ['bubuk', 'matcha', 'cokelat', 'gula', 'aren'].forEach(function (k) {
      if (c[k]) L.push({ bubuk: 'Kopi bubuk', matcha: 'Matcha', cokelat: 'Cokelat', gula: 'Gula', aren: 'Gula aren' }[k] + ': ' + c[k] + ' ' + UNIT[k]);
    });
    if (c.water) L.push('Air panas: ' + c.water + ' ml');
    if (c.fullcream) L.push('Susu full cream: ' + c.fullcream + ' ml');
    if (c.oat) L.push('Susu oat: ' + c.oat + ' ml');
    if (c.ice) L.push('Es batu: ' + c.ice + 'x');
    if (c.stir) L.push('✓ diaduk');
    $('contents').innerHTML = L.join('<br>');
    var counts = { moka: c.shots, bubuk: c.bubuk, matcha: c.matcha, cokelat: c.cokelat, gula: c.gula, aren: c.aren, ice: c.ice,
                   water: c.water, fc: c.fullcream, oat: c.oat };
    Object.keys(counts).forEach(function (k) { if (counts[k]) $('tool-' + k).querySelector('.cnt').textContent = counts[k]; });
  }
  function hud() {
    $('hudShift').textContent = 'Pelanggan ' + Math.min(G.shift + 1, SHIFT_LEN) + '/' + SHIFT_LEN;
    $('hudStars').textContent = '★ ' + G.stars;
    $('hudMoney').textContent = G.money + 'k';
  }
  var toastT = null;
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.remove('hidden');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.add('hidden'); }, 1600);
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
    stopPour(); G.cup = null; G.order = makeOrder(); render(); hud();
    var n; do { n = 2 + Math.floor(Math.random() * 9); } while (n === G.lastCust); G.lastCust = n;
    $('custImg').src = 'img/people/customer_' + (n < 10 ? '0' : '') + n + '.png';
    $('custName').textContent = rnd(D.NAMES);
    $('noteGreet').textContent = rnd(D.GREET);
    $('noteText').innerHTML = orderLines(G.order).join('<br>');
    $('notePrice').textContent = G.order.price + 'k';
    ['customer', 'note'].forEach(function (id) { var e = $(id); e.classList.add('hidden'); void e.offsetWidth; e.classList.remove('hidden'); });
    $('emote').classList.add('hidden');
    sfx('bell', 0.4);
    G.patience = PATIENCE; tickPatience();
    clearInterval(G.timer); G.timer = setInterval(function () {
      if (!$('result').classList.contains('hidden') || !$('how').classList.contains('hidden')) return;
      G.patience--; tickPatience();
      if (G.patience <= 0) { clearInterval(G.timer); customerLeft(); }
    }, 1000);
  }
  function tickPatience() {
    var p = Math.max(0, G.patience / PATIENCE * 100);
    $('patienceBar').style.width = p + '%'; $('patienceBar').classList.toggle('low', p < 30);
  }

  /* ---------- scoring ---------- */
  var LABEL = { bubuk: 'Kopi bubuk', matcha: 'Matcha', cokelat: 'Cokelat', gula: 'Gula', aren: 'Gula aren' };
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
  function recipeText(o) {
    var r = o.recipe, P = [D.CUPS[r.cup].name];
    if (r.shots) P.push(r.shots + ' shot espresso');
    if (r.sachet) P.push('1 sachet ' + D.SACHETS[r.sachet].name);
    ['bubuk', 'matcha', 'cokelat', 'gula', 'aren'].forEach(function (k) { if (r[k]) P.push(r[k] + ' ' + UNIT[k] + ' ' + LABEL[k].toLowerCase()); });
    if (r.water) P.push(r.water + ' ml air panas');
    if (r.milk) P.push(r.milk + ' ml susu ' + (r.milkType === 'oat' ? 'oat' : 'full cream'));
    if (r.ice) P.push('es batu');
    if (r.stir) P.push('aduk');
    return 'Resep: ' + P.join(', ') + '.';
  }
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
    if (!pool.length || Math.random() < 0.35) pool = D.FACTS.filter(function (f, i) { return usedFacts.indexOf(i) < 0; });
    if (!pool.length) { usedFacts = []; pool = D.FACTS; }
    var f = rnd(pool); usedFacts.push(D.FACTS.indexOf(f)); return f.t;
  }
  var EMOTE = { 3: 'emote_heart', 2: 'emote_star', 1: 'emote_sweat', 0: 'emote_confused' };
  function showEmote(name) { var e = $('emote'); e.src = sprite(name); e.classList.add('hidden'); void e.offsetWidth; e.classList.remove('hidden'); }

  function serve() {
    if (!G.order || G.busy) return;
    if (!G.cup || vol(G.cup) === 0 && !G.cup.sachet) return toast('Cangkirnya masih kosong.');
    stopPour(); clearInterval(G.timer); G.busy = true;
    var res = evaluate(G.cup, G.order.recipe);
    var tip = res.stars === 3 ? 2 : 0, pay = res.stars ? G.order.price + tip : 0;
    G.stars += res.stars; G.money += pay; G.shift++; hud();
    showEmote(EMOTE[res.stars]); sfx(res.stars ? 'success' : 'fail', 0.5); if (pay) setTimeout(function () { sfx('cash', 0.5); }, 400);
    setTimeout(function () { showResult(res, pay, tip); }, 900);
  }
  function customerLeft() {
    stopPour(); G.busy = true; G.shift++; hud();
    showEmote('emote_raincloud'); sfx('fail', 0.5);
    setTimeout(function () { showResult({ stars: 0, notes: ['Pelanggan pergi karena menunggu terlalu lama.'] }, 0, 0, true); }, 900);
  }
  function showResult(res, pay, tip, left) {
    $('resDrink').src = sprite(left ? 'emote_raincloud' : drinkSprite(G.order));
    $('resStars').textContent = '★★★'.slice(0, res.stars) + '☆☆☆'.slice(res.stars);
    $('resPay').textContent = left ? 'Tidak dibayar' : pay ? 'Dibayar ' + G.order.price + 'k' + (tip ? ' + tip ' + tip + 'k' : '') : 'Pelanggan menolak minumannya';
    $('resNotes').innerHTML = res.notes.length ? res.notes.map(function (n) { return '<li>' + n + '</li>'; }).join('') : '<li>Sempurna! Sesuai pesanan.</li>';
    $('resRecipe').textContent = recipeText(G.order);
    $('factText').textContent = pickFact(G.order.drink);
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
    clearInterval(G.timer); G.order = null; G.cup = null; render();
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

  function showBook() {
    var rows = Object.keys(D.DRINKS).map(function (k) {
      var info = D.DRINKS[k], o = { drink: k, temp: info.temps[0], size: 'reg', milk: 'fullcream', sugar: 'normal', sachet: 'fireships' };
      o.recipe = D.recipe(o);
      var txt = recipeText(o).replace('Resep: ', '');
      var pr = info.sizes ? info.price[0] + 'k / ' + info.price[1] + 'k' : info.price[0] + 'k';
      return '<li><b>' + info.name + '</b> (' + pr + '): ' + txt + '</li>';
    }).join('');
    var ov = $('book');
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'book'; ov.className = 'overlay';
      ov.innerHTML = '<div class="card scroll"><h2>Buku resep</h2><p class="sub">Contoh ukuran Reguler, gula normal. Large: shot, bubuk, dan susu lebih banyak. Versi es: pakai gelas es + es batu.</p><ul id="bookList"></ul><button class="primary close">Tutup</button></div>';
      $('stage').appendChild(ov); ov.querySelector('.close').onclick = function () { ov.classList.add('hidden'); };
    }
    $('bookList').innerHTML = rows; ov.classList.remove('hidden');
  }

  /* ---------- wiring ---------- */
  $('btnServe').onclick = serve;
  $('btnTrash').onclick = function () { if (!G.cup) return; G.cup = null; sfx('pour', 0.3); toast('Dibuang. Pilih cangkir lagi.'); render(); };
  $('btnNext').onclick = function () { $('result').classList.add('hidden'); G.busy = false; nextCustomer(); };
  $('btnStart').onclick = startShift;
  $('btnAgain').onclick = startShift;
  $('btnHome').onclick = function () { $('end').classList.add('hidden'); showBest(); $('title').classList.remove('hidden'); };
  $('btnHow').onclick = function () { $('how').classList.remove('hidden'); };
  $('btnCredits').onclick = function () { $('credits').classList.remove('hidden'); };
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
  if (location.search.indexOf('debug') >= 0) window.__B = { G: G, serve: serve, next: function () { $('btnNext').click(); }, sprite: drinkSprite };
  showBest(); hud(); applyAudio(); render();
})();
