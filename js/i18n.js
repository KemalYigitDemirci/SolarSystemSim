/* =========================================================
   Dil desteği (TR / EN) — v19
   • Varsayılan: kayıtlı seçim, yoksa sistem dili (tr* → Türkçe, diğerleri İngilizce)
   • Statik arayüz: metin düğümleri + title/placeholder sözlükten çevrilir
   • Dinamik metin (olaylar, bilgi kartı, tablolar): MutationObserver ile
     ekrana yazıldığı anda çevrilir → main.js'e dokunmadan tüm çıktılar
   • Dil değişince sayfa yeniden yüklenir (etiket sprite'ları dahil her şey
     yeni dilde kurulur)
   ========================================================= */
(function () {
  "use strict";
  var KEY = "gss.lang";
  var lang = null;
  try { lang = localStorage.getItem(KEY); } catch (e) {}
  if (lang !== "tr" && lang !== "en") {
    lang = /^tr/i.test(navigator.language || "") ? "tr" : "en";
  }
  var EN = lang === "en";

  // ---------- Gök cismi adları ----------
  var NAMES = {
    "Güneş": "Sun", "Merkür": "Mercury", "Venüs": "Venus", "Dünya": "Earth", "Ay": "Moon",
    "Jüpiter": "Jupiter", "Satürn": "Saturn", "Uranüs": "Uranus", "Neptün": "Neptune",
    "Plüton": "Pluto", "İo": "Io", "Kuiper Kuşağı": "Kuiper Belt",
    "Kara Delik": "Black Hole", "Küçük Cisim": "Small Body", "Yıldız": "Star",
    "Gezegen": "Planet", "Uydu": "Moon"
  };
  var NAME_KEYS = Object.keys(NAMES).sort(function (a, b) { return b.length - a.length; });
  var L = "\\p{L}";
  // "Mars'a", "Dünya'nın" → ek atılır (İngilizcede hâl eki yok)
  var SUFFIX_RE = new RegExp("(" + NAME_KEYS.concat(["Mars", "Ceres", "Haumea", "Makemake", "Eris", "Europa",
    "Ganymede", "Callisto", "Titan", "Enceladus", "Triton", "Charon"]).join("|") + ")'[a-zçğıöşü]+", "gu");
  var NAME_RE = new RegExp("(?<![" + L + "])(" + NAME_KEYS.join("|") + ")(?![" + L + "])", "gu");

  // ---------- Statik arayüz (tam eşleşme) ----------
  var S = {
    "Güneş Sistemi Uzay-Zaman Simülasyonu": "Solar System Space-Time Simulation",
    "Güneş Sistemi Uzay-Zaman Simülasyonu — Genel Görelilik": "Solar System Space-Time Simulation — General Relativity",
    "Genel Görelilik — Güneş'ten Kuiper Kuşağı'na": "General Relativity — from the Sun to the Kuiper Belt",
    "Zaman hızı": "Time rate",
    "Yazılabilir: ör. 3 gün, 5 saat, 2 ay": "Type e.g. 3 days, 5 h, 2 months",
    "Bükülme şiddeti": "Warp strength",
    "Yazıp Enter": "Type and press Enter",
    "Gezegen kuyusu abartması": "Planet well exaggeration",
    "1× = gerçek kütle oranı — yazıp Enter": "1× = real mass ratio — type and press Enter",
    "Meteor hızı": "Meteor speed",
    "km/s — yazıp Enter": "km/s — type and press Enter",
    "Meteor kütlesi": "Meteor mass",
    "Dünya kütlesi (⊕) — yazıp Enter": "Earth masses (⊕) — type and press Enter",
    "Uzay-zaman kafesi": "Space-time lattice",
    "Manyetosferler": "Magnetospheres",
    "Yörünge izleri": "Orbit trails",
    "Etiketler": "Labels",
    "🎥 Odak": "🎥 Focus",
    "🎥 Kamera": "🎥 Camera",
    "🔄 Sıfırla": "🔄 Reset",
    "Kısayollar: Boşluk = duraklat · M = meteor · L = ışık · R = kamera · Esc = odağı bırak":
      "Shortcuts: Space = pause · M = meteor · L = light · R = camera · Esc = release focus",
    "İpucu: bir gezegene tıklayın — kamera onu izler.": "Tip: click a planet — the camera follows it.",
    "Cisim Oluştur paneli": "Create Body panel",
    "Fare ile meteor at (cisme ya da boşluğa)": "Throw a meteor with the mouse (at a body or empty space)",
    "Fare ile ışık demeti gönder": "Send a light beam with the mouse",
    "Güneş fırtınası (koronal kütle atımı) başlat": "Trigger a solar storm (coronal mass ejection)",
    "Duraklat / Devam": "Pause / Resume",
    "Zamanı yarıya indir (÷2)": "Halve the time rate (÷2)",
    "Zaman hızını yazın (ör. 3 gün, 5 saat, 2 ay)": "Type the time rate (e.g. 3 days, 5 h, 2 months)",
    "Zamanı iki katına çıkar (×2)": "Double the time rate (×2)",
    "🧪 Cisim Oluştur": "🧪 Create Body",
    "İsim": "Name", "(otomatik)": "(automatic)", "Tür": "Type",
    "☄ Meteor": "☄ Meteor", "💡 Işık demeti": "💡 Light beam", "🪐 Gezegen": "🪐 Planet",
    "🌑 Uydu / küçük cisim": "🌑 Moon / small body", "⭐ Yıldız": "⭐ Star", "⚫ Kara delik": "⚫ Black hole",
    "⚙ Kütle": "⚙ Mass", "⚙ Boyut": "⚙ Size", "km — yazıp Enter": "km — type and press Enter",
    "⚙ Hız (dairesel %)": "⚙ Speed (% of circular)", "% — yazıp Enter": "% — type and press Enter",
    "📍 Ekleme yarıçapı": "📍 Insertion radius", "🖱 Fare modu": "🖱 Mouse mode", "Kapalı": "Off",
    "➕ Yörüngeye Ekle": "➕ Add to Orbit",
    "🎯 = tıklanan yöne fırlat · 📍 = tıklanan noktaya koy (öngörülen yörünge canlı çizilir; kaçış hızında işaret kırmızı olur)":
      "🎯 = launch toward the click · 📍 = place at the clicked point (the predicted orbit is drawn live; the marker turns red at escape speed)",
    "Yerine ne koyalım?": "What should replace it?",
    "🌑 Küçük cisim": "🌑 Small body", "Kütle": "Mass", "Boyut": "Size",
    "🔁 Değiştir": "🔁 Replace", "Vazgeç": "Cancel",
    "Yörünge:": "Orbit:", "Periyot:": "Period:", "Hız:": "Speed:", "Kütle (sim):": "Mass (sim):",
    "Yüzey çekimi:": "Surface gravity:", "Kaçış hızı:": "Escape velocity:", "Saat:": "Clock:",
    "Işık sapması (kenardan):": "Light deflection (grazing):",
    "Dünya kütlesi — yazıp Enter'a basın": "Earth masses — type and press Enter",
    "⚙ Hız": "⚙ Speed", "km/s — yazıp Enter'a basın": "km/s — type and press Enter",
    "km — yazıp Enter'a basın": "km — type and press Enter",
    "🧬 Madde / dönüşüm": "🧬 Matter / transform", "— dönüştür —": "— transform —",
    "🪨 Kayaç gezegen": "🪨 Rocky planet", "🪐 Gaz devi": "🪐 Gas giant",
    "⭐ Yıldız (hidrojen füzyonu)": "⭐ Star (hydrogen fusion)",
    "🔁 Seçili Türle Değiştir": "🔁 Replace with Selected Type", "🔥 Güneş'e Düşür": "🔥 Drop into Sun",
    "Tarih:": "Date:", "Sim. zamanı:": "Sim. time:", "Meteor sayısı:": "Meteors:",
    "Son yakın geçiş:": "Last close pass:", "Merkür devinimi:": "Mercury precession:",
    "ölçülüyor…": "measuring…", "Olay:": "Event:", "bekleniyor…": "waiting…",
    "Bu simülasyon ne gösteriyor?": "What does this simulation show?",
    "⏱ Göreli Zaman (zaman genişlemesi)": "⏱ Relative Time (time dilation)",
    "saatinin Dünya yüzeyine göre birikmiş farkı:": "clock's accumulated offset vs Earth's surface:",
    "Yüksekteki saat kütleçekim kuyusundan uzaklaştığı için": "A clock higher up runs",
    "hızlı": "faster", ", hızlı hareket eden saat ise": " because it sits farther out of the gravity well, while a fast-moving clock runs",
    "yavaş": "slower",
    "işler. Gerçek GPS uyduları bu iki etkinin toplamı yüzünden günde ~38 µs ileri gider ve sürekli düzeltilir. Buradaki değerler, küçük seçilmiş c nedeniyle abartılıdır.":
      ". Real GPS satellites gain ~38 µs per day from the sum of these two effects and are corrected continuously. The values here are exaggerated because c is chosen small.",
    "Kısayollar: Boşluk = duraklat · M = meteor · L = ışık · R = kamera · F / ⇧F = sonraki / önceki cisim · Esc = odağı bırak":
      "Shortcuts: Space = pause · M = meteor · L = light · R = camera · F / ⇧F = next / previous body · Esc = release focus",
    "İpucu: bir gezegene tıklayın (yakınına tıklamak da yeter) — kamera onu izler. Başlığa tıklayınca bu panel daralır.":
      "Tip: click a planet (clicking near it is enough) — the camera follows it. Click the title to collapse this panel.",
    "Ayrıntıları gizle/göster": "Show/hide details", "Odağı bırak (Esc)": "Release focus (Esc)",
    "🧬 Dönüştür": "🧬 Transform", "🪨 Kayaç": "🪨 Rocky", "🪐 Gaz": "🪐 Gas", "⭐ Yıldız": "⭐ Star",
    "Kayaç gezegen": "Rocky planet", "Gaz devi": "Gas giant", "Yıldız (hidrojen füzyonu)": "Star (hydrogen fusion)",
    "Kara delik": "Black hole", "🪐 Gaz devi": "🪐 Gas giant", "☀ Yıldız (merkez)": "☀ Star (center)",
    "Kara deliğin boyutu olay ufkudur — kütleden hesaplanır": "A black hole's size is its event horizon — computed from its mass",
    "Serbest": "Free", "Rastgele": "Random", "🎲 Rastgele": "🎲 Random",
    "merkez": "center", "referans": "reference", "Saat": "Clock", "durdu": "stopped", "1× (gerçek)": "1× (real)"
  };

  // ---------- Dinamik metin kuralları (sıra önemli: özel → genel) ----------
  var UNIT = { salise: "cs", saniye: "s", dakika: "min", saat: "h", "gün": "days", ay: "months", "yıl": "yr" };
  var R = [
    [/⚫⚫ (.+?) ile (.+?) BİRLEŞTİ — (.+?) kütleçekim dalgası olarak yayıldı/, "⚫⚫ $1 and $2 MERGED — $3 radiated as gravitational waves"],
    [/⚫ (.+?) GÜNEŞ'İ YUTTU — gezegenler artık kara deliğin çevresinde/, "⚫ $1 SWALLOWED THE SUN — the planets now orbit the black hole"],
    [/(.+?) kara delik tarafından YUTULDU — olay ufku büyüdü \(m=/, "$1 was SWALLOWED by the black hole — event horizon grew (m="],
    [/💥 (.+?) ile çarpışma: (.+?) parçalandı!/, "💥 Collision with $1: $2 shattered!"],
    [/🛰 (.+?) uydusunun yörüngesi saptı!/, "🛰 Satellite $1's orbit was deflected!"],
    [/💥 (.+?) uydusu atmosfere girip düştü!/, "💥 Satellite $1 re-entered the atmosphere and fell!"],
    [/🌌 (.+?) uydusu Dünya'nın çekiminden koptu!/, "🌌 Satellite $1 escaped Earth's gravity!"],
    [/☀ GÜNEŞ FIRTINASI! Koronal kütle atımı uzaya fırladı/, "☀ SOLAR STORM! A coronal mass ejection erupted into space"],
    [/☀ GÜNEŞ FIRTINASI! Koronal kütle atımı (.+?) yönünde fırladı/, "☀ SOLAR STORM! A coronal mass ejection erupted toward $1"],
    [/🌌 (.+?)'[dt][ae] jeomanyetik fırtına — manyetosfer sıkıştı, auroralar parlıyor!/, "🌌 Geomagnetic storm at $1 — magnetosphere compressed, auroras glowing!"],
    ["💡 Işık demeti Güneş'e doğru gönderildi — bükülmeyi izleyin", "💡 Light beam sent toward the Sun — watch it bend"],
    ["💡 Işık geçti — ölçülen sapma: ", "💡 Light passed — measured deflection: "],
    [/ ışın yutuldu/, " rays absorbed"],
    [/💥 (.+?) GÜNEŞ'E ÇARPTI! E ≈ /, "💥 $1 HIT THE SUN! E ≈ "],
    [": güneş parlaması + kütleçekim dalgaları + enkaz bulutu", ": solar flare + gravitational waves + debris cloud"],
    [/💥 (.+?) PARÇALANDI! E ≈ /, "💥 $1 SHATTERED! E ≈ "],
    [": enkaz güneş yörüngesine saçıldı", ": debris scattered into solar orbit"],
    [/ uydu serbest kaldı/, " moons set free"],
    ["🔥 Güneş yok — düşülecek merkez kalmadı!", "🔥 No Sun — there is no center to fall into!"],
    [/🔥 (.+?) yörüngesinden koparıldı — düşerken diğer gezegenleri de sürükleyecek!/, "🔥 $1 was torn from its orbit — it will drag the other planets as it falls!"],
    [/⚠ Cisim sınırına ulaşıldı \((\d+)\) — önce bir şeyler patlatın!/, "⚠ Body limit reached ($1) — blow something up first!"],
    [/(.+?) bir YILDIZA dönüştü — çekirdekte hidrojen füzyonu başladı!/, "$1 became a STAR — hydrogen fusion ignited in its core!"],
    [/(.+?) çöküp KARA DELİĞE dönüştü! \(r = olay ufku\)/, "$1 collapsed into a BLACK HOLE! (r = event horizon)"],
    [/(.+?) bir gaz devine dönüştü/, "$1 became a gas giant"],
    [/(.+?) kayaç yapıya döndü/, "$1 became a rocky body"],
    ["📍 Güneş'in bu kadar yakınına yerleştirilemez", "📍 Cannot place this close to the Sun"],
    ["📍 Merkezdeki cismin bu kadar yakınına yerleştirilemez", "📍 Cannot place this close to the central body"],
    ["💡 Işık yerleştirilemez — fırlatın!", "💡 Light can't be placed — launch it!"],
    [" — buraya yerleştirildi (r=", " — placed here (r="],
    [/📍 (.+?) yerleştirildi \(r=/, "📍 $1 placed (r="],
    [/, hız dairesel %(\d+)/, ", speed $1% of circular"],
    ["☄ Meteor fırlatıldı", "☄ Meteor launched"],
    [" → hedef: ", " → target: "],
    ["☀ Meteor Güneş'e düştü — parlama tetiklendi!", "☀ Meteor fell into the Sun — flare triggered!"],
    ["⚫ Meteor olay ufkunu aştı — kara delik büyüdü (m=", "⚫ Meteor crossed the event horizon — black hole grew (m="],
    [/💥 Meteor (.+?)'(?:ya|ye|a|e) çarptı! Kütle \+/, "💥 Meteor hit $1! Mass +"],
    [", yüzey közlendi, yörünge tepme aldı", ", surface scorched, orbit kicked"],
    [/💥 Meteor (.+?) uydusuna çarptı!/, "💥 Meteor hit moon $1!"],
    [/💥 Meteor (.+?) uydusunu vurdu!/, "💥 Meteor struck satellite $1!"],
    [/〰 Meteor (.+?) yakınından geçti \(d ≈ /, "〰 Meteor passed near $1 (d ≈ "],
    [") — dalga yayıldı", ") — wave emitted"],
    ["🌌 Meteor sistemden ayrıldı (", "🌌 Meteor left the system ("],
    [/🖱 Nişan modu: tıkladığınız yöne (.+?) fırlatılır \(Esc = kapat\)/, "🖱 Aim mode: a $1 is launched where you click (Esc = exit)"],
    [/📍 Yerleştirme modu: imleci gezdirin — öngörülen yörünge çizilir; tıklayınca (.+?) oraya konur \(Esc = kapat\)/,
      "📍 Place mode: move the cursor — the predicted orbit is drawn; click to place a $1 there (Esc = exit)"],
    ["💡 Işık demeti → ", "💡 Light beam → "],
    [/🖱 (.+?) fırlatıldı → /, "🖱 $1 launched → "],
    [" (öngörülü atış)", " (predictive shot)"], ["nokta r=", "point r="], ["bakış yönü", "view direction"],
    [/🎥 Kamera (.+?) cismini izliyor \(Esc = bırak\)/, "🎥 Camera following $1 (Esc = release)"],
    ["🌩 Güneş yok — fırtına kaynağı kalmadı!", "🌩 No Sun — nothing left to produce storms!"],
    ["⚫ Kara deliğin boyutu kütlesiyle belirlenir (olay ufku r = 2GM/c²)", "⚫ A black hole's size is set by its mass (event horizon r = 2GM/c²)"],
    ["💡 Işık yörüngede duramaz — ışık hızında kaçar!", "💡 Light can't stay in orbit — it escapes at light speed!"],
    [/🌑 (.+?) çevresine yeni uydu eklendi/, "🌑 New moon added around $1"],
    [" — yörüngeye kondu (r=", " — placed in orbit (r="],
    [/➕ (.+?) yörüngeye eklendi \(r=/, "➕ $1 added to orbit (r="],
    ["💡 Bir cisim ışıkla değiştirilemez!", "💡 A body can't be replaced by light!"],
    ["🔁 GÜNEŞ → ", "🔁 SUN → "],
    ["! Merkezi kütle değişti — tüm yörüngeler yeni dengeye savrulacak", "! Central mass changed — every orbit will swing to a new equilibrium"],
    ["🔁 Önce değiştirilecek bir cisme odaklanın", "🔁 First focus on the body to replace"],
    ["🔁 Dünya değiştirilemez — referans çerçevesi", "🔁 Earth can't be replaced — it is the reference frame"],
    [/ — (.+?) meteora dönüştü/, " — $1 turned into a meteor"],
    [" (kütlenin fazlası dışarı atıldı: ", " (excess mass ejected: "],
    [" (aylar yeni cisme bağlandı)", " (moons re-attached to the new body)"],
    [/^(.+?) yerine ne koyalım\?$/, "What should replace $1?"],
    ["⚙ Akıcılık için çizim çözünürlüğü 1× piksel oranına düşürüldü", "⚙ Render resolution lowered to 1× pixel ratio for smoothness"],
    ["Three.js yüklenemedi (lib/three.min.js eksik).", "Three.js failed to load (lib/three.min.js is missing)."],
    ["WebGL kullanılamıyor.", "WebGL is not available."],
    ["Ekran kartı sürücünüzü güncelleyin ya da tarayıcı/uygulama ayarlarında donanım hızlandırmayı açın.",
      "Update your graphics driver or enable hardware acceleration in the browser/app settings."],
    // bilgi kartı
    ["°/tur (GR: ", "°/orbit (GR: "],
    ["açık yörünge", "open orbit"], [/^kaçıyor$/, "escaping"],
    [" (görselde büyütülmüş)", " (visually enlarged)"], [" (başlangıç)", " (initial)"], [" (anlık)", " (instantaneous)"],
    [" · gerçek ", " · real "], [" sim · gerçek ", " sim · real "],
    // zaman genişlemesi tablosu
    ["Uzak gözlemciye göre (Dünya yok)", "vs distant observer (Earth is gone)"],
    ["Uzak gözlemciye göre (Dünya olay ufkunda)", "vs distant observer (Earth inside horizon)"],
    ["Dünya'ya göre", "vs Earth"], ["Güneş yüzeyi", "Sun surface"], ["Dünya yüzeyi", "Earth surface"],
    ["referans saat", "reference clock"], ["— (bir cisme odaklanın)", "— (focus on a body)"],
    ["Odaktaki cisim", "Focused body"], ["duruyor (olay ufku)", "stopped (event horizon)"],
    ["≈ aynı", "≈ same"], [" (uzak gözlemciye göre)", " (vs distant observer)"],
    [/([%×]) ileri/g, "$1 ahead"], [/([%×]) geri/g, "$1 behind"],
    // birimler
    [/(\d) (salise|saniye|dakika|saat|gün|ay|yıl)(\/sn)?(?![\p{L}])/gu, function (m, d, u, s) { return d + " " + UNIT[u] + (s ? "/s" : ""); }],
    [/(?<![\p{L}])kara delik(?![\p{L}])/gu, "black hole"],
    [/(?<![\p{L}])ışık demeti(?![\p{L}])/gu, "light beam"],
    [/(?<![\p{L}])küçük cisim(?![\p{L}])/gu, "small body"],
    [/(?<![\p{L}])gezegen(?![\p{L}])/gu, "planet"],
    [/(?<![\p{L}])yıldız(?![\p{L}])/gu, "star"],
    [/(?<![\p{L}])cisim(?![\p{L}])/gu, "body"]
  ];

  var cache = new Map();
  function t(s) {
    if (!EN || typeof s !== "string" || !s) return s;
    var k = s.trim();
    if (S[k] !== undefined) return s.replace(k, S[k]);
    var hit = cache.get(s);
    if (hit !== undefined) return hit;
    var o = s;
    for (var i = 0; i < R.length; i++) {
      var p = R[i][0], r = R[i][1];
      if (typeof p === "string") { if (o.indexOf(p) >= 0) o = o.split(p).join(r); }
      else o = o.replace(p, r);
    }
    o = o.replace(SUFFIX_RE, "$1").replace(NAME_RE, function (m) { return NAMES[m]; });
    if (cache.size > 3000) cache.clear();
    cache.set(s, o);
    return o;
  }

  // ---------- İngilizce yardım paneli (güncel özelliklere göre yazıldı) ----------
  var HELP_EN = [
    ["Space-time lattice:", "Mass does not bend space <b>downward</b> but toward itself from every side. The lattice is computed from General Relativity's Schwarzschild solution: dℓ² = dr²/(1 − r_s/r) + r²dΩ², with r_s = 2GM/c². Every step between lines is the <b>same true length</b> as measured with a ruler. Near a mass more rulers fit into the same interval, so the lines crowd together there (radial ratio √(1 − r_s/r)) and curve toward the mass. Lines never cross. Brightness shows the <b>time</b> part of the curvature: clocks run slow where it is bright. That part is what keeps planets in orbit; the curvature of space supplies half of the bending of light."],
    ["What is exaggerated?", "In reality the Sun bends space by only a few parts per million, far too little to see. The shape and the mass ratios are correct, but the distortion is drawn enlarged (<b>Warp strength</b>). Planets are enlarged further with the <b>Planet well exaggeration</b> slider (1× = real ratio; Jupiter ≈ 1/1000 of the Sun). For heavy bodies very close to each other the sum is approximate."],
    ["Mercury's perihelion precession:", "Mercury is integrated numerically on an eccentric orbit with GR's 1PN correction. Its closest point to the Sun shifts every orbit and the pink trail draws a <b>rosette</b>. This shift (43 arcseconds per century in reality), which Newton's theory could not explain, was GR's first great success. It is measured in the lower-left panel and exaggerated for visibility."],
    ["Light bending:", "A light beam sends parallel photons past the Sun — the 1919 Eddington experiment. GR predicts <b>exactly twice</b> the Newtonian deflection (α = 4GM/c²b in weak fields); close rays bend more than distant ones (gravitational lensing). Paths follow the exact curvature of Schwarzschild light rays: light passing within 2.6 horizon radii of a black hole is captured. c is chosen small on purpose so the effect is visible."],
    ["Black holes:", "The event horizon follows from the mass (r = 2GM/c²) and cannot be set by hand. What you see is the <b>shadow</b> (≈ 2.6 × the horizon), a thin bright <b>photon ring</b> — as in the Event Horizon Telescope images — and a hot <b>accretion disk</b>. The lattice never enters the horizon; it piles up on its surface. Anything that crosses the horizon is swallowed and the black hole grows — the Sun included. Two colliding black holes <b>merge</b> and radiate up to ~5% of their mass as gravitational waves. With the small visual c, horizons are far larger than in reality, so the drawn horizon is softly capped (1:1 up to ≈ 40 solar masses)."],
    ["Time dilation:", "The lower-right panel compares each clock with a clock on Earth's surface: dτ/dt = √(1 + 2Φ/c²)·√(1 − v²/c²). Clocks deep in a well (Sun's surface, Mercury, Jupiter) run slow; outer ones run fast. At an event horizon a clock stops. The twin-clock line accumulates the offset of the focused body."],
    ["Magnetospheres and solar storms:", "Dipole field lines are drawn for Earth, Jupiter and Saturn (r = L·R·cos²λ). The solar wind compresses the day side and stretches the night side into a magnetotail. The Sun occasionally (or via 🌩) launches a <b>coronal mass ejection</b>; when it reaches a planet the magnetosphere is compressed and <b>auroras</b> glow at the poles — a geomagnetic storm."],
    ["Impacts and gravitational waves:", "A meteor that hits a planet adds its mass (the well deepens), gives it a momentum kick (the orbit shifts) and leaves the impact site glowing. Close passes and impacts emit transverse gravitational-wave rings that travel at light speed and fade as 1/r."],
    ["Full N-body physics (sandbox):", "The Sun, planets, moons, added bodies and meteors all pull on each other with real mass ratios (symplectic velocity-Verlet). Planets can collide and shatter, black holes can swallow them; if chaos wins, press <b>🔄 Reset</b>. <b>🔥 Drop into Sun</b> removes a planet's angular momentum and reports the impact energy. The Sun is pulled too: the scene is drawn in its (accelerated) frame. Mass that falls into the Sun is added to it. Earth obeys the same rules; if it is destroyed, clocks are compared with a distant observer."],
    ["Belts:", "The asteroid belt and the Kuiper Belt contain 7,400 test particles that feel the Sun and every planet, star and black hole, and are swept up on contact. Put a black hole inside a belt to carve a gap and create particle streams."],
    ["Focus and editing:", "Click a body or choose it from the Focus menu: the camera follows it and the physics card shows orbit, period, speed, surface gravity, escape velocity, Schwarzschild radius and clock rate. The ⚙ sliders change mass, speed and size live. <b>🔁 Replace with Selected Type</b> swaps the focused body — the Sun included — for a new one (moons are transferred)."],
    ["Creating bodies:", "<b>🧪 Create Body</b> opens a panel: choose type, mass, size, speed (% of circular: 100% = circle, lower/higher = ellipse, very high = escape) and insertion radius. 🎯 launches toward the clicked point; 📍 shows the predicted orbit live and places the body where you click (the marker turns red at escape speed)."],
    ["SI units:", "Everything is converted to SI with Earth as the anchor: 30 sim masses = 5.97×10²⁴ kg, Earth's orbit = 1 AU, Earth's year = 1 year — which reproduces Earth's real orbital speed (29.8 km/s). The physics card also shows real values next to the compressed ones."],
    ["Note:", "Distances, body sizes and the speed of light are compressed or exaggerated for visibility; mass ratios are real."],
    ["Controls:", "Left mouse = rotate, wheel = zoom, right mouse = pan. Space = pause · M = meteor · L = light · R = camera · F / Shift+F = next / previous body · Esc = release focus. Click near a body to select it; click the control panel title to collapse it; ▾ / ✕ on the physics card collapse it or release focus."]
  ].map(function (p) { return "<p><em>" + p[0] + "</em> " + p[1] + "</p>"; }).join("");

  function translateNode(n) {
    var v = n.nodeValue;
    if (!v || !v.trim()) return;
    var o = t(v);
    if (o !== v) n.nodeValue = o;
  }
  function translateTree(root) {
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) { var p = n.parentNode && n.parentNode.nodeName; return p === "SCRIPT" || p === "STYLE" ? 2 : 1; }
    });
    var n; while ((n = w.nextNode())) translateNode(n);
    if (root.querySelectorAll) {
      root.querySelectorAll("[title],[placeholder]").forEach(function (el) {
        ["title", "placeholder"].forEach(function (a) {
          var v = el.getAttribute(a); if (v) { var o = t(v); if (o !== v) el.setAttribute(a, o); }
        });
      });
    }
  }

  function setLang(l) {
    try { localStorage.setItem(KEY, l); } catch (e) {}
    location.reload();
  }

  function init() {
    // dil düğmesi (araç çubuğunda)
    var tb = document.getElementById("toolbar");
    if (tb) {
      var sep = document.createElement("span"); sep.className = "tbSep";
      var b = document.createElement("button");
      b.id = "langBtn";
      b.textContent = EN ? "TR" : "EN";
      b.title = EN ? "Türkçe'ye geç" : "Switch to English";
      b.style.cssText = "font-size:12px;font-weight:600;letter-spacing:.5px";
      b.addEventListener("click", function () { setLang(EN ? "tr" : "en"); });
      tb.appendChild(sep); tb.appendChild(b);
    }
    if (!EN) return;
    document.documentElement.lang = "en";
    document.title = S[document.title] || document.title;
    var help = document.querySelector("#help .body");
    if (help) help.innerHTML = HELP_EN;
    translateTree(document.body);
    new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) {
        var m = list[i];
        if (m.type === "characterData") translateNode(m.target);
        else for (var j = 0; j < m.addedNodes.length; j++) {
          var a = m.addedNodes[j];
          if (a.nodeType === 3) translateNode(a); else if (a.nodeType === 1) translateTree(a);
        }
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  window.I18N = { lang: lang, t: t, setLang: setLang };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
