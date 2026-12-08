/* Barista: game data (menu, recipes, facts). Plain script, no modules. */
var BARISTA_DATA = (function () {
  var SACHETS = {
    fireships:   { name: 'Fireships',    color: '#c81e23', note: 'kopi + gula' },
    lawak:       { name: 'Lawak',        color: '#e1cda5', note: 'white coffee' },
    liongmoon:   { name: 'Liong Moon',   color: '#6eb4e1', note: 'kopi + gula' },
    xyz:         { name: 'XYZ',          color: '#784b2d', note: 'kopi susu' },
    goodevening: { name: 'Good Evening', color: '#7846aa', note: 'kopi 3in1' }
  };

  var CUPS = {
    demitasse: { name: 'Demitasse',        cap: 90,  sprite: 'cup_demitasse',          iced: false },
    gelas:     { name: 'Gelas belimbing',  cap: 200, sprite: 'glass_belimbing_empty',  iced: false },
    reg:       { name: 'Cangkir Reguler',  cap: 300, sprite: 'cup_regular',            iced: false },
    large:     { name: 'Cangkir Large',    cap: 420, sprite: 'cup_large',              iced: false },
    es_reg:    { name: 'Gelas Es Reguler', cap: 350, sprite: 'iced_cup_empty',         iced: true },
    es_large:  { name: 'Gelas Es Large',   cap: 470, sprite: 'iced_cup_empty',         iced: true }
  };

  /* temps: which of hot/iced is allowed. sizes: has Reguler/Large. milk: milk choice applies.
     sugar: 'gula' | 'aren' | null. price: [reg, large] or {hot, iced}. */
  var DRINKS = {
    sachet:     { name: 'Kopi sachet', temps: ['hot', 'iced'], sizes: false, milk: false, sugar: null, price: [5] },
    espresso:   { name: 'Espresso', temps: ['hot'], sizes: false, milk: false, sugar: null, price: [12] },
    macchiato:  { name: 'Espresso macchiato', temps: ['hot'], sizes: false, milk: true, sugar: null, price: [19] },
    americano:  { name: 'Americano', temps: ['hot', 'iced'], sizes: true, milk: false, sugar: 'gula', price: [15, 18] },
    cappuccino: { name: 'Cappuccino', temps: ['hot', 'iced'], sizes: true, milk: true, sugar: 'gula', price: [19, 26] },
    latte:      { name: 'Latte', temps: ['hot', 'iced'], sizes: true, milk: true, sugar: 'gula', price: [19, 24] },
    mocha:      { name: 'Mocha', temps: ['hot', 'iced'], sizes: true, milk: true, sugar: null, price: [28, 38] },
    kopisusu:   { name: 'Es kopi susu gula aren', temps: ['iced'], sizes: true, milk: true, sugar: 'aren', price: [18, 24] },
    tubruk:     { name: 'Kopi tubruk', temps: ['hot'], sizes: false, milk: false, sugar: 'gula', price: [8] },
    matcha:     { name: 'Matcha latte', temps: ['hot', 'iced'], sizes: true, milk: true, sugar: 'gula', price: [20, 25], iceExtra: 5 },
    cokelat:    { name: 'Cokelat', temps: ['hot', 'iced'], sizes: true, milk: true, sugar: null, price: [26, 36] }
  };

  /* Order weights: sachets and kopi susu are common in Indonesia. */
  var WEIGHTS = { sachet: 6, espresso: 1, macchiato: 1, americano: 2, cappuccino: 2, latte: 2, mocha: 1, kopisusu: 4, tubruk: 3, matcha: 2, cokelat: 2 };

  var SUGAR_AMT = { normal: 2, sedikit: 1, tanpa: 0 };

  /* Target recipe for an order. */
  function recipe(o) {
    var L = o.size === 'large';
    var iced = o.temp === 'iced';
    var r = { cup: null, shots: 0, sachet: null, bubuk: 0, matcha: 0, cokelat: 0, gula: 0, aren: 0,
              water: 0, milk: 0, milkType: null, ice: iced, stir: false };
    var d = o.drink;
    if (d === 'espresso' || d === 'macchiato') r.cup = 'demitasse';
    else if (d === 'tubruk') r.cup = 'gelas';
    else if (d === 'sachet') r.cup = iced ? 'es_reg' : 'reg';
    else r.cup = iced ? (L ? 'es_large' : 'es_reg') : (L ? 'large' : 'reg');

    switch (d) {
      case 'sachet': r.sachet = o.sachet; r.water = iced ? 50 : 150; break;
      case 'espresso': r.shots = 1; break;
      case 'macchiato': r.shots = 1; r.milk = 30; break;
      case 'americano': r.shots = L ? 2 : 1; r.water = iced ? (L ? 200 : 120) : (L ? 250 : 150); break;
      case 'cappuccino': r.shots = L ? 2 : 1; r.milk = L ? 180 : 120; break;
      case 'latte': r.shots = L ? 2 : 1; r.milk = L ? 300 : 200; break;
      case 'mocha': r.shots = L ? 2 : 1; r.cokelat = L ? 2 : 1; r.milk = L ? 260 : 180; break;
      case 'kopisusu': r.shots = L ? 2 : 1; r.milk = L ? 150 : 100; break;
      case 'tubruk': r.bubuk = 2; r.water = 150; break;
      case 'matcha': r.matcha = L ? 3 : 2; r.water = L ? 40 : 30; r.milk = L ? 280 : 200; break;
      case 'cokelat': r.cokelat = L ? 3 : 2; r.milk = L ? 350 : 250; break;
    }
    if (DRINKS[d].milk) r.milkType = o.milk;
    var s = DRINKS[d].sugar;
    if (s === 'gula') r.gula = SUGAR_AMT[o.sugar];
    if (s === 'aren') r.aren = SUGAR_AMT[o.sugar];
    r.stir = !!(r.sachet || r.bubuk || r.matcha || r.cokelat || r.gula || r.aren);
    return r;
  }

  function price(o) {
    var d = DRINKS[o.drink];
    if (o.drink === 'matcha' && o.temp === 'iced') return o.size === 'large' ? d.price[1] + d.iceExtra : d.price[0] + d.iceExtra;
    if (d.sizes && o.size === 'large') return d.price[1];
    return d.price[0];
  }

  /* Facts in Indonesian. tag links a fact to a drink when possible. */
  var FACTS = [
    { t: 'Kopi masuk ke Indonesia tahun 1696: bibit arabika dari Malabar, India, ditanam dekat Batavia pada masa VOC.', tag: '' },
    { t: 'Istilah "a cup of Java" lahir karena Pulau Jawa pernah jadi sumber kopi utama dunia di masa kolonial.', tag: 'americano' },
    { t: 'Pondok Kopi di Jakarta Timur dinamai dari salah satu kebun kopi pertama di Indonesia.', tag: '' },
    { t: 'Tahun 1878 penyakit karat daun merusak kebun arabika. Belanda lalu membawa robusta yang lebih tahan.', tag: 'tubruk' },
    { t: 'Indonesia produsen kopi terbesar ke-4 di dunia, sekitar 642 ribu ton per tahun.', tag: '' },
    { t: 'Sekitar 96% dari 1,3 juta hektare kebun kopi Indonesia dimiliki petani kecil.', tag: '' },
    { t: 'Kopi Gayo dari Aceh: arabika dengan body tebal dan rasa kompleks.', tag: 'espresso' },
    { t: 'Kopi Toraja dari Sulawesi Selatan dijuluki "Queen of Coffees": fruity dan asamnya rendah.', tag: 'americano' },
    { t: 'Kopi Kintamani dari Bali: arabika segar dan seimbang.', tag: 'latte' },
    { t: 'Kopi Java Ijen Raung punya aroma asam jawa, rempah, dan bunga hutan.', tag: '' },
    { t: 'Kopi Temanggung: robusta dengan rasa cokelat dan sedikit rempah.', tag: 'mocha' },
    { t: 'Kopi Lampung: robusta yang halus dengan pahit-manis khas.', tag: 'sachet' },
    { t: 'Kopi Flores Bajawa diproses giling basah: fruity dengan sentuhan aroma tembakau.', tag: '' },
    { t: 'Kopi Rangsang Meranti dari Riau adalah liberika yang tumbuh di lahan gambut, beraroma nangka.', tag: '' },
    { t: 'Kopi Papua dikenal dengan aroma bunga dan kafein yang lembut.', tag: '' },
    { t: 'Kopi khop (Aceh) disajikan dengan gelas terbalik di atas piring kecil, lalu diseruput dari pinggirnya.', tag: 'tubruk' },
    { t: 'Kopi sanger (Aceh): kopi saring dengan susu lebih sedikit. "Sanger" = "sama-sama ngerti" antara penjual dan pembeli.', tag: 'kopisusu' },
    { t: 'Kopi takar (Mandailing Natal) disajikan di batok kelapa dengan sedotan kayu manis.', tag: '' },
    { t: 'Kopi talua (Padang) dikocok dengan kuning telur dan susu kental manis sampai berbusa.', tag: 'cappuccino' },
    { t: 'Kawa daun (Tanah Datar) diseduh dari daun kopi, bukan bijinya, dan disajikan di batok kelapa.', tag: 'matcha' },
    { t: 'Kopi manggar (Belitung) disaring dengan kain lalu dicampur susu kental manis.', tag: 'kopisusu' },
    { t: 'Kopi durian (Lampung): robusta yang dicampur buah durian.', tag: '' },
    { t: 'Kopi joss (Yogyakarta): arang panas dicelupkan ke gelas kopi. Konon baik untuk perut.', tag: 'tubruk' },
    { t: 'Kopi kopyok (Gresik): bubuk kopi kasar mengapung ke atas saat disiram air mendidih.', tag: 'tubruk' },
    { t: 'Kopi ijo (Tulungagung) berwarna kehijauan karena disangrai lama di wajan tanah liat, tanpa pewarna.', tag: 'matcha' },
    { t: 'Kopi rarobang (Maluku): arabika hitam dengan jahe, cengkih, kayu manis, dan serai.', tag: '' },
    { t: 'Kopi tubruk diseduh langsung di gelas tanpa saringan. Tunggu ampasnya turun sebelum diminum.', tag: 'tubruk' },
    { t: 'Es kopi susu gula aren jadi ikon gelombang "kopi kekinian" di Indonesia.', tag: 'kopisusu' },
    { t: 'Kopi sachet yang digantung berenceng adalah pemandangan wajib di warung dan warkop.', tag: 'sachet' },
    { t: 'Kopi + gula ala Fireships jadi favorit 45% responden dalam survei kopi sachet 2024.', tag: 'sachet' },
    { t: 'Merek white coffee terbesar menguasai 60,7% pasar (Top Brand Index 2026).', tag: 'sachet' },
    { t: 'Liong Bulan, inspirasi Liong Moon, adalah kopi legendaris dari Bogor dengan gambar naga dan bulan sabit.', tag: 'sachet' },
    { t: 'Moka pot ditemukan di Italia tahun 1933. Tekanan uapnya membuat kopi lebih pekat dari kopi tetes.', tag: 'espresso' },
    { t: 'Cappuccino: 1/3 espresso, 1/3 susu, 1/3 busa. Latte punya jauh lebih banyak susu dan busa tipis.', tag: 'cappuccino' },
    { t: 'Robusta mengandung kafein sekitar dua kali arabika, makanya banyak dipakai di kopi sachet.', tag: 'sachet' },
    { t: 'Percobaan kedua menanam kopi tahun 1699 berhasil di Priangan, Jawa Barat. Dari sinilah nama kopi "Java Preanger".', tag: 'americano' },
    { t: 'Tahun 1711 VOC mengapalkan biji kopi pertama dari Jawa ke Eropa.', tag: '' },
    { t: 'Sekitar tahun 1725, kopi Jawa sempat menjadikan Hindia Belanda produsen kopi terbesar di dunia.', tag: '' },
    { t: 'Masa Tanam Paksa (sekitar 1830 sampai 1870) memaksa petani Jawa menanam kopi untuk diekspor Belanda.', tag: '' },
    { t: 'Robusta pertama kali diperkenalkan di Jawa Timur sekitar tahun 1900 untuk menggantikan arabika yang rusak karena karat daun.', tag: 'tubruk' },
    { t: 'Lampung, Sumatra Selatan, dan Bengkulu menyumbang sekitar separuh produksi kopi Indonesia.', tag: 'sachet' },
    { t: 'Nama kopi "Mandheling" yang terkenal di dunia berasal dari suku Mandailing di Sumatra Utara.', tag: 'espresso' },
    { t: 'Giling basah, cara proses khas Sumatra, membuat biji kopi mentah berwarna kebiruan dan rasanya rendah asam.', tag: 'latte' },
    { t: 'Kopi luwak bisa dijual lebih dari 600 dolar AS per kilogram.', tag: '' },
    { t: 'Lebih dari 90% kopi Indonesia ditanam petani kecil dengan kebun rata-rata hanya sekitar 1 hektare.', tag: '' },
    { t: 'Kebun kopi di Dataran Tinggi Ijen, Jawa Timur, berada di atas 1.400 meter.', tag: '' },
    { t: 'Kata "kopi" kita serap dari bahasa Belanda "koffie", yang berasal dari Turki "kahve" dan Arab "qahwah".', tag: '' },
    { t: 'Espresso berasal dari bahasa Italia yang artinya "ditekan keluar", sesuai cara membuatnya.', tag: 'espresso' },
    { t: 'Secangkir kopi seduh punya sekitar 95 mg kafein, lebih banyak dari satu shot espresso (sekitar 64 mg).', tag: 'americano' },
    { t: 'Batas aman kafein orang dewasa sekitar 400 mg per hari, kira-kira 4 cangkir kopi seduh.', tag: '' },
    { t: 'Legenda: kopi ditemukan gembala kambing di Etiopia yang melihat kambingnya jadi lincah setelah makan buah kopi.', tag: '' },
    { t: 'Kopi pernah dilarang di Mekkah tahun 1511. Larangannya dicabut tahun 1524.', tag: '' },
    { t: 'Tahun 1633, Sultan Murad IV dari Ottoman mengancam hukuman mati bagi yang minum kopi di depan umum.', tag: '' },
    { t: 'Tahun 1932, Brasil menjual 50.000 karung kopi untuk membiayai atletnya ke Olimpiade Los Angeles.', tag: '' },
    { t: 'Webcam pertama di dunia (1991, Universitas Cambridge) dipasang untuk memantau apakah teko kopi sudah kosong.', tag: '' },
    { t: 'Sekitar tahun 1735, Johann Sebastian Bach menulis "Coffee Cantata", lagu tentang anak yang kecanduan kopi.', tag: '' },
    { t: 'Hari Kopi Internasional dirayakan setiap 1 Oktober.', tag: '' },
    { t: '"Latte" dalam bahasa Italia artinya susu. Pesan "latte" di Italia, kamu bisa dapat segelas susu saja!', tag: 'latte' },
    { t: 'Cappuccino dinamai dari warna cokelat jubah biarawan Kapusin (Capuchin).', tag: 'cappuccino' },
    { t: 'Biji kopi sebenarnya adalah biji dari buah kopi merah yang disebut ceri kopi.', tag: '' },
    { t: 'Gula aren dibuat dari nira pohon aren yang dimasak sampai mengental dan mengeras.', tag: 'kopisusu' },
    { t: 'Matcha adalah bubuk teh hijau Jepang dari daun teh yang ditanam di tempat teduh sebelum dipetik.', tag: 'matcha' }
  ];

  var NAMES = ['Budi', 'Sari', 'Rina', 'Andi', 'Dewi', 'Agus', 'Putri', 'Bayu', 'Intan', 'Rizky', 'Nadia', 'Dimas', 'Wulan', 'Fajar', 'Ayu'];
  var GREET = ['Halo kak!', 'Permisi, pesan ya.', 'Mau pesan dong.', 'Sore kak!', 'Pagi kak!', 'Saya pesan ini ya.'];

  return { SACHETS: SACHETS, CUPS: CUPS, DRINKS: DRINKS, WEIGHTS: WEIGHTS, recipe: recipe, price: price,
           FACTS: FACTS, NAMES: NAMES, GREET: GREET };
})();
