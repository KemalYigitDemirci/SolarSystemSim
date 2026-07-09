/* =========================================================
   Uzay-Zaman Simülasyonu — Genel Görelilik görselleştirmesi
   Dünya, Ay, yapay uydular ve meteorların uzay-zamanı
   nasıl büktüğünü gösteren interaktif 3B simülasyon.
   ========================================================= */

(function () {
  "use strict";

  // ---------- Temel sabitler (simülasyon birimleri, G = 1) ----------
  var G = 1;
  var EARTH_MASS = 1000;      // dinamik kütle (yörünge hesapları)
  var EARTH_RADIUS = 2.0;
  var MOON_MASS_DYN = 40;     // meteorlara etkiyen dinamik kütle
  var MOON_ORBIT_R = 20;
  var MOON_RADIUS = 0.55;
  var WORLD_LIMIT = 130;      // bu uzaklığı aşan meteorlar silinir

  // ---------- Ayarlar (arayüzden değişir) ----------
  var settings = {
    timeScale: 1.0,
    warp: 1.0,        // ızgara bükülme çarpanı
    massEx: 3.0,      // Ay/uydu görsel kütle abartması
    meteorSpeed: 14,
    meteorMass: 40,
    showGrid: true,
    showLattice: true,
    showTrails: true,
    showLabels: true,
    paused: false
  };

  // ---------- Sahne / kamera / render ----------
  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 2000);
  camera.position.set(38, 24, 38);

  var renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  document.body.appendChild(renderer.domElement);

  var controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxDistance = 300;
  controls.minDistance = 5;

  scene.add(new THREE.AmbientLight(0x334466, 0.9));
  var sun = new THREE.DirectionalLight(0xfff3e0, 1.1);
  sun.position.set(80, 50, 30);
  scene.add(sun);

  // ---------- Yıldız arka planı ----------
  (function makeStars() {
    var n = 2500, pos = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) {
      // küre yüzeyinde düzgün dağılım
      var u = Math.random() * 2 - 1;
      var phi = Math.random() * Math.PI * 2;
      var s = Math.sqrt(1 - u * u);
      var r = 500 + Math.random() * 300;
      pos[i * 3] = s * Math.cos(phi) * r;
      pos[i * 3 + 1] = u * r;
      pos[i * 3 + 2] = s * Math.sin(phi) * r;
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xbfd4ff, size: 1.1, sizeAttenuation: false })));
  })();

  // ---------- Prosedürel dokular ----------
  function makeEarthTexture() {
    var c = document.createElement("canvas"); c.width = 512; c.height = 256;
    var x = c.getContext("2d");
    x.fillStyle = "#1a4d8f"; x.fillRect(0, 0, 512, 256);
    for (var i = 0; i < 90; i++) { // kıtalar
      x.fillStyle = Math.random() < 0.75 ? "#2e7d43" : "#8a6d3b";
      x.beginPath();
      x.ellipse(Math.random() * 512, 40 + Math.random() * 176,
                8 + Math.random() * 40, 5 + Math.random() * 18,
                Math.random() * Math.PI, 0, Math.PI * 2);
      x.fill();
    }
    x.fillStyle = "rgba(240,248,255,0.9)"; // kutuplar
    x.fillRect(0, 0, 512, 14); x.fillRect(0, 242, 512, 14);
    x.fillStyle = "rgba(255,255,255,0.25)"; // bulutlar
    for (var j = 0; j < 60; j++) {
      x.beginPath();
      x.ellipse(Math.random() * 512, Math.random() * 256, 10 + Math.random() * 30, 3 + Math.random() * 6, 0, 0, Math.PI * 2);
      x.fill();
    }
    return new THREE.CanvasTexture(c);
  }

  function makeMoonTexture() {
    var c = document.createElement("canvas"); c.width = 256; c.height = 128;
    var x = c.getContext("2d");
    x.fillStyle = "#9a9a9a"; x.fillRect(0, 0, 256, 128);
    for (var i = 0; i < 120; i++) {
      var g = 100 + Math.floor(Math.random() * 70);
      x.fillStyle = "rgb(" + g + "," + g + "," + g + ")";
      x.beginPath();
      x.arc(Math.random() * 256, Math.random() * 128, 1 + Math.random() * 6, 0, Math.PI * 2);
      x.fill();
    }
    return new THREE.CanvasTexture(c);
  }

  function makeTextSprite(text, color) {
    var c = document.createElement("canvas"); c.width = 256; c.height = 64;
    var x = c.getContext("2d");
    x.font = "bold 34px Segoe UI, sans-serif";
    x.textAlign = "center"; x.textBaseline = "middle";
    x.shadowColor = "rgba(0,0,0,0.9)"; x.shadowBlur = 8;
    x.fillStyle = color || "#cfe3ff";
    x.fillText(text, 128, 32);
    var m = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false });
    var s = new THREE.Sprite(m);
    s.scale.set(7, 1.75, 1);
    return s;
  }

  // ---------- İz (trail) yardımcı sınıfı ----------
  function Trail(color, maxPoints, opacity) {
    this.max = maxPoints;
    this.count = 0;
    this.positions = new Float32Array(maxPoints * 3);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.positions, 3));
    this.geo.setDrawRange(0, 0);
    this.line = new THREE.Line(this.geo, new THREE.LineBasicMaterial({
      color: color, transparent: true, opacity: opacity || 0.55
    }));
    this.line.frustumCulled = false;
    scene.add(this.line);
  }
  Trail.prototype.push = function (p) {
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

  // ---------- Gök cisimleri ----------
  // Her cisim: { name, pos, mesh, label, gridMass(), gridSoft, update(t) }
  var bodies = [];

  // Dünya
  var earth = {
    name: "Dünya",
    pos: new THREE.Vector3(0, 0, 0),
    gridSoft: 2.4,
    gridMass: function () { return EARTH_MASS; },
    mesh: new THREE.Mesh(
      new THREE.SphereGeometry(EARTH_RADIUS, 48, 32),
      new THREE.MeshPhongMaterial({ map: makeEarthTexture(), shininess: 12 })
    ),
    update: function (t) { this.mesh.rotation.y = t * 0.25; }
  };
  earth.mesh.position.copy(earth.pos);
  earth.label = makeTextSprite("Dünya", "#8fd4ff");
  scene.add(earth.mesh, earth.label);
  bodies.push(earth);

  // Atmosfer parıltısı
  var atmo = new THREE.Mesh(
    new THREE.SphereGeometry(EARTH_RADIUS * 1.06, 48, 32),
    new THREE.MeshBasicMaterial({ color: 0x4da3ff, transparent: true, opacity: 0.12, side: THREE.BackSide })
  );
  scene.add(atmo);

  // Ay — eğik dairesel yörünge (analitik)
  var moonOmega = Math.sqrt(G * EARTH_MASS / Math.pow(MOON_ORBIT_R, 3));
  var moonInc = THREE.MathUtils.degToRad(10);
  var moon = {
    name: "Ay",
    pos: new THREE.Vector3(MOON_ORBIT_R, 0, 0),
    gridSoft: 0.9,
    gridMass: function () { return 40 * settings.massEx; },
    mesh: new THREE.Mesh(
      new THREE.SphereGeometry(MOON_RADIUS, 32, 24),
      new THREE.MeshPhongMaterial({ map: makeMoonTexture(), shininess: 4 })
    ),
    trail: new Trail(0x9fb6d4, 220, 0.4),
    update: function (t) {
      var a = moonOmega * t;
      this.pos.set(
        Math.cos(a) * MOON_ORBIT_R,
        Math.sin(a) * MOON_ORBIT_R * Math.sin(moonInc),
        Math.sin(a) * MOON_ORBIT_R * Math.cos(moonInc)
      );
      this.mesh.position.copy(this.pos);
      this.mesh.rotation.y = -a; // kilitli dönme
    }
  };
  moon.label = makeTextSprite("Ay", "#d8e2f0");
  scene.add(moon.mesh, moon.label);
  bodies.push(moon);

  // Yapay uydular — farklı yükseklik ve eğimlerde dairesel yörüngeler
  function makeSatelliteMesh(color) {
    var grp = new THREE.Group();
    var body = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.22, 0.34),
      new THREE.MeshPhongMaterial({ color: 0xd8dde6, emissive: color, emissiveIntensity: 0.25 })
    );
    var panelMat = new THREE.MeshPhongMaterial({ color: 0x2255cc, emissive: 0x112a66, side: THREE.DoubleSide });
    var p1 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.02, 0.24), panelMat);
    var p2 = p1.clone();
    p1.position.x = 0.5; p2.position.x = -0.5;
    grp.add(body, p1, p2);
    return grp;
  }

  var satDefs = [
    { name: "İYU",        r: 3.4, incDeg: 51,  phase: 0.0, color: 0xffaa33 },
    { name: "Kutupsal",   r: 4.6, incDeg: 90,  phase: 1.9, color: 0x66ff99 },
    { name: "Navigasyon", r: 6.4, incDeg: 55,  phase: 3.6, color: 0xff6699 },
    { name: "Jeo-Sabit",  r: 9.0, incDeg: 2,   phase: 5.0, color: 0x66ccff }
  ];

  // Uydular test parçacığı olarak sayısal entegre edilir (hız-Verlet):
  // Dünya + Ay + kütleli meteorların çekimini hissederler. Böylece yakından
  // geçen ağır bir meteor uydu yörüngesini fiilen saptırabilir.
  var satellites = [];

  function createSatellite(d) {
    var inc = THREE.MathUtils.degToRad(d.incDeg);
    var a0 = d.phase;
    var v0 = Math.sqrt(G * EARTH_MASS / d.r); // dairesel yörünge hızı
    var sat = {
      name: d.name,
      r0: d.r,
      deviated: false,
      pos: new THREE.Vector3(
        Math.cos(a0) * d.r,
        Math.sin(a0) * d.r * Math.sin(inc),
        Math.sin(a0) * d.r * Math.cos(inc)
      ),
      vel: new THREE.Vector3(
        -Math.sin(a0),
        Math.cos(a0) * Math.sin(inc),
        Math.cos(a0) * Math.cos(inc)
      ).multiplyScalar(v0),
      gridSoft: 0.5,
      gridMass: function () { return 5 * settings.massEx; },
      mesh: makeSatelliteMesh(d.color),
      trail: new Trail(d.color, 160, 0.45),
      update: function (t, dt) { return integrateSatellite(this, dt); }
    };
    sat.label = makeTextSprite(d.name, "#ffd9a8");
    sat.label.scale.set(4.5, 1.12, 1);
    scene.add(sat.mesh, sat.label);
    bodies.push(sat);
    satellites.push(sat);
  }

  function integrateSatellite(sat, dt) {
    if (dt > 0) {
      var n = Math.min(60, Math.max(1, Math.ceil(dt / 0.006)));
      var h = dt / n;
      for (var s = 0; s < n; s++) {
        var a1 = accelParticle(sat.pos).clone();
        sat.pos.addScaledVector(sat.vel, h).addScaledVector(a1, 0.5 * h * h);
        var a2 = accelParticle(sat.pos);
        sat.vel.addScaledVector(a1.add(a2), 0.5 * h);
      }
    }
    sat.mesh.position.copy(sat.pos);
    sat.mesh.lookAt(earth.pos);

    var r = sat.pos.length();
    if (!sat.deviated && Math.abs(r - sat.r0) / sat.r0 > 0.25) {
      sat.deviated = true;
      setEvent("🛰 " + sat.name + " uydusunun yörüngesi saptı!");
    }
    if (r < EARTH_RADIUS + 0.12) {
      addFlash(sat.pos, 3);
      addRipple(sat.pos.x, sat.pos.z, 0.5);
      setEvent("💥 " + sat.name + " uydusu atmosfere girip düştü!");
      return false;
    }
    if (r > WORLD_LIMIT) {
      setEvent("🌌 " + sat.name + " uydusu sistemden fırlatıldı!");
      return false;
    }
    return true;
  }

  function removeSatellite(sat) {
    scene.remove(sat.mesh);
    scene.remove(sat.label);
    sat.trail.dispose();
    var i = bodies.indexOf(sat);
    if (i >= 0) bodies.splice(i, 1);
    i = satellites.indexOf(sat);
    if (i >= 0) satellites.splice(i, 1);
  }

  satDefs.forEach(createSatellite);

  // ---------- Uzay-zaman ızgarası (gömme diyagramı) ----------
  var GRID_SIZE = 90, GRID_SEG = 128;
  var gridGeo = new THREE.PlaneGeometry(GRID_SIZE, GRID_SIZE, GRID_SEG, GRID_SEG);
  gridGeo.rotateX(-Math.PI / 2);
  var gridPos = gridGeo.attributes.position;
  var gridBaseX = new Float32Array(gridPos.count);
  var gridBaseZ = new Float32Array(gridPos.count);
  for (var gi = 0; gi < gridPos.count; gi++) {
    gridBaseX[gi] = gridPos.getX(gi);
    gridBaseZ[gi] = gridPos.getZ(gi);
  }
  var gridColors = new Float32Array(gridPos.count * 3);
  gridGeo.setAttribute("color", new THREE.BufferAttribute(gridColors, 3));

  var gridWire = new THREE.Mesh(gridGeo, new THREE.MeshBasicMaterial({
    wireframe: true, vertexColors: true, transparent: true, opacity: 0.85
  }));
  var gridFill = new THREE.Mesh(gridGeo, new THREE.MeshBasicMaterial({
    color: 0x0a1830, transparent: true, opacity: 0.22, side: THREE.DoubleSide,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1
  }));
  scene.add(gridWire, gridFill);

  var COL_FLAT = new THREE.Color(0x1c2a4a);
  var COL_DEEP = new THREE.Color(0x33e0ff);
  var COL_WAVE = new THREE.Color(0xffe9b0);

  // ---------- 3B kafes: uzayın hacimsel büzülmesi ----------
  var lattice = (function () {
    var pts = [];               // taban noktaları (segment çiftleri halinde)
    var LX = 30, LY = 12, LZ = 30, STEP = 6, SUB = 2;
    function addPolyline(fn, from, to) {
      for (var s = from; s < to - 1e-6; s += SUB) {
        pts.push(fn(s), fn(s + SUB));
      }
    }
    var y, z, x;
    for (y = -LY; y <= LY; y += STEP)
      for (z = -LZ; z <= LZ; z += STEP)
        (function (yy, zz) { addPolyline(function (s) { return [s, yy, zz]; }, -LX, LX); })(y, z);
    for (y = -LY; y <= LY; y += STEP)
      for (x = -LX; x <= LX; x += STEP)
        (function (yy, xx) { addPolyline(function (s) { return [xx, yy, s]; }, -LZ, LZ); })(y, x);
    for (x = -LX; x <= LX; x += STEP)
      for (z = -LZ; z <= LZ; z += STEP)
        (function (xx, zz) { addPolyline(function (s) { return [xx, s, zz]; }, -LY, LY); })(x, z);

    var n = pts.length;
    var base = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) {
      base[i * 3] = pts[i][0]; base[i * 3 + 1] = pts[i][1]; base[i * 3 + 2] = pts[i][2];
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(base.slice(), 3));
    var lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({
      color: 0x3f6fb0, transparent: true, opacity: 0.28
    }));
    lines.frustumCulled = false;
    scene.add(lines);
    return { base: base, geo: geo, lines: lines, count: n };
  })();

  // ---------- Kütleçekim dalgası halkaları ----------
  var ripples = []; // {x, z, t0, amp}
  var RIPPLE_SPEED = 16, RIPPLE_SIGMA = 1.7, RIPPLE_DECAY = 1.1;

  function addRipple(x, z, amp) {
    ripples.push({ x: x, z: z, t0: simTime, amp: amp });
    if (ripples.length > 12) ripples.shift();
  }

  // ---------- Meteorlar ----------
  var meteors = []; // {pos, vel, mass, mesh, trail, prevRadial, glow}
  var meteorGeo = new THREE.SphereGeometry(0.28, 16, 12);

  function spawnMeteor() {
    var theta = Math.random() * Math.PI * 2;
    var start = new THREE.Vector3(Math.cos(theta), (Math.random() - 0.5) * 0.35, Math.sin(theta)).multiplyScalar(55);
    // vuruş parametresi: Dünya merkezinden 3–11 birim ıskalayacak şekilde nişan al
    var dirIn = start.clone().negate().normalize();
    var perp = new THREE.Vector3().crossVectors(dirIn, new THREE.Vector3(0, 1, 0)).normalize();
    if (perp.lengthSq() < 0.5) perp.set(1, 0, 0);
    var b = (3 + Math.random() * 8) * (Math.random() < 0.5 ? -1 : 1);
    var target = perp.multiplyScalar(b);
    var vel = target.clone().sub(start).normalize().multiplyScalar(settings.meteorSpeed);

    var mat = new THREE.MeshPhongMaterial({ color: 0xb8895a, emissive: 0xff5522, emissiveIntensity: 0.6 });
    var mesh = new THREE.Mesh(meteorGeo, mat);
    var scale = 0.7 + settings.meteorMass / 80;
    mesh.scale.setScalar(scale);
    mesh.position.copy(start);
    scene.add(mesh);

    var m = {
      pos: start, vel: vel, mass: settings.meteorMass,
      mesh: mesh,
      trail: new Trail(0xff9955, 260, 0.7),
      prevRadial: vel.dot(start.clone().normalize()),
      gridSoft: 0.7,
      gridMass: function () { return this.mass; }
    };
    meteors.push(m);
    addRipple(start.x, start.z, 0.15 * (settings.meteorMass / 40));
    setEvent("☄ Meteor fırlatıldı (hız " + settings.meteorSpeed.toFixed(1) + ", kütle " + settings.meteorMass + ")");
  }

  // Newton yaklaşımıyla ivme (zayıf alan jeodeziği)
  var _acc = new THREE.Vector3(), _tmp = new THREE.Vector3();
  function accelAt(p) {
    _acc.set(0, 0, 0);
    // Dünya
    _tmp.copy(earth.pos).sub(p);
    var d2 = Math.max(_tmp.lengthSq(), 0.6);
    _acc.add(_tmp.normalize().multiplyScalar(G * EARTH_MASS / d2));
    // Ay
    _tmp.copy(moon.pos).sub(p);
    d2 = Math.max(_tmp.lengthSq(), 0.3);
    _acc.add(_tmp.normalize().multiplyScalar(G * MOON_MASS_DYN / d2));
    return _acc;
  }

  // Uydular için ivme: Dünya + Ay + kütleli meteorların çekimi
  var _accP = new THREE.Vector3(), _tmpP = new THREE.Vector3();
  function accelParticle(p) {
    _accP.copy(accelAt(p));
    for (var i = 0; i < meteors.length; i++) {
      _tmpP.copy(meteors[i].pos).sub(p);
      var d2 = Math.max(_tmpP.lengthSq(), 0.15);
      _accP.add(_tmpP.normalize().multiplyScalar(G * meteors[i].mass / d2));
    }
    return _accP;
  }

  // ---------- Işık bükülmesi (fotonlar) ----------
  // Zayıf alanda ışık, Newton'un öngördüğünün tam 2 katı sapar (GR'nin
  // 1919 Eddington deneyiyle doğrulanan öngörüsü). Görülebilirlik için
  // ışık hızı simülasyon ölçeğinde küçük seçildi.
  var C_LIGHT = 50;
  var photons = [];       // {pos, vel, v0, mesh, trail, beam}
  var fadingTrails = [];  // sönümlenen ışık izleri
  var photonGeo = new THREE.SphereGeometry(0.09, 8, 6);
  var photonMat = new THREE.MeshBasicMaterial({ color: 0xfff6c0 });

  function spawnLightBeam() {
    var theta = Math.random() * Math.PI * 2;
    var dir = new THREE.Vector3(Math.cos(theta), 0, Math.sin(theta)); // geliş yönü
    var perp = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
    var impactParams = [3, 4.5, 6, 8, 10.5, 13];
    var beam = { remaining: impactParams.length, maxDef: 0, absorbed: 0 };
    impactParams.forEach(function (b) {
      var start = dir.clone().multiplyScalar(-70).addScaledVector(perp, b);
      var mesh = new THREE.Mesh(photonGeo, photonMat);
      mesh.position.copy(start);
      scene.add(mesh);
      photons.push({
        pos: start,
        vel: dir.clone().multiplyScalar(C_LIGHT), // paralel demet
        v0: dir.clone(),
        mesh: mesh,
        trail: new Trail(0xfff2a0, 300, 0.9),
        beam: beam
      });
    });
    setEvent("💡 Işık demeti gönderildi — bükülmeyi izleyin");
  }

  function finishPhoton(i, absorbed) {
    var ph = photons[i];
    scene.remove(ph.mesh);
    fadingTrails.push(ph.trail);
    var beam = ph.beam;
    beam.remaining--;
    if (absorbed) beam.absorbed++;
    else {
      var def = THREE.MathUtils.radToDeg(ph.v0.angleTo(ph.vel.clone().normalize()));
      if (def > beam.maxDef) beam.maxDef = def;
    }
    if (beam.remaining === 0) {
      var msg = "💡 Işık demeti geçti — en fazla sapma: " + beam.maxDef.toFixed(1) + "° (Dünya'ya en yakın ışın)";
      if (beam.absorbed > 0) msg += " · " + beam.absorbed + " ışın yutuldu";
      setEvent(msg);
    }
    photons.splice(i, 1);
  }

  function updatePhotons(dt) {
    if (dt <= 0) return;
    var n = Math.min(150, Math.max(1, Math.ceil(dt * C_LIGHT / 0.6)));
    var h = dt / n;
    for (var i = photons.length - 1; i >= 0; i--) {
      var ph = photons[i];
      for (var s = 0; s < n; s++) {
        // ışık jeodeziği: Newton ivmesinin 2 katı, hız daima c
        ph.vel.addScaledVector(accelAt(ph.pos), 2 * h).setLength(C_LIGHT);
        ph.pos.addScaledVector(ph.vel, h);
      }
      ph.mesh.position.copy(ph.pos);
      ph.trail.push(ph.pos);
      var r = ph.pos.length();
      if (r < EARTH_RADIUS) { finishPhoton(i, true); continue; }
      if (r > 120) finishPhoton(i, false);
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
  // Zayıf alan yaklaşımı: dτ/dt ≈ 1 + Φ/c² − v²/2c²
  // (Φ: kütleçekim potansiyeli, v: yörünge hızı). GPS etkisinin kaynağı.
  var tauDeltaIYU = 0; // İYU saati ile yer saati arasındaki birikmiş fark (s)
  var _groundPos = new THREE.Vector3(EARTH_RADIUS, 0, 0);

  function clockRate(pos, v, skipMoonPotential) {
    var c2 = C_LIGHT * C_LIGHT;
    var phi = -G * EARTH_MASS / Math.max(pos.length(), EARTH_RADIUS);
    if (!skipMoonPotential) {
      phi -= G * MOON_MASS_DYN / Math.max(pos.distanceTo(moon.pos), MOON_RADIUS);
    }
    return 1 + phi / c2 - (v * v) / (2 * c2);
  }

  function groundRate() {
    return clockRate(_groundPos, 0.25 * EARTH_RADIUS, false); // yüzey dönme hızıyla
  }

  var dilTimer = 0;
  function dilRow(name, d) {
    var txt = d === 0
      ? "referans"
      : (d > 0 ? "+" : "") + d.toFixed(2) + "% " + (d > 0 ? "ileri" : "geri");
    return "<tr><td>" + name + "</td><td>" + txt + "</td></tr>";
  }

  function updateDilation(dt) {
    dilTimer += dt;
    if (dilTimer < 0.3) return;
    dilTimer = 0;
    var g = groundRate();
    var html = "<tr><th>Saat</th><th>Yüzeye göre</th></tr>";
    html += dilRow("Dünya yüzeyi", 0);
    html += dilRow("Ay", (clockRate(moon.pos, moonOmega * MOON_ORBIT_R, true) / g - 1) * 100);
    satellites.forEach(function (s) {
      html += dilRow(s.name, (clockRate(s.pos, s.vel.length(), false) / g - 1) * 100);
    });
    $("dilTable").innerHTML = html;
    $("dilTau").textContent = (tauDeltaIYU >= 0 ? "+" : "") + tauDeltaIYU.toFixed(2) + " s";
  }

  // Çarpma parlaması
  var flashes = [];
  function addFlash(p, size) {
    var c = document.createElement("canvas"); c.width = 128; c.height = 128;
    var x = c.getContext("2d");
    var grad = x.createRadialGradient(64, 64, 4, 64, 64, 64);
    grad.addColorStop(0, "rgba(255,255,230,1)");
    grad.addColorStop(0.35, "rgba(255,160,60,0.85)");
    grad.addColorStop(1, "rgba(255,80,20,0)");
    x.fillStyle = grad; x.fillRect(0, 0, 128, 128);
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    sp.position.copy(p);
    sp.scale.setScalar(0.5);
    scene.add(sp);
    flashes.push({ sprite: sp, t0: simTime, size: size });
  }

  function removeMeteor(i) {
    var m = meteors[i];
    scene.remove(m.mesh);
    m.mesh.material.dispose();
    m.trail.dispose();
    meteors.splice(i, 1);
  }

  function updateMeteors(dt) {
    var SUBSTEPS = 4;
    var h = dt / SUBSTEPS;
    for (var i = meteors.length - 1; i >= 0; i--) {
      var m = meteors[i];
      for (var s = 0; s < SUBSTEPS; s++) {
        // hız Verlet entegrasyonu
        var a1 = accelAt(m.pos).clone();
        m.pos.addScaledVector(m.vel, h).addScaledVector(a1, 0.5 * h * h);
        var a2 = accelAt(m.pos);
        m.vel.addScaledVector(a1.add(a2), 0.5 * h);
      }
      m.mesh.position.copy(m.pos);
      m.mesh.rotation.x += dt * 3; m.mesh.rotation.y += dt * 2;
      m.trail.push(m.pos);

      var rEarth = m.pos.length();
      var rMoon = m.pos.distanceTo(moon.pos);

      // Enberi (perigee) tespiti: radyal hız işaret değiştirdiğinde
      var radial = m.vel.dot(_tmp.copy(m.pos).normalize());
      if (m.prevRadial < 0 && radial >= 0 && rEarth < 30) {
        addRipple(m.pos.x, m.pos.z, (0.5 + m.mass / 60) * Math.min(1, 8 / rEarth));
        setEvent("〰 Yakın geçiş! Enberi: " + rEarth.toFixed(1) + " birim — kütleçekim dalgası yayıldı");
        document.getElementById("iPerigee").textContent = rEarth.toFixed(1) + " birim";
      }
      m.prevRadial = radial;

      // Çarpışmalar
      if (rEarth < EARTH_RADIUS + 0.15) {
        addFlash(m.pos, 6 + m.mass / 15);
        addRipple(m.pos.x, m.pos.z, 1.2 + m.mass / 50);
        setEvent("💥 Meteor Dünya'ya çarptı!");
        removeMeteor(i);
        continue;
      }
      if (rMoon < MOON_RADIUS + 0.2) {
        addFlash(m.pos, 3 + m.mass / 30);
        addRipple(m.pos.x, m.pos.z, 0.7 + m.mass / 80);
        setEvent("💥 Meteor Ay'a çarptı!");
        removeMeteor(i);
        continue;
      }
      var hitSat = null;
      for (var si = 0; si < satellites.length; si++) {
        if (m.pos.distanceTo(satellites[si].pos) < 0.5) { hitSat = satellites[si]; break; }
      }
      if (hitSat) {
        addFlash(m.pos, 2.5);
        addRipple(m.pos.x, m.pos.z, 0.5);
        setEvent("💥 Meteor " + hitSat.name + " uydusunu vurdu!");
        removeSatellite(hitSat);
        removeMeteor(i);
        continue;
      }
      if (rEarth > WORLD_LIMIT) {
        setEvent("🌌 Meteor sapan etkisiyle uzaklaştı (hız " + m.vel.length().toFixed(1) + ")");
        removeMeteor(i);
      }
    }
  }

  function updateFlashes() {
    for (var i = flashes.length - 1; i >= 0; i--) {
      var f = flashes[i];
      var age = simTime - f.t0;
      if (age > 1.2) {
        scene.remove(f.sprite);
        f.sprite.material.dispose();
        flashes.splice(i, 1);
        continue;
      }
      var k = age / 1.2;
      f.sprite.scale.setScalar(0.5 + f.size * k);
      f.sprite.material.opacity = 1 - k;
    }
  }

  // ---------- Izgara ve kafes güncelleme ----------
  function collectWarpSources() {
    var list = [];
    var warp = settings.warp * 0.016;
    bodies.forEach(function (b) {
      list.push({ x: b.pos.x, y: b.pos.y, z: b.pos.z, m: warp * b.gridMass(), soft2: b.gridSoft * b.gridSoft });
    });
    meteors.forEach(function (m) {
      list.push({ x: m.pos.x, y: m.pos.y, z: m.pos.z, m: warp * m.mass, soft2: m.gridSoft * m.gridSoft });
    });
    return list;
  }

  var _col = new THREE.Color();
  function updateGrid(sources) {
    var arr = gridPos.array, cols = gridColors;
    var n = gridPos.count;
    for (var i = 0; i < n; i++) {
      var x = gridBaseX[i], z = gridBaseZ[i];
      var y = 0;
      for (var s = 0; s < sources.length; s++) {
        var src = sources[s];
        var dx = x - src.x, dy = src.y, dz = z - src.z;
        y -= src.m / Math.sqrt(dx * dx + dy * dy + dz * dz + src.soft2);
      }
      // kütleçekim dalgası halkaları
      var wave = 0;
      for (var r = 0; r < ripples.length; r++) {
        var rp = ripples[r];
        var age = simTime - rp.t0;
        var dxx = x - rp.x, dzz = z - rp.z;
        var d = Math.sqrt(dxx * dxx + dzz * dzz);
        var front = d - RIPPLE_SPEED * age;
        if (Math.abs(front) < RIPPLE_SIGMA * 3) {
          wave += rp.amp * Math.sin(front * 2.0) *
                  Math.exp(-(front * front) / (2 * RIPPLE_SIGMA * RIPPLE_SIGMA)) *
                  Math.exp(-RIPPLE_DECAY * age);
        }
      }
      arr[i * 3 + 1] = y + wave;

      // renk: derinlik + dalga parlaması
      var t = 1 - Math.exp(0.35 * y); // y negatif → t ∈ [0,1)
      _col.copy(COL_FLAT).lerp(COL_DEEP, Math.min(t, 1));
      var w = Math.min(Math.abs(wave) * 2.2, 1);
      if (w > 0.03) _col.lerp(COL_WAVE, w);
      cols[i * 3] = _col.r; cols[i * 3 + 1] = _col.g; cols[i * 3 + 2] = _col.b;
    }
    gridPos.needsUpdate = true;
    gridGeo.attributes.color.needsUpdate = true;
  }

  function updateLattice(sources) {
    var pos = lattice.geo.attributes.position.array;
    var base = lattice.base;
    var pull = 2.2; // kafes çekilme şiddeti
    for (var i = 0; i < lattice.count; i++) {
      var bx = base[i * 3], by = base[i * 3 + 1], bz = base[i * 3 + 2];
      var ox = 0, oy = 0, oz = 0;
      for (var s = 0; s < sources.length; s++) {
        var src = sources[s];
        var dx = src.x - bx, dy = src.y - by, dz = src.z - bz;
        var d2 = dx * dx + dy * dy + dz * dz + src.soft2 + 1.5;
        var f = pull * src.m / d2 / Math.sqrt(d2);
        ox += dx * f; oy += dy * f; oz += dz * f;
      }
      // aşırı çekilmeyi sınırla
      var mag2 = ox * ox + oy * oy + oz * oz;
      if (mag2 > 6.25) {
        var k = 2.5 / Math.sqrt(mag2);
        ox *= k; oy *= k; oz *= k;
      }
      pos[i * 3] = bx + ox; pos[i * 3 + 1] = by + oy; pos[i * 3 + 2] = bz + oz;
    }
    lattice.geo.attributes.position.needsUpdate = true;
  }

  function pruneRipples() {
    for (var i = ripples.length - 1; i >= 0; i--) {
      if (simTime - ripples[i].t0 > 4.5) ripples.splice(i, 1);
    }
  }

  // ---------- Arayüz bağlantıları ----------
  function $(id) { return document.getElementById(id); }

  // Duraklatılmışken ızgara/kafesi her karede yeniden hesaplamamak için:
  // bir ayar değiştiğinde bir kez yeniden çizilir.
  var staticDirty = true;

  function bindSlider(id, key, fmt) {
    var el = $(id), out = $(id + "V");
    el.addEventListener("input", function () {
      settings[key] = parseFloat(el.value);
      out.textContent = fmt ? fmt(settings[key]) : settings[key].toFixed(1);
      staticDirty = true;
    });
  }
  bindSlider("timeScale", "timeScale");
  bindSlider("warp", "warp");
  bindSlider("massEx", "massEx");
  bindSlider("meteorSpeed", "meteorSpeed", function (v) { return v.toFixed(0); });
  bindSlider("meteorMass", "meteorMass", function (v) { return v.toFixed(0); });

  function bindCheck(id, key) {
    $(id).addEventListener("change", function (e) {
      settings[key] = e.target.checked;
      staticDirty = true;
    });
  }
  bindCheck("showGrid", "showGrid");
  bindCheck("showLattice", "showLattice");
  bindCheck("showTrails", "showTrails");
  bindCheck("showLabels", "showLabels");

  // İzler kapatılınca temizle; yoksa yeniden açıldığında eski uçtan
  // yeni konuma "sıçrama çizgisi" oluşuyor.
  $("showTrails").addEventListener("change", function (e) {
    if (!e.target.checked) {
      bodies.forEach(function (b) { if (b.trail) b.trail.clear(); });
    }
  });

  $("spawnMeteor").addEventListener("click", spawnMeteor);
  $("spawnLight").addEventListener("click", spawnLightBeam);
  $("pauseBtn").addEventListener("click", function () {
    settings.paused = !settings.paused;
    this.textContent = settings.paused ? "▶ Devam" : "⏸ Duraklat";
  });
  $("resetCam").addEventListener("click", function () {
    camera.position.set(38, 24, 38);
    controls.target.set(0, 0, 0);
  });
  $("resetSats").addEventListener("click", function () {
    satellites.slice().forEach(removeSatellite);
    satDefs.forEach(createSatellite);
    setEvent("🛰 Uydular başlangıç yörüngelerine döndü");
    staticDirty = true;
  });
  $("help").querySelector("h2").addEventListener("click", function () {
    $("help").classList.toggle("open");
  });
  $("dilation").querySelector("h2").addEventListener("click", function () {
    $("dilation").classList.toggle("open");
  });

  function setEvent(msg) { $("iEvent").textContent = msg; }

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
    $("iTime").textContent = simTime.toFixed(1);
    $("iMeteors").textContent = meteors.length;
  }

  // Klavye kısayolları
  window.addEventListener("keydown", function (e) {
    if (e.target.tagName === "INPUT") return;
    if (e.code === "Space") { e.preventDefault(); $("pauseBtn").click(); }
    else if (e.key === "m" || e.key === "M") spawnMeteor();
    else if (e.key === "l" || e.key === "L") spawnLightBeam();
    else if (e.key === "r" || e.key === "R") $("resetCam").click();
  });

  window.addEventListener("resize", function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // ---------- Ana döngü ----------
  var simTime = 0;
  var lastReal = performance.now();

  function animate() {
    requestAnimationFrame(animate);
    var now = performance.now();
    var rawDt = Math.min((now - lastReal) / 1000, 0.05);
    lastReal = now;

    if (!settings.paused) {
      var dt = rawDt * settings.timeScale;
      simTime += dt;

      for (var bi = bodies.length - 1; bi >= 0; bi--) {
        if (bodies[bi].update(simTime, dt) === false) removeSatellite(bodies[bi]);
      }
      updateMeteors(dt);
      updatePhotons(dt);
      pruneRipples();

      // İkiz saat deneyi: İYU'nun yer saatine göre birikmiş öz-zaman farkı
      for (var qi = 0; qi < satellites.length; qi++) {
        if (satellites[qi].name === "İYU") {
          tauDeltaIYU += (clockRate(satellites[qi].pos, satellites[qi].vel.length(), false) - groundRate()) * dt;
          break;
        }
      }

      // izler
      if (settings.showTrails) {
        if (moon.trail) moon.trail.push(moon.pos);
        bodies.forEach(function (b) { if (b.trail && b !== moon) b.trail.push(b.pos); });
      }
    }
    updateFlashes();
    updateFadingTrails();

    // Duraklatılmışken sahne değişmez; ızgara/kafes yalnızca bir ayar
    // değiştiyse yeniden hesaplanır (boşta CPU tasarrufu).
    if (!settings.paused || staticDirty) {
      var sources = collectWarpSources();
      if (settings.showGrid) updateGrid(sources);
      if (settings.showLattice) updateLattice(sources);
      staticDirty = false;
    }

    gridWire.visible = gridFill.visible = settings.showGrid;
    lattice.lines.visible = settings.showLattice;
    bodies.forEach(function (b) {
      if (b.trail) b.trail.line.visible = settings.showTrails;
      if (b.label) {
        b.label.visible = settings.showLabels;
        b.label.position.copy(b.pos);
        b.label.position.y += (b === earth ? EARTH_RADIUS + 1.4 : 1.1);
      }
    });
    meteors.forEach(function (m) { m.trail.line.visible = true; });

    updateInfo(rawDt);
    updateDilation(rawDt);
    controls.update();
    renderer.render(scene, camera);
  }

  // Açılışta bir meteor göndererek gösteriyi başlat
  setTimeout(spawnMeteor, 1500);
  animate();
})();
