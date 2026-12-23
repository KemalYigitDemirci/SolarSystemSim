/* =========================================================
   Güneş Sistemi Uzay-Zaman Simülasyonu — Genel Görelilik
   Güneş'ten Kuiper Kuşağı'na: gezegenler, Ay, yapay uydular,
   meteorlar ve ışığın bükülmüş uzay-zamanla etkileşimi.
   ========================================================= */

(function () {
  "use strict";

  // ---------- Temel sabitler (simülasyon birimleri, G = 1) ----------
  // 10× ölçek: mesafeler ×10, cisim yarıçapları ×3, hız türü sabitler
  // ÷√10 (kendine-benzer Kepler ölçeklemesi — periyot ×31.6, SI çapası korunur)
  var G = 1;
  var M_SUN = 20000;
  var R_SUN = 27;
  var C_LIGHT = 63;    // fotonlar ve zaman genişlemesi için (abartılı küçük)
  var C_PREC = 120;    // Merkür devinimi için ayrı abartı katsayısı
  var WORLD_LIMIT = 8000;
  var SPAWN_R = 3300;

  // ---------- SI birim dönüşümü ----------
  // Çapa: Dünya. 30 sim-kütle = 5.97e24 kg; 58 birim = 1 AU; Dünya
  // periyodu (≈19.6 sim-s) = 1 yıl. Bu çapayla Dünya'nın yörünge hızı
  // kendiliğinden gerçek değerine (29.8 km/s) düşer.
  var SI = {
    M: 1.99e23,   // kg / sim-kütle
    L: 2.58e8,    // m / birim (580 birim = 1 AU)
    T: 50825,     // s / sim-saniye (Dünya periyodu 621 sim-s = 1 yıl)
    G: 6.674e-11
  };
  SI.V = SI.L / SI.T;            // m/s / (birim/s)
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

  // Özel ada Türkçe hâl eki: "dat" → Mars'a, "loc" → Jüpiter'de
  // (ünlü uyumu, kaynaştırma ve sert ünsüz kuralıyla; rakamlar okunuşuyla)
  var DIGIT_WORDS = ["sıfır", "bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz"];
  function trSuffix(name, kind) {
    var last = name.slice(-1);
    var word = /[0-9]/.test(last) ? DIGIT_WORDS[+last] : name.toLocaleLowerCase("tr");
    var vowels = word.match(/[aeıioöuü]/g);
    var a = vowels && "aıou".indexOf(vowels[vowels.length - 1]) >= 0 ? "a" : "e";
    if (kind === "loc") return name + "'" + (/[fstkçşhp]$/.test(word) ? "t" : "d") + a;
    return name + "'" + (/[aeıioöuü]$/.test(word) ? "y" : "") + a;
  }

  // EARTH_MASS: uydu/ay yörünge hızları için sözde-kütle (görsel canlılık);
  // gezegenlerin DİNAMİK kütleleri artık gerçekçi oranlara yakındır (~10-30×
  // gerçek oran) — tam N-cisim kuplajının kararlı kalabilmesinin tek yolu bu.
  var EARTH_MASS = 32400, EARTH_RADIUS = 4.8; // sözde-kütle ×27 (uydu hızları ölçekle korunur)

  // ---------- Ayarlar ----------
  var settings = {
    timeScale: 1.0,
    warp: 1.0,
    cageGlow: 0.35,   // kafes çizgilerinin saydamlığı
    massEx: 3.0,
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
  var camera = new THREE.PerspectiveCamera(55, viewW() / viewH(), 1, 120000);
  camera.position.set(3000, 1700, 3000);

  var renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(viewW(), viewH());
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  // sinemasal renk: sRGB çıkış + ACES ton eşleme
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;
  document.body.appendChild(renderer.domElement);

  // tuval dokuları için sRGB kodlamalı yardımcı
  function ctex(c) {
    var t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  var controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxDistance = 18000;
  controls.minDistance = 30;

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

  // ---------- Prosedürel dokular ----------
  function makeRockyTexture(base, spot, nSpots) {
    var c = document.createElement("canvas"); c.width = 256; c.height = 128;
    var x = c.getContext("2d");
    x.fillStyle = base; x.fillRect(0, 0, 256, 128);
    x.fillStyle = spot;
    for (var i = 0; i < nSpots; i++) {
      x.globalAlpha = 0.15 + Math.random() * 0.35;
      x.beginPath();
      x.ellipse(Math.random() * 256, Math.random() * 128,
                2 + Math.random() * 14, 2 + Math.random() * 7,
                Math.random() * Math.PI, 0, Math.PI * 2);
      x.fill();
    }
    x.globalAlpha = 1;
    return ctex(c);
  }

  function makeBandedTexture(colors) {
    var c = document.createElement("canvas"); c.width = 256; c.height = 128;
    var x = c.getContext("2d");
    var bandH = 128 / colors.length;
    for (var i = 0; i < colors.length; i++) {
      x.fillStyle = colors[i];
      x.fillRect(0, i * bandH, 256, bandH + 1);
    }
    // bant sınırlarına hafif dalga
    x.globalAlpha = 0.25;
    for (var j = 0; j < 40; j++) {
      x.fillStyle = colors[Math.floor(Math.random() * colors.length)];
      x.beginPath();
      x.ellipse(Math.random() * 256, Math.random() * 128, 10 + Math.random() * 25, 2 + Math.random() * 3, 0, 0, Math.PI * 2);
      x.fill();
    }
    x.globalAlpha = 1;
    return ctex(c);
  }

  function makeEarthTexture() {
    var c = document.createElement("canvas"); c.width = 512; c.height = 256;
    var x = c.getContext("2d");
    x.fillStyle = "#1a4d8f"; x.fillRect(0, 0, 512, 256);
    for (var i = 0; i < 90; i++) {
      x.fillStyle = Math.random() < 0.75 ? "#2e7d43" : "#8a6d3b";
      x.beginPath();
      x.ellipse(Math.random() * 512, 40 + Math.random() * 176,
                8 + Math.random() * 40, 5 + Math.random() * 18,
                Math.random() * Math.PI, 0, Math.PI * 2);
      x.fill();
    }
    x.fillStyle = "rgba(240,248,255,0.9)";
    x.fillRect(0, 0, 512, 14); x.fillRect(0, 242, 512, 14);
    x.fillStyle = "rgba(255,255,255,0.25)";
    for (var j = 0; j < 60; j++) {
      x.beginPath();
      x.ellipse(Math.random() * 512, Math.random() * 256, 10 + Math.random() * 30, 3 + Math.random() * 6, 0, 0, Math.PI * 2);
      x.fill();
    }
    return ctex(c);
  }

  function makeSunTexture() {
    var c = document.createElement("canvas"); c.width = 256; c.height = 128;
    var x = c.getContext("2d");
    x.fillStyle = "#ffcc44"; x.fillRect(0, 0, 256, 128);
    for (var i = 0; i < 80; i++) {
      x.fillStyle = Math.random() < 0.5 ? "#ffe080" : "#ff9922";
      x.globalAlpha = 0.3;
      x.beginPath();
      x.arc(Math.random() * 256, Math.random() * 128, 3 + Math.random() * 15, 0, Math.PI * 2);
      x.fill();
    }
    x.globalAlpha = 1;
    var t = ctex(c);
    t.wrapS = THREE.RepeatWrapping; // yüzey akış animasyonu için
    return t;
  }

  function makeTextSprite(text, color, w, h) {
    var c = document.createElement("canvas"); c.width = 256; c.height = 64;
    var x = c.getContext("2d");
    // uzun özel adlar tuvale sığana kadar küçültülür (eskiden kırpılıyordu)
    var px = 34;
    do {
      x.font = "bold " + px + "px Segoe UI, sans-serif";
      px -= 2;
    } while (px > 12 && x.measureText(text).width > 244);
    x.textAlign = "center"; x.textBaseline = "middle";
    x.shadowColor = "rgba(0,0,0,0.9)"; x.shadowBlur = 8;
    x.fillStyle = color || "#cfe3ff";
    x.fillText(text, 128, 32);
    var m = new THREE.SpriteMaterial({ map: ctex(c), transparent: true, depthWrite: false, fog: false });
    var s = new THREE.Sprite(m);
    s.scale.set(w || 8, h || 2, 1);
    s.userData.h = h || 2; // dünya birimi cinsinden taban yükseklik
    return s;
  }

  // Etiketin ekrandaki yüksekliğini sınırlar: yakınlaşınca ekranı kaplamaz,
  // (minFrac verilmişse) uzaktan da okunabilir kalır. Etiketin dünya
  // yüksekliğini döndürür.
  var LABEL_MAX = 0.045, LABEL_MIN = 0.026; // görünür yüksekliğin oranı
  function fitLabel(sprite, target, minFrac) {
    var viewHeight = 2 * camera.position.distanceTo(target) *
      Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    var h = Math.min(sprite.userData.h, viewHeight * LABEL_MAX);
    if (minFrac) h = Math.max(h, viewHeight * minFrac);
    sprite.scale.set(h * 4, h, 1);
    return h;
  }

  // Bir nesneyi sahneden çıkarır ve GPU belleğini (geometri, malzeme, doku)
  // serbest bırakır. Paylaşılan geometriler ve sprite'ların ortak
  // geometrisi korunur.
  function disposeObject(obj) {
    if (!obj) return;
    if (obj.parent) obj.parent.remove(obj);
    obj.traverse(function (o) {
      if (o.geometry && !o.isSprite && o.geometry !== meteorGeo && o.geometry !== photonGeo) {
        o.geometry.dispose();
      }
      if (o.material && o.material !== photonMat) {
        if (o.material.map && o.material.map !== flashTexture) o.material.map.dispose();
        o.material.dispose();
      }
    });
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
    m: M_SUN, R: R_SUN,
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
      var f = 1 + flare * 1.4;
      if (sunGlow) sunGlow.scale.setScalar((140 + Math.sin(t * 1.7) * 9) * f);
      if (sunHalo) sunHalo.scale.setScalar((260 + Math.sin(t * 0.9 + 1) * 16) * f);
      sunLight.intensity = 1.5 * (1 + flare * 1.8);
    }
  };
  scene.add(sunBody.mesh);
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
  // m: dinamik kütle (gerçek oranların ~10-30 katı — tam kuplaj kararlılığı),
  // gm: ızgara kuyusu görsel kütlesi (kasıtlı abartılı), moonM: ayların
  // yörünge hızı için sözde-kütle (analitik aylar canlı dönsün diye)
  var planetDefs = [
    { name: "Merkür", dat: "Merkür'e", r: 210, R: 2.1, m: 3,  gm: 60,  gs: 3.0, phase: 0.5,
      tex: function () { return makeRockyTexture("#8a8078", "#5a524c", 90); }, numeric: true, ecc: 0.35 },
    { name: "Venüs",  dat: "Venüs'e",  r: 400, R: 4.5, m: 25, gm: 260, gs: 5.4, phase: 2.2,
      tex: function () { return makeRockyTexture("#d8b878", "#c09858", 50); } },
    { name: "Dünya",  dat: "Dünya'ya", r: 580, R: EARTH_RADIUS, m: 30, gm: 300, gs: 5.7, phase: 4.0,
      tex: makeEarthTexture, spin: 0.6, moonM: EARTH_MASS },
    { name: "Mars",   dat: "Mars'a",   r: 800, R: 3.3, m: 5, gm: 120, gs: 3.9, phase: 1.2,
      tex: function () { return makeRockyTexture("#b5623a", "#7a3c22", 80); } },
    // Ceres: asteroit kuşağının cüce gezegeni
    { name: "Ceres",  dat: "Ceres'e",  r: 1030, R: 1.5, m: 0.5, gm: 30, gs: 2.0, phase: 2.9, inc: 10,
      tex: function () { return makeRockyTexture("#a09888", "#787060", 70); } },
    { name: "Jüpiter", dat: "Jüpiter'e", r: 1200, R: 15.6, m: 50, gm: 1100, gs: 16, phase: 5.3, moonM: 135000,
      tex: function () { return makeBandedTexture(["#c8a06a", "#e8d0a8", "#b07850", "#e0c090", "#a06840", "#d8b888"]); } },
    // Satürn: Jüpiter'le periyot oranı 1.87 — güçlü rezonanslardan uzak
    { name: "Satürn", dat: "Satürn'e", r: 1820, R: 13.2, m: 20, gm: 850, gs: 14.5, phase: 0.9, ring: true, moonM: 81000,
      tex: function () { return makeBandedTexture(["#d8c8a0", "#e8dcc0", "#c8b488", "#e0d0a8"]); } },
    { name: "Uranüs", dat: "Uranüs'e", r: 2150, R: 8.7, m: 10, gm: 420, gs: 9.6, phase: 3.0,
      tex: function () { return makeRockyTexture("#9fd4e0", "#8ac4d4", 25); } },
    { name: "Neptün", dat: "Neptün'e", r: 2500, R: 8.4, m: 12, gm: 450, gs: 9.3, phase: 5.8, moonM: 54000,
      tex: function () { return makeRockyTexture("#3f6fe0", "#2f54b0", 40); } },
    // Kuiper Kuşağı cüce gezegenleri (gerçek eğimleriyle)
    { name: "Plüton", dat: "Plüton'a", r: 2950, R: 1.5, m: 1, gm: 40, gs: 2.1, phase: 1.0, inc: 17, moonM: 8000,
      tex: function () { return makeRockyTexture("#b8a890", "#8a7a68", 60); } },
    { name: "Haumea", dat: "Haumea'ya", r: 3100, R: 1.2, m: 0.7, gm: 30, gs: 1.8, phase: 3.7, inc: 28,
      tex: function () { return makeRockyTexture("#d8d4cc", "#a8a49c", 40); } },
    { name: "Makemake", dat: "Makemake'ye", r: 3250, R: 1.1, m: 0.5, gm: 28, gs: 1.7, phase: 5.2, inc: 29,
      tex: function () { return makeRockyTexture("#c0a088", "#907660", 50); } },
    { name: "Eris",   dat: "Eris'e",   r: 3450, R: 1.3, m: 1, gm: 40, gs: 1.9, phase: 0.3, inc: 44,
      tex: function () { return makeRockyTexture("#e0e0e8", "#b0b0c0", 35); } }
  ];

  var planets = [];

  var orbitGuides = [];

  function makePlanet(def) {
    var omega = Math.sqrt(G * M_SUN / Math.pow(def.r, 3));
    var inc = THREE.MathUtils.degToRad(def.inc || 0);
    var sinI = Math.sin(inc), cosI = Math.cos(inc);
    var mesh = new THREE.Mesh(
      new THREE.SphereGeometry(def.R, 40, 28),
      new THREE.MeshStandardMaterial({ map: def.tex(), roughness: 0.92, metalness: 0 })
    );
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
  (function initMercury() {
    // a=210, e=0.25: enöte (262) Venüs yörüngesinden (400) güvenli uzakta
    var aSemi = 210, e = 0.25;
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
    mercury.update = function (t) {
      this.mesh.position.copy(this.pos);
      this.mesh.rotation.y = t * 0.4;
      // enberi tespiti: radyal hız − → + işaret değiştirir
      var radial = this.pos.dot(this.vel);
      if (this.prevRadial < 0 && radial >= 0) {
        var ang = Math.atan2(this.pos.z, this.pos.x) * 180 / Math.PI;
        if (this.lastPeriAngle !== null) {
          var drift = ((ang - this.lastPeriAngle + 540) % 360) - 180;
          $("iPrec").textContent = (drift >= 0 ? "+" : "") + drift.toFixed(1) +
            "°/tur (Newton: 0°)";
        }
        this.lastPeriAngle = ang;
      }
      this.prevRadial = radial;
    };
  })();

  // ---------- N-cisim entegrasyonu ----------
  // Tüm gezegenler (ve sonradan eklenen yıldız/kara delik gibi cisimler)
  // Güneş + birbirleri + kütleli meteorların çekimini hisseder.
  var _paTmp = new THREE.Vector3();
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
    out.copy(p.pos).multiplyScalar(f);
    // TAM FİZİK: hiçbir kısıtlama yok — her cisim herkesi çeker.
    // Bunu mümkün kılan şey dinamik kütlelerin gerçekçi oranlara
    // çekilmesidir (Jüpiter/Güneş = %0.5; eski abartılı %20 oranında
    // sistem dakikalar içinde kendini dağıtıyordu — CHANGELOG v7).
    for (var i = 0; i < planets.length; i++) {
      var q = planets[i];
      if (q === p) continue;
      _paTmp.copy(q.pos).sub(p.pos);
      var d2 = Math.max(_paTmp.lengthSq(), (p.R + q.R) * (p.R + q.R));
      out.add(_paTmp.normalize().multiplyScalar(G * q.m / d2));
    }
    for (var j = 0; j < meteors.length; j++) {
      _paTmp.copy(meteors[j].pos).sub(p.pos);
      var d2m = Math.max(_paTmp.lengthSq(), 1);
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
      for (i = 0; i < planets.length; i++) planetAccel(planets[i], planets[i]._a1);
      for (i = 0; i < planets.length; i++) {
        planets[i].pos.addScaledVector(planets[i].vel, h).addScaledVector(planets[i]._a1, 0.5 * h * h);
      }
      for (i = 0; i < planets.length; i++) {
        planetAccel(planets[i], planets[i]._a2);
        planets[i].vel.addScaledVector(planets[i]._a1.add(planets[i]._a2), 0.5 * h);
      }
    }
  }

  function handlePlanetCollisions() {
    // Güneş'le çarpışma (kara delik olay ufkuna sığmaz, geçip gider)
    if (centralOn) {
      for (var i = planets.length - 1; i >= 0; i--) {
        var p = planets[i];
        if (!p.isBH && p.pos.length() < R_SUN + p.R) {
          explodePlanet(p, true);
          return; // dizi değişti; adım başına bir felaket yeter
        }
      }
    }
    // gezegen-gezegen çarpışması / kara delik yutması
    for (var a = 0; a < planets.length; a++) {
      for (var b2 = a + 1; b2 < planets.length; b2++) {
        var A = planets[a], B = planets[b2];
        if (A.pos.distanceTo(B.pos) >= A.R + B.R) continue;
        if (A.isBH || B.isBH) {
          var bh = A.isBH ? A : B, prey = A.isBH ? B : A;
          if (prey.isBH) { mergeBlackHoles(A, B); return; }
          if (prey === earth) {
            // temas sürerken her adımda aynı mesajı basma
            if (simTime - earthSkimAt > 5) {
              setEvent("⚫ Dünya olay ufkunu kıl payı sıyırdı! (referans çerçevesi korunur)");
            }
            earthSkimAt = simTime;
            continue;
          }
          bh.vel.lerp(prey.vel, prey.m / (bh.m + prey.m)); // momentum korunumu
          bh.m += prey.m;
          updateHorizon(bh);
          addFlash(prey.pos, 9);
          addRipple(prey.pos.x, prey.pos.z, 2.5);
          moons.filter(function (mn) { return mn.parent === prey; }).forEach(orphanMoon);
          removeBody(prey);
          setEvent("⚫ " + prey.name + " kara delik tarafından YUTULDU — olay ufku büyüdü (m=" + bh.m.toFixed(0) + ")");
          return;
        }
        var victim = A.m <= B.m ? A : B;
        var other = victim === A ? B : A;
        if (victim === earth) { victim = other; other = earth; }
        if (victim === earth) return; // iki taraf da Dünya olamaz
        explodePlanet(victim, false);
        setEvent("💥 " + other.name + " ile çarpışma: " + victim.name + " parçalandı!");
        return;
      }
    }
  }

  var earthSkimAt = -Infinity;

  // Olay ufku her zaman güncel kütleden: r = 2Gm/c²
  function horizonOf(m) { return Math.max(0.3, 2 * G * m / (C_LIGHT * C_LIGHT)); }
  function updateHorizon(bh) {
    bh.R = horizonOf(bh.m);
    bh.mesh.scale.setScalar(bh.R / bh.R0);
  }

  // İki kara delik birleşir: momentum korunur, kütlenin ~%5'i kütleçekim
  // dalgası olarak yayılır (GW150914'te 65 Güneş kütlesinin 3'ü).
  var GW_LOSS = 0.05;
  function mergeBlackHoles(A, B) {
    var big = A.m >= B.m ? A : B, small = big === A ? B : A;
    var total = A.m + B.m;
    var f = small.m / total;
    big.pos.lerp(small.pos, f);
    big.vel.lerp(small.vel, f);
    big.m = total * (1 - GW_LOSS);
    updateHorizon(big);
    big.mesh.position.copy(big.pos);
    addFlash(big.pos, 20);
    [6, 4.5, 3].forEach(function (amp, i) { addRipple(big.pos.x, big.pos.z, amp, i * 1.5); });
    moons.forEach(function (mn) { if (mn.parent === small) mn.parent = big; });
    var wasFocused = focusBody === small;
    removeBody(small);
    if (wasFocused) setFocus(big, true);
    setEvent("⚫⚫ " + big.name + " ile " + small.name + " BİRLEŞTİ — " +
      fmtExp(total * GW_LOSS * SI.M * 9e16, "J") + " kütleçekim dalgası olarak yayıldı");
  }

  // ---------- Doğal uydular (Ay + Jüpiter/Satürn'ün büyük ayları) ----------
  var moons = [];
  // m: dinamik kütle (gerçekçi ölçekte küçük); yörünge hızları ebeveynin
  // moonM sözde-kütlesinden gelir (analitik aylar canlı kalsın)
  var moonDefs = [
    { parentIdx: 2, name: "Ay",        r: 15, R: 1.35, m: 6, gm: 12, incDeg: 12, phase: 0.0, base: "#9a9a9a", spot: "#6a6a6a" },
    // Galilei uyduları (Jüpiter idx 5)
    { parentIdx: 5, name: "İo",        r: 21, R: 0.9, m: 4, gm: 8,  incDeg: 2,  phase: 0.8, base: "#d8c05a", spot: "#a08030" },
    { parentIdx: 5, name: "Europa",    r: 26, R: 0.78, m: 3, gm: 7,  incDeg: 3,  phase: 2.4, base: "#d8d0c0", spot: "#b0a890" },
    { parentIdx: 5, name: "Ganymede",  r: 31, R: 1.2, m: 6, gm: 10, incDeg: 1, phase: 4.1, base: "#a89880", spot: "#786850" },
    { parentIdx: 5, name: "Callisto",  r: 38, R: 1.1, m: 5, gm: 9,  incDeg: 4, phase: 5.6, base: "#786858", spot: "#504438" },
    // Satürn'ün büyükleri (idx 6)
    { parentIdx: 6, name: "Titan",     r: 39, R: 1.2, m: 6, gm: 10, incDeg: 5, phase: 1.5, base: "#c8903a", spot: "#906820" },
    { parentIdx: 6, name: "Enceladus", r: 30, R: 0.5, m: 1, gm: 4,  incDeg: 2, phase: 3.9, base: "#e8f0f8", spot: "#c8d8e8" },
    // Triton: Neptün'ün RETROGRAD (ters yönde dolanan) büyük uydusu
    { parentIdx: 8, name: "Triton",    r: 26, R: 1.0, m: 4, gm: 8,  incDeg: 20, phase: 2.0, retro: true, base: "#d8c8d0", spot: "#a898a8" },
    // Charon: Plüton'la ikili sistem oluşturan dev uydu
    { parentIdx: 9, name: "Charon",    r: 6,  R: 0.75, m: 0.3, gm: 10, incDeg: 0, phase: 1.0, base: "#b0a8a0", spot: "#807870" }
  ];

  function makeMoonBody(def) {
    var parent = planets[def.parentIdx];
    // yörünge hızı sözde-kütleden: gerçekçi (küçük) dinamik kütleyle
    // aylar sürünürdü; analitik oldukları için bu saf görsel bir seçim
    var om = Math.sqrt(G * (parent.moonM || Math.max(parent.m * 500, 8000)) / Math.pow(def.r, 3));
    if (def.retro) om = -om; // retrograd yörünge (Triton)
    var inc = THREE.MathUtils.degToRad(def.incDeg);
    var sinI = Math.sin(inc), cosI = Math.cos(inc);
    var mn = {
      name: def.name,
      m: def.m, R: def.R,
      parent: parent, orbitR: def.r,
      period: 2 * Math.PI / Math.abs(om),
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      gridSoft: 0.5,
      gridMass: function () { return def.gm * settings.massEx * (this.m / def.m); },
      mesh: new THREE.Mesh(
        new THREE.SphereGeometry(def.R, 24, 16),
        new THREE.MeshStandardMaterial({ map: makeRockyTexture(def.base, def.spot, 100), roughness: 0.95, metalness: 0 })
      ),
      R0: def.R,
      trail: new Trail(0x9fb6d4, 120, 0.3),
      isMoon: true,
      update: function (t) {
        var a = om * t + def.phase;
        this.pos.set(
          Math.cos(a) * def.r,
          Math.sin(a) * def.r * sinI,
          Math.sin(a) * def.r * cosI
        ).add(this.parent.pos); // this.parent: gezegen değiştirmede yeniden bağlanabilir
        this.vel.set(
          -Math.sin(a),
          Math.cos(a) * sinI,
          Math.cos(a) * cosI
        ).multiplyScalar(om * def.r).add(this.parent.vel);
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
  var satDefs = [
    { name: "İYU",       r: 7.8,  incDeg: 51, phase: 0.0, color: 0xffaa33 },
    { name: "Jeo-Sabit", r: 11.4, incDeg: 4,  phase: 2.5, color: 0x66ccff }
  ];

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

  // Uydu, ay veya gezegen fark etmeksizin bir gövdeyi sahneden kaldırır
  function removeBody(b) {
    disposeObject(b.mesh);
    disposeObject(b.label);
    if (b.hasLight) dynStarLights--;
    if (b.trail) { b.trail.dispose(); b.trail = null; }
    if (b.guide) { disposeObject(b.guide); spliceFrom(orbitGuides, b.guide); }
    // manyetosferi varsa temizle (yok edilen gezegenin alan çizgileri
    // ve auroraları sahnede kalıp sızıntı yapıyordu)
    for (var mgi = magBodies.length - 1; mgi >= 0; mgi--) {
      if (magBodies[mgi].p === b) {
        var mb = magBodies[mgi];
        disposeObject(mb.lines); disposeObject(mb.aurN); disposeObject(mb.aurS);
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
      color: 0x55ffbb, transparent: true, opacity: 0.38,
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
    spawnDebris(dir.clone().multiplyScalar(R_SUN + 5), dir.clone().multiplyScalar(30), 20, 12, 6);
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
        disposeObject(c.sprite);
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
    var pts = new THREE.Points(g, new THREE.PointsMaterial({
      color: color, size: size, sizeAttenuation: true, transparent: true, opacity: 0.8
    }));
    pts.frustumCulled = false;
    scene.add(pts);
    return { points: pts, pos: posArr, vel: velArr, count: n };
  }
  var asteroidBelt = makeBelt(950, 1120, 30, 2200, 0x998877, 5);
  var kuiperBelt = makeBelt(2650, 3200, 90, 5200, 0x7fa0c8, 8);
  var kuiperLabel = makeTextSprite("Kuiper Kuşağı", "#7fa0c8", 280, 70);
  kuiperLabel.position.set(0, 130, -2920);
  scene.add(kuiperLabel);

  function updateBeltOne(belt, dt) {
    var pos = belt.pos, vel = belt.vel;
    var np = planets.length;
    for (var i = belt.count - 1; i >= 0; i--) {
      var ix = i * 3;
      var x = pos[ix], y = pos[ix + 1], z = pos[ix + 2];
      var r2 = x * x + y * y + z * z;
      var r = Math.sqrt(r2);
      var dead = centralOn && r < R_SUN + 3;
      var fc = centralOn ? -G * M_SUN / (r2 * r) : 0;
      var ax = x * fc, ay = y * fc, az = z * fc;
      for (var p = 0; p < np && !dead; p++) {
        var q = planets[p];
        var dx = q.pos.x - x, dy = q.pos.y - y, dz = q.pos.z - z;
        var d2 = dx * dx + dy * dy + dz * dz;
        var hitR = q.isBH ? q.R * 4 : q.R + 3;
        if (d2 < hitR * hitR) { dead = true; break; }
        if (d2 < 4e5 * q.m) { // ihmal edilebilir katkıyı atla (kütleyle ölçekli)
          var fq = G * q.m / (d2 * Math.sqrt(d2));
          ax += dx * fq; ay += dy * fq; az += dz * fq;
        }
      }
      if (dead || r > 9000) {
        // son parçacıkla yer değiştirerek sil (geri sarımlı döngüde güvenli)
        var last = (belt.count - 1) * 3;
        pos[ix] = pos[last]; pos[ix + 1] = pos[last + 1]; pos[ix + 2] = pos[last + 2];
        vel[ix] = vel[last]; vel[ix + 1] = vel[last + 1]; vel[ix + 2] = vel[last + 2];
        belt.count--;
        continue;
      }
      vel[ix] += ax * dt; vel[ix + 1] += ay * dt; vel[ix + 2] += az * dt;
      pos[ix] += vel[ix] * dt; pos[ix + 1] += vel[ix + 1] * dt; pos[ix + 2] += vel[ix + 2] * dt;
    }
    belt.points.geometry.setDrawRange(0, belt.count);
    belt.points.geometry.attributes.position.needsUpdate = true;
  }

  function updateBelts(dt) {
    if (dt <= 0) return;
    updateBeltOne(asteroidBelt, dt);
    updateBeltOne(kuiperBelt, dt);
  }

  // Tüm yatay/dikey ızgaralar kaldırıldı: tek görselleştirme, sistemi
  // saran beyaz bükülme kafesidir (aşağıda).
  var COL_LAT_DIM = new THREE.Color(0x232d47);
  var COL_LAT_HOT = new THREE.Color(0xffffff);
  var _colLat = new THREE.Color();

  // ---------- Sistem bükülme kafesi ----------
  // Tek görselleştirme: TÜM sistemi (Kuiper/Eris dahil) saran yoğun
  // beyaz tel küp. Çizgiler her kütleye doğru içe çöker — Güneş merkezde
  // derin bir çöküş, gezegenler yol boyunca gezici çukurlar bırakır.
  // Kütleçekim dalgaları da kafes üzerinde dikey salınım olarak yayılır.
  // Okunabilirlik: daha seyrek çizgi + düşük saydamlık; düz uzay neredeyse
  // görünmez, yalnız BÜKÜLEN bölgeler parlar (aşağıdaki renk rampası).
  var CAGE_N = 10, CAGE_SEG = 20, CAGE_HALF = 3500;
  var warpCage = (function () {
    var pts = [];
    function line(fn) {
      for (var s = 0; s < CAGE_SEG; s++) {
        pts.push(fn(s / CAGE_SEG * 2 - 1), fn((s + 1) / CAGE_SEG * 2 - 1));
      }
    }
    for (var a = 0; a <= CAGE_N; a++) {
      for (var b = 0; b <= CAGE_N; b++) {
        (function (u, v) {
          line(function (t) { return [t, u, v]; });
          line(function (t) { return [u, t, v]; });
          line(function (t) { return [u, v, t]; });
        })(a / CAGE_N * 2 - 1, b / CAGE_N * 2 - 1);
      }
    }
    // Ortak uçlar tek köşede birleştirilir (14520 → 4961 köşe): her
    // köşenin eğriliği karede bir kez hesaplanır, görüntü aynı kalır.
    var seen = {}, uniq = [], index = [];
    for (var i = 0; i < pts.length; i++) {
      var key = pts[i].map(function (v) { return Math.round(v * 1000); }).join(",");
      if (seen[key] === undefined) { seen[key] = uniq.length; uniq.push(pts[i]); }
      index.push(seen[key]);
    }
    var n = uniq.length;
    var base = new Float32Array(n * 3);
    for (var j = 0; j < n; j++) {
      base[j * 3] = uniq[j][0] * CAGE_HALF;
      base[j * 3 + 1] = uniq[j][1] * CAGE_HALF;
      base[j * 3 + 2] = uniq[j][2] * CAGE_HALF;
    }
    var geo = new THREE.BufferGeometry();
    geo.setIndex(index);
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    var colsL = new Float32Array(n * 3);
    geo.setAttribute("color", new THREE.BufferAttribute(colsL, 3));
    var lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({
      vertexColors: true, transparent: true, opacity: settings.cageGlow,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    lines.frustumCulled = false;
    scene.add(lines);
    return { base: base, geo: geo, lines: lines, count: n, cols: colsL };
  })();

  var CAGE_PULL = 1.1e6;      // |çökme| = PULL·m/d² (uzaklıkla yumuşak azalır)
  var CAGE_CAP = 1000;        // çizgiler kesişmesin diye çökme sınırı
  function updateWarpCage(sources) {
    var arr = warpCage.geo.attributes.position.array;
    var cols = warpCage.cols;
    var nR = ripples.length;
    // kaynak başına etki kırpması: |çökme| < 0.6 birim kalan mesafede atla
    var cuts = [];
    for (var c = 0; c < sources.length; c++) cuts[c] = CAGE_PULL * sources[c].m / 0.6;
    for (var i = 0; i < warpCage.count; i++) {
      var wx = warpCage.base[i * 3];
      var wy = warpCage.base[i * 3 + 1];
      var wz = warpCage.base[i * 3 + 2];
      var ox = 0, oy = 0, oz = 0;
      for (var s = 0; s < sources.length; s++) {
        var src = sources[s];
        var dx = src.x - wx, dy = src.y - wy, dz = src.z - wz;
        var d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > cuts[s]) continue;
        d2 += src.soft2 + 2500;
        var f = CAGE_PULL * src.m / (d2 * Math.sqrt(d2));
        ox += dx * f; oy += dy * f; oz += dz * f;
      }
      var mag = Math.sqrt(ox * ox + oy * oy + oz * oz);
      if (mag > CAGE_CAP) {
        var k = CAGE_CAP / mag;
        ox *= k; oy *= k; oz *= k;
        mag = CAGE_CAP;
      }
      // kütleçekim dalgaları: kafeste dikey salınım olarak yayılır
      var wave = 0;
      for (var r = 0; r < nR; r++) {
        var rp = ripples[r];
        var age = simTime - rp.t0;
        if (age < 0) continue; // gecikmeli halka henüz doğmadı
        var dxx = wx - rp.x, dzz = wz - rp.z;
        var dRad = Math.sqrt(dxx * dxx + dzz * dzz);
        var front = dRad - RIPPLE_SPEED * age;
        if (Math.abs(front) < RIPPLE_SIGMA * 3) {
          wave += rp.amp * 4 * Math.sin(front * 0.09) *
                  Math.exp(-(front * front) / (2 * RIPPLE_SIGMA * RIPPLE_SIGMA)) *
                  Math.exp(-RIPPLE_DECAY * age);
        }
      }
      arr[i * 3] = wx + ox;
      arr[i * 3 + 1] = wy + oy + wave;
      arr[i * 3 + 2] = wz + oz;
      // beyaz kafes: düz uzay soluk kalır, bükülen bölgeler parlar —
      // göz yalnızca eğriliği görür (okunabilirlik)
      var tl = 0.05 + 0.95 * Math.pow(Math.min(1, (mag + Math.abs(wave) * 3) / 700), 0.7);
      _colLat.copy(COL_LAT_DIM).lerp(COL_LAT_HOT, tl);
      cols[i * 3] = _colLat.r; cols[i * 3 + 1] = _colLat.g; cols[i * 3 + 2] = _colLat.b;
    }
    warpCage.geo.attributes.position.needsUpdate = true;
    warpCage.geo.attributes.color.needsUpdate = true;
  }


  // ---------- Kütleçekim dalgası halkaları ----------
  var ripples = [];
  // kütleçekim dalgaları ışık hızında yayılır (C_LIGHT)
  var RIPPLE_SPEED = C_LIGHT, RIPPLE_SIGMA = 50, RIPPLE_DECAY = 0.12;

  function addRipple(x, z, amp, delay) {
    ripples.push({ x: x, z: z, t0: simTime + (delay || 0), amp: amp * 6 }); // 10× ölçek genliği
    if (ripples.length > 12) ripples.shift();
  }

  function pruneRipples() {
    for (var i = ripples.length - 1; i >= 0; i--) {
      if (simTime - ripples[i].t0 > 45) ripples.splice(i, 1);
    }
  }

  // ---------- İvme alanı ----------
  // Meteor/foton için: Güneş + gezegenler + Ay
  var _acc = new THREE.Vector3(), _tmp = new THREE.Vector3();
  function accelAt(p) {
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
      d2 = Math.max(_tmp.lengthSq(), pl.R * pl.R * 0.5);
      _acc.add(_tmp.normalize().multiplyScalar(G * pl.m / d2));
    }
    for (var j = 0; j < moons.length; j++) {
      var mn = moons[j];
      _tmp.copy(mn.pos).sub(p);
      d2 = Math.max(_tmp.lengthSq(), 0.1);
      _acc.add(_tmp.normalize().multiplyScalar(G * mn.m / d2));
    }
    return _acc;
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

  function finishPhoton(i, absorbedBy) {
    var ph = photons[i];
    scene.remove(ph.mesh);
    fadingTrails.push(ph.trail);
    var beam = ph.beam;
    beam.remaining--;
    if (ph.minB < beam.minB) beam.minB = ph.minB;
    if (absorbedBy) beam.absorbed++;
    else {
      var def = THREE.MathUtils.radToDeg(ph.v0.angleTo(ph.vel.clone().normalize()));
      if (def > beam.maxDef) beam.maxDef = def;
    }
    if (beam.remaining === 0) {
      var msg = "💡 Işık geçti — ölçülen sapma: " + beam.maxDef.toFixed(1) + "°";
      // GR öngörüsü α = 4GM/c²b ile karşılaştır (b: ölçülen en yakın geçiş)
      if (beam.minB < 1600 && beam.maxDef > 0.05) {
        var bEff = Math.max(beam.minB, R_SUN);
        var theory = THREE.MathUtils.radToDeg(4 * G * M_SUN / (C_LIGHT * C_LIGHT * bEff));
        msg += " · GR ≈ " + theory.toFixed(1) + "° · Newton ≈ " + (theory / 2).toFixed(1) +
               "° (b=" + bEff.toFixed(1) + ")";
      }
      if (beam.absorbed > 0) msg += " · " + beam.absorbed + " ışın yutuldu";
      setEvent(msg);
    }
    photons.splice(i, 1);
  }

  function updatePhotons(dt) {
    if (dt <= 0) return;
    var n = Math.min(200, Math.max(1, Math.ceil(dt * C_LIGHT / 1.5)));
    var h = dt / n;
    for (var i = photons.length - 1; i >= 0; i--) {
      var ph = photons[i];
      var dead = false, rNow = 0;
      for (var s = 0; s < n && !dead; s++) {
        // ışık jeodeziği: Newton ivmesinin 2 katı, hız daima c
        ph.vel.addScaledVector(accelAt(ph.pos), 2 * h).setLength(C_LIGHT);
        ph.pos.addScaledVector(ph.vel, h);
        // yutulma her alt adımda sınanır — yoksa hızlı zamanda ışık
        // Güneş'in ve gezegenlerin içinden geçiyordu
        rNow = ph.pos.length();
        if (rNow < ph.minB) ph.minB = rNow;
        dead = centralOn && rNow < R_SUN;
        for (var pi = 0; pi < planets.length && !dead; pi++) {
          var pl = planets[pi];
          dead = ph.pos.distanceToSquared(pl.pos) < pl.R * pl.R;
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
  var tauDeltaIYU = 0;

  function rateOf(phi, v) {
    var c2 = C_LIGHT * C_LIGHT;
    // yaklaşım güçlü alanda/aşırı hızda sıfırın altına iner; saat en çok durur
    return Math.max(0, 1 + phi / c2 - (v * v) / (2 * c2));
  }

  function planetClockRate(p) {
    // gezegen yüzeyindeki saat: Güneş potansiyeli + kendi yüzey potansiyeli
    var phi = (centralOn ? -G * M_SUN / Math.max(p.pos.length(), R_SUN) : 0)
              - G * p.m / p.R;
    return rateOf(phi, p.vel.length());
  }

  function earthSurfaceRate() { return planetClockRate(earth); }

  function satClockRate(s) {
    // fiziksel saat: gerçek kütleler ve Dünya'nın hızı (uydunun sözde-kütle
    // kaynaklı yüksek görsel hızı zamana yansıtılmaz)
    var phi = (centralOn ? -G * M_SUN / s.pos.length() : 0)
              - G * earth.m / Math.max(s.pos.distanceTo(earth.pos), 1);
    return rateOf(phi, earth.vel.length());
  }

  var dilTimer = 0;
  function dilRow(name, d) {
    var txt = d === 0
      ? "referans"
      : (d > 0 ? "+" : "") + d.toFixed(2) + "% " + (d > 0 ? "ileri" : "geri");
    return "<tr><td>" + escHtml(name) + "</td><td>" + txt + "</td></tr>";
  }

  function updateDilation(dt) {
    dilTimer += dt;
    if (dilTimer < 0.3) return;
    dilTimer = 0;
    var g = earthSurfaceRate();
    var html = "<tr><th>Saat</th><th>Dünya'ya göre</th></tr>";
    if (centralOn) html += dilRow("Güneş yüzeyi", (rateOf(-G * M_SUN / R_SUN, 0) / g - 1) * 100);
    planets.forEach(function (p) {
      if (p === earth) html += dilRow("Dünya yüzeyi", 0);
      else html += dilRow(p.name, (planetClockRate(p) / g - 1) * 100);
    });
    satellites.forEach(function (s) {
      html += dilRow(s.name, (satClockRate(s) / g - 1) * 100);
    });
    $("dilTable").innerHTML = html;
    $("dilTau").textContent = (tauDeltaIYU >= 0 ? "+" : "") + tauDeltaIYU.toFixed(2) + " s";
  }

  // ---------- Çarpma parlaması ----------
  var flashes = [];
  var FLASH_LIFE = 1.2;  // gerçek saniye: yüksek zaman hızında da görülebilsin
  var FLASH_SCALE = 3;   // cisim yarıçaplarıyla aynı ×3 ölçek (v12)
  var flashTexture = (function () { // tüm parlamalar tek dokuyu paylaşır
    var c = document.createElement("canvas"); c.width = 128; c.height = 128;
    var x = c.getContext("2d");
    var grad = x.createRadialGradient(64, 64, 4, 64, 64, 64);
    grad.addColorStop(0, "rgba(255,255,230,1)");
    grad.addColorStop(0.35, "rgba(255,160,60,0.85)");
    grad.addColorStop(1, "rgba(255,80,20,0)");
    x.fillStyle = grad; x.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();

  function addFlash(p, size) {
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: flashTexture, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    sp.position.copy(p);
    sp.scale.setScalar(0.5);
    scene.add(sp);
    flashes.push({ sprite: sp, age: 0, size: size * FLASH_SCALE });
  }

  function updateFlashes(realDt) {
    for (var i = flashes.length - 1; i >= 0; i--) {
      var f = flashes[i];
      f.age += realDt;
      if (f.age > FLASH_LIFE) {
        disposeObject(f.sprite);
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

  function spawnDebris(center, baseVel, n, speed, life) {
    for (var i = 0; i < n && debris.length < MAX_DEBRIS; i++) {
      var u = Math.random() * 2 - 1;
      var phi = Math.random() * Math.PI * 2;
      var s = Math.sqrt(1 - u * u);
      var dir = new THREE.Vector3(s * Math.cos(phi), u, s * Math.sin(phi));
      debris.push({
        pos: center.clone().addScaledVector(dir, 4),
        vel: baseVel.clone().multiplyScalar(0.4).addScaledVector(dir, speed * (0.35 + Math.random())),
        life: life * (0.5 + Math.random() * 0.6),
        maxLife: life
      });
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
    disposeObject(mn.label);
    if (mn.trail) { mn.trail.dispose(); mn.trail = null; }
    if (focusBody === mn) setFocus(null);
    meteors.push({
      pos: mn.pos.clone(), vel: mn.vel.clone().multiplyScalar(1.15),
      mass: Math.max(10, mn.m), mesh: mn.mesh,
      trail: new Trail(0xaabbcc, 300, 0.5),
      gridSoft: 0.5,
      gridMass: function () { return this.mass; },
      limit: WORLD_LIMIT,
      prevNearD: Infinity, prevNearBody: null, wasClosing: false
    });
  }

  function explodePlanet(p, intoSun) {
    var v = p.vel.length();
    // açığa çıkan enerji: kinetik + (Güneş'e düşmüşse) potansiyel
    var E = 0.5 * p.m * v * v + (intoSun ? G * M_SUN * p.m / R_SUN : 0);
    addFlash(p.pos, intoSun ? 26 : 14);
    addRipple(p.pos.x, p.pos.z, 2.2);
    addRipple(p.pos.x, p.pos.z, 1.5, 1.5);
    addRipple(p.pos.x, p.pos.z, 1.0, 3);
    spawnDebris(p.pos, p.vel, 70, 12 + p.R * 5, 4.5);
    if (intoSun) flare = 1;
    var freed = moons.filter(function (mn) { return mn.parent === p; });
    freed.forEach(orphanMoon);
    // yapay uydular Dünya-merkezli çerçevede yaşar: Dünya yoksa onlar da yok
    var lostSats = p === earth ? satellites.slice() : [];
    lostSats.forEach(removeBody);
    removeBody(p);
    var msg = intoSun
      ? "💥 " + p.name + " GÜNEŞ'E ÇARPTI! E ≈ " + fmtExp(E * SI.E, "J") +
        ": güneş parlaması + kütleçekim dalgaları + enkaz bulutu"
      : "💥 " + p.name + " PARÇALANDI! E ≈ " + fmtExp(E * SI.E, "J") +
        ": enkaz güneş yörüngesine saçıldı";
    if (freed.length) msg += " · " + freed.length + " uydu serbest kaldı";
    if (lostSats.length) msg += " · yapay uydular yok oldu";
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
    yildiz:    { R: 13.5, m: 3000,  gm: 1600, gs: 15.6 },
    karadelik: { R: 4.0,  m: 8000,  gm: 3200, gs: 4.2 } // R ≈ 2Gm/c² (gerçek olay ufku!)
  };
  var spawnCounter = 1;
  var dynStarLights = 0;
  var rockPalette = [
    ["#b57042", "#7a4a28"], ["#4a9a8a", "#2f6a5e"], ["#9a6ab5", "#6a4482"],
    ["#5a86c5", "#3a5a8a"], ["#c5b45a", "#8a7c38"]
  ];

  // Panele yazılan adı alır ve kutuyu boşaltır; boşsa otomatik ad üretir
  function takeName(prefix) {
    var el = $("newName");
    var custom = el ? el.value.trim().slice(0, 20).trim() : "";
    if (custom) el.value = "";
    return custom || (prefix + "-" + (spawnCounter++));
  }

  // Sistem 13 gezegen/cüce gezegenle başlar; N-cisim maliyeti n² büyür
  var MAX_BODIES = 26;

  // replacing: var olan bir cismin yerine geçiyorsa sınır uygulanmaz
  function createDynamicBody(typeKey, pos, vel, replacing) {
    var td = bodyTypeDefs[typeKey];
    if (!td) return null;
    if (!replacing && planets.length >= MAX_BODIES) {
      setEvent("⚠ Cisim sınırına ulaşıldı (" + MAX_BODIES + ") — önce bir şeyler patlatın!");
      return null;
    }
    // özellikler kullanıcı kaydırıcılarından ("⚙ Yeni kütle/boyut")
    var mUse = Math.max(1, settings.newMass);
    var RUse = typeKey === "karadelik"
      ? horizonOf(mUse) // olay ufku fizikten
      : Math.max(0.1, settings.newSize);
    var names = { gezegen: "Gezegen", uydu: "Küçük Cisim", yildiz: "Yıldız", karadelik: "Kara Delik" };
    var name = takeName(names[typeKey]);
    var mesh, labelColor = "#cfe3ff", hasLight = false;
    if (typeKey === "yildiz") {
      mesh = new THREE.Mesh(
        new THREE.SphereGeometry(RUse, 32, 24),
        new THREE.MeshBasicMaterial({ map: makeSunTexture() })
      );
      mesh.add(makeGlowSprite("rgba(255,220,140,0.85)", "rgba(255,160,60,0.3)", "rgba(255,120,30,0)", RUse * 6));
      if (dynStarLights < 2) { // ışık kaynağı sınırı
        // Güneş'in yerine geçen yıldız tüm sistemi aydınlatır; diğerleri çevresini
        mesh.add(centralOn
          ? new THREE.PointLight(0xffd9a0, 0.9, 1500, 2)
          : new THREE.PointLight(0xfff2d0, 1.5, 0, 2));
        hasLight = true;
        dynStarLights++;
      }
      labelColor = "#ffd980";
    } else if (typeKey === "karadelik") {
      mesh = new THREE.Mesh(
        new THREE.SphereGeometry(RUse, 32, 24),
        new THREE.MeshBasicMaterial({ color: 0x000000 })
      );
      var disk = new THREE.Mesh(
        new THREE.RingGeometry(RUse * 2.4, RUse * 5.0, 48),
        new THREE.MeshBasicMaterial({
          color: 0xff8830, transparent: true, opacity: 0.55, side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending, depthWrite: false
        })
      );
      disk.rotation.x = Math.PI / 2 - 0.35;
      mesh.add(disk);
      mesh.add(makeGlowSprite("rgba(150,80,255,0.3)", "rgba(80,40,160,0.12)", "rgba(0,0,0,0)", RUse * 7, 0.8));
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
      hasLight: hasLight,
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

  // Yörüngelerin merkezi: Güneş; o yoksa sistemdeki en ağır cisim.
  // b verilirse b'nin kendisi merkez olamaz (en ağır oysa null döner).
  var _zero = new THREE.Vector3();
  function orbitCenter(b) {
    if (centralOn) return { body: sunBody, pos: sunBody.pos, vel: _zero, mu: G * M_SUN };
    var best = null;
    planets.forEach(function (p) { if (!best || p.m > best.m) best = p; });
    if (!best || best === b) return null;
    return { body: best, pos: best.pos, vel: best.vel, mu: G * (best.m + (b ? b.m : 0)) };
  }

  // Anlık (oskülatör) yörünge öğeleri: a, e ve bağlıysa periyot T
  function orbitElements(b) {
    var c = orbitCenter(b);
    if (!c || !b.vel) return null;
    var rv = b.pos.clone().sub(c.pos), vv = b.vel.clone().sub(c.vel);
    var r = rv.length();
    if (r < 1e-6) return null;
    var eps = vv.lengthSq() / 2 - c.mu / r;
    var h2 = rv.cross(vv).lengthSq();
    var e = Math.sqrt(Math.max(0, 1 + 2 * eps * h2 / (c.mu * c.mu)));
    if (eps >= 0) return { bound: false, e: e };
    var a = -c.mu / (2 * eps);
    return { bound: true, e: e, a: a, T: 2 * Math.PI * Math.sqrt(a * a * a / c.mu) };
  }

  // Bir noktadaki teğetsel hız: dairesel hızın seçilen yüzdesi
  function orbitalStart(point) {
    var c = orbitCenter(null);
    if (!c) return { r: Infinity, minR: 0, vel: new THREE.Vector3() };
    var rel = point.clone().sub(c.pos).setY(0);
    var r = rel.length();
    var v = r > 0 ? Math.sqrt(c.mu / r) * settings.newSpeedPct / 100 : 0;
    return {
      r: r, minR: c.body.R + 5,
      vel: new THREE.Vector3(-rel.z, 0, rel.x).normalize().multiplyScalar(v).add(c.vel)
    };
  }

  function updatePlacePreview(point) {
    var c = orbitCenter(null);
    var rel = c ? point.clone().sub(c.pos).setY(0) : null;
    var r = c ? rel.length() : 0;
    if (!c || r < c.body.R + 5 || point.length() > 6200) {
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
    if (r < start.minR) { setEvent("📍 Merkezdeki cismin bu kadar yakınına yerleştirilemez"); return; }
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
    disposeObject(m.mesh);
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

  // Meteorun değdiği cisim (yoksa null)
  function meteorContact(pos) {
    var i, b, rr;
    if (centralOn && pos.length() < R_SUN + 3) return { kind: "sun" };
    for (i = 0; i < planets.length; i++) {
      b = planets[i]; rr = b.R + 0.15;
      if (pos.distanceToSquared(b.pos) < rr * rr) return { kind: "planet", body: b };
    }
    for (i = 0; i < moons.length; i++) {
      b = moons[i]; rr = b.R + 0.15;
      if (pos.distanceToSquared(b.pos) < rr * rr) return { kind: "moon", body: b };
    }
    for (i = 0; i < satellites.length; i++) {
      b = satellites[i];
      if (pos.distanceToSquared(b.pos) < 0.16) return { kind: "sat", body: b };
    }
    return null;
  }

  function updateMeteors(dt) {
    var SUBSTEPS = Math.max(4, Math.ceil(dt / 0.02));
    var h = dt / SUBSTEPS;
    for (var i = meteors.length - 1; i >= 0; i--) {
      var m = meteors[i];
      var contact = null;
      if (dt > 0) {
        // temas her alt adımda sınanır: hızlı zamanda da "tünelleme" olmaz
        for (var s = 0; s < SUBSTEPS && !contact; s++) {
          var a1 = accelAt(m.pos).clone();
          m.pos.addScaledVector(m.vel, h).addScaledVector(a1, 0.5 * h * h);
          var a2 = accelAt(m.pos);
          m.vel.addScaledVector(a1.add(a2), 0.5 * h);
          contact = meteorContact(m.pos);
        }
      }
      m.mesh.position.copy(m.pos);
      m.mesh.rotation.x += dt * 3; m.mesh.rotation.y += dt * 2;
      m.trail.push(m.pos);

      // çarpışmalar
      var rSun = m.pos.length();
      if (contact && contact.kind === "sun") {
        addFlash(m.pos, 10 + m.mass / 10);
        addRipple(m.pos.x, m.pos.z, 1.5 + m.mass / 40);
        flare = Math.min(1, flare + 0.3); // küçük güneş parlaması
        setEvent("☀ Meteor Güneş'e düştü — parlama tetiklendi!");
        removeMeteor(i);
        continue;
      }
      var hit = contact && contact.kind === "planet" ? contact.body : null;
      if (hit) {
        // Katılan kütle (yarısı; kalanı enkaz) momentumunu da getirir:
        // tam esnek olmayan çarpışmada ortak hıza geçilir
        var gained = m.mass * 0.5;
        var share = gained / (hit.m + gained);
        if (hit.isBH) {
          hit.vel.lerp(m.vel, share);
          hit.m += gained;
          updateHorizon(hit);
          addFlash(m.pos, 2);
          setEvent("⚫ Meteor olay ufkunu aştı — kara delik büyüdü (m=" + hit.m.toFixed(0) + ")");
          removeMeteor(i);
          continue;
        }
        // yeterince ağır meteor küçük bir gezegeni paramparça eder
        if (m.mass >= Math.max(30, hit.m * 2) && hit !== earth) {
          removeMeteor(i);
          explodePlanet(hit, false);
          continue;
        }
        // ÇARPMANIN CİSME ETKİSİ: kütle katımı, momentum tepmesi, ısınma
        hit.vel.lerp(m.vel, share);
        hit.m += gained;
        hit.heat = 1;
        addFlash(m.pos, 4 + m.mass / 15);
        addRipple(m.pos.x, m.pos.z, 1 + m.mass / 60);
        spawnDebris(m.pos, m.vel.clone().multiplyScalar(0.3), 14, 18, 6);
        setEvent("💥 Meteor " + hit.dat + " çarptı! Kütle +" + fmtMass(gained) +
          ", yüzey közlendi, yörünge tepme aldı");
        removeMeteor(i);
        continue;
      }
      if (contact && contact.kind === "moon") {
        var hitMoon = contact.body;
        addFlash(m.pos, 2.5);
        addRipple(m.pos.x, m.pos.z, 0.6);
        spawnDebris(m.pos, m.vel, 10, 5, 2);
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
          addRipple(m.pos.x, m.pos.z, (0.4 + m.mass / 80) * Math.min(1, 120 / Math.max(m.prevNearD, 10)));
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
  // Görünmez katkıları atlamak için kaynak başına etki yarıçapı:
  // m/√d² < CUT olan mesafede katkı kırpılır (sınırda süreklilik için
  // CUT çıkarılır). Küçük kütleler yalnızca yakın köşeleri günceller.
  var WARP_CUT = 0.2;

  function collectWarpSources() {
    var list = [];
    var warp = settings.warp * 0.16; // 10× ölçekte kuyu derinliği
    function push(x, y, z, m, soft) {
      if (m <= 0) return;
      var rInf = m / WARP_CUT;
      list.push({
        x: x, y: y, z: z, m: m, soft2: soft * soft,
        maxR2: rInf * rInf,
        latR2: 42000 * m // kafes için (yerdeğiştirme ~ m/d² eşiği)
      });
    }
    bodies.forEach(function (b) { push(b.pos.x, b.pos.y, b.pos.z, warp * b.gridMass(), b.gridSoft); });
    meteors.forEach(function (m) { push(m.pos.x, m.pos.y, m.pos.z, warp * m.mass, m.gridSoft); });
    return list;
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
    // küçük cisimlere (aylar, kara delikler) yakından bakabilmek için
    controls.minDistance = b ? Math.max(2, (b.R || 1) * 1.6) : 30;
    if (b) {
      prevFocusPos.copy(b.pos);
      if (jump) {
        var dist = b.isBH
          ? Math.max(b.R * 16, 12) // toplanma diski 5R'ye uzanır: dışında kal
          : Math.max((b.R || 1) * 6, b.isMoon ? 12 : 50);
        camera.position.copy(b.pos)
          .add(new THREE.Vector3(0.7, 0.45, 0.7).normalize().multiplyScalar(dist));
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
    // aylar analitik; diğerlerinde öğeler anlık konum ve hızdan
    var el = b === sunBody || b.isMoon ? null : orbitElements(b);
    $("fcOrbit").textContent = b.isMoon ? b.parent.name + " + " + fmtLen(b.orbitR)
      : !el ? "merkez"
      : el.bound ? fmtLen(el.a) + " · e=" + el.e.toFixed(2)
      : "açık yörünge · e=" + el.e.toFixed(2);
    var v = b.vel ? b.vel.length() : 0;
    $("fcSpeed").textContent = fmtSpeed(v);
    $("fcMass").textContent = fmtMass(b.m);
    var rate;
    if (b === sunBody) rate = rateOf(-G * M_SUN / R_SUN, 0);
    else if (b.isMoon) {
      // fiziksel saat: gerçek kütleler + ebeveynin hızı (sözde-kütle hızı hariç)
      rate = rateOf((centralOn ? -G * M_SUN / b.pos.length() : 0)
                    - G * b.parent.m / b.orbitR
                    - G * b.m / b.R, b.parent.vel ? b.parent.vel.length() : 0);
    } else rate = planetClockRate(b);
    var d = (rate / earthSurfaceRate() - 1) * 100;
    $("fcClock").textContent = b === earth
      ? "referans"
      : (d > 0 ? "+" : "") + d.toFixed(2) + "% " + (d > 0 ? "ileri" : "geri");

    // ek fizik: periyot, kaçış hızı, yüzey çekimi, Schwarzschild yarıçapı
    var T = b.isMoon ? b.period : el && el.bound ? el.T : null;
    $("fcPeriod").textContent = T ? fmtTime(T) : el ? "kaçıyor" : "—";
    // yüzey nicelikleri SI kütle/yarıçap ve gerçek G ile hesaplanır
    var mKg = b.m * SI.M, rM = b.R * SI.L;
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
    // kütle/hız kendiliğinden değişir (çarpma, yutma, çekim): sürüklenmiyorsa tazele
    if (!$("fcEdit").querySelector("input:active")) syncBodyEditors(b);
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
      // oluşturma paneli açıksa kütle oradaki kaydırıcıdan gelir
      launchMeteor(origin, shotDir.clone().multiplyScalar(speed),
        " → hedef: " + aimLabel + " · " + fmtSpeed(speed),
        $("creator").classList.contains("open") ? settings.newMass : settings.meteorMass);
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
    // yalnızca sol tuş/dokunma: sağ tuş (kaydırma) atış yapmasın
    downXY = e.button === 0 ? [e.clientX, e.clientY] : null;
  });
  renderer.domElement.addEventListener("pointermove", function (e) {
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
    raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
    var meshes = focusList.map(function (f) { return f.body.mesh; });
    var hits = raycaster.intersectObjects(meshes, true);
    if (!hits.length) { setFocus(null); return; } // boşluğa tıklama = seçimi bırak
    var obj = hits[0].object;
    while (obj) {
      for (var i = 0; i < focusList.length; i++) {
        if (focusList[i].body.mesh === obj) {
          setFocus(focusList[i].body, false);
          setEvent("🎥 Kamera " + focusList[i].name + " cismini izliyor (Esc = bırak)");
          return;
        }
      }
      obj = obj.parent;
    }
  });

  // ---------- Arayüz ----------
  function $(id) { return document.getElementById(id); }

  var staticDirty = true;

  function bindSlider(id, key, fmt) {
    var el = $(id), out = $(id + "V");
    function show() {
      out.textContent = fmt ? fmt(settings[key]) : settings[key].toFixed(1);
    }
    el.addEventListener("input", function () {
      settings[key] = parseFloat(el.value);
      show();
      staticDirty = true;
    });
    show(); // SI birimli ilk değer
  }
  bindSlider("timeScale", "timeScale", function (v) { return v.toFixed(1) + "×"; });
  bindSlider("warp", "warp", function (v) { return v.toFixed(1) + "×"; });
  bindSlider("cageGlow", "cageGlow", function (v) { return "%" + Math.round(v * 100); });
  bindSlider("massEx", "massEx", function (v) { return v.toFixed(1) + "×"; });
  bindSlider("meteorSpeed", "meteorSpeed", fmtSpeed);
  bindSlider("meteorMass", "meteorMass", fmtMass);
  bindSlider("addRadius", "addRadius", fmtLen);
  $("addRadius").addEventListener("input", showAddPreview);

  // Kütle kaydırıcıları LOGARİTMİK: gerçekçi oranlarda Merkür'ün 3'ü ile
  // kara deliğin 20000'i aynı kaydırıcıda seçilebilir olmalı.
  var MASS_MIN = 1, MASS_MAX = 30000, MASS_LOG = Math.log(MASS_MAX / MASS_MIN);
  function sliderToMass(v) { return MASS_MIN * Math.exp((v / 100) * MASS_LOG); }
  function massToSlider(m) {
    return 100 * Math.log(Math.max(MASS_MIN, Math.min(MASS_MAX, m)) / MASS_MIN) / MASS_LOG;
  }
  (function bindNewMassLog() {
    var el = $("newMass"), out = $("newMassV");
    function show() { out.textContent = fmtMass(settings.newMass); }
    el.addEventListener("input", function () {
      settings.newMass = sliderToMass(parseFloat(el.value));
      show();
      staticDirty = true;
    });
    el.value = massToSlider(settings.newMass);
    show();
  })();

  bindSlider("newSize", "newSize", fmtLen);
  bindSlider("newSpeedPct", "newSpeedPct", function (v) { return "%" + v.toFixed(0); });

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
  var TIME_STEPS = [0, 1, 2, 4, 8, 16, 32, 64];
  function setTimeScale(v) {
    settings.timeScale = v;
    $("timeScale").value = v;
    $("timeScaleV").textContent = v.toFixed(1) + "×";
    $("tsView").textContent = (v % 1 === 0 ? v.toFixed(0) : v.toFixed(1)) + "×";
    staticDirty = true;
  }
  function stepTime(dir) {
    var idx = 0;
    for (var i = 0; i < TIME_STEPS.length; i++) {
      if (TIME_STEPS[i] <= settings.timeScale + 0.001) idx = i;
    }
    idx = Math.max(0, Math.min(TIME_STEPS.length - 1, idx + dir));
    setTimeScale(TIME_STEPS[idx]);
  }
  $("tbSlower").addEventListener("click", function () { stepTime(-1); });
  $("tbFaster").addEventListener("click", function () { stepTime(1); });
  $("timeScale").addEventListener("input", function () {
    $("tsView").textContent = settings.timeScale.toFixed(1) + "×";
  });
  $("aimNone").addEventListener("click", function () { setAimMode("none"); });
  $("aimOn").addEventListener("click", function () { setAimMode("throw"); });
  $("placeOn").addEventListener("click", function () { setAimMode("place"); });

  // tür değişince o türün varsayılan kütle/boyutu kaydırıcılara yüklenir
  var typeDefaults = {
    meteor: { m: 15, R: 1.5 },
    gezegen: { m: 60, R: 4.8 },
    uydu: { m: 15, R: 2.1 },
    yildiz: { m: 3000, R: 13.5 },
    karadelik: { m: 8000, R: 4.0 }
  };
  function setCreatorValues(m, R) {
    settings.newMass = m;
    settings.newSize = R;
    $("newMass").value = massToSlider(m);
    $("newMassV").textContent = fmtMass(m);
    $("newSize").value = R;
    $("newSizeV").textContent = fmtLen(R);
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

  // Odaklanılan cismin fizik parametrelerini düzenleme
  function bindBodyEdit(id, fmt, apply) {
    var el = $(id), out = $(id + "V");
    el.addEventListener("input", function () {
      if (!focusBody || focusBody === sunBody) return;
      var v = parseFloat(el.value);
      out.textContent = fmt(v);
      apply(focusBody, v);
      staticDirty = true;
    });
  }
  bindBodyEdit("fcMassEdit", function (v) { return fmtMass(sliderToMass(v)); }, function (b, v) {
    b.m = sliderToMass(v); // dinamik, çarpışma eşiği, kuyu derinliği ve saat oranı canlı değişir
    if (b.isBH) updateHorizon(b);
  });
  bindBodyEdit("fcSpeedEdit", fmtSpeed, function (b, v) {
    if (!b.vel || b.isMoon) return;
    if (b.vel.lengthSq() < 1e-6) b.vel.set(0, 0, 1);
    b.vel.setLength(Math.max(v, 0.01));
  });
  bindBodyEdit("fcSizeEdit", fmtLen, function (b, v) {
    b.R = v;
    if (b.R0) b.mesh.scale.setScalar(v / b.R0);
  });

  function syncBodyEditors(b) {
    var editable = b && b !== sunBody;
    $("fcEdit").style.display = editable ? "block" : "none";
    if (!editable) return;
    $("fcMassEdit").value = massToSlider(b.m);
    $("fcMassEditV").textContent = fmtMass(b.m);
    $("fcSpeedRow").style.display = b.isMoon ? "none" : "flex";
    $("fcSizeRow").style.display = b.isBH ? "none" : "flex"; // olay ufku kütleden gelir
    var sp = b.vel ? b.vel.length() : 0;
    $("fcSpeedEdit").value = sp;
    $("fcSpeedEditV").textContent = fmtSpeed(sp);
    $("fcSizeEdit").value = b.R;
    $("fcSizeEditV").textContent = fmtLen(b.R);
  }
  $("resetSim").addEventListener("click", function () { location.reload(); });

  // Cisim Oluştur paneli: yalnızca istenince görünür
  $("creatorToggle").addEventListener("click", function () {
    var c = $("creator");
    c.classList.toggle("open");
    if (!c.classList.contains("open")) setAimMode("none");
  });
  $("creatorClose").addEventListener("click", function () {
    $("creator").classList.remove("open");
    setAimMode("none");
  });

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
        name: takeName("Uydu"),
        r: focusBody.R * 2.2 + Math.random() * focusBody.R * 2,
        // seçilen boyut/kütle, ebeveynine oranla makul sınırda
        R: Math.min(settings.newSize, focusBody.R * 0.3),
        m: Math.min(settings.newMass, focusBody.m * 0.5), gm: 5,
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
    var center = orbitCenter(null);
    var pos = new THREE.Vector3(Math.cos(ang) * r, 0, Math.sin(ang) * r);
    if (center) pos.add(center.pos);
    var vel = orbitalStart(pos).vel;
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
        launchMeteor(new THREE.Vector3(), new THREE.Vector3(),
          " — GÜNEŞ meteora dönüştü! Merkezi kütle kalktı", settings.newMass);
        return;
      }
      var sb = createDynamicBody(type, new THREE.Vector3(), new THREE.Vector3(), true);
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
      launchMeteor(pos, vel, " — " + oldName + " meteora dönüştü", settings.newMass);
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
  function applySwapDefaults() {
    var d = typeDefaults[$("swapType").value];
    if (!d) return;
    $("swapMass").value = massToSlider(d.m);
    $("swapMassV").textContent = fmtMass(d.m);
    $("swapSize").value = d.R;
    $("swapSizeV").textContent = fmtLen(d.R);
  }
  $("swapBody").addEventListener("click", openSwapModal);
  $("swapType").addEventListener("change", applySwapDefaults);
  $("swapMass").addEventListener("input", function () {
    $("swapMassV").textContent = fmtMass(sliderToMass(parseFloat(this.value)));
  });
  $("swapSize").addEventListener("input", function () {
    $("swapSizeV").textContent = fmtLen(parseFloat(this.value));
  });
  $("swapCancel").addEventListener("click", function () {
    $("swapModal").classList.remove("open");
    swapTarget = null;
  });
  $("swapConfirm").addEventListener("click", function () {
    $("swapModal").classList.remove("open");
    if (!swapTarget) return;
    // seçilen özellikleri oluşturucu durumuna aktar ve değiştir
    setCreatorValues(sliderToMass(parseFloat($("swapMass").value)), parseFloat($("swapSize").value));
    $("throwType").value = $("swapType").value;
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
    camera.position.set(3000, 1700, 3000);
    controls.target.set(0, 0, 0);
  });
  $("resetSats").addEventListener("click", function () {
    if (planets.indexOf(earth) < 0) { setEvent("🛰 Dünya yok — uydular kurulamaz"); return; }
    satellites.slice().forEach(removeSatellite);
    satDefs.forEach(createSatellite);
    setEvent("🛰 Uydular başlangıç yörüngelerine döndü");
    staticDirty = true;
  });
  // Dar ekranda ana panel başlığa indirgenmiş başlar (CSS yalnız orada etkili)
  $("ui").classList.add("closed");
  $("ui").querySelector("h1").addEventListener("click", function () {
    $("ui").classList.toggle("closed");
  });
  $("help").querySelector("h2").addEventListener("click", function () {
    $("help").classList.toggle("open");
  });
  $("dilation").querySelector("h2").addEventListener("click", function () {
    $("dilation").classList.toggle("open");
  });

  // Olay geçmişi: felaket zincirlerinde tek satır anında eziliyordu;
  // son 3 olay görünür kalır (en yenisi üstte, eskiler soluk)
  var eventLog = [];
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
    // vurgu animasyonunu yeniden başlat
    el.classList.remove("flash");
    void el.offsetWidth;
    el.classList.add("flash");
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
    $("iMeteors").textContent = meteors.length;
    updateFocusCard();
  }

  // 0 = Güneş, 1-8 = gezegenler
  var FOCUS_KEYS = ["Güneş", "Merkür", "Venüs", "Dünya", "Mars", "Jüpiter", "Satürn", "Uranüs", "Neptün"];
  window.addEventListener("keydown", function (e) {
    var modalOpen = $("swapModal").classList.contains("open");
    // Esc yazı alanındayken de çalışır
    if (e.key === "Escape") {
      if (modalOpen) {
        $("swapModal").classList.remove("open");
        swapTarget = null;
      } else {
        setFocus(null);
        setAimMode("none");
      }
      return;
    }
    if (modalOpen) {
      if (e.key === "Enter" && e.target === $("swapName")) $("swapConfirm").click();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return; // tarayıcı kısayolları
    // kaydırıcı odaktayken kısayollar çalışır; yazı/menü/onay kutusunda çalışmaz
    var tag = e.target.tagName;
    if (tag === "SELECT" || (tag === "INPUT" && e.target.type !== "range")) return;
    var k = e.key.toLowerCase();
    if (e.code === "Space") { e.preventDefault(); $("pauseBtn").click(); }
    else if (k === "m") spawnMeteor();
    else if (k === "l") spawnLightBeam();
    else if (k === "r") $("resetCam").click();
    else if (k === "h") document.body.classList.toggle("clean");
    else if (k === "+" || k === "=") stepTime(1);
    else if (k === "-") stepTime(-1);
    else if (/^[0-8]$/.test(k)) {
      var f = focusList.filter(function (x) { return x.name === FOCUS_KEYS[+k]; })[0];
      if (f) setFocus(f.body, true);
    }
  });

  window.addEventListener("resize", function () {
    camera.aspect = viewW() / viewH();
    camera.updateProjectionMatrix();
    renderer.setSize(viewW(), viewH());
  });

  // ---------- Ana döngü ----------
  var simTime = 0;
  var lastReal = performance.now();
  var dtEma = 0.016, frameNo = 0; // uyarlanabilir kalite için kare süresi ortalaması

  // Fizik küçük dilimlerle ilerler: 64× hızda bir karelik süre (≈3 sim-s)
  // tek hamlede atlanınca cisimler çarpışmadan birbirinin içinden geçiyordu.
  var MAX_SLICE = 0.1;
  function stepPhysics(dt) {
    var n = Math.max(1, Math.ceil(dt / MAX_SLICE - 1e-9));
    var h = dt / n;
    var hMax = Math.max(0.004, dt / 100); // kare başına en çok ~100 Verlet adımı
    for (var s = 0; s < n; s++) {
      simTime += h;
      // N-cisim: tüm gezegenler + eklenen cisimler birbirini çeker
      integratePlanets(h, hMax);
      handlePlanetCollisions();
      // gövdeler sırayla: Güneş, gezegenler(mesh), aylar, uydular
      for (var bi = 0; bi < bodies.length; bi++) {
        if (bodies[bi].update(simTime, h) === false) {
          removeSatellite(bodies[bi]);
          bi--;
        }
      }
      updateMeteors(h);
      updatePhotons(h);
      if (settings.showTrails) {
        for (var ti = 0; ti < bodies.length; ti++) {
          var b = bodies[ti];
          if (b.trail) b.trail.push(b.pos, (b.isMoon || b.isSat) ? 1.5 : 6);
        }
      }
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

      // ikiz saat: İYU'nun Dünya yüzeyine göre birikmiş öz-zaman farkı
      for (var qi = 0; qi < satellites.length; qi++) {
        if (satellites[qi].name === "İYU") {
          tauDeltaIYU += (satClockRate(satellites[qi]) - earthSurfaceRate()) * dt;
          break;
        }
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
    if ((!settings.paused || staticDirty) && !skipHeavy) {
      if (settings.showLattice) updateWarpCage(collectWarpSources());
      staticDirty = false;
    }

    warpCage.lines.visible = settings.showLattice;
    warpCage.lines.material.opacity = settings.cageGlow;
    orbitGuides.forEach(function (l) { l.visible = settings.showTrails; });
    if (mercury.trail) mercury.trail.line.visible = settings.showTrails;

    var camToEarth = camera.position.distanceTo(earth.pos);
    bodies.forEach(function (b) {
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
    renderer.render(scene, camera);
  }

  function animate() {
    requestAnimationFrame(animate);
    tick();
  }

  // Konsoldan test/hata ayıklama kancası
  window.__sim = {
    camera: camera,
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
    memory: function () { return renderer.info.memory; }, // sızıntı denetimi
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
