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
    "Cisim ekle": "Add body",
    "Yeni bir gezegen, yıldız ya da kara delik ekle": "Add a planet, star or black hole",
    "Meteor at": "Throw meteor",
    "Işık gönder": "Send light",
    "Güneş fırtınası": "Solar storm",
    "Ayarlar": "Settings",
    "Kafes, zaman ve meteor ayarları": "Lattice, time and meteor settings",
    "Ölçümler": "Readings",
    "Saat farkları ve ölçümler": "Clock offsets and readings",
    "Yardım": "Help",
    "Bakılan cisim": "Looking at",
    "Tüm sistem": "Whole system",
    "Tüm sistemi göster (R)": "Show the whole system (R)",
    "Kapat": "Close",
    "Küçük cisimleri büyüt": "Enlarge small bodies",
    "Meteor": "Meteor",
    "Hız": "Speed",
    "Kısayollar": "Shortcuts",
    "Duraklat": "Pause",
    "Boşluk": "Space",
    "Rastgele meteor": "Random meteor",
    "Işık demeti": "Light beam",
    "Sonraki / önceki cisim": "Next / previous body",
    "Seçimi bırak": "Deselect",
    "Seçimi bırak (Esc)": "Deselect (Esc)",
    "Simülasyonu sıfırla": "Reset simulation",
    "Küçük cisim": "Small body",
    "Hız (dairesel hızın %'si)": "Speed (% of circular)",
    "Yörünge yarıçapı": "Orbit radius",
    "Yörüngeye ekle": "Add to orbit",
    "Fareyle ekle": "Add with the mouse",
    "Yerleştir": "Place",
    "Fırlat": "Launch",
    "Tıkladığınız noktaya koyar; öngörülen yörünge canlı çizilir": "Places it where you click; the predicted orbit is drawn live",
    "Tıkladığınız yöne fırlatır": "Launches it toward the click",
    "Yerleştirirken öngörülen yörünge çizilir. İşaret kırmızıysa cisim kaçacak kadar hızlıdır.": "The predicted orbit is drawn while placing. A red marker means the body is fast enough to escape.",
    "Geçen süre": "Elapsed time",
    "Merkür'ün devinimi": "Mercury precession",
    "Son yakın geçiş": "Last close pass",
    "Meteor sayısı": "Meteors",
    "Kare hızı": "Frame rate",
    "Saatler Dünya'ya göre ne kadar farklı işliyor?": "How do clocks run compared with Earth?",
    "Kütleye yakın ve hızlı hareket eden saatler geri kalır. Işık hızı bilerek küçük seçildiği için farklar gerçekte olduğundan çok daha büyüktür.": "Clocks near a mass and fast-moving clocks fall behind. The speed of light is set small on purpose, so the differences are far larger than in reality.",
    "Kayaç": "Rocky",
    "Gaz": "Gas",
    "Kayaç gezegene dönüştür": "Turn into a rocky planet",
    "Gaz devine dönüştür": "Turn into a gas giant",
    "Yıldıza dönüştür": "Turn into a star",
    "Kara deliğe dönüştür": "Turn into a black hole",
    "Ayrıntıları göster": "Show details",
    "Ayrıntıları gizle": "Hide details",
    "Yörünge": "Orbit",
    "Periyot": "Period",
    "Yüzey çekimi": "Surface gravity",
    "Kaçış hızı": "Escape velocity",
    "Schwarzschild yarıçapı": "Schwarzschild radius",
    "Işık sapması": "Light deflection",
    "Başka cisimle değiştir": "Replace with another body",
    "Güneş'e düşür": "Drop into Sun",
    "Değiştir": "Replace",
    "Kafesin rengi: zamanın akışı": "Lattice color: the flow of time",
    "normal": "normal",
    "yavaş": "slow",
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
    ["Space-time lattice", "Mass does not bend space downward but toward itself from every side. Every step of the lattice is the same true length, measured with a ruler. Near a mass more rulers fit into the same interval, so the lines crowd together there and curve toward the mass. The calculation is the spatial part of the Schwarzschild metric: dℓ² = dr²/(1 − r<sub>s</sub>/r) + r²dΩ², r<sub>s</sub> = 2GM/c²."],
    ["Colors", "Time flows normally where the lattice is blue and slows down where it is amber. The bending of time is what mainly keeps planets in orbit."],
    ["What does the lattice follow?", "The body you are looking at. Move close to a planet and the cells shrink until that planet's own curvature shows. Increase its mass in the card on the right and watch the lattice sink in."],
    ["What is enlarged?", "In reality the Sun bends space by only a few parts per million, far too little to see. The shape of the curvature is correct; its size is enlarged. More mass always means more curvature, but the enlargement slows down for very heavy bodies. Small bodies are enlarged further; choose 1× in Settings to use the real mass ratio."],
    ["Bending of light", "Light passing the Sun is deflected exactly twice as much as Newton predicted (α = 4GM/c²b). Eddington confirmed relativity by measuring this in 1919. Light that passes very close to a black hole is captured."],
    ["Mercury's precession", "Mercury's closest point to the Sun shifts a little on every orbit, so its trail draws a rosette. Newton could not explain this shift, which is 43 arcseconds per century in reality and enlarged here. The measurement is in the Readings panel."],
    ["Black holes", "The size of the event horizon follows from the mass and cannot be set by hand. Anything that crosses it is swallowed and the black hole grows. Two colliding black holes merge and radiate up to about 5% of their mass as gravitational waves."],
    ["Gravitational waves", "They spread at the speed of light from impacts and close passes. Where they pass, space is stretched in one direction and squeezed in the perpendicular one."],
    ["Solar storm", "When matter ejected by the Sun reaches a planet, it compresses the magnetosphere and lights auroras at the poles. The magnetic field lines of Earth, Jupiter and Saturn are drawn."],
    ["Free experiment", "The Sun, planets, moons and every body you add attract each other with real mass ratios. Planets can collide and shatter. If things get out of hand, reset the simulation in Settings."],
    ["Scale", "Distances, sizes and the speed of light are changed for visibility; mass ratios are real. Values on the cards are converted to SI units."],
    ["Mouse", "Rotate with the left button, zoom with the wheel, pan with the right button. Clicking near a body is enough to select it."]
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
    // dil düğmesi (sol çubuğun sonunda)
    var tb = document.getElementById("rail");
    if (tb) {
      var b = document.createElement("button");
      b.id = "langBtn";
      b.textContent = EN ? "Türkçe" : "English";
      b.title = EN ? "Türkçe'ye geç" : "Switch to English";
      b.addEventListener("click", function () { setLang(EN ? "tr" : "en"); });
      tb.appendChild(document.createElement("hr")); tb.appendChild(b);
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
