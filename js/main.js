/* =========================================================
   Güneş Sistemi Uzay-Zaman Simülasyonu — Genel Görelilik
   Güneş'ten Kuiper Kuşağı'na: gezegenler, Ay, yapay uydular,
   meteorlar ve ışığın bükülmüş uzay-zamanla etkileşimi.
   ========================================================= */

(function () {
  "use strict";
  // dil: js/i18n.js yüklüyse metin çevirici, değilse aynen döndür
  var T = (window.I18N && window.I18N.t) || function (s) { return s; };

  // WebGL yoksa (eski sürücü / devre dışı donanım hızlandırma) boş siyah
  // ekran yerine anlaşılır bir mesaj göster (v18).
  function fatal(msg) {
    var d = document.createElement("div");
    d.style.cssText = "position:fixed;inset:0;display:flex;align-items:center;justify-content:center;" +
      "color:#dfe7ff;font:16px 'Segoe UI',sans-serif;text-align:center;padding:24px;background:#04060d;z-index:99";
    d.innerHTML = msg;
    document.body.appendChild(d);
  }
  if (typeof THREE === "undefined") { fatal("Three.js yüklenemedi (lib/three.min.js eksik)."); return; }
  try {
    var _probe = document.createElement("canvas");
    if (!(_probe.getContext("webgl2") || _probe.getContext("webgl"))) throw new Error("no webgl");
  } catch (e) {
    fatal("<div><b>WebGL kullanılamıyor.</b><br><br>Ekran kartı sürücünüzü güncelleyin ya da tarayıcı/uygulama " +
      "ayarlarında donanım hızlandırmayı açın.</div>");
    return;
  }

  // ---------- Temel sabitler (simülasyon birimleri, G = 1) ----------
  // 10× ölçek: mesafeler ×10, cisim yarıçapları ×3, hız türü sabitler
  // ÷√10 (kendine-benzer Kepler ölçeklemesi — periyot ×31.6, SI çapası korunur)
  // G ve M_SUN aşağıda SI çapasından türetilir (G·M_SUN = 20000 korunur)
  var G, M_SUN;
  var R_SUN = 55;   // gerçek oran: Güneş yarıçapı ≈ 109 Dünya, ≈ 10 Jüpiter
  var C_LIGHT = 63;    // fotonlar ve zaman genişlemesi için (abartılı küçük)
  var C_PREC = 120;    // Merkür devinimi için ayrı abartı katsayısı
  var WORLD_LIMIT = 8000;
  var SPAWN_R = 3300;

  // ---------- SI birim dönüşümü ----------
  // Çapa: Dünya. 30 sim-kütle = 5.972e24 kg; 580 birim = 1 AU; Dünya
  // periyodu (621 sim-s) = 1 yıl. Bu çapayla Dünya'nın yörünge hızı
  // kendiliğinden gerçek değerine (29.8 km/s) düşer.
  // FİZİK DÜZELTMESİ (v16): eskiden G = 1 alınıp kütle birimi ayrıca
  // 1.99e23 kg seçiliyordu; bu ikisi birbiriyle çelişiyordu (G_SI'yı
  // vermiyordu) ve Güneş 667 Dünya kütlesi gibi davranıyordu. Artık G
  // birimlerden türetilir: tüm kütleler gerçek oranlarındadır.
  var SI = {
    M: 5.972e24 / 30, // kg / sim-kütle (Dünya = 30)
    L: 2.58e8,    // m / birim (580 birim = 1 AU)
    T: 50825,     // s / sim-saniye (Dünya periyodu 621 sim-s = 1 yıl)
    G: 6.674e-11
  };
  SI.V = SI.L / SI.T;            // m/s / (birim/s)
  G = SI.G * SI.M * SI.T * SI.T / Math.pow(SI.L, 3); // ≈ 0.002 (sim birimi)
  M_SUN = 20000 / G;             // ≈ 1.0e7 sim-kütle = 1.99e30 kg (gerçek Güneş)
  var M_SUN0 = M_SUN;            // başlangıç Güneş kütlesi (birim olarak sabit)
  // Cisim yarıçapları görünürlük için büyütülmüştür (Güneş ve gezegenler
  // ≈ 20.3×). Yüzey çekimi, kaçış hızı gibi SI değerleri fiziksel yarıçapla
  // hesaplanır: fiziksel R = görsel R / büyütme.
  var R_VIS = 20.3;
  function visOf(b) { return (b && b.vis) || R_VIS; }
  function physR(b) { return b.R / visOf(b); }
  SI.E = SI.M * SI.V * SI.V;     // J / sim-enerji

  var SUP = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
  function sup(n) {
    return String(n).split("").map(function (c) { return SUP[c] || c; }).join("");
  }
  function fmtExp(v, unit) {
    if (!isFinite(v)) return "—";
    if (v === 0) return "0 " + unit;
    var e = Math.floor(Math.log10(Math.abs(v)));
    if (e >= 4 || e <= -2) {
      return (v / Math.pow(10, e)).toFixed(2) + "×10" + sup(e) + " " + unit;
    }
    return (Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(2)) + " " + unit;
  }
  function fmtMass(simM) { return fmtExp(simM * SI.M, "kg"); }
  function fmtLen(simL) {
    var m = simL * SI.L;
    return m >= 1e4 ? fmtExp(m / 1000, "km") : fmtExp(m, "m");
  }
  function fmtSpeed(simV) {
    var ms = simV * SI.V;
    return ms >= 1000 ? (ms / 1000).toFixed(1) + " km/s" : ms.toFixed(0) + " m/s";
  }
  function fmtTime(simT) {
    var s = simT * SI.T;
    if (s < 86400) return (s / 3600).toFixed(1) + " saat";
    if (s < 365.25 * 86400) return (s / 86400).toFixed(1) + " gün";
    return (s / (365.25 * 86400)).toFixed(2) + " yıl";
  }

  // ---------- Kütle birimleri (Ay / Dünya / Güneş / Kara delik) ----------
  var KG_AY = 7.342e22, KG_DUNYA = 5.972e24, KG_GUNES = 1.989e30, KG_BH = 1.989e31; // 1 kara delik = 10 M☉
  var MASS_UNITS = { kg: 1, ay: KG_AY, dunya: KG_DUNYA, gunes: KG_GUNES, bh: KG_BH };
  // en uygun birimi seçip kg karşılığıyla birlikte yazar
  function fmtMassUnit(simM) {
    var kg = simM * SI.M, u, n;
    if (kg >= 0.5 * KG_BH) { u = KG_BH; n = "kara delik"; }
    else if (kg >= 0.5 * KG_GUNES) { u = KG_GUNES; n = "Güneş"; }
    else if (kg >= 0.5 * KG_DUNYA) { u = KG_DUNYA; n = "Dünya"; }
    else { u = KG_AY; n = "Ay"; }
    return (kg / u).toFixed(2) + " " + n + " · " + fmtExp(kg, "kg");
  }

  // ---------- Zaman hızı: simüle edilen süre / gerçek saniye ----------
  function fmtRate(scale) {
    var r = scale * SI.T; // gerçek-zaman saniyesi / gerçek saniye
    if (r <= 0) return T("durdu");
    var v, u;
    if (r < 1) { v = r / 0.01; u = "salise"; }
    else if (r < 60) { v = r; u = "saniye"; }
    else if (r < 3600) { v = r / 60; u = "dakika"; }
    else if (r < 86400) { v = r / 3600; u = "saat"; }
    else if (r < 2629800) { v = r / 86400; u = "gün"; }
    else if (r < 31557600) { v = r / 2629800; u = "ay"; }
    else { v = r / 31557600; u = "yıl"; }
    return T((v >= 100 ? v.toFixed(0) : v.toFixed(1)) + " " + u + "/sn");
  }

  // ---------- Takvim: 1 Ocak 2026'dan itibaren ----------
  var SIM_EPOCH = Date.UTC(2026, 0, 1, 0, 0, 0);
  function fmtDate(simT) {
    var d = new Date(SIM_EPOCH + simT * SI.T * 1000), p = function (n) { return (n < 10 ? "0" : "") + n; };
    return p(d.getUTCDate()) + "." + p(d.getUTCMonth() + 1) + "." + d.getUTCFullYear() +
           " " + p(d.getUTCHours()) + ":" + p(d.getUTCMinutes());
  }

  // EARTH_MASS: (kaldırılmış) yapay uydu kodunun sözde-kütlesi; gezegen ve
  // ayların DİNAMİK kütleleri gerçek oranlardadır (Dünya = 30 sim-kütle).
  var EARTH_MASS = 32400, EARTH_RADIUS = 4.8; // sözde-kütle ×27 (uydu hızları ölçekle korunur)

  // ---------- Ayarlar ----------
  var settings = {
    timeScale: 1.0,
    warp: 1.0,
    massEx: 300,      // gezegen/ay kuyularının görsel abartması (1 = gerçek oran)
    meteorSpeed: 12,
    meteorMass: 15,
    addRadius: 900,
    newMass: 60,      // eklenecek cismin özellikleri (önceden seçilir)
    newSize: 4.8,
    newSpeedPct: 100, // dairesel hızın yüzdesi
    showGrid: true,
    showLattice: true,
    showTrails: true,
    showLabels: true,
    showMag: true,
    paused: false
  };

  // ---------- Sahne / kamera / render ----------
  // Pencere henüz yerleşmemişse (0×0) NaN'lı projeksiyon matrisini önle
  function viewW() { return window.innerWidth || 1280; }
  function viewH() { return window.innerHeight || 720; }

  var scene = new THREE.Scene();
  // uzak kafes duvarları sisle solar: derinlik algısı + görsel sadelik
  scene.fog = new THREE.Fog(0x04060d, 5000, 20000);
  // near çok küçük (0.01) → en küçük aya kadar yakınlaşma; far çok büyük.
  // Bu geniş aralıkta z-savaşını önlemek için logaritmik derinlik tamponu.
  var camera = new THREE.PerspectiveCamera(55, viewW() / viewH(), 0.01, 160000);
  camera.position.set(3350, 1700, 2600); // v18.1: tam köşegen değil → kafes çizgileri ekran ortasında üst üste binmez

  var renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true });
  renderer.setSize(viewW(), viewH());
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  // sinemasal renk: sRGB çıkış + ACES ton eşleme
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;
  document.body.appendChild(renderer.domElement);
  // GPU sürücüsü sıfırlanırsa (uyku, sürücü güncellemesi) bağlam kaybolur:
  // çizimi durdur, bağlam dönünce sayfayı temiz yeniden yükle (v18).
  var contextLost = false;
  renderer.domElement.addEventListener("webglcontextlost", function (e) {
    e.preventDefault(); contextLost = true;
  });
  renderer.domElement.addEventListener("webglcontextrestored", function () { location.reload(); });

  // tuval dokuları için sRGB kodlamalı yardımcı
  function ctex(c) {
    var t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  var controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxDistance = 40000;
  controls.minDistance = 0.03;   // en küçük aya bile burnunu sokabilirsin

  scene.add(new THREE.AmbientLight(0x445577, 0.55));
  var sunLight = new THREE.PointLight(0xfff2d0, 1.5, 0, 2);
  scene.add(sunLight); // orijinde: Güneş

  // ---------- Yıldız arka planı (iki katman: renkli + soluk) ----------
  (function makeStars() {
    function layer(n, size, opacity) {
      var pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
      var tint = new THREE.Color();
      for (var i = 0; i < n; i++) {
        var u = Math.random() * 2 - 1;
        var phi = Math.random() * Math.PI * 2;
        var s = Math.sqrt(1 - u * u);
        var r = 38000 + Math.random() * 26000;
        pos[i * 3] = s * Math.cos(phi) * r;
        pos[i * 3 + 1] = u * r;
        pos[i * 3 + 2] = s * Math.sin(phi) * r;
        // yıldız sıcaklığı: mavi-beyaz-sarı-turuncu karışımı
        var t = Math.random();
        if (t < 0.55) tint.setHSL(0.6, 0.35, 0.75 + Math.random() * 0.25);
        else if (t < 0.85) tint.setHSL(0.12, 0.25, 0.8 + Math.random() * 0.2);
        else tint.setHSL(0.05, 0.6, 0.7);
        col[i * 3] = tint.r; col[i * 3 + 1] = tint.g; col[i * 3 + 2] = tint.b;
      }
      var g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      g.setAttribute("color", new THREE.BufferAttribute(col, 3));
      scene.add(new THREE.Points(g, new THREE.PointsMaterial({
        vertexColors: true, size: size, sizeAttenuation: false,
        transparent: true, opacity: opacity, depthWrite: false, fog: false
      })));
    }
    layer(2200, 1.6, 0.95); // parlak yakın yıldızlar
    layer(3500, 0.9, 0.5);  // soluk derin alan
  })();

  // ---------- Prosedürel dokular (yüksek çözünürlük) ----------
  var MAX_ANISO = (function () { try { return renderer.capabilities.getMaxAnisotropy(); } catch (e) { return 8; } })();
  function finishTex(c) { var t = ctex(c); t.anisotropy = MAX_ANISO; return t; }

  // ---------- Geometri LOD (v18) ----------
  // Uzaktaki küreler ekranda birkaç piksel kaplar; 96×64'lük (12 288 üçgen)
  // ağ yerine 32×24'lük düşük ayrıntılı ağla çizilir. Ekran yarıçapı eşiği
  // aşınca yüksek ayrıntıya geçer (yakın plan görünümü değişmez).
  function attachLOD(mesh, R, lw, lh) {
    mesh.userData.lod = { hi: mesh.geometry, lo: new THREE.SphereGeometry(R, lw, lh) };
    mesh.geometry = mesh.userData.lod.lo;
    return mesh;
  }
  var LOD_PX = 48, _lodK = 1;
  function refreshLodK() { _lodK = (viewH() / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); }
  refreshLodK();
  function applyLOD(b) {
    var L = b.mesh && b.mesh.userData.lod; if (!L) return;
    var d = camera.position.distanceTo(b.pos);
    var g = (b.R || 1) * _lodK > LOD_PX * d ? L.hi : L.lo;
    if (b.mesh.geometry !== g) b.mesh.geometry = g;
  }

  // ---------- Gerçek foto-doku yükleyici ----------
  // textures/<key>.jpg|png varsa (gerçek NASA/teleskop equirectangular haritası)
  // onu kullanır; yoksa prosedürel dokuya düşer. Dünya (NASA Blue Marble) gömülü
  // gelir. Kullanıcı textures/ klasörüne mars.jpg, jupiter.jpg … bırakınca otomatik
  // devreye girer (textures/README.txt'e bakın).
  var TEX_BASE = "textures/";
  var texLoader = new THREE.TextureLoader();
  var TEX_SLUG = {
    "Güneş": "sun", "Merkür": "mercury", "Venüs": "venus", "Dünya": "earth",
    "Mars": "mars", "Ceres": "ceres", "Jüpiter": "jupiter", "Satürn": "saturn",
    "Uranüs": "uranus", "Neptün": "neptune", "Plüton": "pluto", "Haumea": "haumea",
    "Makemake": "makemake", "Eris": "eris",
    "Ay": "moon", "İo": "io", "Europa": "europa", "Ganymede": "ganymede",
    "Callisto": "callisto", "Titan": "titan", "Enceladus": "enceladus",
    "Triton": "triton", "Charon": "charon"
  };
  // Uzak gerçek foto-harita kaynağı (solarsystemscope — gerçek NASA türevi
  // equirectangular haritalar). Çalışma anında kullanıcının bilgisayarından
  // indirilir. Yerel textures/<key>.jpg varsa o öncelikli (çevrimdışı / özel).
  var SS = "https://www.solarsystemscope.com/textures/download/";
  var REMOTE_TEX = {
    sun: SS + "2k_sun.jpg",
    mercury: SS + "2k_mercury.jpg",
    venus: SS + "2k_venus_atmosphere.jpg",
    earth: SS + "2k_earth_daymap.jpg",
    mars: SS + "2k_mars.jpg",
    jupiter: SS + "2k_jupiter.jpg",
    saturn: SS + "2k_saturn.jpg",
    uranus: SS + "2k_uranus.jpg",
    neptune: SS + "2k_neptune.jpg",
    moon: SS + "2k_moon.jpg",
    ceres: SS + "2k_ceres_fictional.jpg",
    eris: SS + "2k_eris_fictional.jpg",
    haumea: SS + "2k_haumea_fictional.jpg",
    makemake: SS + "2k_makemake_fictional.jpg"
  };
  var IS_APP = location.protocol === "app:";
  texLoader.setCrossOrigin("anonymous");
  function applyRealTexture(name, material, opts) {
    var key = TEX_SLUG[name]; if (!key) return;
    opts = opts || {};
    // önce yerel dosyalar (çevrimdışı/özel), sonra uzak gerçek foto, sonra prosedürel
    var cands = [TEX_BASE + key + ".jpg", TEX_BASE + key + ".png"];
    // Uzak harita yalnızca masaüstü uygulamasında (app:// protokolü) istenir:
    // ana süreç onu indirir, diske önbellekler (sonraki açılışlar çevrimdışı)
    // ve aynı kökenden sunar — webSecurity kapatılmadan. Tarayıcıda / file://
    // altında kaynak CORS başlığı göndermediği için istek zaten başarısız
    // olurdu; konsolu 14 CORS hatasıyla doldurmamak için hiç denenmez (v18).
    if (REMOTE_TEX[key] && IS_APP) cands.push("app://tex-cache/" + REMOTE_TEX[key].split("/").pop());
    var i = 0;
    (function tryNext() {
      if (i >= cands.length) return;
      var url = cands[i++];
      texLoader.load(url, function (t) {
        t.encoding = THREE.sRGBEncoding; t.anisotropy = MAX_ANISO;
        material.map = t;
        if (opts.bump !== false) material.bumpMap = t; // gerçek harita hem renk hem kabartma
        if (opts.sun) t.wrapS = THREE.RepeatWrapping;
        material.needsUpdate = true;
      }, undefined, tryNext);
    })();
    if (key === "earth") {
      // gerçek yükseklik haritasından kabartma (Blue Marble ile birlikte)
      texLoader.load(TEX_BASE + "earth_bump.png", function (t) {
        material.bumpMap = t; material.bumpScale = Math.max(material.bumpScale || 0.03, 0.04);
        material.needsUpdate = true;
      });
    }
  }

  // Gerçek Samanyolu arka planı (varsa) — NASA yıldız gökyüzü
  texLoader.load(TEX_BASE + "milkyway.png", function (t) {
    t.mapping = THREE.EquirectangularReflectionMapping;
    t.encoding = THREE.sRGBEncoding;
    scene.background = t;
  });
  // ince tane katmanı (yüzey pürüzü hissi)
  function grain(x, W, H, n, alpha, colFn) {
    for (var i = 0; i < n; i++) {
      x.globalAlpha = alpha * (0.3 + Math.random() * 0.7);
      x.fillStyle = colFn();
      x.beginPath();
      x.arc(Math.random() * W, Math.random() * H, 0.5 + Math.random() * 2.5, 0, 6.283);
      x.fill();
    }
    x.globalAlpha = 1;
  }
  // renk tonunu hafif kaydır (varyasyon için)
  function jitterCol(hex, d) {
    var n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    var f = function (v) { return Math.max(0, Math.min(255, Math.round(v + (Math.random() * 2 - 1) * d))); };
    return "rgb(" + f(r) + "," + f(g) + "," + f(b) + ")";
  }

  function makeRockyTexture(base, spot, nSpots) {
    var W = 1024, H = 512;
    var c = document.createElement("canvas"); c.width = W; c.height = H;
    var x = c.getContext("2d");
    x.fillStyle = base; x.fillRect(0, 0, W, H);
    // geniş bölgeler (maria / kıtalar) — çok katmanlı, tonu titreşimli
    for (var i = 0; i < nSpots * 2; i++) {
      x.globalAlpha = 0.06 + Math.random() * 0.22;
      x.fillStyle = Math.random() < 0.5 ? jitterCol(spot, 22) : jitterCol(base, 18);
      x.beginPath();
      x.ellipse(Math.random() * W, Math.random() * H,
                4 + Math.random() * 70, 4 + Math.random() * 34,
                Math.random() * Math.PI, 0, 6.283);
      x.fill();
    }
    x.globalAlpha = 1;
    // kraterler: koyu çukur + parlak kenar (kabartma hissi)
    var nCr = Math.floor(nSpots * 0.9);
    for (var k = 0; k < nCr; k++) {
      var cx = Math.random() * W, cy = Math.random() * H, cr = 2 + Math.random() * 16;
      x.globalAlpha = 0.18; x.fillStyle = "rgba(0,0,0,0.6)";
      x.beginPath(); x.arc(cx, cy, cr, 0, 6.283); x.fill();
      x.globalAlpha = 0.22; x.strokeStyle = "rgba(255,255,255,0.7)"; x.lineWidth = 1.2;
      x.beginPath(); x.arc(cx - cr * 0.15, cy - cr * 0.15, cr * 0.95, 0, 6.283); x.stroke();
    }
    x.globalAlpha = 1;
    grain(x, W, H, 4200, 0.05, function () { return Math.random() < 0.5 ? spot : base; });
    return finishTex(c);
  }

  function makeBandedTexture(colors) {
    var W = 1024, H = 512;
    var c = document.createElement("canvas"); c.width = W; c.height = H;
    var x = c.getContext("2d");
    // yumuşak geçişli bantlar (gradyan)
    var g = x.createLinearGradient(0, 0, 0, H);
    for (var i = 0; i < colors.length; i++) g.addColorStop(i / (colors.length - 1), colors[i]);
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    // türbülanslı akıntı iplikleri (bant boyunca yatay çekilmiş elipsler)
    for (var j = 0; j < 260; j++) {
      x.globalAlpha = 0.05 + Math.random() * 0.18;
      x.fillStyle = jitterCol(colors[Math.floor(Math.random() * colors.length)], 20);
      var yy = Math.random() * H;
      x.beginPath();
      x.ellipse(Math.random() * W, yy, 20 + Math.random() * 90, 1.5 + Math.random() * 5, 0, 0, 6.283);
      x.fill();
    }
    x.globalAlpha = 1;
    // Büyük Kırmızı Leke tarzı girdap
    x.globalAlpha = 0.5; x.fillStyle = "rgba(180,90,60,0.6)";
    x.beginPath(); x.ellipse(W * 0.66, H * 0.62, 42, 24, 0, 0, 6.283); x.fill();
    x.globalAlpha = 1;
    grain(x, W, H, 2500, 0.04, function () { return colors[Math.floor(Math.random() * colors.length)]; });
    return finishTex(c);
  }

  function makeEarthTexture() {
    var W = 2048, H = 1024;
    var c = document.createElement("canvas"); c.width = W; c.height = H;
    var x = c.getContext("2d");
    // okyanus gradyanı (derin → sığ)
    var og = x.createLinearGradient(0, 0, 0, H);
    og.addColorStop(0, "#0f3c78"); og.addColorStop(0.5, "#1a58a8"); og.addColorStop(1, "#0f3c78");
    x.fillStyle = og; x.fillRect(0, 0, W, H);
    // kıtalar: çok katmanlı yeşil/kahve kümeler
    for (var i = 0; i < 260; i++) {
      var land = Math.random() < 0.7;
      x.globalAlpha = 0.5 + Math.random() * 0.5;
      x.fillStyle = land ? jitterCol("#2e7d43", 30) : jitterCol("#8a6d3b", 30);
      x.beginPath();
      x.ellipse(Math.random() * W, 90 + Math.random() * (H - 180),
                12 + Math.random() * 80, 8 + Math.random() * 40,
                Math.random() * Math.PI, 0, 6.283);
      x.fill();
    }
    // yeşil→kahve→kar yükseklik tonlaması
    x.globalAlpha = 0.35;
    for (var m = 0; m < 120; m++) {
      x.fillStyle = jitterCol("#c9b48a", 20);
      x.beginPath(); x.ellipse(Math.random() * W, 120 + Math.random() * (H - 240), 6 + Math.random() * 22, 4 + Math.random() * 10, 0, 0, 6.283); x.fill();
    }
    x.globalAlpha = 1;
    // kutup buzulları
    var ice = x.createLinearGradient(0, 0, 0, H);
    x.fillStyle = "rgba(245,250,255,0.95)";
    x.fillRect(0, 0, W, 46); x.fillRect(0, H - 46, W, 46);
    x.globalAlpha = 0.6;
    for (var p = 0; p < 40; p++) { x.beginPath(); x.ellipse(Math.random() * W, Math.random() < 0.5 ? 40 + Math.random() * 30 : H - 40 - Math.random() * 30, 20 + Math.random() * 40, 6 + Math.random() * 10, 0, 0, 6.283); x.fill(); }
    x.globalAlpha = 1;
    // bulut örtüsü (beyaz burgular)
    x.fillStyle = "rgba(255,255,255,0.5)";
    for (var j = 0; j < 160; j++) {
      x.globalAlpha = 0.12 + Math.random() * 0.3;
      x.beginPath();
      x.ellipse(Math.random() * W, Math.random() * H, 14 + Math.random() * 60, 5 + Math.random() * 14, Math.random() * Math.PI, 0, 6.283);
      x.fill();
    }
    x.globalAlpha = 1;
    return finishTex(c);
  }

  function makeSunTexture() {
    var W = 1024, H = 512;
    var c = document.createElement("canvas"); c.width = W; c.height = H;
    var x = c.getContext("2d");
    var g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#ff9c2a"); g.addColorStop(0.5, "#ffd24a"); g.addColorStop(1, "#ff9c2a");
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    // granülasyon
    for (var i = 0; i < 1400; i++) {
      x.globalAlpha = 0.18 + Math.random() * 0.3;
      x.fillStyle = Math.random() < 0.5 ? "#ffe89a" : "#ff7a12";
      x.beginPath(); x.arc(Math.random() * W, Math.random() * H, 2 + Math.random() * 16, 0, 6.283); x.fill();
    }
    // güneş lekeleri
    x.globalAlpha = 0.5; x.fillStyle = "#7a3a00";
    for (var s = 0; s < 10; s++) { x.beginPath(); x.arc(Math.random() * W, Math.random() * H, 6 + Math.random() * 20, 0, 6.283); x.fill(); }
    x.globalAlpha = 1;
    var t = finishTex(c);
    t.wrapS = THREE.RepeatWrapping;
    return t;
  }

  function makeTextSprite(text, color, w, h) {
    text = T(text);
    var c = document.createElement("canvas"); c.width = 512; c.height = 128;
    var x = c.getContext("2d");
    x.font = "bold 68px Segoe UI, sans-serif";
    x.textAlign = "center"; x.textBaseline = "middle";
    x.shadowColor = "rgba(0,0,0,0.9)"; x.shadowBlur = 16;
    x.fillStyle = color || "#cfe3ff";
    x.fillText(text, 256, 64);
    var m = new THREE.SpriteMaterial({ map: ctex(c), transparent: true, depthWrite: false, fog: false });
    var s = new THREE.Sprite(m);
    s.scale.set(w || 8, h || 2, 1);
    s.userData.h = h || 2; // dünya birimi cinsinden taban yükseklik
    return s;
  }

  // Etiketin ekrandaki yüksekliğini sınırlar: yakınlaşınca ekranı
  // kaplamaz, (minFrac verilirse) uzaktan da okunur. Yüksekliği döndürür.
  var LABEL_MAX = 0.045, LABEL_MIN = 0.026; // görünür yüksekliğin oranı
  function fitLabel(sprite, target, minFrac) {
    var viewHeight = 2 * camera.position.distanceTo(target) *
      Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    var h = Math.max(viewHeight * minFrac, Math.min(sprite.userData.h, viewHeight * LABEL_MAX));
    sprite.scale.set(h * 4, h, 1);
    return h;
  }

  // ---------- İz (trail) ----------
  function Trail(color, maxPoints, opacity) {
    this.max = maxPoints;
    this.count = 0;
    this.positions = new Float32Array(maxPoints * 3);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.positions, 3));
    // sabit parlaklık gradyanı: en eski nokta (0) karanlık, en yeni parlak;
    // toplamsal karışımda karanlık = saydam → iz kuyruğu doğal söner
    var cols = new Float32Array(maxPoints * 3);
    var c = new THREE.Color(color);
    for (var i = 0; i < maxPoints; i++) {
      var f = maxPoints > 1 ? (i / (maxPoints - 1)) : 1;
      f = f * f;
      cols[i * 3] = c.r * f; cols[i * 3 + 1] = c.g * f; cols[i * 3 + 2] = c.b * f;
    }
    this.geo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    this.geo.setDrawRange(0, 0);
    this.line = new THREE.Line(this.geo, new THREE.LineBasicMaterial({
      vertexColors: true, transparent: true, opacity: opacity || 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    this.line.frustumCulled = false;
    scene.add(this.line);
  }
  Trail.prototype.push = function (p, minDist) {
    // isteğe bağlı seyreltme: son noktadan yeterince uzaklaşmadan yazma —
    // aynı bellekle çok daha uzun yörünge yayı görünür
    if (minDist && this.count > 0) {
      var ix = (this.count - 1) * 3;
      var ddx = p.x - this.positions[ix];
      var ddy = p.y - this.positions[ix + 1];
      var ddz = p.z - this.positions[ix + 2];
      if (ddx * ddx + ddy * ddy + ddz * ddz < minDist * minDist) return;
    }
    if (this.count < this.max) {
      this.positions.set([p.x, p.y, p.z], this.count * 3);
      this.count++;
    } else {
      this.positions.copyWithin(0, 3);
      this.positions.set([p.x, p.y, p.z], (this.max - 1) * 3);
    }
    this.geo.setDrawRange(0, this.count);
    this.geo.attributes.position.needsUpdate = true;
  };
  Trail.prototype.clear = function () {
    this.count = 0;
    this.geo.setDrawRange(0, 0);
  };
  Trail.prototype.dispose = function () {
    scene.remove(this.line);
    this.geo.dispose();
    this.line.material.dispose();
  };

  // ---------- Güneş ----------
  var bodies = []; // ızgarayı büken her şey: {name, pos, gridMass(), gridSoft, mesh, label, update}

  var flare = 0; // güneş parlaması şiddeti (çarpmalarla artar, sönümlenir)
  var centralOn = true; // Güneş değiştirilirse false olur: merkezi kütle kalkar

  var sunBody = {
    name: "Güneş",
    pos: new THREE.Vector3(0, 0, 0),
    m: M_SUN, R: R_SUN, R0: R_SUN, vis: R_SUN * SI.L / 6.957e8,
    gridSoft: 18,
    gridMass: function () { return 4000; },
    mesh: new THREE.Mesh(
      new THREE.SphereGeometry(R_SUN, 48, 32),
      new THREE.MeshBasicMaterial({ map: makeSunTexture() })
    ),
    update: function (t) {
      this.mesh.rotation.y = t * 0.06;
      this.mesh.material.map.offset.x = t * 0.006; // kaynayan yüzey akışı
      // korona nabzı + parlama
      var f = (1 + flare * 1.4) * (this.R / 55);
      var gS = (140 + Math.sin(t * 1.7) * 9) * f, hS = (260 + Math.sin(t * 0.9 + 1) * 16) * f;
      // v18.1: kamera koronanın içine girince toplamalı parıltı tüm ekranı
      // sarıya boyuyordu (Güneş'e odakta yüzey hiç görünmüyordu). Parıltı,
      // kamera uzaklığı / sprite boyu oranıyla yumuşakça söner.
      var cd = camera.position.distanceTo(this.pos);
      if (sunGlow) { sunGlow.scale.setScalar(gS); sunGlow.material.opacity = glowFade(cd / gS); }
      if (sunHalo) { sunHalo.scale.setScalar(hS); sunHalo.material.opacity = 0.8 * glowFade(cd / hS); }
      sunLight.intensity = 1.5 * (1 + flare * 1.8);
    }
  };
  scene.add(sunBody.mesh);
  applyRealTexture("Güneş", sunBody.mesh.material, { sun: true, bump: false }); // gerçek Güneş haritası varsa
  // parıltı: iç korona + geniş soluk hale
  function makeGlowSprite(inner, mid, outer, scale, opacity) {
    var c = document.createElement("canvas"); c.width = 128; c.height = 128;
    var x = c.getContext("2d");
    var grad = x.createRadialGradient(64, 64, 8, 64, 64, 64);
    grad.addColorStop(0, inner);
    grad.addColorStop(0.4, mid);
    grad.addColorStop(1, outer);
    x.fillStyle = grad; x.fillRect(0, 0, 128, 128);
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: ctex(c), transparent: true, opacity: opacity || 1,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    }));
    sp.scale.setScalar(scale);
    return sp;
  }
  function glowFade(k) { var x = Math.min(1, Math.max(0, (k - 0.8) / 2.2)); return x * x * (3 - 2 * x); }
  var sunGlow = makeGlowSprite("rgba(255,230,150,0.9)", "rgba(255,170,60,0.35)", "rgba(255,120,30,0)", 140);
  var sunHalo = makeGlowSprite("rgba(255,200,120,0.25)", "rgba(255,150,60,0.08)", "rgba(255,120,30,0)", 260, 0.8);
  scene.add(sunGlow, sunHalo);

  // Uzak arka plan nebulaları (derinlik hissi)
  (function makeNebulae() {
    var defs = [
      ["rgba(90,60,180,0.5)", "rgba(50,30,110,0.18)", 14000],
      ["rgba(40,120,160,0.45)", "rgba(20,70,100,0.15)", 11000],
      ["rgba(160,60,120,0.4)", "rgba(90,30,70,0.12)", 12500],
      ["rgba(60,90,200,0.4)", "rgba(30,50,120,0.13)", 9500],
      ["rgba(50,140,110,0.35)", "rgba(25,80,60,0.1)", 11500]
    ];
    defs.forEach(function (d, i) {
      var sp = makeGlowSprite(d[0], d[1], "rgba(0,0,0,0)", d[2], 0.14);
      var a = (i / defs.length) * Math.PI * 2 + 0.7;
      var el = (Math.random() - 0.3) * 0.8;
      sp.position.set(
        Math.cos(a) * 32000 * Math.cos(el),
        Math.sin(el) * 24000,
        Math.sin(a) * 32000 * Math.cos(el)
      );
      scene.add(sp);
    });
  })();
  sunBody.label = makeTextSprite("Güneş", "#ffd980", 140, 35);
  scene.add(sunBody.label);
  bodies.push(sunBody);

  // ---------- Gezegenler ----------
  // r: yörünge yarıçapı, R: gezegen yarıçapı, m: dinamik kütle,
  // gm/gs: ızgara görsel kütlesi ve yumuşatması, dat: Türkçe -e hali
  // m: dinamik kütle — GERÇEK oranlarda (Dünya = 30, Jüpiter = 9534,
  // Güneş ≈ 1.0e7). Eski abartılı kütlelerde (Dünya Jüpiter'in %60'ı!)
  // iç gezegenler birkaç yüz turda birbirinin yörüngesini bozuyordu.
  // gm: ızgara kuyusu görsel kütlesi (kasıtlı abartılı, yalnız görsel).
  // Rkm/aAU/Treal: gerçek yarıçap, yörünge (AU) ve periyot (yıl) — kartta
  // sıkıştırılmış simülasyon değerinin yanında gösterilir.
  // R değerleri Güneş'e (R_SUN=55) gerçek oranıyla ölçekli: Dünya ≈ 0.50,
  // Jüpiter ≈ 5.5, Satürn ≈ 4.6. Küçük cüceler görülebilirlik için ~0.2 tabanlı.
  var planetDefs = [
    { name: "Merkür", dat: "Merkür'e", r: 210, R: 0.25, m: 1.66, Rkm: 2440, aAU: 0.387, Treal: 0.241,  gm: 60,  gs: 3.0, phase: 0.5,
      tex: function () { return makeRockyTexture("#8a8078", "#5a524c", 90); }, numeric: true, ecc: 0.2056 },
    { name: "Venüs",  dat: "Venüs'e",  r: 400, R: 0.48, m: 24.45, Rkm: 6052, aAU: 0.723, Treal: 0.615, gm: 260, gs: 5.4, phase: 2.2,
      tex: function () { return makeRockyTexture("#d8b878", "#c09858", 50); } },
    { name: "Dünya",  dat: "Dünya'ya", r: 580, R: 0.50, m: 30, Rkm: 6371, aAU: 1.0, Treal: 1.0, gm: 300, gs: 5.7, phase: 4.0,
      tex: makeEarthTexture, spin: 0.6 },
    { name: "Mars",   dat: "Mars'a",   r: 800, R: 0.27, m: 3.21, Rkm: 3390, aAU: 1.524, Treal: 1.881, gm: 120, gs: 3.9, phase: 1.2,
      tex: function () { return makeRockyTexture("#b5623a", "#7a3c22", 80); } },
    // Ceres: asteroit kuşağının cüce gezegeni
    { name: "Ceres",  dat: "Ceres'e",  r: 945, R: 0.18, m: 0.0047, Rkm: 473, aAU: 2.77, Treal: 4.6, gm: 30, gs: 2.0, phase: 2.9, inc: 10,
      tex: function () { return makeRockyTexture("#a09888", "#787060", 70); } },
    { name: "Jüpiter", dat: "Jüpiter'e", r: 1200, R: 5.5, m: 9534, Rkm: 69911, aAU: 5.203, Treal: 11.86, gm: 1100, gs: 16, phase: 5.3,
      tex: function () { return makeBandedTexture(["#c8a06a", "#e8d0a8", "#b07850", "#e0c090", "#a06840", "#d8b888"]); } },
    // Satürn: Jüpiter'le periyot oranı 1.87 — güçlü rezonanslardan uzak
    { name: "Satürn", dat: "Satürn'e", r: 1820, R: 4.6, m: 2855, Rkm: 58232, aAU: 9.537, Treal: 29.46, gm: 850, gs: 14.5, phase: 0.9, ring: true,
      tex: function () { return makeBandedTexture(["#d8c8a0", "#e8dcc0", "#c8b488", "#e0d0a8"]); } },
    { name: "Uranüs", dat: "Uranüs'e", r: 2150, R: 2.0, m: 436, Rkm: 25362, aAU: 19.19, Treal: 84.01, gm: 420, gs: 9.6, phase: 3.0,
      tex: function () { return makeRockyTexture("#9fd4e0", "#8ac4d4", 25); } },
    { name: "Neptün", dat: "Neptün'e", r: 2500, R: 1.95, m: 514.5, Rkm: 24622, aAU: 30.07, Treal: 164.8, gm: 450, gs: 9.3, phase: 5.8,
      tex: function () { return makeRockyTexture("#3f6fe0", "#2f54b0", 40); } },
    // Kuiper Kuşağı cüce gezegenleri (gerçek eğimleriyle)
    { name: "Plüton", dat: "Plüton'a", r: 2950, R: 0.16, m: 0.066, Rkm: 1188, aAU: 39.48, Treal: 247.9, gm: 40, gs: 2.1, phase: 1.0, inc: 17,
      tex: function () { return makeRockyTexture("#b8a890", "#8a7a68", 60); } },
    { name: "Haumea", dat: "Haumea'ya", r: 3100, R: 0.14, m: 0.020, Rkm: 780, aAU: 43.1, Treal: 283, gm: 30, gs: 1.8, phase: 3.7, inc: 28,
      tex: function () { return makeRockyTexture("#d8d4cc", "#a8a49c", 40); } },
    { name: "Makemake", dat: "Makemake'ye", r: 3250, R: 0.13, m: 0.016, Rkm: 715, aAU: 45.4, Treal: 306, gm: 28, gs: 1.7, phase: 5.2, inc: 29,
      tex: function () { return makeRockyTexture("#c0a088", "#907660", 50); } },
    { name: "Eris",   dat: "Eris'e",   r: 3450, R: 0.16, m: 0.084, Rkm: 1163, aAU: 67.9, Treal: 559, gm: 40, gs: 1.9, phase: 0.3, inc: 44,
      tex: function () { return makeRockyTexture("#e0e0e8", "#b0b0c0", 35); } }
  ];

  var planets = [];

  var orbitGuides = [];

  function makePlanet(def) {
    var omega = Math.sqrt(G * M_SUN / Math.pow(def.r, 3));
    var inc = THREE.MathUtils.degToRad(def.inc || 0);
    var sinI = Math.sin(inc), cosI = Math.cos(inc);
    var pTex = def.tex();
    var mesh = new THREE.Mesh(
      new THREE.SphereGeometry(def.R, 96, 64),
      new THREE.MeshStandardMaterial({
        map: pTex, roughness: 0.92, metalness: 0,
        bumpMap: pTex, bumpScale: def.R * 0.06   // dokudan kabartma (yakınlaşınca yüzey rölyefi)
      })
    );
    attachLOD(mesh, def.R, 32, 24);
    applyRealTexture(def.name, mesh.material); // gerçek foto-harita varsa devreye girer
    if (def.ring) {
      // katmanlı halkalar: parlak iç, Cassini boşluğu, soluk dış
      [[1.35, 1.62, 0xd8c8a0, 0.6], [1.68, 1.88, 0xcbb88a, 0.45], [1.94, 2.15, 0xa89670, 0.28]]
        .forEach(function (rr) {
          var ring = new THREE.Mesh(
            new THREE.RingGeometry(def.R * rr[0], def.R * rr[1], 64),
            new THREE.MeshBasicMaterial({ color: rr[2], transparent: true, opacity: rr[3], side: THREE.DoubleSide })
          );
          ring.rotation.x = Math.PI / 2 - 0.35;
          mesh.add(ring);
        });
    }
    // Gezegenler tam N-cisim entegrasyonuyla ilerler (integratePlanets);
    // burada yalnızca başlangıç durumu dairesel Kepler hızından kurulur.
    var a0 = def.phase;
    var p = {
      name: def.name, dat: def.dat,
      m: def.m, R: def.R, orbitR: def.r, omega: omega, phase: def.phase,
      vis: def.R * SI.L / 1000 / def.Rkm, aAU: def.aAU, Treal: def.Treal,
      pos: new THREE.Vector3(
        Math.cos(a0) * def.r,
        Math.sin(a0) * def.r * sinI,
        Math.sin(a0) * def.r * cosI
      ),
      vel: new THREE.Vector3(
        -Math.sin(a0),
        Math.cos(a0) * sinI,
        Math.cos(a0) * cosI
      ).multiplyScalar(omega * def.r),
      _a1: new THREE.Vector3(), _a2: new THREE.Vector3(),
      gridSoft: def.gs,
      // kuyu derinliği güncel kütleyle ölçeklenir (kütle düzenlenebilir)
      gridMass: function () { return def.gm * (this.m / def.m); },
      mesh: mesh,
      R0: def.R,
      spin: def.spin || 0.25,
      posAt: function (t) {
        // meteor öngörülü atışı için doğrusal tahmin
        return this.pos.clone().addScaledVector(this.vel, t - simTime);
      },
      update: function (t) {
        this.mesh.position.copy(this.pos);
        this.mesh.rotation.y = t * this.spin;
      }
    };
    mesh.position.copy(p.pos);
    if (!def.numeric) p.trail = new Trail(0x5f88c0, 240, 0.3);
    p.label = makeTextSprite(def.name, "#cfe3ff", 80, 20);
    scene.add(p.mesh, p.label);
    bodies.push(p);
    planets.push(p);

    // yörünge kılavuz çemberi (eğik düzlemde)
    var pts = [];
    for (var i = 0; i <= 96; i++) {
      var a = (i / 96) * Math.PI * 2;
      pts.push(new THREE.Vector3(
        Math.cos(a) * def.r,
        Math.sin(a) * def.r * sinI,
        Math.sin(a) * def.r * cosI
      ));
    }
    var guideGeo = new THREE.BufferGeometry().setFromPoints(pts);
    var guide = new THREE.Line(guideGeo, new THREE.LineBasicMaterial({
      color: 0x4a6a9a, transparent: true, opacity: def.numeric ? 0.08 : 0.18
    }));
    scene.add(guide);
    orbitGuides.push(guide);
    p.guide = guide;
    return p;
  }

  planetDefs.forEach(makePlanet);
  var mercury = planets[0], earth = planets[2];

  // Dünya atmosferi (mavi parıltı)
  earth.mesh.add(new THREE.Mesh(
    new THREE.SphereGeometry(earth.R * 1.12, 32, 24),
    new THREE.MeshBasicMaterial({
      color: 0x4da3ff, transparent: true, opacity: 0.16,
      side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false
    })
  ));

  // Gaz devlerine ve buz devlerine ince atmosfer parıltısı
  [[5, 0xd8b070], [6, 0xd8cba0], [7, 0x9fd4e0], [8, 0x5f8fe8]].forEach(function (g) {
    var pl = planets[g[0]];
    pl.mesh.add(new THREE.Mesh(
      new THREE.SphereGeometry(pl.R * 1.07, 32, 24),
      new THREE.MeshBasicMaterial({
        color: g[1], transparent: true, opacity: 0.1,
        side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false
      })
    ));
  });

  // Merkür: eliptik başlangıç durumu + GR devinim bayrağı (1PN düzeltmesi
  // planetAccel içinde uygulanır) + enberi kayması ölçümü.
  // Tur başına enberi kayması (derece), kesin Schwarzschild yörüngesi:
  // enberi rp ve açısal momentum L'den. İlk mertebe formül 6πGM/c²a(1−e²)
  // bu abartılı c ile ~%5 az verir. du/dφ kübiğinin kökleri: u1 (enöte) <
  // up (enberi) < u3; Δφ = 2∫dθ/√(r_s(u3 − u)) − 2π
  function exactPrecession(rp, L) {
    var rs = 2 * G * M_SUN / (C_PREC * C_PREC), S = 1 / rs, up = 1 / rp;
    var q = S - up;
    var u1 = (q - Math.sqrt(q * q + 4 * (up * q - C_PREC * C_PREC / (L * L)))) / 2;
    var u3 = q - u1, N = 100, sum = 0;
    for (var i = 0; i < N; i++) {
      var u = (up + u1) / 2 + (up - u1) / 2 * Math.sin(((i + 0.5) / N - 0.5) * Math.PI);
      sum += 1 / Math.sqrt(rs * (u3 - u));
    }
    return (2 * sum * Math.PI / N - 2 * Math.PI) * 180 / Math.PI;
  }

  (function initMercury() {
    // a=210, e=0.2056 (gerçek dışmerkezlik): enöte 253, Venüs 400'de
    var aSemi = 210, e = 0.2056;
    mercury.orbitR = aSemi;
    var rp = aSemi * (1 - e);
    var vp = Math.sqrt(G * M_SUN * (1 + e) / (aSemi * (1 - e))); // enberi hızı
    var phi0 = mercury.phase;
    mercury.pos.set(Math.cos(phi0) * rp, 0, Math.sin(phi0) * rp);
    mercury.vel.set(-Math.sin(phi0), 0, Math.cos(phi0)).multiplyScalar(vp);
    mercury.isPrec = true;
    mercury.trail = new Trail(0xff88aa, 700, 0.5);
    mercury.lastPeriAngle = null;
    mercury.prevRadial = 0;
    mercury.prevPos = mercury.pos.clone();
    var _pv = new THREE.Vector3();
    mercury.update = function (t) {
      this.mesh.position.copy(this.pos);
      this.mesh.rotation.y = t * 0.4;
      // enberi tespiti: radyal hız − → + işaret değiştirir; geçiş anı iki
      // adım arasında ara değerlenir (yoksa ölçüm ±0.5° oynuyordu)
      var radial = this.pos.dot(this.vel);
      if (this.prevRadial < 0 && radial >= 0) {
        var back = -radial / (radial - this.prevRadial); // [-1, 0]: son adımın kesri
        var qx = this.pos.x + (this.pos.x - this.prevPos.x) * back;
        var qz = this.pos.z + (this.pos.z - this.prevPos.z) * back;
        var ang = Math.atan2(qz, qx) * 180 / Math.PI;
        if (this.lastPeriAngle !== null) {
          var drift = ((ang - this.lastPeriAngle + 540) % 360) - 180;
          var theory = exactPrecession(this.pos.length(), _pv.copy(this.pos).cross(this.vel).length());
          $("iPrec").textContent = (drift >= 0 ? "+" : "") + drift.toFixed(1) +
            "°/tur (GR: " + theory.toFixed(1) + "° · Newton: 0°)";
        }
        this.lastPeriAngle = ang;
      }
      this.prevRadial = radial;
      this.prevPos.copy(this.pos);
    };
  })();

  // ---------- N-cisim entegrasyonu ----------
  // Tüm gezegenler (ve sonradan eklenen yıldız/kara delik gibi cisimler)
  // Güneş + birbirleri + kütleli meteorların çekimini hisseder.
  var _paTmp = new THREE.Vector3();
  // Sahnenin merkezi Güneş'tir, ama Güneş de çekilir (Newton'un 3. yasası).
  // Güneş-merkezli çerçeve bu yüzden ivmelidir: Güneş'in kendi ivmesi
  // hesaplanır ve herkesten çıkarılır (dolaylı terim). Sonuç, Güneş'in
  // serbestçe hareket ettiği eylemsiz çerçevedekiyle birebir aynıdır.
  var _sunAcc = new THREE.Vector3();
  function pullOnSun(pos, m) {
    var r2 = Math.max(pos.lengthSq(), R_SUN * R_SUN);
    _sunAcc.addScaledVector(pos, G * m / (r2 * Math.sqrt(r2)));
  }
  function updateSunAccel() {
    _sunAcc.set(0, 0, 0);
    if (!centralOn) return; // Güneş yoksa çerçeve zaten eylemsiz
    for (var i = 0; i < planets.length; i++) pullOnSun(planets[i].pos, planets[i].m);
    for (var j = 0; j < moons.length; j++) if (heavyMoon(moons[j])) pullOnSun(moons[j].pos, moons[j].m);
    for (var k = 0; k < meteors.length; k++) pullOnSun(meteors[k].pos, meteors[k].mass);
  }
  // yıldıza/kara deliğe çevrilen ay gezegenleri de çeker; sıradan ayların
  // katkısı (GM < 0.01) ölçülemeyecek kadar küçüktür
  function heavyMoon(mn) { return G * mn.m > 0.01; }

  function planetAccel(p, out) {
    var r2 = Math.max(p.pos.lengthSq(), 40);
    var r = Math.sqrt(r2);
    var f = centralOn ? -G * M_SUN / (r2 * r) : 0;
    if (centralOn && p.isPrec) {
      // GR 1PN: a = -(GM/r²)(1 + 3L²/(c²r²)) r̂
      var lx = p.pos.y * p.vel.z - p.pos.z * p.vel.y;
      var ly = p.pos.z * p.vel.x - p.pos.x * p.vel.z;
      var lz = p.pos.x * p.vel.y - p.pos.y * p.vel.x;
      f *= 1 + 3 * (lx * lx + ly * ly + lz * lz) / (C_PREC * C_PREC * r2);
    }
    out.copy(p.pos).multiplyScalar(f).sub(_sunAcc);
    // TAM FİZİK: hiçbir kısıtlama yok — her cisim herkesi çeker.
    // Kütleler gerçek oranlardadır (Jüpiter/Güneş ≈ 1/1048, Dünya/Güneş
    // ≈ 1/333 000); abartılı kütlelerde sistem kendini dağıtıyordu (v7, v16).
    for (var i = 0; i < planets.length; i++) {
      var q = planets[i];
      if (q === p) continue;
      _paTmp.copy(q.pos).sub(p.pos);
      var d2 = Math.max(_paTmp.lengthSq(), (p.R + q.R) * (p.R + q.R));
      out.add(_paTmp.normalize().multiplyScalar(G * q.m / d2));
    }
    for (var mj = 0; mj < moons.length; mj++) {
      var mn = moons[mj];
      if (mn.parent === p || !heavyMoon(mn)) continue; // kendi ayı: analitik ikili
      _paTmp.copy(mn.pos).sub(p.pos);
      var d2n = Math.max(_paTmp.lengthSq(), (p.R + mn.R) * (p.R + mn.R));
      out.add(_paTmp.normalize().multiplyScalar(G * mn.m / d2n));
    }
    for (var j = 0; j < meteors.length; j++) {
      _paTmp.copy(meteors[j].pos).sub(p.pos);
      var d2m = Math.max(_paTmp.lengthSq(), p.R * p.R); // accelAt ile aynı: etki = tepki
      out.add(_paTmp.normalize().multiplyScalar(G * meteors[j].mass / d2m));
    }
    return out;
  }

  function integratePlanets(dt, hMax) {
    if (dt <= 0 || planets.length === 0) return;
    var n = Math.max(1, Math.ceil(dt / hMax));
    var h = dt / n;
    for (var s = 0; s < n; s++) {
      var i;
      // tüm ivmeler aynı zaman diliminden (simetrik hız-Verlet)
      updateSunAccel();
      for (i = 0; i < planets.length; i++) planetAccel(planets[i], planets[i]._a1);
      for (i = 0; i < planets.length; i++) {
        planets[i].pos.addScaledVector(planets[i].vel, h).addScaledVector(planets[i]._a1, 0.5 * h * h);
      }
      updateSunAccel();
      for (i = 0; i < planets.length; i++) {
        planetAccel(planets[i], planets[i]._a2);
        planets[i].vel.addScaledVector(planets[i]._a1.add(planets[i]._a2), 0.5 * h);
      }
    }
  }

  // Süpürmeli çarpışma: pos'a vrel göreli hızıyla h sürede gelen nokta,
  // yol boyunca merkeze R'den fazla yaklaştı mı? Yalnız adım sonuna bakmak
  // hızlı zamanda küçük cisimlerin birbirinin içinden geçmesine yol açıyordu.
  // cv/lag: merkez de hareketliyse hızı ve alt adımın dilim sonuna uzaklığı.
  function sweptHit(pos, vel, h, center, cv, lag, R) {
    var cx = 0, cy = 0, cz = 0;
    if (cv) { cx = cv.x; cy = cv.y; cz = cv.z; }
    var dx = pos.x - center.x + cx * lag, dy = pos.y - center.y + cy * lag, dz = pos.z - center.z + cz * lag;
    var vx = vel.x - cx, vy = vel.y - cy, vz = vel.z - cz;
    var v2 = vx * vx + vy * vy + vz * vz;
    if (v2 > 0) {
      var t = Math.max(0, Math.min(h, (dx * vx + dy * vy + dz * vz) / v2)); // en yakın an (geriye)
      dx -= vx * t; dy -= vy * t; dz -= vz * t;
    }
    return dx * dx + dy * dy + dz * dz < R * R;
  }
  var ORIGIN = new THREE.Vector3();

  // Özel ada Türkçe hâl eki: "dat" → Mars'a, "loc" → Jüpiter'de
  // (ünlü uyumu, kaynaştırma, sert ünsüz; rakamlar okunuşuyla)
  var DIGIT_WORDS = ["sıfır", "bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz"];
  function trSuffix(name, kind) {
    var last = name.slice(-1);
    var word = /[0-9]/.test(last) ? DIGIT_WORDS[+last] : name.toLocaleLowerCase("tr");
    var vowels = word.match(/[aeıioöuü]/g);
    var a = vowels && "aıou".indexOf(vowels[vowels.length - 1]) >= 0 ? "a" : "e";
    if (kind === "loc") return name + "'" + (/[fstkçşhp]$/.test(word) ? "t" : "d") + a;
    return name + "'" + (/[aeıioöuü]$/.test(word) ? "y" : "") + a;
  }

  // Tam esnek olmayan birleşme: dm kütlesi u hızıyla b'ye katılır.
  // Momentum korunur: v' = (M·v + dm·u) / (M + dm). Kara delikse olay
  // ufku yeni kütleyle büyür (R = 2Gm/c²).
  function absorbInto(b, dm, u) {
    if (!(dm > 0)) return;
    var M = b.m;
    if (b.vel && u) b.vel.multiplyScalar(M).addScaledVector(u, dm).multiplyScalar(1 / (M + dm));
    b.m = M + dm;
    if (b.isBH) {
      var rs = bhRadius(b.m);
      if (rs > b.R) {
        b.R = rs;
        if (b.R0) b.mesh.scale.setScalar(b.R / b.R0);
      }
    }
  }

  // Güneş'e düşen kütle Güneş'e katılır. Güneş çerçevenin merkezi olduğundan
  // kazandığı hız (dv = m·u/M) diğer her şeyin hızından çıkarılır.
  function absorbIntoSun(m, u) {
    M_SUN += m;
    sunBody.m = M_SUN;
    var dv = u.clone().multiplyScalar(m / M_SUN);
    if (dv.length() < 1e-6) return;
    planets.forEach(function (p) { p.vel.sub(dv); });
    meteors.forEach(function (mt) { mt.vel.sub(dv); });
    debris.forEach(function (d) { d.vel.sub(dv); });
    [asteroidBelt, kuiperBelt].forEach(function (b) {
      for (var i = 0; i < b.count * 3; i += 3) {
        b.vel[i] -= dv.x; b.vel[i + 1] -= dv.y; b.vel[i + 2] -= dv.z;
      }
    });
  }

  // İki kara delik birleşir: momentum korunur, kütlenin bir kısmı
  // kütleçekim dalgası olarak ışınır. Dönmeyen delikler için sayısal
  // göreliliğe uydurulmuş bağıntı: E/M = 0.0572η + 0.543η²,
  // η = m₁m₂/(m₁+m₂)² → eşit kütlelerde %4.8 (GW150914 ile uyumlu).
  function mergeBlackHoles(A, B) {
    var big = A.m >= B.m ? A : B, small = big === A ? B : A;
    var total = A.m + B.m, f = small.m / total, eta = f * (1 - f);
    var radiated = 0.0572 * eta + 0.543 * eta * eta;
    big.pos.lerp(small.pos, f);
    big.vel.lerp(small.vel, f);
    big.m = total * (1 - radiated);
    setBHRadius(big);
    big.mesh.position.copy(big.pos);
    addFlash(big.pos, 20);
    [6, 4.5, 3].forEach(function (amp, i) { addRipple(big.pos, amp, i * 1.5); });
    moons.forEach(function (mn) { if (mn.parent === small) mn.parent = big; });
    var wasFocused = focusBody === small;
    removeBody(small);
    if (wasFocused) setFocus(big, true);
    setEvent("⚫⚫ " + big.name + " ile " + small.name + " BİRLEŞTİ — " +
      fmtExp(total * radiated * SI.M * 9e16, "J") + " kütleçekim dalgası olarak yayıldı");
  }

  // Güneş'e dalan kara delik onu yutar (momentum korunur)
  function swallowSun(bh) {
    addFlash(ORIGIN, 160);
    [6, 4.5, 3].forEach(function (amp, i) { addRipple(ORIGIN, amp, i * 1.5); });
    absorbInto(bh, M_SUN, ORIGIN);
    removeSun();
    setEvent("⚫ " + bh.name + " GÜNEŞ'İ YUTTU — gezegenler artık kara deliğin çevresinde");
  }

  function handlePlanetCollisions(h) {
    if (centralOn) {
      for (var i = planets.length - 1; i >= 0; i--) {
        var p = planets[i];
        if (sweptHit(p.pos, p.vel, h, ORIGIN, null, 0, R_SUN + p.R)) {
          if (p.isBH) swallowSun(p);
          else {
            explodePlanet(p, true);
            absorbIntoSun(p.m, p.vel);
          }
          return; // dizi değişti; adım başına bir felaket yeter
        }
      }
    }
    // gezegen-gezegen çarpışması / kara delik yutması
    for (var a = 0; a < planets.length; a++) {
      for (var b2 = a + 1; b2 < planets.length; b2++) {
        var A = planets[a], B = planets[b2];
        if (!sweptHit(A.pos, A.vel, h, B.pos, B.vel, 0, A.R + B.R)) continue;
        if (A.isBH && B.isBH) { mergeBlackHoles(A, B); return; }
        if (A.isBH || B.isBH) {
          var bh = A.isBH ? A : B, prey = A.isBH ? B : A;
          absorbInto(bh, prey.m, prey.vel);
          addFlash(prey.pos, 9);
          addRipple(prey.pos, 2.5);
          moons.filter(function (mn) { return mn.parent === prey; }).forEach(orphanMoon);
          removeBody(prey);
          setEvent("⚫ " + prey.name + " kara delik tarafından YUTULDU — olay ufku büyüdü (m=" + bh.m.toFixed(0) + ")");
          return;
        }
        // hafif olan parçalanır (Dünya dahil: eskiden Dünya'ya çarpan yıldız
        // parçalanıyordu). Yıldız kurbanın tamamını, gezegen yarısını alır.
        var victim = A.m <= B.m ? A : B;
        var other = victim === A ? B : A;
        explodePlanet(victim, false, other);
        absorbInto(other, victim.m * (other.isStar ? 1 : 0.5), victim.vel);
        setEvent("💥 " + other.name + " ile çarpışma: " + victim.name + " parçalandı!");
        return;
      }
    }
  }

  // ---------- Doğal uydular (Ay + Jüpiter/Satürn'ün büyük ayları) ----------
  var moons = [];
  // m: gerçek kütle (Dünya = 30). Aylar analitik yörüngededir ve GERÇEK
  // periyotlarıyla (Td, gün) döner; eskiden ebeveynin sözde-kütlesinden
  // (Dünya için Güneş'ten ağır!) hesaplanıyordu ve Ay 11 saatte dolanıyordu.
  // Gezegenler 20× büyütüldüğü için yörünge yarıçapları görseldir; aynı
  // gezegenin ayları arasında Kepler'in 3. yasası (r³ ∝ T²) korunur.
  // Önemli doğal aylar geri eklendi — her biri odaklanılabilir, fizik kartından
  // kütle/boyut/madde düzenlenebilir, yıldıza/kara deliğe çevrilebilir (gezegenlerle
  // aynı özellikler). Yörünge yarıçapları görünürlük için gezegen yarıçapının katı;
  // boyutlar gerçek orana yakın. r: yörünge, R: ay yarıçapı.
  var moonDefs = [
    { parentIdx: 2, name: "Ay",        r: 8,   R: 0.14,  m: 0.369, Td: 27.32, aKm: 384400, Rkm: 1737, gm: 12, incDeg: 5,  phase: 0.0, base: "#9a9a9a", spot: "#6a6a6a" },
    // Jüpiter (idx 5) — Galilei uyduları
    { parentIdx: 5, name: "İo",        r: 9,   R: 0.145, m: 0.448, Td: 1.769, aKm: 421700, Rkm: 1822, gm: 8,  incDeg: 0,  phase: 0.8, base: "#d8c05a", spot: "#a06a20" },
    { parentIdx: 5, name: "Europa",    r: 14.3, R: 0.124, m: 0.241, Td: 3.551, aKm: 671034, Rkm: 1561, gm: 7,  incDeg: 0.5,phase: 2.4, base: "#dcd4c2", spot: "#b0a086" },
    { parentIdx: 5, name: "Ganymede",  r: 22.8, R: 0.208, m: 0.743, Td: 7.155, aKm: 1070412, Rkm: 2634, gm: 10, incDeg: 0.3,phase: 4.1, base: "#a89880", spot: "#6a5a44" },
    { parentIdx: 5, name: "Callisto",  r: 40.1, R: 0.190, m: 0.540, Td: 16.69, aKm: 1882709, Rkm: 2410, gm: 9,  incDeg: 0.4,phase: 5.6, base: "#786858", spot: "#463a2e" },
    // Satürn (idx 6)
    { parentIdx: 6, name: "Titan",     r: 56.5, R: 0.203, m: 0.676, Td: 15.945, aKm: 1221870, Rkm: 2575, gm: 10, incDeg: 0.5,phase: 1.5, base: "#c8903a", spot: "#8a5e14" },
    { parentIdx: 6, name: "Enceladus", r: 11,  R: 0.06,  m: 0.00054, Td: 1.370, aKm: 237948, Rkm: 252, gm: 4,  incDeg: 1,  phase: 3.9, base: "#eef4fb", spot: "#c4d6e8" },
    // Neptün (idx 8) — Triton retrograd (ters yön)
    { parentIdx: 8, name: "Triton",    r: 6,   R: 0.107, m: 0.107, Td: 5.877, aKm: 354759, Rkm: 1353, gm: 8,  incDeg: 20, phase: 2.0, retro: true, base: "#d8c8d0", spot: "#a090a0" },
    // Plüton (idx 9) — Charon ile ikili sistem
    { parentIdx: 9, name: "Charon",    r: 1.1, R: 0.05,  m: 0.0080, Td: 6.387, aKm: 19591, Rkm: 606,gm: 6,  incDeg: 0,  phase: 1.0, base: "#b0a8a0", spot: "#7a726a" }
  ];

  function makeMoonBody(def) {
    var parent = planets[def.parentIdx];
    // yörünge hızı sözde-kütleden: gerçekçi (küçük) dinamik kütleyle
    // aylar sürünürdü; analitik oldukları için bu saf görsel bir seçim
    var DAY = 86400 / SI.T; // 1 gün (sim-s)
    var rPhys = def.aKm ? def.aKm * 1000 / SI.L : def.r / visOf(parent);
    // gerçek periyot; yoksa (sonradan eklenen ay) fiziksel mesafeden Kepler
    var Tmoon = def.Td ? def.Td * DAY
      : 2 * Math.PI * Math.sqrt(Math.pow(rPhys, 3) / (G * Math.max(parent.m, 1e-6)));
    var om = 2 * Math.PI / Tmoon;
    if (def.retro) om = -om; // retrograd yörünge (Triton)
    var m0 = parent.m + def.m;
    var inc = THREE.MathUtils.degToRad(def.incDeg);
    var sinI = Math.sin(inc), cosI = Math.cos(inc);
    var mn = {
      name: def.name,
      m: def.m, R: def.R,
      parent: parent, orbitR: def.r, orbitPhys: rPhys, theta: def.phase,
      // Kepler: ω ∝ √(M+m). Gezegenin (ya da ayın) kütlesi değişince, ya da ay
      // yeni bir cisme bağlanınca periyot da değişir.
      omega: function () { return om * Math.sqrt((this.parent.m + this.m) / m0); },
      vis: def.Rkm ? def.R * SI.L / 1000 / def.Rkm : R_VIS,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      gridSoft: 0.5,
      gridMass: function () { return def.gm * settings.massEx * (this.m / def.m); },
      mesh: (function () {
        var mtex = makeRockyTexture(def.base, def.spot, 90);
        var mm = new THREE.Mesh(
          new THREE.SphereGeometry(def.R, 64, 48),
          new THREE.MeshStandardMaterial({ map: mtex, roughness: 0.95, metalness: 0, bumpMap: mtex, bumpScale: def.R * 0.08 })
        );
        attachLOD(mm, def.R, 24, 16);
        applyRealTexture(def.name, mm.material); // gerçek ay haritası varsa
        return mm;
      })(),
      R0: def.R,
      trail: new Trail(0x9fb6d4, 120, 0.3),
      isMoon: true,
      update: function (t, dt) {
        var w = this.omega();
        var a = this.theta = (this.theta + w * (dt || 0)) % (2 * Math.PI);
        this.pos.set(
          Math.cos(a) * def.r,
          Math.sin(a) * def.r * sinI,
          Math.sin(a) * def.r * cosI
        ).add(this.parent.pos); // this.parent: gezegen değiştirmede yeniden bağlanabilir
        this.vel.set(
          -Math.sin(a),
          Math.cos(a) * sinI,
          Math.cos(a) * cosI
        ).multiplyScalar(w * rPhys).add(this.parent.vel); // yörünge yarıçapı görselde büyütülmüş, hız gerçek
        this.mesh.position.copy(this.pos);
        this.mesh.rotation.y = -a;
      }
    };
    mn.label = makeTextSprite(def.name, "#d8e2f0", 32, 8);
    scene.add(mn.mesh, mn.label);
    bodies.push(mn);
    moons.push(mn);
  }
  moonDefs.forEach(makeMoonBody);
  var moon = moons[0]; // Dünya'nın Ay'ı

  // ---------- Yapay uydular (Dünya çevresinde, sayısal) ----------
  var satellites = [];
  var satDefs = []; // yapay uydular da kaldırıldı

  function makeSatelliteMesh(color) {
    var grp = new THREE.Group();
    var body = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.36, 0.6),
      new THREE.MeshPhongMaterial({ color: 0xd8dde6, emissive: color, emissiveIntensity: 0.35 })
    );
    var panelMat = new THREE.MeshPhongMaterial({ color: 0x2255cc, emissive: 0x112a66, side: THREE.DoubleSide });
    var p1 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.05, 0.42), panelMat);
    var p2 = p1.clone();
    p1.position.x = 0.84; p2.position.x = -0.84;
    grp.add(body, p1, p2);
    return grp;
  }

  function createSatellite(d) {
    var inc = THREE.MathUtils.degToRad(d.incDeg);
    var a0 = d.phase;
    var v0 = Math.sqrt(G * EARTH_MASS / d.r);
    var local = new THREE.Vector3(
      Math.cos(a0) * d.r,
      Math.sin(a0) * d.r * Math.sin(inc),
      Math.sin(a0) * d.r * Math.cos(inc)
    );
    var localVel = new THREE.Vector3(
      -Math.sin(a0),
      Math.cos(a0) * Math.sin(inc),
      Math.cos(a0) * Math.cos(inc)
    ).multiplyScalar(v0);
    var sat = {
      name: d.name,
      r0: d.r,
      deviated: false,
      // Dünya-merkezli çerçevede tutulur: Dünya analitik Kepler yörüngesinde
      // ilerlediği için dünya-merkezli entegrasyon uyduyu Dünya'yla birlikte
      // taşır; Güneş/gezegen gelgit etkileri ihmal edilir, meteorlar edilmez.
      rel: local,
      relVel: localVel,
      pos: local.clone().add(earth.pos),
      vel: localVel.clone().add(earth.vel),
      gridSoft: 0.4,
      gridMass: function () { return 4 * settings.massEx; },
      mesh: makeSatelliteMesh(d.color),
      trail: new Trail(d.color, 160, 0.45),
      isSat: true,
      update: function (t, dt) { return integrateSatellite(this, dt); }
    };
    sat.label = makeTextSprite(d.name, "#ffd9a8", 26, 6.5);
    scene.add(sat.mesh, sat.label);
    bodies.push(sat);
    satellites.push(sat);
  }

  // Uydu ivmesi (Dünya-merkezli): Dünya + kütleli meteorlar.
  // Ay dahil edilmez: sıkıştırılmış ölçekte Ay uydulara gerçekte
  // olduğundan çok daha yakın durur ve yörüngeleri fiziksel olmayan
  // şekilde dağıtırdı (gerçek Ay 60 Dünya yarıçapı uzaklıktadır).
  var _sAcc = new THREE.Vector3(), _sTmp = new THREE.Vector3();
  function satAccel(sat) {
    var r2 = Math.max(sat.rel.lengthSq(), 0.5);
    _sAcc.copy(sat.rel).multiplyScalar(-G * EARTH_MASS / (r2 * Math.sqrt(r2)));
    for (var i = 0; i < meteors.length; i++) {
      _sTmp.copy(meteors[i].pos).sub(earth.pos).sub(sat.rel);
      var d2 = Math.max(_sTmp.lengthSq(), 0.15);
      _sAcc.add(_sTmp.normalize().multiplyScalar(G * meteors[i].mass / d2));
    }
    return _sAcc;
  }

  function integrateSatellite(sat, dt) {
    if (dt > 0) {
      var n = Math.min(600, Math.max(1, Math.ceil(dt / 0.004))); // 64× zamanda da kararlı
      var h = dt / n;
      for (var s = 0; s < n; s++) {
        var a1 = satAccel(sat).clone();
        sat.rel.addScaledVector(sat.relVel, h).addScaledVector(a1, 0.5 * h * h);
        var a2 = satAccel(sat);
        sat.relVel.addScaledVector(a1.add(a2), 0.5 * h);
      }
    }
    sat.pos.copy(earth.pos).add(sat.rel);
    sat.vel.copy(earth.vel).add(sat.relVel);
    sat.mesh.position.copy(sat.pos);
    sat.mesh.lookAt(earth.pos);

    var rRel = sat.rel.length();
    if (!sat.deviated && Math.abs(rRel - sat.r0) / sat.r0 > 0.3) {
      sat.deviated = true;
      setEvent("🛰 " + sat.name + " uydusunun yörüngesi saptı!");
    }
    if (rRel < EARTH_RADIUS + 0.2) {
      addFlash(sat.pos, 6);
      setEvent("💥 " + sat.name + " uydusu atmosfere girip düştü!");
      return false;
    }
    if (rRel > 24) {
      setEvent("🌌 " + sat.name + " uydusu Dünya'nın çekiminden koptu!");
      return false;
    }
    return true;
  }

  function spliceFrom(arr, item) {
    var i = arr.indexOf(item);
    if (i >= 0) arr.splice(i, 1);
  }

  // GPU belleğini serbest bırakır (v18). Eskiden kaldırılan / dönüştürülen
  // cisimlerin geometri, malzeme ve 2k tuval dokuları GPU'da kalıyordu:
  // her patlama/değiştirme onlarca MB sızdırıyordu. Sprite geometrisi
  // Three.js'te tüm sprite'larca paylaşıldığı için ona dokunulmaz.
  var TEX_SLOTS = ["map", "bumpMap", "emissiveMap", "normalMap", "specularMap", "alphaMap"];
  function disposeMaterial(m) {
    if (!m) return;
    TEX_SLOTS.forEach(function (k) { if (m[k] && m[k] !== DOT_TEX && m[k] !== BH_SHADOW_TEX && m[k] !== BH_DISK_TEX) m[k].dispose(); });
    m.dispose();
  }
  function disposeTree(root) {
    if (!root) return;
    root.traverse(function (o) {
      if (o.isPointLight) dynStarLights--; // yıldız ışığı kotasını geri ver
      if (o.userData && o.userData.lod) { o.userData.lod.hi.dispose(); o.userData.lod.lo.dispose(); }
      else if (o.geometry && !o.isSprite && o.geometry !== photonGeo && o.geometry !== meteorGeo) o.geometry.dispose();
      if (o.material && o.material !== photonMat) {
        if (Array.isArray(o.material)) o.material.forEach(disposeMaterial); else disposeMaterial(o.material);
      }
    });
  }

  // Uydu, ay veya gezegen fark etmeksizin bir gövdeyi sahneden kaldırır
  function removeBody(b) {
    scene.remove(b.mesh);
    disposeTree(b.mesh);
    if (b.label) { scene.remove(b.label); disposeTree(b.label); }
    if (b.trail) { b.trail.dispose(); b.trail = null; }
    if (b.guide) { scene.remove(b.guide); spliceFrom(orbitGuides, b.guide); }
    // manyetosferi varsa temizle (yok edilen gezegenin alan çizgileri
    // ve auroraları sahnede kalıp sızıntı yapıyordu)
    for (var mgi = magBodies.length - 1; mgi >= 0; mgi--) {
      if (magBodies[mgi].p === b) {
        var mb = magBodies[mgi];
        scene.remove(mb.lines); mb.geo.dispose(); mb.lines.material.dispose();
        scene.remove(mb.aurN); scene.remove(mb.aurS);
        disposeTree(mb.aurN); disposeTree(mb.aurS);
        magBodies.splice(mgi, 1);
      }
    }
    spliceFrom(bodies, b);
    spliceFrom(satellites, b);
    spliceFrom(planets, b);
    spliceFrom(moons, b);
    if (typeof focusBody !== "undefined" && focusBody === b) setFocus(null);
    if (typeof buildSelects === "function") buildSelects();
  }
  var removeSatellite = removeBody; // eski ad

  // Dünya'nın konumu ilk karede hesaplanmadan uydu kurulamaz
  earth.update(0, 0);
  satDefs.forEach(createSatellite);

  // ---------- Manyetosferler ----------
  // Dipol alan çizgileri: r(λ) = L·R·cos²λ (λ: manyetik enlem). Güneş
  // rüzgârı gündüz tarafını sıkıştırır, gece tarafını manyeto-kuyruk
  // olarak uzatır; CME (güneş fırtınası) vurduğunda sıkışma artar ve
  // kutuplarda auroralar parlar. Görsel model — vektör alanı dipol fiziği.
  var MAG_LATS = 25;
  var magBodies = [];

  function addMagnetosphere(p, shells, meridians, tiltDeg) {
    var lineCount = shells.length * meridians;
    var vertCount = lineCount * (MAG_LATS - 1) * 2;
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(vertCount * 3), 3));
    var lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({
      color: 0x12a566, transparent: true, opacity: 0.38,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    lines.frustumCulled = false;
    scene.add(lines);
    // aurora ovalleri: kutuplarda dipol eksenine dik halkalar
    function auroraRing(color) {
      var mesh = new THREE.Mesh(
        new THREE.RingGeometry(p.R * 0.55, p.R * 0.9, 40),
        new THREE.MeshBasicMaterial({
          color: color, transparent: true, opacity: 0, side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending, depthWrite: false
        })
      );
      scene.add(mesh);
      return mesh;
    }
    var aurN = auroraRing(0x66ffaa);
    var aurS = auroraRing(0xbb88ff);
    p.magStorm = 0;
    magBodies.push({
      p: p, shells: shells, mer: meridians,
      tilt: THREE.MathUtils.degToRad(tiltDeg),
      geo: geo, lines: lines, aurN: aurN, aurS: aurS
    });
  }

  function updateMagnetospheres(dt) {
    for (var bi = 0; bi < magBodies.length; bi++) {
      var mb = magBodies[bi];
      var p = mb.p;
      var alive = planets.indexOf(p) >= 0;
      var vis = settings.showMag && alive;
      mb.lines.visible = vis;
      if (!vis) { mb.aurN.material.opacity = 0; mb.aurS.material.opacity = 0; continue; }
      if (dt > 0) p.magStorm = Math.max(0, p.magStorm - dt * 0.045);

      // güneş yönü (merkez yoksa orijine göre) ve sıkışma katsayısı
      var sx = -p.pos.x, sy = -p.pos.y, sz = -p.pos.z;
      var sl = Math.sqrt(sx * sx + sy * sy + sz * sz) || 1;
      sx /= sl; sy /= sl; sz /= sl;
      var q = 0.22 + p.magStorm * 0.6;

      var ct = Math.cos(mb.tilt), st = Math.sin(mb.tilt);
      var arr = mb.geo.attributes.position.array;
      var idx = 0;
      for (var si = 0; si < mb.shells.length; si++) {
        var L = mb.shells[si];
        var lamMax = Math.acos(Math.sqrt(Math.min(1, 1.05 / L)));
        for (var mi = 0; mi < mb.mer; mi++) {
          var phi = (mi / mb.mer) * Math.PI * 2;
          var cph = Math.cos(phi), sph = Math.sin(phi);
          var px0 = 0, py0 = 0, pz0 = 0, has = false;
          for (var k = 0; k < MAG_LATS; k++) {
            var lam = -lamMax + (k / (MAG_LATS - 1)) * 2 * lamMax;
            var cl = Math.cos(lam);
            var r = L * p.R * cl * cl;
            // dipol koordinatları (eksen y) + eğim (x etrafında)
            var lx = r * cl * cph, ly0 = r * Math.sin(lam), lz0 = r * cl * sph;
            var ly = ly0 * ct - lz0 * st;
            var lz = ly0 * st + lz0 * ct;
            // güneş rüzgârı: gündüz sıkışır, gece kuyruk gibi uzar
            var sComp = lx * sx + ly * sy + lz * sz;
            var f = sComp > 0 ? -0.45 * q : 1.35 * q;
            lx += sx * sComp * f; ly += sy * sComp * f; lz += sz * sComp * f;
            var wx2 = p.pos.x + lx, wy2 = p.pos.y + ly, wz2 = p.pos.z + lz;
            if (has) {
              arr[idx++] = px0; arr[idx++] = py0; arr[idx++] = pz0;
              arr[idx++] = wx2; arr[idx++] = wy2; arr[idx++] = wz2;
            }
            px0 = wx2; py0 = wy2; pz0 = wz2;
            has = true;
          }
        }
      }
      mb.geo.attributes.position.needsUpdate = true;
      mb.lines.material.opacity = 0.3 + p.magStorm * 0.5;

      // aurora ovalleri: dipol kutuplarında, eksene dik, yalnızca fırtınada
      var ax = 0, ay = ct, az = st;
      var pr = p.R * 1.04;
      mb.aurN.position.set(p.pos.x + ax * pr, p.pos.y + ay * pr, p.pos.z + az * pr);
      mb.aurN.lookAt(p.pos.x + ax * (pr + 10), p.pos.y + ay * (pr + 10), p.pos.z + az * (pr + 10));
      mb.aurS.position.set(p.pos.x - ax * pr, p.pos.y - ay * pr, p.pos.z - az * pr);
      mb.aurS.lookAt(p.pos.x - ax * (pr + 10), p.pos.y - ay * (pr + 10), p.pos.z - az * (pr + 10));
      mb.aurN.material.opacity = p.magStorm * 0.9;
      mb.aurS.material.opacity = p.magStorm * 0.9;
    }
  }

  // ---------- Güneş fırtınaları (CME) ----------
  var cmes = [];
  var nextCmeAt = 30 + Math.random() * 60; // sim-saniye

  function launchCME(targetPlanet) {
    var ang = Math.random() * Math.PI * 2; // tek açı: yön birim vektör olmalı
    var dir = targetPlanet
      ? targetPlanet.pos.clone().normalize()
      : new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang));
    var sp = makeGlowSprite("rgba(255,210,130,0.95)", "rgba(255,140,50,0.35)", "rgba(0,0,0,0)", 40, 0.95);
    scene.add(sp);
    var cme = { dir: dir, r: R_SUN + 15, speed: 45, sprite: sp, hitDone: {} };
    cmes.push(cme);
    flare = Math.min(1, flare + 0.5);
    spawnDebris(dir.clone().multiplyScalar(R_SUN + 5), dir.clone().multiplyScalar(12), 20, 12, 6);
    setEvent("☀ GÜNEŞ FIRTINASI! Koronal kütle atımı " +
      (targetPlanet ? targetPlanet.name + " yönünde" : "uzaya") + " fırladı");
    return cme;
  }

  function updateCMEs(dt) {
    if (centralOn && dt > 0) {
      nextCmeAt -= dt;
      if (nextCmeAt <= 0) {
        nextCmeAt = 60 + Math.random() * 120;
        var magsAlive = magBodies.filter(function (mb) { return planets.indexOf(mb.p) >= 0; });
        launchCME(Math.random() < 0.65 && magsAlive.length
          ? magsAlive[Math.floor(Math.random() * magsAlive.length)].p
          : null);
      }
    }
    for (var i = cmes.length - 1; i >= 0; i--) {
      var c = cmes[i];
      c.r += c.speed * dt;
      c.sprite.position.copy(c.dir).multiplyScalar(c.r);
      c.sprite.scale.setScalar(40 + c.r * 0.14);
      c.sprite.material.opacity = Math.max(0, 0.95 - c.r / 3400);
      for (var bi = 0; bi < magBodies.length; bi++) {
        var p = magBodies[bi].p;
        if (c.hitDone[p.name] || planets.indexOf(p) < 0) continue;
        if (c.sprite.position.distanceTo(p.pos) < 140 + p.R * 4) {
          c.hitDone[p.name] = true;
          p.magStorm = 1;
          setEvent("🌌 " + trSuffix(p.name, "loc") + " jeomanyetik fırtına — manyetosfer sıkıştı, auroralar parlıyor!");
        }
      }
      if (c.r > 3600) {
        scene.remove(c.sprite);
        disposeTree(c.sprite); // dokusuyla birlikte
        cmes.splice(i, 1);
      }
    }
  }

  // Manyetosferi olan cisimler (gerçekte de en güçlüler bunlar)
  addMagnetosphere(earth, [2.2, 3.0, 4.0], 6, 11);       // Dünya: 11° eğik dipol
  addMagnetosphere(planets[5], [2.4, 3.4, 4.8], 6, 10);  // Jüpiter: dev manyetosfer
  addMagnetosphere(planets[6], [2.2, 3.0, 4.0], 6, 1);   // Satürn: eksene hizalı

  // ---------- Asteroit ve Kuiper kuşakları (görsel) ----------
  // Kuşaklar artık ETKİLEŞİMLİ test parçacıklarıdır: her parçacık Güneş +
  // tüm gezegen/yıldız/kara deliklerin çekimini hisseder (Euler adımı),
  // çarparsa/yutulursa silinir. Kütlesizdirler: kimseyi çekmezler.
  // yuvarlak, yumuşak nokta dokusu (kare parçacık yerine)
  var DOT_TEX = (function () {
    var c = document.createElement("canvas"); c.width = c.height = 32;
    var x = c.getContext("2d");
    var g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.6, "rgba(255,255,255,0.75)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g; x.beginPath(); x.arc(16, 16, 16, 0, Math.PI * 2); x.fill();
    return ctex(c);
  })();
  function makeBelt(rMin, rMax, ySpread, n, color, size) {
    var posArr = new Float32Array(n * 3);
    var velArr = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2;
      var r = rMin + Math.random() * (rMax - rMin);
      posArr[i * 3] = Math.cos(a) * r;
      posArr[i * 3 + 1] = (Math.random() + Math.random() - 1) * ySpread;
      posArr[i * 3 + 2] = Math.sin(a) * r;
      var v = Math.sqrt(G * M_SUN / r);
      velArr[i * 3] = -Math.sin(a) * v;
      velArr[i * 3 + 1] = 0;
      velArr[i * 3 + 2] = Math.cos(a) * v;
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(posArr, 3));
    // yuvarlak, sabit-piksel boyutlu ince noktalar (kare/dev görünüm yok)
    var pts = new THREE.Points(g, new THREE.PointsMaterial({
      color: color, size: size, map: DOT_TEX, sizeAttenuation: false,
      transparent: true, opacity: 0.85, depthWrite: false
    }));
    pts.frustumCulled = false;
    scene.add(pts);
    return { points: pts, pos: posArr, vel: velArr, count: n };
  }
  // Mars (800) ile Jüpiter (1200) arasında; Kuiper Neptün ötesinde
  // (Jüpiter'in kaotik bölgesi ≈ 990-1410; kuşak onun içine taşmaz)
  var asteroidBelt = makeBelt(850, 1000, 22, 2200, 0xb2a48c, 2.4);
  var kuiperBelt = makeBelt(2620, 3220, 70, 5200, 0x8fb0d8, 2.2);
  var kuiperLabel = makeTextSprite("Kuiper Kuşağı", "#7fa0c8", 280, 70);
  kuiperLabel.position.set(0, 130, -2920);
  scene.add(kuiperLabel);

  // OPTİMİZASYON (v18): gezegen konumları parçacık döngüsünden önce düz
  // dizilere alınır (her parçacıkta q.pos.x özellik zinciri okunmuyordu);
  // Kuiper kuşağı (yörünge periyodu çok uzun) iki karede bir, birikmiş dt ile
  // güncellenir — simplektik adım bunu kararlı taşır, görsel fark yoktur.
  var _bp = { n: 0, x: new Float64Array(64), y: new Float64Array(64), z: new Float64Array(64), h2: new Float64Array(64) };
  var _bs = { n: 0, x: new Float64Array(64), y: new Float64Array(64), z: new Float64Array(64), gm: new Float64Array(64), soft: new Float64Array(64) };
  function _grow(o, need) {
    if (o.x.length >= need) return;
    var cap = Math.max(need, o.x.length * 2);
    for (var f in o) if (o[f] instanceof Float64Array) o[f] = new Float64Array(cap);
  }
  function snapshotBeltSources() {
    var np = planets.length;
    _grow(_bp, np); _grow(_bs, np);
    _bp.n = 0; _bs.n = 0;
    for (var qi = 0; qi < np; qi++) {
      var q = planets[qi];
      var hitR = q.isBH ? q.R * 4 : q.R + 1.5;
      _bp.x[_bp.n] = q.pos.x; _bp.y[_bp.n] = q.pos.y; _bp.z[_bp.n] = q.pos.z; _bp.h2[_bp.n] = hitR * hitR; _bp.n++;
      // çekimi fark edilir cisimler (GM > 0.01: Venüs, Dünya, dev gezegenler,
      // eklenen yıldız/kara delikler); küçükler yalnızca süpürür
      if (G * q.m > 0.01) {
        _bs.x[_bs.n] = q.pos.x; _bs.y[_bs.n] = q.pos.y; _bs.z[_bs.n] = q.pos.z;
        _bs.gm[_bs.n] = G * q.m; _bs.soft[_bs.n] = q.R * q.R + 4; _bs.n++;
      }
    }
  }
  function updateBeltOne(belt, dt) {
    var pos = belt.pos, vel = belt.vel;
    var np = _bp.n, px = _bp.x, py = _bp.y, pz = _bp.z, ph2 = _bp.h2;
    var ns_ = _bs.n, sx = _bs.x, sy = _bs.y, sz = _bs.z, sgm = _bs.gm, ssoft = _bs.soft;
    var GMs = centralOn ? G * M_SUN : 0, deadR = R_SUN + 3;
    var ns = Math.min(16, Math.max(1, Math.ceil(dt / 0.8))), hs = dt / ns;
    for (var i = belt.count - 1; i >= 0; i--) {
      var ix = i * 3;
      var x = pos[ix], y = pos[ix + 1], z = pos[ix + 2];
      var r2 = x * x + y * y + z * z;
      var r = Math.sqrt(r2);
      var dead = centralOn && r < deadR;
      // gezegen doğrudan üstünden geçerse parçacığı süpürür
      for (var p = 0; p < np && !dead; p++) {
        var dx = px[p] - x, dy = py[p] - y, dz = pz[p] - z;
        if (dx * dx + dy * dy + dz * dz < ph2[p]) dead = true;
      }
      if (dead || r > 9000) {
        // son parçacıkla yer değiştirerek sil (geri sarımlı döngüde güvenli)
        var last = (belt.count - 1) * 3;
        pos[ix] = pos[last]; pos[ix + 1] = pos[last + 1]; pos[ix + 2] = pos[last + 2];
        vel[ix] = vel[last]; vel[ix + 1] = vel[last + 1]; vel[ix + 2] = vel[last + 2];
        belt.count--;
        continue;
      }
      // simplektik (vuruş-kayma) alt adımlar: yüksek zaman hızında da
      // yörünge enerjisi sürüklenmez; gezegenler parçacıkları çeker.
      var vx = vel[ix], vy = vel[ix + 1], vz = vel[ix + 2];
      for (var ss = 0; ss < ns; ss++) {
        if (ss > 0) { r2 = x * x + y * y + z * z; r = Math.sqrt(r2); }
        var fc = -GMs / (r2 * r);
        var ax = x * fc - _sunAcc.x, ay = y * fc - _sunAcc.y, az = z * fc - _sunAcc.z;
        for (var sj = 0; sj < ns_; sj++) {
          var ex = sx[sj] - x, ey = sy[sj] - y, ez = sz[sj] - z;
          var e2 = ex * ex + ey * ey + ez * ez + ssoft[sj]; // yumuşatma
          var fq = sgm[sj] / (e2 * Math.sqrt(e2));
          ax += ex * fq; ay += ey * fq; az += ez * fq;
        }
        vx += ax * hs; vy += ay * hs; vz += az * hs;
        x += vx * hs; y += vy * hs; z += vz * hs;
      }
      vel[ix] = vx; vel[ix + 1] = vy; vel[ix + 2] = vz;
      pos[ix] = x; pos[ix + 1] = y; pos[ix + 2] = z;
    }
    belt.points.geometry.setDrawRange(0, belt.count);
    belt.points.geometry.attributes.position.needsUpdate = true;
  }

  var _kuiperDt = 0, _beltFrame = 0;
  function updateBelts(dt) {
    if (dt <= 0) return;
    snapshotBeltSources();
    updateBeltOne(asteroidBelt, dt);
    _kuiperDt += dt;
    if ((++_beltFrame & 1) === 0) { updateBeltOne(kuiperBelt, _kuiperDt); _kuiperDt = 0; }
  }

  // ---------- Uzay-zaman kafesi ----------
  // UZAY GEOMETRİSİ: Schwarzschild metriğinin uzay kısmı
  //     dℓ² = dr²/(1 − r_s/r) + r²dΩ²,   r_s = 2GM/c²
  // Kafes, cisimden dışa doğru EŞİT GERÇEK UZUNLUKTA (cetvelle ölçülen ℓ)
  // adımlarla örülür ve her düğüm r koordinatına çizilir. Kütleye yakın aynı
  // aralığa daha çok cetvel sığar → çizgiler sıklaşır. Bir noktanın kafes
  // adresi (düz uzaydaki yeri) X, çizildiği yer x ise
  //     X = x + Σᵢ wᵢ(|x − pᵢ|)·n̂ᵢ,     w(r) = ℓ(r) − r
  // Zayıf alanda (Güneş'te r_s/R ≈ 4·10⁻⁶; yani gerçekte her yerde):
  //     dışarıda  w = ½·S·ln(r/a) + S/6,   içeride  w = S·r³/(6a³),   S = r_s
  // w artan ve ≥ 0 olduğundan sağ taraf dışbükey bir işlevin gradyanıdır:
  // dönüşüm her kütle dağılımında BİREBİRDİR, çizgiler kesişmez; sıkışma da
  // daima cismin üzerinde toplanır. x, Newton yöntemiyle çözülür.
  //
  // GÖRÜNÜRLÜK: gerçek sapma gözle görülmez, S büyütülerek çizilir. v23'te
  // büyütme tanh ile sınırlanıyor, yumuşatma yarıçapı da kütleyle büyüyordu:
  // Güneş ×10 yapılınca uzay DÜZLEŞİYORDU. Artık S = K·ln(1 + E·r_s/K):
  // hafif cisimde kütleyle doğru orantılı, ağırda giderek yavaşlayan ama
  // HER ZAMAN ARTAN bir büyütme.
  //
  // ÖLÇEK: kafes bakılan cismi merkez alır ve onunla birlikte hareket eder;
  // gözleri kameranın uzaklığına uyar. Ardışık iki düzey (gözler 3'e 1) iç
  // içe çizilir ve yakınlaşırken biri diğerine erir. Tek N → hiçbir çizgi
  // merkezden geçmez; 3 oranında iki düzeyin çizgileri üst üste oturur.
  var CAGE_N = 7, CAGE_SEG = 44, CAGE_HALF = 3500;
  var CAGE_E = 80;            // bükülme 1× iken sapmanın büyütülmesi
  var CAGE_K = 3;             // K = 3·R: büyütmenin yavaşlamaya başladığı yer
  var CAGE_MIN_S = 1e-3;      // cismin yarıçapına oranla bundan zayıf kuyu atlanır
  // renk = saatlerin hızı: düz uzay soğuk mavi, yavaşlayan zaman kehribar
  var COL_LAT_FLAT = new THREE.Color(0x3d7dff), COL_LAT_DEEP = new THREE.Color(0xffa640);
  var cageGroup = new THREE.Group();
  scene.add(cageGroup);
  function makeCage() {
    var pts = [], idx = [];
    function line(fn) {
      var first = pts.length;
      for (var s = 0; s <= CAGE_SEG; s++) {
        var t = s / CAGE_SEG * 2 - 1;
        pts.push(fn(t * (0.45 + 0.55 * Math.abs(t)))); // ortada daha sık köşe
        if (s > 0) idx.push(first + s - 1, first + s);
      }
    }
    for (var a = 0; a <= CAGE_N; a++) {
      for (var b = 0; b <= CAGE_N; b++) {
        (function (u, v) {
          if (u * u + v * v >= 1) return; // küresel solma: köşedeki çizgiler görünmez
          line(function (t) { return [t, u, v]; });
          line(function (t) { return [u, t, v]; });
          line(function (t) { return [u, v, t]; });
        })(a / CAGE_N * 2 - 1, b / CAGE_N * 2 - 1);
      }
    }
    var n = pts.length, unit = new Float32Array(n * 3), fade = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var q = pts[i], r2 = q[0] * q[0] + q[1] * q[1] + q[2] * q[2];
      unit[i * 3] = q[0]; unit[i * 3 + 1] = q[1]; unit[i * 3 + 2] = q[2];
      fade[i] = r2 >= 1 ? 0 : (1 - r2) * (1 - r2);
    }
    var geo = new THREE.BufferGeometry();
    var arr = new Float32Array(n * 3), cols = new Float32Array(n * 3);
    var pA = new THREE.BufferAttribute(arr, 3), cA = new THREE.BufferAttribute(cols, 3);
    pA.setUsage(THREE.DynamicDrawUsage); cA.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute("position", pA); geo.setAttribute("color", cA);
    geo.setIndex(idx);
    var lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    lines.frustumCulled = false;
    cageGroup.add(lines);
    return { unit: unit, fade: fade, count: n, geo: geo, lines: lines, arr: arr, cols: cols,
      pos: new Float64Array(n * 3), half: 0, phase: 0 };
  }
  var cages = [makeCage(), makeCage()];

  // X(x) − x toplamı: _sx,_sy,_sz; Jacobi (bakışımlı): _jxx…; potansiyel: _phi
  var _sx, _sy, _sz, _jxx, _jyy, _jzz, _jxy, _jxz, _jyz, _phi;
  function warpSum(S, x, y, z) {
    var sx = 0, sy = 0, sz = 0, xx = 1, yy = 1, zz = 1, xy = 0, xz = 0, yz = 0, phi = 0;
    var n = S.n, PX = S.x, PY = S.y, PZ = S.z, A = S.a, SS = S.S, H = S.hole;
    for (var i = 0; i < n; i++) {
      var dx = x - PX[i], dy = y - PY[i], dz = z - PZ[i];
      var r2 = dx * dx + dy * dy + dz * dz;
      if (r2 < 1e-18) continue;
      var r = Math.sqrt(r2), a = A[i], st = SS[i], w, dw, L;
      if (r < a) { L = r / a; w = st * L * L * L / 6; dw = 0.5 * st * L * L / a; phi += 0.5 * st / a; }
      else { w = st * (0.25 * Math.log(r2 / (a * a)) + 1 / 6); dw = 0.5 * st / r; phi += dw; }
      var rh = H[i];
      if (rh > 0) {
        // kara delik: kesin Schwarzschild, ölçüm ufuktan başlar. L = √(1 − r_s/r):
        // ∫dr/√(1 − r_s/r) = r·L + ½·r_s·ln[(1+L)²·r/r_s]
        if (r <= rh) dw += 1e6;
        else {
          L = Math.sqrt(1 - rh / r);
          w += r * (L - 1) + rh + 0.5 * rh * Math.log((1 + L) * (1 + L) * r / rh);
          dw += 1 / L - 1;
        }
        phi += 0.5 * rh / (r > rh ? r : rh);
      }
      var t = w / r, k = (dw - t) / r2, kx = k * dx, ky = k * dy;
      sx += t * dx; sy += t * dy; sz += t * dz;
      xx += t + kx * dx; yy += t + ky * dy; zz += t + k * dz * dz;
      xy += kx * dy; xz += kx * dz; yz += ky * dz;
    }
    _sx = sx; _sy = sy; _sz = sz; _phi = phi;
    _jxx = xx; _jyy = yy; _jzz = zz; _jxy = xy; _jxz = xz; _jyz = yz;
  }

  // KÜTLEÇEKİM DALGASI: küresel cephe c hızıyla yayılır, gerilme h ∝ 1/r.
  // Serbest düğümler yayılma yönüne DİK salınır ve gerilme izsizdir: bir yönde
  // uzayan uzay dik yönde aynı oranda kısalır, hacim korunur. Desen dört
  // kutupludur (kütleçekiminde tek ve çift kutup ışıması yoktur):
  //     ξ = ½·h·r · n̂ × (Q·n̂),   Q: yatay düzlemde dönen (+,−) gerilme
  // Bu alan için n̂·ξ = 0 ve ∇·ξ = 0 her noktada kesindir. (Temsilî: genlik
  // ve dalga boyu gerçek ölçekte değildir.)
  var _wx = 0, _wy = 0, _wz = 0, _wh = 0;
  function waveShift(rp, x, y, z) {
    _wx = _wy = _wz = _wh = 0;
    var age = simTime - rp.t0;
    if (age < 0) return false;
    var ux = x - rp.x, uy = y - rp.y, uz = z - rp.z;
    var d = Math.sqrt(ux * ux + uy * uy + uz * uz), front = d - RIPPLE_SPEED * age;
    if (d < 1 || front > RIPPLE_SIGMA * 3 || front < -RIPPLE_SIGMA * 3) return false;
    ux /= d; uy /= d; uz /= d;
    var A = 0.5 * RIPPLE_H * rp.amp * Math.exp(-front * front / (2 * RIPPLE_SIGMA * RIPPLE_SIGMA));
    A *= Math.min(1, d / RIPPLE_LAMBDA); // yakın bölgede ışıma henüz oluşmamıştır
    var ph = 2 * Math.PI * front / RIPPLE_LAMBDA, cc = Math.cos(ph), ss = Math.sin(ph);
    var qx = ux * cc + uz * ss, qz = ux * ss - uz * cc;
    _wx = A * uy * qz; _wy = A * (uz * qx - ux * qz); _wz = -A * uy * qx;
    _wh = 4 * A / Math.max(d, RIPPLE_LAMBDA);
    return true;
  }

  // Bir düzeyi çözer. Tüm koordinatlar kafes merkezine göredir (küçük
  // ölçekte 32-bit köşe duyarlılığı yetsin ve kafes cisimle birlikte gitsin).
  // half: köşelerin yarısı bu karede, öbür yarısı sonrakinde çözülür.
  function solveCage(cage, src, center, half) {
    var arr = cage.arr, cols = cage.cols, unit = cage.unit, P = cage.pos, H = cage.half, nR = ripples.length;
    var tol2 = H * H * 1e-8, quad2 = H * H * 1e-5;
    // merkez yerinde durur: X(0) = 0 (yalnız ötelemedir, geometriyi değiştirmez)
    warpSum(src, 0, 0, 0);
    var ax = _sx, ay = _sy, az = _sz, wcx = 0, wcy = 0, wcz = 0;
    for (var j = 0; j < nR; j++) {
      if (waveShift(ripples[j], center.x, center.y, center.z)) { wcx += _wx; wcy += _wy; wcz += _wz; }
    }
    cage.phase ^= 1;
    for (var i = half ? cage.phase : 0; i < cage.count; i += half ? 2 : 1) {
      if (cage.fade[i] === 0) { continue; }
      var i3 = i * 3;
      var X = unit[i3] * H + ax, Y = unit[i3 + 1] * H + ay, Z = unit[i3 + 2] * H + az;
      var x = P[i3], y = P[i3 + 1], z = P[i3 + 2];
      warpSum(src, x, y, z);
      var gx = X - x - _sx, gy = Y - y - _sy, gz = Z - z - _sz;
      var g2 = gx * gx + gy * gy + gz * gz;
      for (var it = 0; it < 60 && g2 > tol2; it++) {
        // J·δ = g  (J ≥ I, bakışımlı → daima çözülür)
        var c0 = _jyy * _jzz - _jyz * _jyz, c1 = _jxz * _jyz - _jxy * _jzz, c2 = _jxy * _jyz - _jxz * _jyy;
        var inv = 1 / (_jxx * c0 + _jxy * c1 + _jxz * c2);
        var m12 = _jxy * _jxz - _jxx * _jyz;
        var ex = inv * (c0 * gx + c1 * gy + c2 * gz);
        var ey = inv * (c1 * gx + (_jxx * _jzz - _jxz * _jxz) * gy + m12 * gz);
        var ez = inv * (c2 * gx + m12 * gy + (_jxx * _jyy - _jxy * _jxy) * gz);
        if (half && g2 < quad2) { x += ex; y += ey; z += ez; break; } // karesel yakınsama: tek adım yeter
        for (var f = 1, cut = 0; ; f *= 0.5, cut++) {
          var nx = x + f * ex, ny = y + f * ey, nz = z + f * ez;
          warpSum(src, nx, ny, nz);
          var hx = X - nx - _sx, hy = Y - ny - _sy, hz = Z - nz - _sz;
          var h2 = hx * hx + hy * hy + hz * hz;
          if (h2 < g2 || cut > 12) break;
        }
        x = nx; y = ny; z = nz; gx = hx; gy = hy; gz = hz; g2 = h2;
        if (cut > 12) break; // ufkun içindeki adres: aşağıda yüzeye konur
      }
      // ufkun içi kafese ait değildir: çizgi ufuk yüzeyinde biter
      var shade = 1;
      for (var s = 0; s < src.nHole; s++) {
        var o = src.holes[s], rh = src.hole[o];
        var bx = x - src.x[o], by = y - src.y[o], bz = z - src.z[o];
        var br = Math.sqrt(bx * bx + by * by + bz * bz);
        if (br < rh) {
          if (br < 1e-9) { by = br = 1; }
          x = src.x[o] + bx * rh / br; y = src.y[o] + by * rh / br; z = src.z[o] + bz * rh / br;
        }
        // gölge (2.6 r_s) içinden ışık kaçamaz: oradaki çizgiler görünmez
        shade *= Math.max(0, Math.min(1, (br / rh - 2.6) / 0.8));
      }
      P[i3] = x; P[i3 + 1] = y; P[i3 + 2] = z;
      var glow = _phi;
      if (nR) {
        // merkezle birlikte sallanan gözlemci yalnız FARKI (gelgit) görür
        var wx = -wcx, wy = -wcy, wz = -wcz;
        for (var r = 0; r < nR; r++) {
          if (!waveShift(ripples[r], center.x + x, center.y + y, center.z + z)) continue;
          wx += _wx; wy += _wy; wz += _wz; glow += _wh;
        }
        x += wx; y += wy; z += wz;
      }
      arr[i3] = x; arr[i3 + 1] = y; arr[i3 + 2] = z;
      // renk ve parlaklık = |Φ|/c² (aynı büyütmeyle): o noktada saatin yavaşlaması
      var t = 1 - Math.exp(-2.4 * glow), lum = (0.3 + 0.7 * t) * cage.fade[i] * shade;
      cols[i3] = (COL_LAT_FLAT.r + (COL_LAT_DEEP.r - COL_LAT_FLAT.r) * t) * lum;
      cols[i3 + 1] = (COL_LAT_FLAT.g + (COL_LAT_DEEP.g - COL_LAT_FLAT.g) * t) * lum;
      cols[i3 + 2] = (COL_LAT_FLAT.b + (COL_LAT_DEEP.b - COL_LAT_FLAT.b) * t) * lum;
    }
    cage.geo.attributes.position.needsUpdate = true;
    cage.geo.attributes.color.needsUpdate = true;
  }

  // Merkez ve düzey seçimi, sonra çözüm. moving: cisimler bu karede ilerledi.
  var LN3 = Math.log(3), cageCenter = new THREE.Vector3(), _cageBody = null, _ct = new THREE.Vector3();
  function updateLattice(moving, dirty) {
    if (focusBody) _ct.copy(focusBody.pos);
    else {
      // serbest bakış: kafes uzaya sabittir, kaydırınca tam göz adımlarıyla izler
      var g = 2 * CAGE_HALF / CAGE_N;
      _ct.set(Math.round(controls.target.x / g) * g, Math.round(controls.target.y / g) * g, Math.round(controls.target.z / g) * g);
    }
    if (focusBody !== _cageBody || (!focusBody && !_ct.equals(cageCenter))) { cages[0].half = cages[1].half = 0; }
    _cageBody = focusBody;
    cageCenter.copy(_ct);
    cageGroup.position.copy(cageCenter);
    // görünen alanın yarı-boyu; sistemden uzaklaşınca kafes sisteme göre kalır
    var ref = Math.min(CAGE_HALF, 0.55 * camera.position.distanceTo(controls.target));
    // Kafes sonsuzdur: ağır cisim çizgileri içine çektikçe yerlerini dıştakiler
    // alır. Bu yüzden boy, çizilen yarıçapa düşen KAFES ADRESİNE göre seçilir
    // (yoksa ağır bir gezegende bütün kafes cismin içine çöküp kayboluyordu).
    var src = collectWarpSources(cageCenter), pull = 0;
    warpSum(src, 0, 0, 0);
    var x0 = _sx, y0 = _sy, z0 = _sz;
    warpSum(src, ref, 0, 0); pull += _sx - x0; warpSum(src, -ref, 0, 0); pull -= _sx - x0;
    warpSum(src, 0, ref, 0); pull += _sy - y0; warpSum(src, 0, -ref, 0); pull -= _sy - y0;
    warpSum(src, 0, 0, ref); pull += _sz - z0; warpSum(src, 0, 0, -ref); pull -= _sz - z0;
    ref += Math.max(0, pull / 6);
    var k = Math.ceil(Math.log(ref / CAGE_HALF) / LN3 - 1e-9);
    for (var l = 0; l < 2; l++) {
      var lev = k - l, cage = cages[((lev % 2) + 2) % 2], H = CAGE_HALF * Math.pow(3, lev);
      cage.lines.material.opacity = 0.75 * Math.min(1, 1.6 * Math.max(0, 1 - Math.abs(Math.log(H / ref)) / LN3));
      var fresh = Math.abs(cage.half - H) > 1e-6 * H;
      if (fresh) {
        cage.half = H;
        for (var i = 0; i < cage.pos.length; i++) cage.pos[i] = cage.unit[i] * H;
      }
      if (fresh || dirty || moving) {
        solveCage(cage, src, cageCenter, !fresh && !dirty);
      }
    }
  }

  // ---------- Kütleçekim dalgası halkaları ----------
  var ripples = [];
  // kütleçekim dalgaları ışık hızında yayılır (C_LIGHT)
  // dalga boyu, kafesin köşe aralığının (175) en az iki katı olmalı: eskiden 70
  // birimdi ve kafes dalgayı değil, örnekleme gürültüsünü gösteriyordu
  var RIPPLE_SPEED = C_LIGHT, RIPPLE_LAMBDA = 450, RIPPLE_SIGMA = 220, RIPPLE_H = 3; // h = RIPPLE_H·amp/r

  function addRipple(p, amp, delay) {
    ripples.push({ x: p.x, y: p.y, z: p.z, t0: simTime + (delay || 0), amp: amp * 6 }); // 10× ölçek genliği
    if (ripples.length > 12) ripples.shift();
  }

  function pruneRipples() {
    for (var i = ripples.length - 1; i >= 0; i--) {
      if (simTime - ripples[i].t0 > 120) ripples.splice(i, 1);
    }
  }

  // ---------- İvme alanı ----------
  // Meteor/enkaz için: Güneş + gezegenler + aylar + diğer meteorlar,
  // Güneş-merkezli çerçevede (self: ivmesi hesaplanan meteorun kendisi)
  var _acc = new THREE.Vector3(), _tmp = new THREE.Vector3();
  function accelAt(p, self) {
    if (centralOn) {
      _tmp.copy(p).negate();
      var d2c = Math.max(_tmp.lengthSq(), 40);
      _acc.copy(_tmp.normalize().multiplyScalar(G * M_SUN / d2c));
    } else {
      _acc.set(0, 0, 0);
    }
    var d2;
    for (var i = 0; i < planets.length; i++) {
      var pl = planets[i];
      _tmp.copy(pl.pos).sub(p);
      d2 = Math.max(_tmp.lengthSq(), pl.R * pl.R);
      _acc.add(_tmp.normalize().multiplyScalar(G * pl.m / d2));
    }
    for (var j = 0; j < moons.length; j++) {
      var mn = moons[j];
      _tmp.copy(mn.pos).sub(p);
      d2 = Math.max(_tmp.lengthSq(), 0.1);
      _acc.add(_tmp.normalize().multiplyScalar(G * mn.m / d2));
    }
    for (var k = 0; k < meteors.length; k++) {
      if (meteors[k] === self) continue;
      _tmp.copy(meteors[k].pos).sub(p);
      d2 = Math.max(_tmp.lengthSq(), 1);
      _acc.add(_tmp.normalize().multiplyScalar(G * meteors[k].mass / d2));
    }
    return _acc.sub(_sunAcc);
  }

  // ---------- Işık bükülmesi (fotonlar — Eddington deneyi) ----------
  var photons = [];
  var fadingTrails = [];
  var photonGeo = new THREE.SphereGeometry(1.1, 8, 6);
  var photonMat = new THREE.MeshBasicMaterial({ color: 0xfff6c0 });

  function makePhoton(start, dirUnit, beam) {
    var mesh = new THREE.Mesh(photonGeo, photonMat);
    mesh.position.copy(start);
    scene.add(mesh);
    photons.push({
      pos: start,
      vel: dirUnit.clone().multiplyScalar(C_LIGHT),
      v0: dirUnit.clone(),
      r0: start.length(),
      minB: start.length(), // Güneş'e en yakın geçiş (vuruş parametresi ölçümü)
      traveled: 0,
      mesh: mesh,
      trail: new Trail(0xfff2a0, 400, 0.9),
      beam: beam
    });
  }

  function spawnLightBeam() {
    var theta = Math.random() * Math.PI * 2;
    var dir = new THREE.Vector3(Math.cos(theta), 0, Math.sin(theta));
    var perp = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
    var impactParams = [42, 55, 72, 95, 125, 160];
    var beam = { remaining: impactParams.length, maxDef: 0, absorbed: 0, minB: Infinity };
    impactParams.forEach(function (b) {
      makePhoton(dir.clone().multiplyScalar(-SPAWN_R).addScaledVector(perp, b), dir, beam);
    });
    setEvent("💡 Işık demeti Güneş'e doğru gönderildi — bükülmeyi izleyin");
  }

  // En yakın geçişi r0 olan ışığın kesin Schwarzschild sapması (radyan):
  // α = 2∫dθ/√(1 − (r_s/r0)(1+s+s²)/(1+s)) − π, s = sinθ. Zayıf alanda 4GM/c²r0.
  function schwarzschildDeflection(r0, rs) {
    var N = 200, sum = 0;
    for (var i = 0; i < N; i++) {
      var s = Math.sin((i + 0.5) / N * Math.PI / 2);
      var q = 1 - (rs / r0) * (1 + s + s * s) / (1 + s);
      if (q <= 0) return Infinity; // foton küresinin içi
      sum += 1 / Math.sqrt(q);
    }
    return sum * Math.PI / N - Math.PI;
  }

  function finishPhoton(i, absorbedBy) {
    var ph = photons[i];
    scene.remove(ph.mesh);
    fadingTrails.push(ph.trail);
    var beam = ph.beam;
    beam.remaining--;
    if (absorbedBy) beam.absorbed++;
    else {
      var def = THREE.MathUtils.radToDeg(ph.v0.angleTo(ph.vel));
      // kuramla karşılaştırma, en çok sapan ışının KENDİ en yakın geçişiyle
      // yapılır (eskiden yutulan ışınınki kullanılıyordu)
      if (def > beam.maxDef) { beam.maxDef = def; beam.minB = ph.minB; beam.r0 = ph.r0; }
    }
    if (beam.remaining === 0) {
      var msg = "💡 Işık geçti — ölçülen sapma: " + beam.maxDef.toFixed(1) + "°";
      if (centralOn && beam.maxDef > 0.05 && beam.minB < 1600 && beam.r0 > 5 * beam.minB) {
        var gr = THREE.MathUtils.radToDeg(schwarzschildDeflection(beam.minB, rsSim(M_SUN)));
        // Newton: c hızıyla geçen parçacığın hiperbolü, e = 1 + r0c²/GM
        var nw = THREE.MathUtils.radToDeg(2 * Math.asin(1 / (1 + beam.minB * C_LIGHT * C_LIGHT / (G * M_SUN))));
        msg += " · GR ≈ " + gr.toFixed(1) + "° · Newton ≈ " + nw.toFixed(1) +
               "° (r₀=" + beam.minB.toFixed(1) + ")";
      }
      if (beam.absorbed > 0) msg += " · " + beam.absorbed + " ışın yutuldu";
      setEvent(msg);
    }
    photons.splice(i, 1);
  }

  // Işığın yön değişimi (birim yol başına). Schwarzschild'de ışık yolunun
  // kesin eğriliği κ = (3/2)·r_s·sin³α/r²; bunu veren ivme
  // −(3/2)·r_s·|r×n|²/r⁴ yönünde merkeze doğrudur (n: birim yön). Zayıf
  // alanda toplam sapma 4GM/c²b, yani Newton'un 2 katıdır; güçlü alanda
  // foton küresi (1.5 r_s) ve yakalanma (b < 2.6 r_s) kendiliğinden çıkar.
  // Eski "2 × Newton ivmesi" güçlü alanda sapmayı ~%8 az veriyordu.
  // Dönüş: güvenli adım uzunluğu (güçlü kaynağa yaklaştıkça kısalır).
  var _bend = new THREE.Vector3(), _lx = new THREE.Vector3(), _lr = new THREE.Vector3();
  function bendFrom(center, rs, pos, n) {
    _lr.copy(pos).sub(center);
    var r2 = Math.max(_lr.lengthSq(), 1e-4), r = Math.sqrt(r2);
    var L2 = _lx.copy(_lr).cross(n).lengthSq();
    _bend.addScaledVector(_lr, -1.5 * rs * L2 / (r2 * r2 * r));
    return rs > 0.05 ? Math.max(0.05, 0.04 * r) : Infinity;
  }
  function lightBend(pos, n) {
    var step = 1.5;
    _bend.set(0, 0, 0);
    if (centralOn) step = Math.min(step, bendFrom(ORIGIN, rsSim(M_SUN), pos, n));
    for (var i = 0; i < planets.length; i++) step = Math.min(step, bendFrom(planets[i].pos, rsSim(planets[i].m), pos, n));
    for (var j = 0; j < moons.length; j++) if (heavyMoon(moons[j])) step = Math.min(step, bendFrom(moons[j].pos, rsSim(moons[j].m), pos, n));
    return step;
  }

  function updatePhotons(dt) {
    if (dt <= 0) return;
    var sunCap = Math.max(R_SUN, rsSim(M_SUN));
    var n = new THREE.Vector3();
    for (var i = photons.length - 1; i >= 0; i--) {
      var ph = photons[i];
      var dead = false, rNow = ph.pos.length(), left = C_LIGHT * dt;
      n.copy(ph.vel).normalize();
      while (left > 1e-9 && !dead && rNow < 9000) {
        // vuruş-kayma-vuruş; adım kısa yolda sabit
        var ds = Math.min(left, lightBend(ph.pos, n));
        n.addScaledVector(_bend, 0.5 * ds).normalize();
        ph.pos.addScaledVector(n, ds);
        lightBend(ph.pos, n);
        n.addScaledVector(_bend, 0.5 * ds).normalize();
        ph.vel.copy(n).multiplyScalar(C_LIGHT);
        left -= ds;
        var h = ds / C_LIGHT;
        // yutulma her alt adımda, adım boyunca sınanır
        rNow = ph.pos.length();
        if (rNow < ph.minB) ph.minB = rNow;
        dead = centralOn && sweptHit(ph.pos, ph.vel, h, ORIGIN, null, 0, sunCap);
        for (var pi = 0; pi < planets.length && !dead; pi++) {
          var pl = planets[pi];
          dead = sweptHit(ph.pos, ph.vel, h, pl.pos, pl.vel, left / C_LIGHT, pl.R);
        }
      }
      ph.mesh.position.copy(ph.pos);
      ph.trail.push(ph.pos);
      ph.traveled += C_LIGHT * dt;
      if (dead) { finishPhoton(i, true); continue; }
      // uzaktan (fare ile) fırlatılan ışınlar için yol sınırı da var
      if (rNow > 8500 || ph.traveled > 22000) finishPhoton(i, false);
    }
  }

  function updateFadingTrails() {
    for (var i = fadingTrails.length - 1; i >= 0; i--) {
      var t = fadingTrails[i];
      t.line.material.opacity *= 0.985;
      if (t.line.material.opacity < 0.03) {
        t.dispose();
        fadingTrails.splice(i, 1);
      }
    }
  }

  // ---------- Kütleçekimsel zaman genişlemesi ----------
  // dτ/dt ≈ 1 + Φ/c² − v²/2c²  (zayıf alan)
  var tauDelta = 0, tauBody = null; // ikiz saat: odak cismi

  // v18.1: dτ/dt = √(1 + 2Φ/c²)·√(1 − v²/c²). Zayıf alanda eski doğrusal
  // formülle aynıdır; ama güçlü alanda (ör. Güneş kütlesi ×80) doğrusal
  // formül NEGATİF oran veriyor, iki negatifin oranı da "+1616% ileri" gibi
  // anlamsız sonuçlar üretiyordu. Artık olay ufkunda saat 0'da durur.
  function rateOf(phi, v) {
    var c2 = C_LIGHT * C_LIGHT;
    return Math.sqrt(Math.max(0, 1 + 2 * phi / c2)) * Math.sqrt(Math.max(0, 1 - (v * v) / c2));
  }
  // Dünya yüzeyine göre saat farkı metni (ortak: tablo + bilgi kartı)
  function clockRelText(rate, g) {
    var far = !(g > 1e-9); // Dünya olay ufkunun içindeyse referans: uzak gözlemci
    if (far) g = 1;
    if (rate <= 1e-9) return "duruyor (olay ufku)";
    var d = (rate / g - 1) * 100;
    if (Math.abs(d) < 0.005) return "≈ aynı";
    return (d > 0 ? "+" : "") + (Math.abs(d) >= 1000 ? (rate / g).toFixed(1) + "×" : d.toFixed(2) + "%") + " " +
      (d > 0 ? "ileri" : "geri") + (far ? " (uzak gözlemciye göre)" : "");
  }

  // Bir noktadaki toplam kütleçekim potansiyeli (skip hariç tüm cisimler).
  // Eskiden yalnız Güneş sayılıyordu: yanı başındaki kara delik ya da
  // Güneş'in yerine geçen yıldız saatleri hiç etkilemiyordu.
  function potentialAt(pos, skip) {
    var phi = centralOn && skip !== sunBody ? -G * M_SUN / Math.max(pos.length(), R_SUN) : 0;
    for (var i = 0; i < planets.length; i++) {
      var q = planets[i];
      if (q !== skip) phi -= G * q.m / Math.max(pos.distanceTo(q.pos), q.R);
    }
    for (var j = 0; j < moons.length; j++) {
      var mn = moons[j];
      if (mn !== skip && heavyMoon(mn)) phi -= G * mn.m / Math.max(pos.distanceTo(mn.pos), mn.R);
    }
    return phi;
  }
  // herhangi bir cismin (Güneş, gezegen, ay) yüzeyindeki saat
  function bodyClockRate(b) {
    return rateOf(potentialAt(b.pos, b) - G * b.m / b.R, b.vel ? b.vel.length() : 0);
  }
  // Dünya yok olduysa 0: karşılaştırma uzak gözlemciye göre yapılır
  function earthSurfaceRate() { return planets.indexOf(earth) >= 0 ? bodyClockRate(earth) : 0; }

  function satClockRate(s) {
    // fiziksel saat: gerçek kütleler ve Dünya'nın hızı (uydunun sözde-kütle
    // kaynaklı yüksek görsel hızı zamana yansıtılmaz)
    var phi = (centralOn ? -G * M_SUN / s.pos.length() : 0)
              - G * earth.m / Math.max(s.pos.distanceTo(earth.pos), 1);
    return rateOf(phi, earth.vel.length());
  }

  var dilTimer = 0;
  function dilRow(name, rate, g) {
    var txt = rate === null ? "referans" : clockRelText(rate, g);
    return "<tr><td>" + escHtml(name) + "</td><td>" + txt + "</td></tr>";
  }

  function updateDilation(dt) {
    dilTimer += dt;
    if (dilTimer < 0.3) return;
    dilTimer = 0;
    var g = earthSurfaceRate();
    var html = "<tr><th>Saat</th><th>" + (g > 1e-9 ? "Dünya'ya göre"
      : planets.indexOf(earth) >= 0 ? "Uzak gözlemciye göre (Dünya olay ufkunda)"
      : "Uzak gözlemciye göre (Dünya yok)") + "</th></tr>";
    if (centralOn) html += dilRow("Güneş yüzeyi", bodyClockRate(sunBody), g);
    planets.forEach(function (p) {
      if (p === earth) html += g > 1e-9 ? dilRow("Dünya yüzeyi", null, g) : dilRow("Dünya yüzeyi", bodyClockRate(p), g);
      else html += dilRow(p.name, bodyClockRate(p), g);
    });
    satellites.forEach(function (s) {
      html += dilRow(s.name, satClockRate(s), g);
    });
    $("dilTable").innerHTML = html;
    if (tauBody !== focusBody) { tauBody = focusBody && focusBody !== earth && focusBody.m > 0 ? focusBody : null; tauDelta = 0; }
    $("dilTauName").textContent = tauBody ? tauBody.name : (focusBody === earth ? "Dünya" : "Odaktaki cisim");
    $("dilTau").textContent = tauBody
      ? (tauDelta >= 0 ? "+" : "−") + fmtTime(Math.abs(tauDelta))
      : (focusBody === earth ? "referans saat" : "— (bir cisme odaklanın)");
  }

  // ---------- Çarpma parlaması ----------
  var flashes = [];
  var FLASH_LIFE = 1.2; // GERÇEK saniye: yüksek zaman hızında da görülebilsin
  var flashTex = null;  // tüm parlamalar tek dokuyu paylaşır (her biri ayrı doku sızdırıyordu)
  function addFlash(p, size) {
    if (!flashTex) {
      var c = document.createElement("canvas"); c.width = 128; c.height = 128;
      var x = c.getContext("2d");
      var grad = x.createRadialGradient(64, 64, 4, 64, 64, 64);
      grad.addColorStop(0, "rgba(255,255,230,1)");
      grad.addColorStop(0.35, "rgba(255,160,60,0.85)");
      grad.addColorStop(1, "rgba(255,80,20,0)");
      x.fillStyle = grad; x.fillRect(0, 0, 128, 128);
      flashTex = new THREE.CanvasTexture(c);
    }
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: flashTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    sp.position.copy(p);
    sp.scale.setScalar(0.5);
    scene.add(sp);
    flashes.push({ sprite: sp, age: 0, size: size });
  }

  function updateFlashes(realDt) {
    for (var i = flashes.length - 1; i >= 0; i--) {
      var f = flashes[i];
      f.age += realDt;
      if (f.age > FLASH_LIFE) {
        scene.remove(f.sprite);
        f.sprite.material.dispose();
        flashes.splice(i, 1);
        continue;
      }
      var k = f.age / FLASH_LIFE;
      f.sprite.scale.setScalar(0.5 + f.size * k);
      f.sprite.material.opacity = 1 - k;
    }
  }

  // ---------- Enkaz parçacıkları ----------
  // Çarpışma/patlamalarda saçılan, kütleçekim altında uçan püskürtü.
  var MAX_DEBRIS = 500;
  var debris = [];
  var debrisGeo = new THREE.BufferGeometry();
  var debrisPosArr = new Float32Array(MAX_DEBRIS * 3);
  var debrisColArr = new Float32Array(MAX_DEBRIS * 3);
  debrisGeo.setAttribute("position", new THREE.BufferAttribute(debrisPosArr, 3));
  debrisGeo.setAttribute("color", new THREE.BufferAttribute(debrisColArr, 3));
  debrisGeo.setDrawRange(0, 0);
  var debrisPoints = new THREE.Points(debrisGeo, new THREE.PointsMaterial({
    size: 4, vertexColors: true, transparent: true, opacity: 0.95,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true
  }));
  debrisPoints.frustumCulled = false;
  scene.add(debrisPoints);

  // Parçalar cismin hızıyla gider ve karşıt çiftler hâlinde saçılır: enkazın
  // toplam momentumu cisminkine eşittir (eskiden hızın %40'ıyla geride kalıyordu)
  function spawnDebris(center, baseVel, n, speed, life) {
    for (var i = 0; i + 1 < n && debris.length + 1 < MAX_DEBRIS; i += 2) {
      var u = Math.random() * 2 - 1;
      var phi = Math.random() * Math.PI * 2;
      var s = Math.sqrt(1 - u * u);
      var dir = new THREE.Vector3(s * Math.cos(phi), u, s * Math.sin(phi));
      var v = speed * (0.35 + Math.random());
      for (var sg = -1; sg <= 1; sg += 2) {
        debris.push({
          pos: center.clone().addScaledVector(dir, 4 * sg),
          vel: baseVel.clone().addScaledVector(dir, v * sg),
          life: life * (0.5 + Math.random() * 0.6),
          maxLife: life
        });
      }
    }
  }

  var _dHot = new THREE.Color(0xffcc88), _dCold = new THREE.Color(0x553322), _dCol = new THREE.Color();
  function updateDebris(dt) {
    for (var i = debris.length - 1; i >= 0; i--) {
      var d = debris[i];
      if (dt > 0) {
        d.vel.addScaledVector(accelAt(d.pos), dt);
        d.pos.addScaledVector(d.vel, dt);
        d.life -= dt;
      }
      if (d.life <= 0 || (centralOn && d.pos.length() < R_SUN)) debris.splice(i, 1);
    }
    for (var j = 0; j < debris.length; j++) {
      var dd = debris[j];
      debrisPosArr[j * 3] = dd.pos.x;
      debrisPosArr[j * 3 + 1] = dd.pos.y;
      debrisPosArr[j * 3 + 2] = dd.pos.z;
      var frac = Math.max(0, Math.min(1, dd.life / dd.maxLife));
      _dCol.copy(_dCold).lerp(_dHot, frac);
      debrisColArr[j * 3] = _dCol.r;
      debrisColArr[j * 3 + 1] = _dCol.g;
      debrisColArr[j * 3 + 2] = _dCol.b;
    }
    debrisGeo.setDrawRange(0, debris.length);
    debrisGeo.attributes.position.needsUpdate = true;
    debrisGeo.attributes.color.needsUpdate = true;
  }

  // ---------- Gezegen felaketleri: parçalanma ve Güneş'e düşme ----------
  function orphanMoon(mn) {
    // ebeveynini kaybeden uydu serbest bir cisme dönüşür (meteor gibi izlenir)
    spliceFrom(bodies, mn);
    spliceFrom(moons, mn);
    if (mn.label) { scene.remove(mn.label); disposeTree(mn.label); }
    if (mn.trail) { mn.trail.dispose(); mn.trail = null; }
    if (focusBody === mn) setFocus(null);
    meteors.push({
      // ebeveyn yok olunca ay o anki hızıyla serbest kalır (keyfi tepme yok)
      pos: mn.pos.clone(), vel: mn.vel.clone(),
      mass: mn.m, mesh: mn.mesh,
      trail: new Trail(0xaabbcc, 300, 0.5),
      gridSoft: 0.5,
      gridMass: function () { return this.mass; },
      limit: WORLD_LIMIT,
      prevNearD: Infinity, prevNearBody: null, wasClosing: false
    });
  }

  // other: çarpan cisim (gezegen {m, vel} ya da meteor {mass, vel})
  function explodePlanet(p, intoSun, other) {
    // Açığa çıkan enerji: ½μv² (μ: indirgenmiş kütle, v: GÖRELİ hız).
    // Güneş'e düşüşte, büyütülmüş yüzeyden gerçek yüzeye kalan potansiyel
    // farkı da eklenir (½v² zaten buraya kadarki düşüşü içerir).
    var v = p.vel.length(), mu = p.m;
    if (other) {
      var mo = other.mass || other.m;
      v = p.vel.distanceTo(other.vel);
      mu = p.m * mo / (p.m + mo);
    }
    var E = 0.5 * mu * v * v + (intoSun
      ? G * M_SUN * p.m * Math.max(0, 1 / physR(sunBody) - 1 / Math.max(p.pos.length(), 1)) : 0);
    addFlash(p.pos, intoSun ? 26 : 14);
    addRipple(p.pos, 2.2);
    ripples.push({ x: p.pos.x, y: p.pos.y, z: p.pos.z, t0: simTime + 0.25, amp: 1.5 });
    ripples.push({ x: p.pos.x, y: p.pos.y, z: p.pos.z, t0: simTime + 0.5, amp: 1.0 });
    spawnDebris(p.pos, p.vel, 70, 12 + p.R * 5, 4.5);
    if (intoSun) flare = 1;
    var freed = moons.filter(function (mn) { return mn.parent === p; });
    freed.forEach(orphanMoon);
    removeBody(p);
    var msg = intoSun
      ? "💥 " + p.name + " GÜNEŞ'E ÇARPTI! E ≈ " + fmtExp(E * SI.E, "J") +
        ": güneş parlaması + kütleçekim dalgaları + enkaz bulutu"
      : "💥 " + p.name + " PARÇALANDI! E ≈ " + fmtExp(E * SI.E, "J") +
        ": enkaz güneş yörüngesine saçıldı";
    if (freed.length) msg += " · " + freed.length + " uydu serbest kaldı";
    setEvent(msg);
  }

  // Güneş'i sistemden çıkarır (yerine cisim koymak için)
  function removeSun() {
    if (!centralOn) return;
    centralOn = false;
    scene.remove(sunBody.mesh);
    scene.remove(sunGlow);
    scene.remove(sunHalo);
    if (sunBody.label) scene.remove(sunBody.label);
    sunLight.intensity = 0;
    flare = 0;
    spliceFrom(bodies, sunBody);
    if (focusBody === sunBody) setFocus(null);
    buildSelects();
  }

  function dropIntoSun(p) {
    if (!centralOn) { setEvent("🔥 Güneş yok — düşülecek merkez kalmadı!"); return; }
    if (!p || p === earth || p === sunBody || p.falling || planets.indexOf(p) < 0) return;
    p.falling = true;
    // açısal momentumun büyük kısmı yok edilir → dar elips, Güneş'e dalış;
    // N-cisim entegratörü sayesinde yol boyunca diğer gezegenlerle etkileşir
    p.vel.multiplyScalar(0.22);
    setEvent("🔥 " + p.name + " yörüngesinden koparıldı — düşerken diğer gezegenleri de sürükleyecek!");
  }

  // ---------- Fırlatılabilir/eklenebilir cisim türleri ----------
  var bodyTypeDefs = {
    gezegen:   { R: 4.8,  m: 60,    gm: 280,  gs: 5.7 },
    uydu:      { R: 2.1,  m: 15,    gm: 40,   gs: 2.4 },
    yildiz:    { R: 13.5, m: 0.15 * M_SUN, gm: 1600, gs: 15.6 }, // kırmızı cüce (0.15 M☉)
    karadelik: { R: 4.0,  m: 0.4 * M_SUN,  gm: 3200, gs: 4.2 } // R ≈ 2Gm/c² (gerçek olay ufku!)
  };
  var spawnCounter = 1;
  var dynStarLights = 0;
  var rockPalette = [
    ["#b57042", "#7a4a28"], ["#4a9a8a", "#2f6a5e"], ["#9a6ab5", "#6a4482"],
    ["#5a86c5", "#3a5a8a"], ["#c5b45a", "#8a7c38"]
  ];

  var MAX_BODIES = 24; // v20: 14 → 24 (varsayılan sistemde yalnızca 1 cisim eklenebiliyordu)
  // replacing: var olan bir cismin yerine geçiyorsa sınır uygulanmaz (yoksa
  // sınırdayken Güneş kaldırılıyor, yerine cisim gelmiyordu)
  function createDynamicBody(typeKey, pos, vel, replacing) {
    var td = bodyTypeDefs[typeKey];
    if (!td) return null;
    if (!replacing && planets.length >= MAX_BODIES) {
      setEvent("⚠ Cisim sınırına ulaşıldı (" + MAX_BODIES + ") — önce bir şeyler patlatın!");
      return null;
    }
    // özellikler kullanıcı kaydırıcılarından ("⚙ Yeni kütle/boyut")
    var mUse = Math.max(1e-4, settings.newMass);
    var RUse = typeKey === "karadelik"
      ? bhRadius(mUse) // olay ufku fizikten
      : Math.max(0.1, settings.newSize);
    var names = { gezegen: "Gezegen", uydu: "Küçük Cisim", yildiz: "Yıldız", karadelik: "Kara Delik" };
    // kullanıcı panele isim yazdıysa onu kullan
    var customEl = $("newName");
    var custom = customEl ? customEl.value.trim().slice(0, 20).trim() : "";
    var name = custom || (names[typeKey] + "-" + (spawnCounter++));
    if (custom) customEl.value = "";
    var mesh, labelColor = "#cfe3ff";
    if (typeKey === "yildiz") {
      mesh = new THREE.Mesh(
        new THREE.SphereGeometry(RUse, 32, 24),
        new THREE.MeshBasicMaterial({ map: makeSunTexture() })
      );
      mesh.add(makeGlowSprite("rgba(255,220,140,0.85)", "rgba(255,160,60,0.3)", "rgba(255,120,30,0)", RUse * 6));
      if (dynStarLights < 2) { // ışık kaynağı sınırı
        // Güneş'in yerine geçen yıldız tüm sistemi, diğerleri çevresini
        // aydınlatır (150 birim, 10× ölçekten önceki değerdi)
        mesh.add(centralOn ? new THREE.PointLight(0xffd9a0, 0.9, 1500, 2)
                           : new THREE.PointLight(0xfff2d0, 1.5, 0, 2));
        dynStarLights++;
      }
      labelColor = "#ffd980";
    } else if (typeKey === "karadelik") {
      mesh = makeBHMesh(RUse);
      labelColor = "#c9a0ff";
    } else {
      var cp = rockPalette[Math.floor(Math.random() * rockPalette.length)];
      mesh = new THREE.Mesh(
        new THREE.SphereGeometry(RUse, 32, 24),
        new THREE.MeshStandardMaterial({ map: makeRockyTexture(cp[0], cp[1], 70), roughness: 0.92, metalness: 0 })
      );
    }
    var p = {
      name: name, dat: trSuffix(name, "dat"),
      m: mUse, R: RUse, orbitR: null, // serbest cisim: kart anlık uzaklığı gösterir
      pos: pos.clone(), vel: vel.clone(),
      _a1: new THREE.Vector3(), _a2: new THREE.Vector3(),
      gridSoft: Math.max(0.4, td.gs * (RUse / td.R)),
      gridMass: function () { return td.gm * (this.m / td.m); }, // kara delik yuttukça derinleşir
      mesh: mesh,
      R0: RUse,
      spin: 0.3,
      isBH: typeKey === "karadelik",
      isStar: typeKey === "yildiz",
      fullG: true, // eklenen cisimler tam kütleçekim kuplajıyla etkileşir
      trail: new Trail(typeKey === "karadelik" ? 0xa070ff : typeKey === "yildiz" ? 0xffcc70 : 0x7fb0e8, 260, 0.4),
      posAt: function (t) { return this.pos.clone().addScaledVector(this.vel, t - simTime); },
      update: function (t) {
        this.mesh.position.copy(this.pos);
        this.mesh.rotation.y = t * this.spin;
      }
    };
    mesh.position.copy(p.pos);
    p.label = makeTextSprite(name, labelColor, 80, 20);
    scene.add(p.mesh, p.label);
    bodies.push(p);
    planets.push(p);
    buildSelects();
    return p;
  }

  // ---------- Cismin madde yapısını / türünü yerinde değiştirme ----------
  // kayac | gaz | yildiz | karadelik  → mesh ve bayrakları değiştirir,
  // konum/hız/kütle/yörünge korunur (gezegeni yıldıza ya da kara deliğe çevir)
  // ---------- Kara delik görünümü (v18.2) ----------
  // Olay ufku R = 2GM/c² (görsel c). c bilerek küçük seçildiği için ufuk
  // gerçekte olacağından çok büyüktür; 10⁵ M☉ gibi kütlelerde tüm sistemden
  // büyük çıkıyordu. Çizilen ufuk yumuşak sınırlanır (≈40 M☉'ya kadar birebir).
  var BH_R_MAX = 300;
  function bhRadius(m) {
    var rs = 2 * G * m / (C_LIGHT * C_LIGHT);
    return Math.max(0.3, BH_R_MAX * Math.tanh(rs / BH_R_MAX));
  }
  // Gözlemcinin gördüğü: ufkun ~2.6 katı büyüklükte simsiyah GÖLGE ve onu
  // saran ince, parlak FOTON HALKASI (EHT M87*/Sgr A* görüntüleri). Kamera
  // yönüne dönük sprite; ışığı bükülmüş yığılma diski gölgenin üstüne çizilir.
  var BH_SHADOW_TEX = null;
  function bhShadowTex() {
    if (BH_SHADOW_TEX) return BH_SHADOW_TEX;
    var c = document.createElement("canvas"); c.width = c.height = 256;
    var x = c.getContext("2d");
    var g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0.0, "rgba(0,0,0,1)");
    g.addColorStop(0.47, "rgba(0,0,0,1)");      // gölge (r = 2.6 R_ufuk)
    g.addColorStop(0.505, "rgba(255,236,200,1)"); // foton halkası
    g.addColorStop(0.56, "rgba(255,150,60,0.55)");
    g.addColorStop(0.75, "rgba(160,60,20,0.12)");
    g.addColorStop(1.0, "rgba(0,0,0,0)");
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    BH_SHADOW_TEX = ctex(c);
    return BH_SHADOW_TEX;
  }
  // yığılma diski: içte beyaz-sıcak, dışa doğru soğuyan kızıl gaz
  var BH_DISK_TEX = null;
  function bhDiskTex() {
    if (BH_DISK_TEX) return BH_DISK_TEX;
    var c = document.createElement("canvas"); c.width = c.height = 512;
    var x = c.getContext("2d");
    var g = x.createRadialGradient(256, 256, 0, 256, 256, 256);
    g.addColorStop(0.42, "rgba(255,250,235,1)");
    g.addColorStop(0.5, "rgba(255,200,110,0.95)");
    g.addColorStop(0.68, "rgba(240,110,40,0.6)");
    g.addColorStop(0.88, "rgba(150,40,20,0.2)");
    g.addColorStop(1.0, "rgba(0,0,0,0)");
    x.fillStyle = g; x.fillRect(0, 0, 512, 512);
    // türbülans halkaları
    x.globalCompositeOperation = "destination-out";
    for (var i = 0; i < 60; i++) {
      x.strokeStyle = "rgba(0,0,0," + (0.08 + Math.random() * 0.25) + ")";
      x.lineWidth = 1 + Math.random() * 3;
      x.beginPath(); x.arc(256, 256, 110 + Math.random() * 140, 0, Math.PI * 2); x.stroke();
    }
    BH_DISK_TEX = ctex(c);
    return BH_DISK_TEX;
  }
  function makeBHMesh(R) {
    var mesh = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 24), new THREE.MeshBasicMaterial({ color: 0x000000 }));
    var shadow = new THREE.Sprite(new THREE.SpriteMaterial({ map: bhShadowTex(), transparent: true, depthWrite: false, fog: false }));
    shadow.scale.setScalar(R * 2.6 * 2 / 0.47); // gölge yarıçapı = 2.6 R
    shadow.renderOrder = 1;
    mesh.add(shadow);
    var disk = new THREE.Mesh(new THREE.RingGeometry(R * 3.0, R * 7.0, 96),
      new THREE.MeshBasicMaterial({ map: bhDiskTex(), transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    disk.rotation.x = Math.PI / 2 - 0.35;
    disk.renderOrder = 2; // gölgenin üstünde (merceklenmiş disk görünümü)
    mesh.add(disk);
    return mesh;
  }

  function buildBodyMesh(kind, R) {
    var mesh, disk;
    if (kind === "yildiz") {
      mesh = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 24), new THREE.MeshBasicMaterial({ map: makeSunTexture() }));
      mesh.add(makeGlowSprite("rgba(255,220,140,0.85)", "rgba(255,160,60,0.3)", "rgba(255,120,30,0)", R * 6));
      if (dynStarLights < 3) { mesh.add(new THREE.PointLight(0xffd9a0, 0.9, 0, 2)); dynStarLights++; }
    } else if (kind === "karadelik") {
      mesh = makeBHMesh(R);
    } else if (kind === "gaz") {
      mesh = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 24),
        new THREE.MeshStandardMaterial({ map: makeBandedTexture(["#c8a06a", "#e8d0a8", "#b07850", "#e0c090", "#a06840"]), roughness: 0.9, metalness: 0 }));
    } else { // kayac
      var cp = rockPalette[Math.floor(Math.random() * rockPalette.length)];
      mesh = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 24),
        new THREE.MeshStandardMaterial({ map: makeRockyTexture(cp[0], cp[1], 70), roughness: 0.92, metalness: 0 }));
    }
    return mesh;
  }

  // ---------- Madde türü (v20) ----------
  var GAS_NAMES = { "Jüpiter": 1, "Satürn": 1, "Uranüs": 1, "Neptün": 1 };
  function bodyKind(b) {
    if (!b) return null;
    if (b.isBH) return "karadelik";
    if (b.isStar || b === sunBody) return "yildiz";
    return b.kind || (GAS_NAMES[b.name] ? "gaz" : "kayac");
  }
  // Dönüşümde türün alabileceği en büyük kütle (M☉): en ağır yıldızlar ~20
  // (görsel c ile daha ağırı kendi ufkunun içinde kalır), kahverengi cüce
  // sınırı ~0.075 (≈80 Jüpiter), kayaç ~10⁻⁴ (≈33 Dünya).
  var MORPH_CAP = { yildiz: 20, gaz: 0.075, kayac: 1e-4 };
  function rsSim(m) { return 2 * G * m / (C_LIGHT * C_LIGHT); }
  // türün kütle–yarıçap ilişkisi (görsel ölçekte): anakol yıldızı R ∝ M^0.8 / M^0.57,
  // gaz devleri ~Jüpiter boyu, kayaçlar R ∝ M^0.27
  function morphRadius(kind, m) {
    var x = m / M_SUN0;
    if (kind === "yildiz") return 55 * Math.pow(x, x < 1 ? 0.8 : 0.57);
    if (kind === "gaz") return 5.5 * Math.min(1.1, Math.max(0.35, Math.pow(m / 9534, 0.3)));
    return 0.5 * Math.pow(Math.max(m, 1e-3) / 30, 0.27);
  }

  function morphBody(b, kind, silent) {
    if (!b || b === sunBody) return;
    if (bodyKind(b) === kind) return;
    var newR = b.R, note = "";
    if (kind === "karadelik") newR = bhRadius(b.m); // olay ufku
    else {
      // v20: kara delikten (ya da kendi ufkuna sığmayan cisimden) dönüşüm.
      // Eskiden yarıçap ufuk boyunda kalıyordu → cisim hâlâ r ≤ 2GM/c²
      // olduğu için ilk düzenlemede yeniden kara deliğe çöküyordu.
      var cap = MORPH_CAP[kind] * M_SUN0;
      // kara delikten geliyorsa, kendi ufkuna sığmıyorsa ya da tür için fazla
      // ağırsa (ör. 10 M☉'lik "gaz devi") kütle/yarıçap türe uygun kurulur
      if (b.isBH || b.R <= 1.3 * rsSim(b.m) || b.m > cap) {
        if (b.m > cap) {
          note = " (kütlenin fazlası dışarı atıldı: " + num4(b.m / M_SUN0) + " → " + num4(cap / M_SUN0) + " M☉)";
          b.m = cap;
        }
        newR = Math.max(morphRadius(kind, b.m), 1.3 * rsSim(b.m));
      }
    }
    b.kind = kind;
    var nm = buildBodyMesh(kind, newR);
    nm.position.copy(b.mesh.position);
    nm.rotation.copy(b.mesh.rotation);
    scene.remove(b.mesh);
    disposeTree(b.mesh);
    b.mesh = nm; scene.add(nm);
    b.R = newR; b.R0 = newR; b.heat = 0;
    b.isStar = (kind === "yildiz");
    b.isBH = (kind === "karadelik");
    if (b === focusBody) { syncBodyEditors(b); updateFocusCard(); }
    if (!silent) {
      var msg = { yildiz: "⭐ " + b.name + " bir YILDIZA dönüştü — çekirdekte hidrojen füzyonu başladı!",
                  karadelik: "⚫ " + b.name + " çöküp KARA DELİĞE dönüştü! (r = olay ufku)",
                  gaz: "🪐 " + b.name + " bir gaz devine dönüştü", kayac: "🪨 " + b.name + " kayaç yapıya döndü" }[kind];
      if (msg) setEvent(msg + note);
    }
    staticDirty = true;
  }

  // ---------- Ekleme yarıçapı önizleme halkası ----------
  var addPreview = (function () {
    var pts = [];
    for (var i = 0; i <= 96; i++) {
      var a = (i / 96) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a), 0, Math.sin(a)));
    }
    var geo = new THREE.BufferGeometry().setFromPoints(pts);
    var line = new THREE.Line(geo, new THREE.LineBasicMaterial({
      color: 0x66ff99, transparent: true, opacity: 0
    }));
    line.visible = false;
    scene.add(line);
    return line;
  })();
  var addPreviewT = 0;
  function showAddPreview() {
    addPreview.scale.setScalar(settings.addRadius);
    addPreviewT = 2.2;
  }

  // ---------- Yerleştirme modu önizlemesi ----------
  // İmleç ekliptik düzlemde gezerken, seçilen hız yüzdesine göre
  // ÖNGÖRÜLEN yörünge (daire/elips) canlı çizilir; kaçış hızındaysa
  // işaret kırmızıya döner.
  var PREVIEW_PTS = 96;
  var orbitPreview = (function () {
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array((PREVIEW_PTS + 1) * 3), 3));
    var line = new THREE.Line(geo, new THREE.LineBasicMaterial({
      color: 0x66ff99, transparent: true, opacity: 0.65
    }));
    line.visible = false;
    line.frustumCulled = false;
    scene.add(line);
    return line;
  })();
  var placeMarker = makeGlowSprite("rgba(120,255,150,0.9)", "rgba(60,200,90,0.3)", "rgba(0,0,0,0)", 40, 0.9);
  placeMarker.visible = false;
  scene.add(placeMarker);

  function eclipticPoint(ndcX, ndcY) {
    raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
    var o = raycaster.ray.origin, d = raycaster.ray.direction;
    if (Math.abs(d.y) < 1e-4) return null;
    var t = -o.y / d.y;
    if (t <= 0) return null;
    return o.clone().addScaledVector(d, t);
  }

  // Yörüngelerin merkezi: Güneş; değiştirildiyse sistemdeki en ağır cisim
  // (eskiden Güneş yokken de eski Güneş kütlesi kullanılıyordu)
  // m: yörüngeye girecek cismin kütlesi — ikili yörüngede μ = G(M + m)
  function orbitCenter(m) {
    m = m || 0;
    if (centralOn) return { body: sunBody, pos: ORIGIN, vel: ORIGIN, mu: G * (M_SUN + m), R: R_SUN };
    var best = null;
    planets.forEach(function (p) { if (!best || p.m > best.m) best = p; });
    return best ? { body: best, pos: best.pos, vel: best.vel, mu: G * (best.m + m), R: best.R } : null;
  }

  // Anlık (oskülatör) yörünge öğeleri: yarı büyük eksen a, dışmerkezlik e,
  // bağlıysa periyot. Merkezdeki cismin kendisi için null.
  function orbitElements(b) {
    var c = orbitCenter(b.m);
    if (!c || c.body === b || !b.vel) return null;
    var rv = b.pos.clone().sub(c.pos), vv = b.vel.clone().sub(c.vel);
    var r = rv.length();
    if (r < 1e-6) return null;
    var eps = vv.lengthSq() / 2 - c.mu / r;
    var h2 = rv.cross(vv).lengthSq();
    // 1PN teriminin potansiyeli (yalnız Merkür'e uygulanır)
    if (b.isPrec && centralOn) eps -= c.mu * h2 / (C_PREC * C_PREC * r * r * r);
    var e = Math.sqrt(Math.max(0, 1 + 2 * eps * h2 / (c.mu * c.mu)));
    if (eps >= 0) return { bound: false, e: e };
    var a = -c.mu / (2 * eps);
    return { bound: true, e: e, a: a, T: 2 * Math.PI * Math.sqrt(a * a * a / c.mu) };
  }
  // Noktadaki teğetsel hız: dairesel hızın seçilen yüzdesi
  function orbitalStart(point) {
    var c = orbitCenter(settings.newMass);
    if (!c) return { r: Infinity, minR: 0, vel: new THREE.Vector3() };
    var rel = point.clone().sub(c.pos).setY(0);
    var r = rel.length();
    var v = r > 0 ? Math.sqrt(c.mu / r) * settings.newSpeedPct / 100 : 0;
    return {
      r: r, minR: c.R + 2,
      vel: new THREE.Vector3(-rel.z, 0, rel.x).normalize().multiplyScalar(v).add(c.vel)
    };
  }

  function updatePlacePreview(point) {
    var c = orbitCenter(settings.newMass);
    var rel = c ? point.clone().sub(c.pos).setY(0) : null;
    var r = c ? rel.length() : 0;
    if (!c || r < c.R + 5 || point.length() > 6200) {
      orbitPreview.visible = false;
      placeMarker.visible = false;
      return;
    }
    placeMarker.position.copy(point);
    placeMarker.visible = true;

    var mu = c.mu;
    var v = Math.sqrt(mu / r) * settings.newSpeedPct / 100;
    var inv2a = 2 / r - v * v / mu; // = 1/a
    if (inv2a <= 0.0004) {
      // kaçış (ya da sınırda): bağlı yörünge yok
      orbitPreview.visible = false;
      placeMarker.material.color.setHex(0xff5555);
      return;
    }
    placeMarker.material.color.setHex(0xffffff);
    var a = 1 / inv2a;
    var e = Math.abs(1 - r / a); // teğetsel fırlatma
    var th0 = Math.atan2(rel.z, rel.x);
    var periAtPoint = v * v > mu / r; // hızlıysa nokta enberi, yavaşsa enöte
    var shift = periAtPoint ? th0 : th0 - Math.PI;
    var arr = orbitPreview.geometry.attributes.position.array;
    for (var i = 0; i <= PREVIEW_PTS; i++) {
      var th = (i / PREVIEW_PTS) * Math.PI * 2;
      var rr = a * (1 - e * e) / (1 + e * Math.cos(th));
      var w = th + shift;
      arr[i * 3] = c.pos.x + Math.cos(w) * rr;
      arr[i * 3 + 1] = 0;
      arr[i * 3 + 2] = c.pos.z + Math.sin(w) * rr;
    }
    orbitPreview.geometry.attributes.position.needsUpdate = true;
    orbitPreview.visible = true;
  }

  function placeBodyAt(point) {
    var start = orbitalStart(point);
    var r = start.r, vel = start.vel;
    if (r < start.minR) {
      setEvent(centralOn ? "📍 Güneş'in bu kadar yakınına yerleştirilemez"
                         : "📍 Merkezdeki cismin bu kadar yakınına yerleştirilemez");
      return;
    }
    var type = $("throwType").value;
    if (type === "isik") { setEvent("💡 Işık yerleştirilemez — fırlatın!"); return; }
    if (type === "meteor") {
      launchMeteor(point.clone(), vel, " — buraya yerleştirildi (r=" + fmtLen(r) + ")", settings.newMass);
      return;
    }
    var nb = createDynamicBody(type, point, vel);
    if (nb) {
      setEvent("📍 " + nb.name + " yerleştirildi (r=" + fmtLen(r) +
        ", hız dairesel %" + settings.newSpeedPct + ")");
    }
  }

  // ---------- Meteorlar ----------
  var meteors = [];
  var meteorGeo = new THREE.SphereGeometry(1.2, 16, 12);

  function spawnMeteor() {
    // rastgele hedef: %25 Güneş (varsa), kalanı bir gezegen
    var target = (centralOn && Math.random() < 0.25) || planets.length === 0
      ? sunBody
      : planets[Math.floor(Math.random() * planets.length)];

    var theta = Math.random() * Math.PI * 2;
    var start = new THREE.Vector3(
      Math.cos(theta) * SPAWN_R,
      (Math.random() - 0.5) * 200,
      Math.sin(theta) * SPAWN_R
    );
    // hedefin ileri konumuna nişan al (basit öngörülü atış)
    var speed = settings.meteorSpeed;
    var aim;
    if (target === sunBody) {
      aim = new THREE.Vector3(0, 0, 0);
    } else {
      var tof = start.distanceTo(target.pos) / speed;
      aim = target.posAt(simTime + tof);
    }
    // küçük vuruş parametresi: her atış tam isabet olmasın
    var dirIn = aim.clone().sub(start).normalize();
    var perp = new THREE.Vector3().crossVectors(dirIn, new THREE.Vector3(0, 1, 0)).normalize();
    if (perp.lengthSq() < 0.5) perp.set(1, 0, 0);
    aim.addScaledVector(perp, (Math.random() - 0.5) * 50);

    var vel = aim.sub(start).normalize().multiplyScalar(speed);
    launchMeteor(start, vel, " → hedef: " + target.name +
      " (" + fmtSpeed(speed) + ", " + fmtMass(settings.meteorMass) + ")");
  }

  // mass verilmezse sol paneldeki "Meteor kütlesi" kullanılır
  function launchMeteor(start, vel, desc, mass) {
    mass = mass || settings.meteorMass;
    var mat = new THREE.MeshPhongMaterial({ color: 0xb8895a, emissive: 0xff5522, emissiveIntensity: 0.6 });
    var mesh = new THREE.Mesh(meteorGeo, mat);
    mesh.scale.setScalar(Math.min(4, 0.7 + mass / 40));
    mesh.position.copy(start);
    // sıcak ışıma
    mesh.add(makeGlowSprite("rgba(255,180,90,0.8)", "rgba(255,110,40,0.25)", "rgba(255,80,20,0)", 14, 0.9));
    scene.add(mesh);

    meteors.push({
      pos: start, vel: vel, mass: mass,
      mesh: mesh,
      trail: new Trail(0xff9955, 400, 0.7),
      gridSoft: 0.7,
      gridMass: function () { return this.mass; },
      // fare ile uzaktan fırlatılan meteor sınır dışında doğabilir
      limit: Math.max(WORLD_LIMIT, start.length() + 300),
      prevNearD: Infinity, prevNearBody: null, wasClosing: false
    });
    setEvent("☄ Meteor fırlatıldı" + desc);
  }

  function removeMeteor(i) {
    var m = meteors[i];
    scene.remove(m.mesh);
    disposeTree(m.mesh); // parıltı sprite'ının dokusu da
    m.trail.dispose();
    meteors.splice(i, 1);
  }

  function nearestMassive(p) {
    var best = null, bestD = Infinity;
    if (centralOn) { best = sunBody; bestD = p.length() - R_SUN; }
    for (var i = 0; i < planets.length; i++) {
      var d = p.distanceTo(planets[i].pos) - planets[i].R;
      if (d < bestD) { bestD = d; best = planets[i]; }
    }
    return { body: best, d: bestD };
  }

  // Meteorun son alt adımda değdiği cisim (yoksa null)
  function meteorContact(m, h, lag) {
    if (centralOn && sweptHit(m.pos, m.vel, h, ORIGIN, null, 0, R_SUN + 3)) return { kind: "sun" };
    var i, b;
    for (i = 0; i < planets.length; i++) {
      b = planets[i];
      if (sweptHit(m.pos, m.vel, h, b.pos, b.vel, lag, b.R + 0.15)) return { kind: "planet", body: b };
    }
    for (i = 0; i < moons.length; i++) {
      b = moons[i];
      if (sweptHit(m.pos, m.vel, h, b.pos, b.vel, lag, b.R + 0.15)) return { kind: "moon", body: b };
    }
    for (i = 0; i < satellites.length; i++) {
      b = satellites[i];
      if (sweptHit(m.pos, m.vel, h, b.pos, b.vel, lag, 0.4)) return { kind: "sat", body: b };
    }
    return null;
  }

  function updateMeteors(dt) {
    var SUBSTEPS = Math.max(4, Math.ceil(dt / 0.05)); // dt: en çok 1 sim-saniyelik dilim
    var h = dt / SUBSTEPS;
    for (var i = meteors.length - 1; i >= 0; i--) {
      var m = meteors[i];
      var contact = null;
      if (dt > 0) {
        for (var s = 0; s < SUBSTEPS && !contact; s++) {
          var a1 = accelAt(m.pos, m).clone();
          m.pos.addScaledVector(m.vel, h).addScaledVector(a1, 0.5 * h * h);
          var a2 = accelAt(m.pos, m);
          m.vel.addScaledVector(a1.add(a2), 0.5 * h);
          contact = meteorContact(m, h, dt - (s + 1) * h);
        }
      }
      m.mesh.position.copy(m.pos);
      m.mesh.rotation.x += dt * 3; m.mesh.rotation.y += dt * 2;
      m.trail.push(m.pos);

      // çarpışmalar
      var rSun = m.pos.length();
      if (contact && contact.kind === "sun") {
        addFlash(m.pos, 10 + m.mass / 10);
        addRipple(m.pos, 1.5 + m.mass / 40);
        flare = Math.min(1, flare + 0.3); // küçük güneş parlaması
        absorbIntoSun(m.mass, m.vel);
        setEvent("☀ Meteor Güneş'e düştü — parlama tetiklendi!");
        removeMeteor(i);
        continue;
      }
      var hit = contact && contact.kind === "planet" ? contact.body : null;
      if (hit) {
        if (hit.isBH) {
          absorbInto(hit, m.mass, m.vel); // kara delik meteorun tamamını yutar
          addFlash(m.pos, 2);
          setEvent("⚫ Meteor olay ufkunu aştı — kara delik büyüdü (m=" + hit.m.toFixed(0) + ")");
          removeMeteor(i);
          continue;
        }
        // yeterince ağır meteor küçük bir gezegeni paramparça eder
        if (m.mass >= Math.max(30, hit.m * 2)) {
          removeMeteor(i);
          explodePlanet(hit, false, m);
          continue;
        }
        // ÇARPMANIN CİSME ETKİSİ: kütle katımı, momentum tepmesi, ısınma
        // eskiden: hız, çarpılanın kendi momentumu hesaba katılmadan
        // m·u/(M+m) kadar artırılıyordu (momentum korunmuyordu)
        absorbInto(hit, m.mass * 0.5, m.vel);
        hit.heat = 1;
        addFlash(m.pos, 4 + m.mass / 15);
        addRipple(m.pos, 1 + m.mass / 60);
        spawnDebris(m.pos, hit.vel, 14, 18, 6);
        setEvent("💥 Meteor " + hit.dat + " çarptı! Kütle +" + fmtMass(m.mass * 0.5) +
          ", yüzey közlendi, yörünge tepme aldı");
        removeMeteor(i);
        continue;
      }
      if (contact && contact.kind === "moon") {
        var hitMoon = contact.body;
        addFlash(m.pos, 2.5);
        addRipple(m.pos, 0.6);
        spawnDebris(m.pos, hitMoon.vel, 10, 5, 2);
        setEvent("💥 Meteor " + hitMoon.name + " uydusuna çarptı!");
        removeMeteor(i);
        continue;
      }
      if (contact && contact.kind === "sat") {
        var hitSat = contact.body;
        addFlash(m.pos, 2);
        setEvent("💥 Meteor " + hitSat.name + " uydusunu vurdu!");
        removeSatellite(hitSat);
        removeMeteor(i);
        continue;
      }

      // yakın geçiş: en yakın kütleye yaklaşıp uzaklaşmaya başladığı an
      var near = nearestMassive(m.pos);
      if (near.body && near.body === m.prevNearBody) {
        if (near.d < m.prevNearD) {
          m.wasClosing = true;
        } else if (m.wasClosing && m.prevNearD < near.body.R * 5 + 50) {
          addRipple(m.pos, (0.4 + m.mass / 80) * Math.min(1, 120 / Math.max(m.prevNearD, 10)));
          setEvent("〰 Meteor " + near.body.name + " yakınından geçti (d ≈ " + fmtLen(m.prevNearD) + ") — dalga yayıldı");
          $("iPerigee").textContent = near.body.name + " · " + fmtLen(m.prevNearD);
          m.wasClosing = false;
        }
      } else {
        m.wasClosing = false;
      }
      m.prevNearBody = near.body;
      m.prevNearD = near.d;

      if (rSun > m.limit) {
        setEvent("🌌 Meteor sistemden ayrıldı (" + fmtSpeed(m.vel.length()) + ")");
        removeMeteor(i);
      }
    }
  }

  // ---------- Izgara ve kafes güncelleme ----------

  // kaynaklar her karede yeniden nesne üretmeden, yeniden kullanılan
  // dizilere yazılır (çöp toplayıcı baskısı yok)
  var WSRC_FIELDS = ["x", "y", "z", "a", "S", "hole"];
  var _wsrc = { n: 0, nHole: 0, holes: [] };
  WSRC_FIELDS.forEach(function (f) { _wsrc[f] = new Float64Array(64); });
  // Bir cismin kuyusu: S (büyütülmüş r_s). ex: hafif cisimlere ek abartma;
  // yıldız kütlesine doğru sürekli biçimde 1'e iner, böylece büyüyen bir
  // gezegen yıldıza ya da kara deliğe dönüşürken kuyusu hiç sığlaşmaz.
  var EX_FADE_MASS = 5e-5 * M_SUN; // ≈ Uranüs
  function wellStrength(m, refR) {
    var ex = 1 + (settings.massEx - 1) / (1 + Math.pow(m / EX_FADE_MASS, 0.75));
    var x = CAGE_E * settings.warp * ex * rsSim(m), K = CAGE_K * refR;
    return K * Math.log(1 + x / K);
  }
  function collectWarpSources(center) {
    var S = _wsrc; S.n = 0; S.nHole = 0;
    function push(p, m, R, refR, isHole, a) {
      var st = wellStrength(m, refR);
      if (isHole) st = Math.max(0, st - R); // ufkun kendisi ayrıca, büyütmesiz çizilir
      if (!isHole && !(st >= CAGE_MIN_S * R)) return;
      if (S.n === S.x.length) { // kapasiteyi ikiye katla
        WSRC_FIELDS.forEach(function (f) { var a = new Float64Array(S.n * 2); a.set(S[f]); S[f] = a; });
      }
      var n = S.n++;
      S.x[n] = p.x - center.x; S.y[n] = p.y - center.y; S.z[n] = p.z - center.z;
      S.S[n] = st;
      S.a[n] = a || R;
      S.hole[n] = isHole && settings.warp > 0 ? R : 0;
      if (S.hole[n]) S.holes[S.nHole++] = n;
    }
    for (var i = 0; i < bodies.length; i++) {
      var b = bodies[i];
      if (!(b.m > 0)) continue;
      // Kara deliğin uzak alanı, çökmeden önceki cisminkiyle aynıdır (Birkhoff):
      // kuyu, eski yarıçaptan (yoksa Güneş'in R/r_s = 5.5 oranından) ölçülür.
      if (!b.isBH) b.wellR = b.R;
      else if (!b.wellR) b.wellR = 5.5 * b.R;
      push(b.pos, b.m, b.R, b.isBH ? Math.max(b.R, b.wellR) : (b.R0 || b.R), !!b.isBH, Math.max(b.R, b.wellR));
    }
    for (var j = 0; j < meteors.length; j++) push(meteors[j].pos, meteors[j].mass, 0.5, 0.5, false);
    return S;
  }

  // ---------- Odak / takip sistemi ----------
  // Kamera seçilen cismi izler: hedef her karede cismin konumuna,
  // kamera da cismin yer değiştirmesi kadar kaydırılır — böylece
  // fareyle döndürme/yakınlaşma odaktayken de çalışır.
  var focusBody = null;
  var prevFocusPos = new THREE.Vector3();
  var _fDelta = new THREE.Vector3();
  var focusList = []; // buildSelects doldurur (gezegen yok olunca yeniden kurulur)

  function setFocus(b, jump) {
    focusBody = b;
    if (b) {
      prevFocusPos.copy(b.pos);
      if (jump) {
        var dist = Math.max((b.R || 1) * (b.isBH ? 16 : 9), 1.5); // kara delik: diskiyle birlikte görünsün
        camera.position.copy(b.pos)
          .add(new THREE.Vector3(0.8, 0.42, 0.5).normalize().multiplyScalar(dist));
      }
      controls.target.copy(b.pos);
      $("focusCard").classList.add("show");
      updateFocusCard();
      syncBodyEditors(b);
    } else {
      $("focusCard").classList.remove("show");
    }
    var idx = "-1";
    for (var i = 0; i < focusList.length; i++) {
      if (focusList[i].body === b) { idx = "" + i; break; }
    }
    $("focusSel").value = idx;
  }

  function updateFocusCard() {
    if (!focusBody) return;
    var b = focusBody;
    $("fcName").textContent = b.name;
    updateKindUI(b);
    // aylar analitik; diğerlerinde yörünge anlık konum ve hızdan hesaplanır
    // (eskiden hız/kütle değişse de başlangıç değerleri gösteriliyordu)
    var el = b === sunBody || b.isMoon ? null : orbitElements(b);
    $("fcOrbit").textContent = b.isMoon ? b.parent.name + " + " + fmtLen(b.orbitPhys) + " (görselde büyütülmüş)"
      : !el ? "merkez"
      : el.bound ? (el.a / 580).toFixed(2) + " AU · e=" + el.e.toFixed(2) +
          (b.aAU ? " · gerçek " + b.aAU + " AU" : "")
      : "açık yörünge · e=" + el.e.toFixed(2);
    var v = b.vel ? b.vel.length() : 0;
    $("fcSpeed").textContent = fmtSpeed(v);
    $("fcMass").textContent = fmtMassUnit(b.m);
    $("fcClock").textContent = b === earth ? "referans" : clockRelText(bodyClockRate(b), earthSurfaceRate());

    // ek fizik: periyot, kaçış hızı, yüzey çekimi, Schwarzschild yarıçapı
    var T = null;
    if (b.isMoon) T = 2 * Math.PI / Math.abs(b.omega());
    else if (el && el.bound) T = el.T;
    $("fcPeriod").textContent = T ? fmtTime(T) +
      (b.Treal && Math.abs(b.Treal * 31557600 / (T * SI.T) - 1) > 0.02 ? " sim · gerçek " + b.Treal + " yıl" : "") : el ? "kaçıyor" : "—";
    // yüzey nicelikleri SI kütle, FİZİKSEL yarıçap (görsel büyütme hariç)
    // ve gerçek G ile hesaplanır; kara delikte yarıçap olay ufkudur
    var mKg = b.m * SI.M, rM = b.isBH ? 2 * SI.G * mKg / 9e16 : physR(b) * SI.L;
    $("fcEsc").textContent = fmtExp(Math.sqrt(2 * SI.G * mKg / rM), "m/s");
    $("fcGrav").textContent = fmtExp(SI.G * mKg / (rM * rM), "m/s²");
    $("fcRs").textContent = fmtExp(2 * SI.G * mKg / 9e16, "m"); // c = 3×10⁸ m/s

    // kenardan geçen ışığın sapması (gerçek c ile): GR = 2 × Newton
    var defRad = 4 * SI.G * mKg / (9e16 * rM);
    var defArc = defRad * 206265; // yay-saniye
    $("fcDefl").textContent = "GR " + fmtExp(defArc, "″") + " · Newton " + fmtExp(defArc / 2, "″");

    // Güneş'e düşürme yalnızca gezegenler için (Dünya referans çerçevesi);
    // değiştirme Güneş dahil herkese açık (Dünya hariç)
    $("fcDrop").style.display =
      (centralOn && planets.indexOf(b) >= 0 && b !== earth && !b.falling) ? "inline-block" : "none";
    $("swapBody").style.display = (b !== earth && !b.isMoon && !b.isSat) ? "inline-block" : "none";
  }

  // ---------- Fare ile nişan modu ----------
  // Etkinken tıklanan yöne kameradan meteor/ışık fırlatılır.
  var aimMode = "none";
  function throwTypeName() {
    return {
      meteor: "meteor", isik: "ışık demeti", gezegen: "gezegen",
      uydu: "küçük cisim", yildiz: "yıldız", karadelik: "kara delik"
    }[$("throwType").value] || "cisim";
  }

  function setAimMode(m) {
    aimMode = m;
    $("aimNone").classList.toggle("active", m === "none");
    $("aimOn").classList.toggle("active", m === "throw");
    $("placeOn").classList.toggle("active", m === "place");
    var tv = $("throwType").value;
    $("tbMeteor").classList.toggle("active", m === "throw" && tv === "meteor");
    $("tbLight").classList.toggle("active", m === "throw" && tv === "isik");
    renderer.domElement.style.cursor = m === "none" ? "" : "crosshair";
    if (m !== "place") {
      orbitPreview.visible = false;
      placeMarker.visible = false;
    }
    if (m === "throw") {
      setEvent("🖱 Nişan modu: tıkladığınız yöne " + throwTypeName() + " fırlatılır (Esc = kapat)");
    } else if (m === "place") {
      setEvent("📍 Yerleştirme modu: imleci gezdirin — öngörülen yörünge çizilir; tıklayınca " +
        throwTypeName() + " oraya konur (Esc = kapat)");
    }
  }

  function launchFromMouse(ndcX, ndcY) {
    raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
    var dir = raycaster.ray.direction.clone().normalize();
    var origin = camera.position.clone().addScaledVector(dir, 4);
    var type = $("throwType").value;
    var speed = settings.meteorSpeed;

    // Hedef çözümü: tıklanan CİSİM (öngörülü atış) > tıklanan EKLİPTİK
    // NOKTASI > bakış yönü. Böylece meteor/ışın istenen yere gönderilir.
    var targetBody = null;
    var meshes = focusList.map(function (f) { return f.body.mesh; });
    var hits = raycaster.intersectObjects(meshes, true);
    if (hits.length) {
      var obj = hits[0].object;
      while (obj && !targetBody) {
        for (var fi = 0; fi < focusList.length; fi++) {
          if (focusList[fi].body.mesh === obj) { targetBody = focusList[fi].body; break; }
        }
        obj = obj.parent;
      }
    }
    var projSpeed = type === "isik" ? C_LIGHT : speed;
    var aimPoint = null, aimLabel;
    if (targetBody) {
      var tof = origin.distanceTo(targetBody.pos) / projSpeed;
      aimPoint = targetBody.posAt ? targetBody.posAt(simTime + tof) : targetBody.pos.clone();
      aimLabel = targetBody.name + " (öngörülü atış)";
    } else {
      aimPoint = eclipticPoint(ndcX, ndcY);
      aimLabel = aimPoint ? "nokta r=" + fmtLen(aimPoint.length()) : "bakış yönü";
    }
    var shotDir = aimPoint ? aimPoint.clone().sub(origin).normalize() : dir;

    if (type === "meteor") {
      launchMeteor(origin, shotDir.clone().multiplyScalar(speed),
        " → hedef: " + aimLabel + " · " + fmtSpeed(speed),
        $("creator").classList.contains("open") ? settings.newMass : 0); // panel açıksa oradaki kütle
    } else if (type === "isik") {
      var beam = { remaining: 5, maxDef: 0, absorbed: 0, minB: Infinity };
      var perp = new THREE.Vector3().crossVectors(shotDir, camera.up).normalize();
      if (perp.lengthSq() < 0.5) perp.set(1, 0, 0);
      for (var k = -2; k <= 2; k++) {
        makePhoton(origin.clone().addScaledVector(perp, k * 8), shotDir, beam);
      }
      setEvent("💡 Işık demeti → " + aimLabel);
    } else {
      var nb = createDynamicBody(type, origin, shotDir.clone().multiplyScalar(speed));
      if (nb) setEvent("🖱 " + nb.name + " fırlatıldı → " + aimLabel);
    }
  }

  // Tıklayarak seçim (sürüklemeyle karışmasın diye küçük hareket eşiği)
  var raycaster = new THREE.Raycaster();
  var downXY = null;
  renderer.domElement.addEventListener("pointerdown", function (e) {
    // yalnız sol tuş/dokunma: sağ tuş (kaydırma) atış ya da seçim yapmasın
    downXY = e.button === 0 ? [e.clientX, e.clientY] : null;
  });
  // v20: cisim seçimi ekran uzayında toleranslı — uzaktaki birkaç piksellik
  // gezegenler de imleç ~16 px yakındayken seçilebilir (eskiden tam isabet gerekiyordu)
  var _pv = new THREE.Vector3();
  function pickBody(ndcX, ndcY) {
    raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
    var hits = raycaster.intersectObjects(focusList.map(function (f) { return f.body.mesh; }), true);
    if (hits.length) {
      for (var obj = hits[0].object; obj; obj = obj.parent) {
        for (var i = 0; i < focusList.length; i++) if (focusList[i].body.mesh === obj) return focusList[i];
      }
    }
    var W = viewW(), H = viewH(), px = (ndcX + 1) * W / 2, py = (1 - ndcY) * H / 2;
    var best = null, bestD = 16;
    for (var j = 0; j < focusList.length; j++) {
      var b = focusList[j].body;
      _pv.copy(b.pos).project(camera);
      if (_pv.z > 1) continue; // kameranın arkasında
      var d = Math.hypot((_pv.x + 1) * W / 2 - px, (1 - _pv.y) * H / 2 - py) + (b.isMoon ? 8 : 0); // eşitlikte gezegen öncelikli
      if (d < bestD) { bestD = d; best = focusList[j]; }
    }
    return best;
  }
  var hoverTip = document.createElement("div");
  hoverTip.id = "hoverTip";
  document.body.appendChild(hoverTip);
  var hoverT = 0;
  renderer.domElement.addEventListener("pointermove", function (e) {
    if (aimMode === "none" && !e.buttons) {
      var now = performance.now();
      if (now - hoverT > 60) {
        hoverT = now;
        var f = pickBody((e.clientX / viewW()) * 2 - 1, -(e.clientY / viewH()) * 2 + 1);
        if (f) {
          hoverTip.textContent = f.name;
          hoverTip.style.left = (e.clientX + 14) + "px"; hoverTip.style.top = (e.clientY + 10) + "px";
          hoverTip.classList.add("show");
        } else hoverTip.classList.remove("show");
        renderer.domElement.style.cursor = f ? "pointer" : "";
      }
    } else if (hoverTip.classList.contains("show")) hoverTip.classList.remove("show");
    if (aimMode !== "place") return;
    var pt = eclipticPoint((e.clientX / viewW()) * 2 - 1, -(e.clientY / viewH()) * 2 + 1);
    if (pt) updatePlacePreview(pt);
    else { orbitPreview.visible = false; placeMarker.visible = false; }
  });
  renderer.domElement.addEventListener("pointerup", function (e) {
    if (!downXY) return;
    var dx = e.clientX - downXY[0], dy = e.clientY - downXY[1];
    downXY = null;
    if (dx * dx + dy * dy > 36) return;
    var ndcX = (e.clientX / viewW()) * 2 - 1;
    var ndcY = -(e.clientY / viewH()) * 2 + 1;
    if (aimMode === "place") {
      var pt = eclipticPoint(ndcX, ndcY);
      if (pt) placeBodyAt(pt);
      return;
    }
    if (aimMode === "throw") { launchFromMouse(ndcX, ndcY); return; }
    var f = pickBody(ndcX, ndcY);
    if (!f) { setFocus(null); return; } // boşluğa tıklama = seçimi bırak
    hoverTip.classList.remove("show");
    setFocus(f.body, false);
    setEvent("🎥 Kamera " + f.name + " cismini izliyor (Esc = bırak)");
  });
  // F / Shift+F: sıradaki / önceki cisme odaklan
  function cycleFocus(dir) {
    if (!focusList.length) return;
    var i = -1;
    for (var k = 0; k < focusList.length; k++) if (focusList[k].body === focusBody) i = k;
    var n = focusList[(i + dir + focusList.length) % focusList.length];
    setFocus(n.body, true);
    setEvent("🎥 Kamera " + n.name + " cismini izliyor (Esc = bırak)");
  }

  // ---------- Arayüz ----------
  function $(id) { return document.getElementById(id); }

  var staticDirty = true;

  // metinden ilk sayıyı çeker ("60.9 km/s" → 60.9, "3.34e10 ⊕" → 3.34e10)
  function boxNum(s) {
    var m = (s || "").replace(",", ".").match(/-?\d*\.?\d+(?:e[-+]?\d+)?/i);
    return m ? parseFloat(m[0]) : NaN;
  }
  // kaydırıcı + yazılabilir değer kutusu. fmt: sim→metin, parse: metin→sim (ya da null)
  function bindSlider(id, key, fmt, parse, after) {
    var el = $(id), out = $(id + "V"), isInp = out && out.tagName === "INPUT";
    function str(v) { return fmt ? fmt(v) : v.toFixed(1); }
    function show() { if (isInp) out.value = str(settings[key]); else out.textContent = str(settings[key]); }
    el.addEventListener("input", function () {
      settings[key] = parseFloat(el.value);
      if (!(isInp && document.activeElement === out)) show();
      staticDirty = true;
      if (after) after();
    });
    if (isInp && parse) {
      var commit = function () {
        var v = parse(out.value);
        if (v === null || !isFinite(v)) { show(); return; }
        settings[key] = v;
        el.value = v;   // kaydırıcı aralık dışıysa görsel olarak kırpılır (değer korunur)
        show();
        staticDirty = true;
        if (after) after();
      };
      out.addEventListener("keydown", function (e) { if (e.key === "Enter") { commit(); this.blur(); } });
      out.addEventListener("blur", commit);
    }
    show();
  }
  var pNum = function (s) { var n = boxNum(s); return isFinite(n) ? n : null; };
  bindSlider("timeScale", "timeScale", fmtRate, parseRate, function () {
    if (document.activeElement !== $("tsView")) $("tsView").value = fmtRate(settings.timeScale);
    $("timeScale").value = settings.timeScale;
  });
  bindSlider("warp", "warp", function (v) { return v.toFixed(1) + "×"; }, pNum);
  (function bindMassEx() {
    var el = $("massEx"), out = $("massExV");
    if (!el) return;
    function show() {
      out.value = (settings.massEx === 1 ? T("1× (gerçek)") : num4(settings.massEx) + "×");
    }
    el.value = Math.log10(settings.massEx);
    el.addEventListener("input", function () {
      settings.massEx = Math.pow(10, parseFloat(el.value));
      if (settings.massEx > 0.98 && settings.massEx < 1.02) settings.massEx = 1;
      if (document.activeElement !== out) show();
      staticDirty = true;
    });
    function commit() {
      var n = boxNum(out.value);
      if (isFinite(n) && n > 0) { settings.massEx = n; el.value = Math.log10(n); }
      show(); staticDirty = true;
    }
    out.addEventListener("keydown", function (e) { if (e.key === "Enter") { commit(); this.blur(); } });
    out.addEventListener("blur", commit);
    show();
  })();
  bindSlider("meteorSpeed", "meteorSpeed", function (v) { return vToKms(v).toFixed(1) + " km/s"; },
    function (s) { var n = boxNum(s); return isFinite(n) ? kmsToV(n) : null; });
  bindSlider("meteorMass", "meteorMass", function (v) { return num4(mToEarth(v)) + " ⊕"; },
    function (s) { var n = boxNum(s); return isFinite(n) ? earthToM(n) : null; });
  bindSlider("addRadius", "addRadius", function (v) { return num4(v * SI.L / 1000) + " km"; },
    function (s) { var n = boxNum(s); return isFinite(n) ? n * 1000 / SI.L : null; }, showAddPreview);

  // Kütle kaydırıcıları LOGARİTMİK; limit yok (≈10¹² sim ≈ 2×10³⁵ kg'a kadar)
  var MASS_MIN = 0.1, MASS_MAX = 1e12, MASS_LOG = Math.log(MASS_MAX / MASS_MIN);
  function sliderToMass(v) { return MASS_MIN * Math.exp((v / 100) * MASS_LOG); }
  function massToSlider(m) {
    return 100 * Math.log(Math.max(MASS_MIN, Math.min(MASS_MAX, m)) / MASS_MIN) / MASS_LOG;
  }
  (function bindNewMassLog() {
    var el = $("newMass"), out = $("newMassV");
    function show() { if (document.activeElement !== out) out.value = num4(mToEarth(settings.newMass)) + " ⊕"; }
    el.addEventListener("input", function () {
      settings.newMass = sliderToMass(parseFloat(el.value)); show(); staticDirty = true;
    });
    var commit = function () {
      var n = boxNum(out.value);
      if (isFinite(n)) { settings.newMass = earthToM(n); el.value = massToSlider(settings.newMass); }
      out.value = num4(mToEarth(settings.newMass)) + " ⊕"; staticDirty = true;
    };
    out.addEventListener("keydown", function (e) { if (e.key === "Enter") { commit(); this.blur(); } });
    out.addEventListener("blur", commit);
    el.value = massToSlider(settings.newMass);
    out.value = num4(mToEarth(settings.newMass)) + " ⊕";
  })();

  bindSlider("newSize", "newSize", function (v) { return num4(rToKm(v)) + " km"; },
    function (s) { var n = boxNum(s); return isFinite(n) ? kmToR(n) : null; });
  bindSlider("newSpeedPct", "newSpeedPct", function (v) { return "%" + v.toFixed(0); }, pNum);

  function bindCheck(id, key) {
    $(id).addEventListener("change", function (e) {
      settings[key] = e.target.checked;
      staticDirty = true;
    });
  }
  bindCheck("showLattice", "showLattice");
  bindCheck("showTrails", "showTrails");
  bindCheck("showLabels", "showLabels");
  bindCheck("showMag", "showMag");

  $("showTrails").addEventListener("change", function (e) {
    if (!e.target.checked) {
      bodies.forEach(function (b) { if (b.trail) b.trail.clear(); });
      if (mercury.trail) mercury.trail.clear();
    }
  });

  // Odak ve meteor hedefi menüleri — gezegen listesi değişince yeniden kurulur
  function buildSelects() {
    focusList = centralOn ? [{ name: "Güneş", body: sunBody }] : [];
    planets.forEach(function (p) { focusList.push({ name: p.name, body: p }); });
    moons.forEach(function (mn) {
      focusList.push({
        name: mn.parent === earth ? mn.name : mn.name + " (" + mn.parent.name + ")",
        body: mn
      });
    });

    var fSel = $("focusSel");
    fSel.innerHTML = "";
    var o = document.createElement("option");
    o.value = "-1"; o.textContent = "Serbest";
    fSel.appendChild(o);
    focusList.forEach(function (f, i) {
      var of = document.createElement("option");
      of.value = "" + i; of.textContent = f.name;
      fSel.appendChild(of);
    });
    var cur = "-1";
    for (var ci = 0; ci < focusList.length; ci++) {
      if (focusList[ci].body === focusBody) { cur = "" + ci; break; }
    }
    fSel.value = cur;
  }
  buildSelects();
  $("focusSel").addEventListener("change", function () {
    var i = parseInt($("focusSel").value, 10);
    setFocus(i >= 0 ? focusList[i].body : null, true);
  });

  // Araç çubuğu: ☄/💡 tıklanan yere fare atış modunu açar/kapar
  function toolbarAim(type) {
    var tt = $("throwType");
    if (aimMode === "throw" && tt.value === type) { setAimMode("none"); return; }
    tt.value = type;
    tt.dispatchEvent(new Event("change"));
    setAimMode("throw");
  }
  $("tbMeteor").addEventListener("click", function () { toolbarAim("meteor"); });
  $("tbLight").addEventListener("click", function () { toolbarAim("isik"); });
  $("tbStorm").addEventListener("click", function () {
    if (!centralOn) { setEvent("🌩 Güneş yok — fırtına kaynağı kalmadı!"); return; }
    // manuel fırtına: manyetosferli bir gezegeni hedefle (varsa)
    var magsAlive = magBodies.filter(function (mb) { return planets.indexOf(mb.p) >= 0; });
    launchCME(magsAlive.length ? magsAlive[Math.floor(Math.random() * magsAlive.length)].p : null);
  });

  // Zaman hızı adımları (araç çubuğu − / +)
  // Üstünde yörüngeler doğru çözülemez (Merkür Güneş'e savruluyordu)
  var MAX_RATE = 10 * 31557600 / SI.T; // 10 yıl/sn
  function setTimeScale(v) {
    v = Math.max(0, Math.min(v, MAX_RATE));
    settings.timeScale = v;
    $("timeScale").value = v;
    if (document.activeElement !== $("timeScaleV")) $("timeScaleV").value = fmtRate(v);
    if (document.activeElement !== $("tsView")) $("tsView").value = fmtRate(v);
    staticDirty = true;
  }
  // − / + : o anki hızı yarıya indir / iki katına çıkar
  $("tbSlower").addEventListener("click", function () {
    setTimeScale(settings.timeScale <= 0.0001 ? 0 : settings.timeScale / 2);
  });
  $("tbFaster").addEventListener("click", function () {
    setTimeScale(settings.timeScale <= 0 ? 0.05 : settings.timeScale * 2);
  });
  // yazarak hız: "3 gün", "5 saat", "2 ay", "10 dakika"… (birim → gerçek saniye)
  var RATE_UNITS = { salise: 0.01, saniye: 1, sn: 1, saat: 3600, dakika: 60, dk: 60, "gün": 86400, gun: 86400, ay: 2629800, "yıl": 31557600, yil: 31557600,
    // English (v19)
    cs: 0.01, s: 1, sec: 1, second: 1, seconds: 1, min: 60, minute: 60, minutes: 60, h: 3600, hr: 3600, hour: 3600, hours: 3600,
    d: 86400, day: 86400, days: 86400, mo: 2629800, month: 2629800, months: 2629800, y: 31557600, yr: 31557600, year: 31557600, years: 31557600 };
  function parseRate(str) {
    str = (str || "").toLowerCase().replace(",", ".").trim();
    var m = str.match(/([0-9.]+)\s*([a-zçğıöşü]*)/i);
    if (!m) return null;
    var num = parseFloat(m[1]); if (!isFinite(num)) return null;
    var u = RATE_UNITS[m[2]] || 86400; // birim yazılmazsa gün varsay
    return (num * u) / SI.T; // → timeScale
  }
  function commitRate() {
    var v = parseRate($("tsView").value);
    if (v !== null) setTimeScale(v); else $("tsView").value = fmtRate(settings.timeScale);
  }
  $("tsView").addEventListener("keydown", function (e) { if (e.key === "Enter") { commitRate(); this.blur(); } });
  $("tsView").addEventListener("blur", commitRate);
  $("timeScale").addEventListener("input", function () {
    if (document.activeElement !== $("tsView")) $("tsView").value = fmtRate(settings.timeScale);
  });
  $("tsView").value = fmtRate(settings.timeScale); // ilk yük
  $("aimNone").addEventListener("click", function () { setAimMode("none"); });
  $("aimOn").addEventListener("click", function () { setAimMode("throw"); });
  $("placeOn").addEventListener("click", function () { setAimMode("place"); });

  // tür değişince o türün varsayılan kütle/boyutu kaydırıcılara yüklenir
  var typeDefaults = {
    meteor: { m: 15, R: 1.5 },
    gezegen: { m: 30, R: 0.5 },            // Dünya benzeri
    uydu: { m: 0.37, R: 0.14 },            // Ay benzeri küçük cisim
    yildiz: { m: 0.15 * M_SUN, R: 8.3 },   // kırmızı cüce: 0.15 M☉, 0.15 R☉
    karadelik: { m: 0.4 * M_SUN, R: 4.0 }
  };
  function setCreatorValues(m, R) {
    settings.newMass = m;
    settings.newSize = R;
    $("newMass").value = massToSlider(m);
    $("newMassV").value = num4(mToEarth(m)) + " ⊕";
    $("newSize").value = R;
    $("newSizeV").value = num4(rToKm(R)) + " km";
  }
  function applyTypeDefaults() {
    var d = typeDefaults[$("throwType").value];
    if (d) setCreatorValues(d.m, d.R);
  }
  $("throwType").addEventListener("change", function () {
    applyTypeDefaults();
    if (aimMode !== "none") setAimMode(aimMode); // mod mesajını tazele
  });
  $("fcDrop").addEventListener("click", function () { dropIntoSun(focusBody); });

  // Odaklanılan cismin fizik parametrelerini düzenleme (GÜNEŞ DAHİL).
  // Her değer hem kaydırıcıyla hem de yanındaki kutuya yazıp Enter'a basarak
  // değiştirilebilir. Kütle Dünya kütlesi (⊕), hız km/s, boyut km cinsindendir.
  function setBHRadius(b) {
    b.R = bhRadius(b.m);
    if (b.R0) b.mesh.scale.setScalar(b.R / b.R0);
  }
  function checkCollapse(b) {
    if (!b || b.isBH || b === sunBody) return;
    if (b.R <= 2 * G * b.m / (C_LIGHT * C_LIGHT)) morphBody(b, "karadelik");
  }
  function editApply(b, key, v) {
    if (!b) return;
    if (key === "mass") {
      b.m = Math.max(v, 1e-6);
      if (b === sunBody) M_SUN = b.m;      // merkezi kütle de güncellenir
      // v18.2: kara deliğin ufku kütleyle birlikte değişir (eskiden kütle
      // artırılınca ufuk eski boyutta kalıyor, kara delik görünmüyordu)
      if (b.isBH) setBHRadius(b);
      checkCollapse(b);
    } else if (key === "speed") {
      if (!b.vel) return;
      if (b.vel.lengthSq() < 1e-9) b.vel.set(0, 0, 1);
      b.vel.setLength(Math.max(v, 0.001));
      b.noKeeper = true;
    } else if (key === "size") {
      if (b.isBH) { // ufuk serbest seçilemez: R = 2GM/c²
        setBHRadius(b);
        setEvent("⚫ Kara deliğin boyutu kütlesiyle belirlenir (olay ufku r = 2GM/c²)");
        if (b === focusBody) syncBodyEditors(b);
        staticDirty = true;
        return;
      }
      b.R = Math.max(v, 1e-4);
      if (b === sunBody) R_SUN = b.R;      // Güneş yarıçapı fiziği de güncellenir
      if (b.R0) b.mesh.scale.setScalar(b.R / b.R0);
      checkCollapse(b);
    }
    staticDirty = true;
  }
  // görüntü birimi ↔ sim birimi dönüşümleri
  function mToEarth(m) { return m * SI.M / KG_DUNYA; }
  function earthToM(e) { return e * KG_DUNYA / SI.M; }
  function vToKms(v) { return v * SI.V / 1000; }
  function kmsToV(k) { return k * 1000 / SI.V; }
  // görsel yarıçap ↔ fiziksel km (varsayılan büyütme R_VIS)
  function rToKm(R) { return R * SI.L / 1000 / R_VIS; }
  function kmToR(km) { return km * 1000 * R_VIS / SI.L; }
  // odaktaki cisim kendi büyütmesiyle (cüce gezegenler daha çok büyütülmüş)
  function fRToKm(R) { return R * SI.L / 1000 / visOf(focusBody); }
  function fKmToR(km) { return km * 1000 * visOf(focusBody) / SI.L; }
  function num4(x) {
    if (!isFinite(x)) return "0";
    return (Math.abs(x) >= 1e5 || (x !== 0 && Math.abs(x) < 1e-3))
      ? x.toExponential(2) : String(parseFloat(x.toPrecision(4)));
  }
  // kaydırıcı + yazılabilir değer kutusu bağla
  function bindEditable(slide, val, key, toDisp, fromDisp, fromSlide, toSlide, cur) {
    var sl = $(slide), inp = $(val);
    sl.addEventListener("input", function () {
      if (!focusBody) return;
      var simv = fromSlide(parseFloat(sl.value));
      editApply(focusBody, key, simv);
      if (document.activeElement !== inp) inp.value = num4(toDisp(simv));
      updateFocusCard();
    });
    function commit() {
      if (!focusBody) return;
      var d = parseFloat((inp.value || "").replace(",", "."));
      if (!isFinite(d)) { inp.value = num4(toDisp(cur(focusBody))); return; }
      var simv = fromDisp(d);
      editApply(focusBody, key, simv);
      sl.value = toSlide(simv);
      inp.value = num4(d);
      updateFocusCard();
    }
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { commit(); this.blur(); } });
    inp.addEventListener("blur", commit);
  }
  var idV = function (v) { return v; };
  bindEditable("fcMassEdit", "fcMassEditV", "mass", mToEarth, earthToM, sliderToMass, massToSlider, function (b) { return b.m; });
  bindEditable("fcSpeedEdit", "fcSpeedEditV", "speed", vToKms, kmsToV, idV, idV, function (b) { return b.vel ? b.vel.length() : 0; });
  bindEditable("fcSizeEdit", "fcSizeEditV", "size", fRToKm, fKmToR, idV, idV, function (b) { return b.R; });

  // Madde yapısı / dönüşüm — Güneş dahil (Güneş için merkezi swap ile)
  function applyKind(k) {
    if (!k || !focusBody || bodyKind(focusBody) === k) return;
    if (focusBody === sunBody) {
      $("throwType").value = { kayac: "gezegen", gaz: "gezegen", yildiz: "yildiz", karadelik: "karadelik" }[k];
      executeSwap(sunBody);
    } else {
      morphBody(focusBody, k);
    }
    updateKindUI(focusBody);
  }
  document.querySelectorAll("#fcKinds button").forEach(function (btn) {
    btn.addEventListener("click", function () { applyKind(btn.getAttribute("data-k")); });
  });
  var KIND_BADGE = { kayac: "Kayaç gezegen", gaz: "Gaz devi", yildiz: "Yıldız", karadelik: "Kara delik" };
  function updateKindUI(b) {
    var k = bodyKind(b);
    $("fcKind").textContent = b === sunBody ? "Yıldız" : (KIND_BADGE[k] || "");
    document.querySelectorAll("#fcKinds button").forEach(function (btn) {
      var on = btn.getAttribute("data-k") === k;
      btn.classList.toggle("active", on);
      btn.disabled = on;
    });
    // kara delik: boyut = olay ufku, elle ayarlanamaz
    var bh = !!(b && b.isBH);
    $("fcSizeEdit").disabled = bh; $("fcSizeEditV").disabled = bh;
    $("fcSizeRow").title = bh ? T("Kara deliğin boyutu olay ufkudur — kütleden hesaplanır") : "";
  }

  // odak kartı: kapat / daralt (tercih hatırlanır)
  function pref(k, v) {
    try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; }
  }
  $("fcClose").addEventListener("click", function () { setFocus(null); });
  $("fcCollapse").addEventListener("click", function () {
    pref("gss.fcFull", $("focusCard").classList.toggle("full") ? "1" : "0");
  });
  if (pref("gss.fcFull") === "1") $("focusCard").classList.add("full");

  // sol çubuktan açılan paneller: aynı anda yalnız biri açıktır
  var DRAWERS = { creator: "creatorToggle", ui: "uiToggle", dilation: "dilToggle", help: "helpToggle" };
  function openDrawer(id) {
    var hadCreator = $("creator").classList.contains("open");
    for (var d in DRAWERS) {
      $(d).classList.toggle("open", d === id);
      $(DRAWERS[d]).classList.toggle("active", d === id);
      $(DRAWERS[d]).setAttribute("aria-expanded", d === id);
    }
    if (hadCreator && id !== "creator") setAimMode("none");
  }
  Object.keys(DRAWERS).forEach(function (d) {
    $(DRAWERS[d]).addEventListener("click", function () { openDrawer($(d).classList.contains("open") ? null : d); });
  });
  document.querySelectorAll(".drawer .close").forEach(function (b) {
    b.addEventListener("click", function () { openDrawer(null); });
  });

  function syncBodyEditors(b) {
    $("fcEdit").style.display = b ? "block" : "none";
    if (!b) return;
    $("fcMassEdit").value = massToSlider(b.m);
    $("fcMassEditV").value = num4(mToEarth(b.m));
    var hasVel = !!b.vel && !b.isMoon;
    $("fcSpeedRow").style.display = hasVel ? "" : "none";
    var sp = b.vel ? b.vel.length() : 0;
    $("fcSpeedEdit").value = sp;
    $("fcSpeedEditV").value = num4(vToKms(sp));
    $("fcSizeEdit").value = b.R;
    $("fcSizeEditV").value = num4(fRToKm(b.R));
    updateKindUI(b);
  }
  $("resetSim").addEventListener("click", function () { location.reload(); });

  // Yörüngeye yeni cisim ekleme
  $("addOrbit").addEventListener("click", function () {
    var type = $("throwType").value;
    if (type === "isik") {
      setEvent("💡 Işık yörüngede duramaz — ışık hızında kaçar!");
      return;
    }
    // odaktaki gezegene ay ekleme
    if (type === "uydu" && focusBody && planets.indexOf(focusBody) >= 0 && !focusBody.isBH) {
      makeMoonBody({
        parentIdx: planets.indexOf(focusBody),
        name: "Uydu-" + (spawnCounter++),
        r: focusBody.R * 2.2 + Math.random() * focusBody.R * 2,
        R: 0.12 + Math.random() * 0.1,
        m: 0.37, gm: 5, // Ay kütlesi; periyot Kepler'den (ebeveynin gerçek kütlesi)
        incDeg: Math.random() * 25,
        phase: Math.random() * 6.28,
        base: "#b8b0a0", spot: "#807868"
      });
      buildSelects();
      setEvent("🌑 " + focusBody.name + " çevresine yeni uydu eklendi");
      return;
    }
    // konum: kullanıcının seçtiği yarıçap ("Ekleme yarıçapı" kaydırıcısı)
    var r = settings.addRadius;
    var ang = Math.random() * Math.PI * 2;
    var pos = new THREE.Vector3(Math.cos(ang) * r, 0, Math.sin(ang) * r);
    var center = orbitCenter();
    if (center) pos.add(center.pos);
    var vel = orbitalStart(pos).vel; // "⚙ Hız" yüzdesi burada da geçerli
    var how = " (r=" + fmtLen(r) + ", hız dairesel %" + settings.newSpeedPct + ")";
    showAddPreview();
    if (type === "meteor") {
      launchMeteor(pos, vel, " — yörüngeye kondu" + how, settings.newMass);
    } else {
      var nb = createDynamicBody(type, pos, vel);
      if (nb) setEvent("➕ " + nb.name + " yörüngeye eklendi" + how);
    }
  });

  // Odaktaki cismi değiştirme (konum + hız korunur). GÜNEŞ DAHİL:
  // merkez yıldız da değiştirilebilir — merkezi kütle kalkar, yerine
  // konan cisim N-cisim dinamiğine katılır. Düğme bir iletişim kutusu
  // açar: tür, isim, kütle ve boyut orada seçilir.
  function executeSwap(old) {
    var type = $("throwType").value;
    if (type === "isik") { setEvent("💡 Bir cisim ışıkla değiştirilemez!"); return; }
    if (old === sunBody && centralOn) {
      removeSun();
      if (type === "meteor") {
        launchMeteor(new THREE.Vector3(), new THREE.Vector3(), " — Güneş meteora dönüştü");
        return;
      }
      var sb = createDynamicBody(type, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0), true);
      if (sb) {
        setFocus(sb, false);
        setEvent("🔁 GÜNEŞ → " + sb.name + "! Merkezi kütle değişti — tüm yörüngeler yeni dengeye savrulacak");
      }
      return;
    }
    if (!old || planets.indexOf(old) < 0) {
      setEvent("🔁 Önce değiştirilecek bir cisme odaklanın");
      return;
    }
    if (old === earth) {
      setEvent("🔁 Dünya değiştirilemez — referans çerçevesi");
      return;
    }
    var pos = old.pos.clone(), vel = old.vel.clone(), oldName = old.name;
    if (type === "meteor") {
      moons.filter(function (mn) { return mn.parent === old; }).forEach(orphanMoon);
      removeBody(old);
      launchMeteor(pos, vel, " — " + oldName + " meteora dönüştü");
      return;
    }
    var nb = createDynamicBody(type, pos, vel, true);
    if (!nb) return;
    // ayları yeni cisme bağla
    moons.forEach(function (mn) { if (mn.parent === old) mn.parent = nb; });
    removeBody(old);
    setFocus(nb, false);
    setEvent("🔁 " + oldName + " → " + nb.name + " (aylar yeni cisme bağlandı)");
  }

  // Değiştirme iletişim kutusu: hangi cisim, hangi özelliklerle?
  var swapTarget = null;
  function openSwapModal() {
    var b = focusBody;
    if (!b || (planets.indexOf(b) < 0 && !(b === sunBody && centralOn))) {
      setEvent("🔁 Önce değiştirilecek bir cisme odaklanın");
      return;
    }
    if (b === earth) {
      setEvent("🔁 Dünya değiştirilemez — referans çerçevesi");
      return;
    }
    swapTarget = b;
    $("swapTitle").textContent = b.name + " yerine ne koyalım?";
    applySwapDefaults();
    $("swapModal").classList.add("open");
  }
  function swapMassStr(sim) { return num4(mToEarth(sim)) + " ⊕"; }
  function swapSizeStr(sim) { return num4(rToKm(sim)) + " km"; }
  function applySwapDefaults() {
    var d = typeDefaults[$("swapType").value];
    if (!d) return;
    $("swapMass").value = massToSlider(d.m);
    $("swapMassV").value = swapMassStr(d.m);
    $("swapSize").value = d.R;
    $("swapSizeV").value = swapSizeStr(d.R);
  }
  $("swapBody").addEventListener("click", openSwapModal);
  $("swapType").addEventListener("change", applySwapDefaults);
  $("swapMass").addEventListener("input", function () {
    if (document.activeElement !== $("swapMassV")) $("swapMassV").value = swapMassStr(sliderToMass(parseFloat(this.value)));
  });
  $("swapSize").addEventListener("input", function () {
    if (document.activeElement !== $("swapSizeV")) $("swapSizeV").value = swapSizeStr(parseFloat(this.value));
  });
  (function () {
    var mb = $("swapMassV");
    var cm = function () {
      var n = boxNum(mb.value);
      if (isFinite(n)) $("swapMass").value = massToSlider(earthToM(n));
      mb.value = swapMassStr(sliderToMass(parseFloat($("swapMass").value)));
    };
    mb.addEventListener("keydown", function (e) { if (e.key === "Enter") { cm(); this.blur(); } });
    mb.addEventListener("blur", cm);
    var sb = $("swapSizeV");
    var cs = function () {
      var n = boxNum(sb.value);
      if (isFinite(n)) $("swapSize").value = kmToR(n);
      sb.value = swapSizeStr(parseFloat($("swapSize").value));
    };
    sb.addEventListener("keydown", function (e) { if (e.key === "Enter") { cs(); this.blur(); } });
    sb.addEventListener("blur", cs);
  })();
  $("swapCancel").addEventListener("click", function () {
    $("swapModal").classList.remove("open");
    swapTarget = null;
  });
  $("swapConfirm").addEventListener("click", function () {
    $("swapModal").classList.remove("open");
    if (!swapTarget) return;
    // seçilen özellikleri oluşturucu durumuna aktar ve değiştir
    setCreatorValues(sliderToMass(parseFloat($("swapMass").value)), parseFloat($("swapSize").value));
    var t = $("swapType").value;
    $("throwType").value = t;
    if (t === "meteor") settings.meteorMass = Math.min(60, settings.newMass);
    $("newName").value = $("swapName").value;
    $("swapName").value = "";
    executeSwap(swapTarget);
    swapTarget = null;
  });

  $("pauseBtn").addEventListener("click", function () {
    settings.paused = !settings.paused;
    this.textContent = settings.paused ? "▶" : "⏸";
  });
  $("resetCam").addEventListener("click", function () {
    setFocus(null);
    camera.position.set(3350, 1700, 2600); // v18.1: tam köşegen değil → kafes çizgileri ekran ortasında üst üste binmez
    controls.target.set(0, 0, 0);
  });
  // Olay geçmişi: felaket zincirlerinde tek satır anında eziliyordu;
  // son 3 olay görünür kalır (en yenisi üstte, eskiler soluk)
  var eventLog = [], eventTimer = 0;
  function escHtml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function setEvent(msg) {
    eventLog.unshift(msg);
    if (eventLog.length > 3) eventLog.pop();
    var el = $("iEvent");
    el.innerHTML = eventLog.map(function (m, i) {
      return i === 0 ? escHtml(m) : '<span class="evOld">' + escHtml(m) + "</span>";
    }).join("<br>");
    el.classList.remove("idle");
    clearTimeout(eventTimer);
    eventTimer = setTimeout(function () { el.classList.add("idle"); eventLog.length = 0; }, 9000);
  }

  var infoTimer = 0, fpsFrames = 0, fpsTimer = 0;
  function updateInfo(dt) {
    fpsFrames++;
    fpsTimer += dt;
    if (fpsTimer >= 0.5) {
      $("iFps").textContent = Math.round(fpsFrames / fpsTimer);
      fpsFrames = 0; fpsTimer = 0;
    }
    infoTimer += dt;
    if (infoTimer < 0.2) return;
    infoTimer = 0;
    $("iTime").textContent = fmtTime(simTime);
    $("iDate").textContent = fmtDate(simTime);
    $("iMeteors").textContent = meteors.length;
    updateFocusCard();
  }

  window.addEventListener("keydown", function (e) {
    // Esc, yazı alanındayken de açık pencereyi kapatır
    var modalOpen = $("swapModal").classList.contains("open");
    var typing = e.target.tagName === "SELECT" || (e.target.tagName === "INPUT" && e.target.type !== "range");
    if (typing && !(e.key === "Escape" && modalOpen)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return; // tarayıcı kısayolları
    if (modalOpen && e.key !== "Escape") return;
    if (e.code === "Space") { e.preventDefault(); $("pauseBtn").click(); }
    else if (e.key === "Escape") {
      if (modalOpen) {
        $("swapModal").classList.remove("open");
        swapTarget = null;
      } else {
        // önce nişanı/paneli kapat, sonra seçimi bırak
        if (aimMode !== "none") setAimMode("none");
        else if (document.querySelectorAll(".drawer.open").length) openDrawer(null);
        else setFocus(null);
      }
    }
    else if (e.key === "m" || e.key === "M") spawnMeteor();
    else if (e.key === "l" || e.key === "L") spawnLightBeam();
    else if (e.key === "r" || e.key === "R") $("resetCam").click();
    else if (e.key === "f" || e.key === "F") cycleFocus(e.shiftKey ? -1 : 1);
  });

  window.addEventListener("resize", function () {
    camera.aspect = viewW() / viewH();
    camera.updateProjectionMatrix();
    renderer.setSize(viewW(), viewH());
    refreshLodK();
  });

  // ---------- Ana döngü ----------
  var simTime = 0;
  var lastReal = performance.now();
  var dtEma = 0.016, frameNo = 0, warmT = 0, slowT = 0; // uyarlanabilir kalite için kare süresi ortalaması

  // Fizik küçük dilimlerle ilerler: 64× hızda bir kare ≈3 sim-saniyedir ve
  // tek hamlede atlanınca cisimler çarpışmadan birbirinin içinden geçiyordu.
  var MAX_SLICE = 0.1, MAX_SLICES = 64;
  function stepPhysics(dt) {
    var n = Math.min(MAX_SLICES, Math.max(1, Math.ceil(dt / MAX_SLICE - 1e-9)));
    n = Math.max(n, Math.ceil(dt)); // dilim hiçbir zaman 1 sim-saniyeyi aşmaz (Merkür turunun 1/135'i)
    var h = dt / n;
    var hMax = Math.max(0.004, dt / 100); // kare başına ~100 Verlet adımı
    for (var s = 0; s < n; s++) {
      simTime += h;
      // N-cisim: tüm gezegenler + eklenen cisimler birbirini çeker
      integratePlanets(h, hMax);
      handlePlanetCollisions(h);
      // gövdeler sırayla: Güneş, gezegenler(mesh), aylar, uydular
      for (var bi = 0; bi < bodies.length; bi++) {
        if (bodies[bi].update(simTime, h) === false) {
          removeSatellite(bodies[bi]);
          bi--;
        }
      }
      updateMeteors(h);
      updatePhotons(h);
    }
  }

  function tick(forcedDt) {
    var now = performance.now();
    var rawDt = forcedDt !== undefined ? forcedDt : Math.min((now - lastReal) / 1000, 0.05);
    lastReal = now;

    if (!settings.paused) {
      var dt = rawDt * settings.timeScale;
      stepPhysics(dt);
      updateDebris(dt);
      updateCMEs(dt);
      flare = Math.max(0, flare * (1 - 0.9 * dt));
      pruneRipples();

      // çarpma ısısı sönümü (yüzey közlenmesi)
      for (var hi = 0; hi < planets.length; hi++) {
        var hp = planets[hi];
        if (hp.heat) {
          hp.heat = Math.max(0, hp.heat - dt * 0.15);
          if (hp.mesh.material.emissive) {
            hp.mesh.material.emissive.setRGB(hp.heat * 0.7, hp.heat * 0.28, hp.heat * 0.05);
          }
          if (hp.heat === 0 && hp.mesh.material.emissive) hp.mesh.material.emissive.setRGB(0, 0, 0);
        }
      }

      updateBelts(dt);

      // ikiz saat (v18): odaktaki cismin Dünya yüzeyine göre birikmiş
      // öz-zaman farkı. Eskiden yalnız İYU izleniyordu; yapay uydular
      // kaldırılınca gösterge hep +0.00 s'de kalıyordu.
      if (tauBody && tauBody === focusBody && tauBody.vel) {
        tauDelta += (bodyClockRate(tauBody) - (earthSurfaceRate() || 1)) * dt;
      }

      if (settings.showTrails) {
        bodies.forEach(function (b) {
          if (b.trail) b.trail.push(b.pos, (b.isMoon || b.isSat) ? 1.5 : 6);
        });
      }
    }
    updateFlashes(settings.paused ? 0 : rawDt);
    updateFadingTrails();
    // manyetosferler yalnızca cisimler hareket ederken (ya da bir ayar
    // değiştiyse) yeniden kurulur — duraklamada 3 geometri boşuna
    // yeniden hesaplanmıyordu
    if (!settings.paused || staticDirty) {
      updateMagnetospheres(settings.paused ? 0 : rawDt * settings.timeScale);
    }

    // ekleme yarıçapı önizlemesi sönümü
    if (addPreviewT > 0) {
      addPreviewT -= rawDt;
      addPreview.visible = addPreviewT > 0;
      addPreview.material.opacity = Math.min(0.55, Math.max(0, addPreviewT * 0.5));
    }

    // uyarlanabilir kalite: kare süresi uzarsa kafes her iki karede bir
    // güncellenir (fizik tam hızda kalır)
    dtEma = dtEma * 0.95 + rawDt * 0.05;
    frameNo++;
    var skipHeavy = dtEma > 0.024 && (frameNo % 2 === 1) && !staticDirty;
    if (settings.showLattice) updateLattice(!settings.paused && !skipHeavy, staticDirty);
    staticDirty = false;
    cageGroup.visible = settings.showLattice;
    orbitGuides.forEach(function (l) { l.visible = settings.showTrails; });
    if (mercury.trail) mercury.trail.line.visible = settings.showTrails;

    var camToEarth = camera.position.distanceTo(earth.pos);
    bodies.forEach(function (b) {
      applyLOD(b);
      if (b.trail) b.trail.line.visible = settings.showTrails;
      if (b.label) {
        var vis = settings.showLabels;
        if (b.isSat) vis = vis && camToEarth < 300;
        else if (b.isMoon) vis = vis && camera.position.distanceTo(b.parent.pos) < 700;
        b.label.visible = vis;
        if (vis) {
          var lh = fitLabel(b.label, b.pos, b.isSat || b.isMoon ? 0 : LABEL_MIN);
          b.label.position.copy(b.pos);
          b.label.position.y += (b.R || 0.6) * 1.15 + lh * 0.6;
        }
      }
    });
    kuiperLabel.visible = settings.showLabels;
    meteors.forEach(function (m) { m.trail.line.visible = true; });

    // odak takibi: kamerayı cismin yer değiştirmesiyle birlikte taşı
    if (focusBody) {
      _fDelta.copy(focusBody.pos).sub(prevFocusPos);
      camera.position.add(_fDelta);
      controls.target.copy(focusBody.pos);
      prevFocusPos.copy(focusBody.pos);
    }

    updateInfo(rawDt);
    updateDilation(rawDt);
    controls.update();
    // uyarlanabilir çözünürlük (v18): yüksek DPI ekranda kare süresi
    // 3 sn boyunca 33 ms'yi aşarsa piksel oranı 1×'e iner (tek seferlik)
    if (!document.hidden) {
      warmT += rawDt;
      slowT = (warmT > 5 && dtEma > 0.033) ? slowT + rawDt : 0;
      if (slowT > 3 && renderer.getPixelRatio() > 1) {
        renderer.setPixelRatio(1);
        setEvent("⚙ Akıcılık için çizim çözünürlüğü 1× piksel oranına düşürüldü");
      }
    }
    // gizli/küçültülmüş pencerede çizim yok (fizik yedek zamanlayıcıyla sürer)
    if (!contextLost && !document.hidden) renderer.render(scene, camera);
  }

  function animate() {
    requestAnimationFrame(animate);
    tick();
  }

  // Konsoldan test/hata ayıklama kancası
  window.__sim = {
    camera: camera,
    target: function () { return controls.target; },
    setFocus: setFocus,
    raycaster: raycaster,
    planets: planets,
    moons: moons,
    dropIntoSun: dropIntoSun,
    createDynamicBody: createDynamicBody,
    belts: function () { return { asteroit: asteroidBelt.count, kuiper: kuiperBelt.count }; },
    getFocusList: function () { return focusList; },
    launchMeteor: launchMeteor, launchCME: launchCME, // test/hata ayıklama
    getMeteors: function () { return meteors; },
    getPhotons: function () { return photons; },
    getDebris: function () { return debris; },
    makePhoton: makePhoton,
    // kafesi istenen merkez ve yarı-boyla hemen çözer (dünya koordinatında):
    // base = düz uzaydaki adres, pos = çizilen yer (dalgasız), drawn = ekrana giden
    lattice: function (center, half) {
      center = center || ORIGIN;
      var c = makeCage(), S = collectWarpSources(center);
      cageGroup.remove(c.lines);
      c.half = half || CAGE_HALF;
      for (var i = 0; i < c.pos.length; i++) c.pos[i] = c.unit[i] * c.half;
      solveCage(c, S, center, false);
      var keep = [], C = [center.x, center.y, center.z];
      for (var v = 0; v < c.count; v++) if (c.fade[v] > 0) keep.push(3 * v, 3 * v + 1, 3 * v + 2);
      function pick(fn) { return Float64Array.from(keep, function (q) { return fn(q) + C[q % 3]; }); }
      return {
        base: pick(function (q) { return c.unit[q] * c.half; }), pos: pick(function (q) { return c.pos[q]; }),
        drawn: pick(function (q) { return c.arr[q]; }), src: S, c: C_LIGHT, addRipple: addRipple,
        view: function () { return cages.map(function (g) { return { half: g.half, opacity: g.lines.material.opacity, center: cageCenter.clone() }; }); },
        wave: function (x, y, z) { waveShift(ripples[ripples.length - 1], x, y, z); return [_wx, _wy, _wz]; }
      };
    },
    memory: function () { return renderer.info.memory; }, // sızıntı denetimi
    sun: function () { return sunBody; }, editApply: editApply, // test: fizik düzenleme
    tick: tick // test: sabit dt ile elle adım at
  };

  setTimeout(spawnMeteor, 1500);
  animate();

  // rAF kısıtlanırsa (arka plan / örtülü pencere) simülasyonu düşük
  // tempoda canlı tutan yedek zamanlayıcı; rAF çalışırken devreye girmez.
  setInterval(function () {
    if (performance.now() - lastReal > 250) tick();
  }, 250);
})();
