/* Tarayıcısız regresyon testleri:  node tests/regression.js
   DOM, 2B tuval ve WebGL taklit edilir; fizik ve arayüz mantığı gerçek
   js/main.js üzerinde çalışır. Her test taze bir simülasyon kurar ve ayrı
   bir iş parçacığında, birbirine paralel koşar. */
"use strict";
const fs = require("fs");
const path = require("path");
const os = require("os");
const { Worker, isMainThread, parentPort, workerData } = require("worker_threads");

const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const HTML = read("index.html");
const THREE_SRC = read("lib/three.min.js");
const MAIN_SRC = read("js/main.js");

// ---------- Taklit DOM ----------
function makeElement(tag, id) {
  const classes = new Set();
  const listeners = {};
  const ctx2d = new Proxy({}, {
    get: (t, k) => (k in t ? t[k] : (k === "measureText"
      ? (s) => ({ width: String(s).length * 20 })
      : () => ({ addColorStop() {} }))),
    set: (t, k, v) => { t[k] = v; return true; }
  });
  const el = {
    tagName: tag.toUpperCase(), id, style: {}, children: [], type: "",
    value: "", textContent: "", innerHTML: "", clientWidth: 1280, clientHeight: 720,
    classList: {
      add: (c) => classes.add(c), remove: (c) => classes.delete(c),
      contains: (c) => classes.has(c),
      toggle(c, on) {
        const want = on === undefined ? !classes.has(c) : !!on;
        if (want) classes.add(c); else classes.delete(c);
        return want;
      }
    },
    addEventListener(t, f) { (listeners[t] = listeners[t] || []).push(f); },
    removeEventListener() {},
    dispatchEvent(e) {
      if (!e.target) e.target = el;
      (listeners[e.type] || []).forEach((f) => f.call(el, e));
      return true;
    },
    click() { el.dispatchEvent({ type: "click", preventDefault() {} }); },
    appendChild(c) { el.children.push(c); return c; },
    getContext: () => ctx2d,
    querySelector(sel) { return sel.includes(":active") ? null : (el["_" + sel] = el["_" + sel] || makeElement(sel)); },
    querySelectorAll: () => [],
    getAttribute: () => null, setAttribute() {}, blur() {}, focus() {}, setPointerCapture() {}, releasePointerCapture() {}
  };
  return el;
}

function boot() {
  const els = {};
  const win = makeElement("window");
  const body = makeElement("body");
  const document = {
    body, documentElement: makeElement("html"), activeElement: null,
    hidden: false, querySelectorAll: () => [],
    createElement: (t) => makeElement(t),
    createElementNS: (ns, t) => makeElement(t),
    getElementById(id) {
      if (!els[id]) {
        const m = HTML.match(new RegExp("<(\\w+)[^>]*\\bid=\"" + id + "\"[^>]*>"));
        if (!m) return null;
        els[id] = makeElement(m[1], id);
        const v = m[0].match(/\bvalue="([^"]*)"/);
        if (v) els[id].value = v[1];
        const ty = m[0].match(/\btype="([^"]*)"/);
        if (ty) els[id].type = ty[1];
      }
      return els[id];
    },
    addEventListener() {}
  };
  // tekrarlanabilirlik için tohumlu rastgelelik
  let seed = 12345;
  const math = {};
  Object.getOwnPropertyNames(Math).forEach((k) => { math[k] = Math[k]; });
  math.random = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

  const sandbox = {
    document, console, Math: math, performance: { now: () => 0 },
    requestAnimationFrame() {}, setTimeout() {}, setInterval() {},
    location: { reload() {}, protocol: "http:", href: "http://localhost/" },
    localStorage: { getItem: () => null, setItem() {} },
    Event: function (t) { this.type = t; },
    innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
    addEventListener: win.addEventListener
  };
  sandbox.window = sandbox; sandbox.self = sandbox;
  // kaynak, taklit genelleri parametre olarak alan bir işlevde çalışır
  const run = (src) => {
    const keys = Object.keys(sandbox);
    new Function(...keys, src).apply(sandbox, keys.map((k) => sandbox[k]));
  };
  new Function("exports", "module", "self", "window", "document", THREE_SRC)
    .call(sandbox, sandbox.THREE = {}, {}, sandbox, sandbox, document);
  const T = sandbox.THREE;
  T.WebGLRenderer = function () {
    this.domElement = makeElement("canvas");
    this.getPixelRatio = () => 1;
    this.capabilities = { getMaxAnisotropy: () => 1 };
    this.setSize = this.setPixelRatio = this.render = function () {};
  };
  T.OrbitControls = function () {
    this.target = new T.Vector3(); this.update = function () {};
  };
  run(MAIN_SRC);

  const $ = (id) => document.getElementById(id);
  const sim = sandbox.__sim;
  // görsel hesaplar (kafes, manyetosfer) testleri yavaşlatır; fiziği etkilemez
  ["showLattice", "showMag"].forEach((id) =>
    $(id).dispatchEvent({ type: "change", target: { checked: false } }));
  return {
    sim, $, T,
    V: (x, y, z) => new T.Vector3(x, y, z),
    planet: (n) => sim.planets.find((p) => p.name === n),
    names: () => sim.getFocusList().map((f) => f.name),
    key(k, target, extra) {
      win.dispatchEvent(Object.assign({
        type: "keydown", key: k, code: k === " " ? "Space" : "", preventDefault() {},
        target: target || body
      }, extra));
    },
    focus: (n) => sim.setFocus(sim.getFocusList().find((f) => f.name === n).body),
    event: () => $("iEvent").innerHTML
  };
}

// ---------- Testler ----------
const tests = [];
const test = (name, fn) => tests.push({ name, fn });
function ok(cond, msg) { if (!cond) throw new Error(msg); }

test("64× zamanda ışık Güneş'in içinden geçemez", () => {
  const measure = (dt) => {
    const w = boot();
    w.key("l");
    for (let t = 0; t < 400 && !/Işık geçti/.test(w.event()); t += dt) w.sim.tick(dt);
    const m = w.event().match(/sapma: ([\d.]+)°.*?\(r₀=([\d.]+)\)/);
    ok(m, "ölçüm yok (dt=" + dt + "): " + w.event());
    return { def: +m[1], b: +m[2] };
  };
  const slow = measure(0.05), fast = measure(3.2);
  ok(Math.abs(slow.b - fast.b) < 3, "en yakın geçiş dt'ye bağlı: " + slow.b + " / " + fast.b);
});

test("64× zamanda Güneş'e düşen gezegen Güneş'e çarpar", () => {
  const w = boot();
  ["Mars", "Venüs", "Plüton"].forEach((n) => {
    const p = w.planet(n);
    p.vel.set(0, 0, 0);
    for (let i = 0; i < 400 && w.sim.planets.includes(p); i++) w.sim.tick(3.2);
    ok(!w.sim.planets.includes(p), n + " Güneş'in içinden geçti");
  });
});

test("64× zamanda meteor gezegenin içinden geçemez", () => {
  const w = boot();
  const u = w.planet("Uranüs");
  let hits = 0;
  for (let i = 0; i < 8; i++) {
    const m0 = u.m;
    w.sim.launchMeteor(u.pos.clone().add(w.V(60 + i * 3.7, 0, 0)),
      u.vel.clone().add(w.V(-24, 0, 0)), "");
    for (let k = 0; k < 4; k++) w.sim.tick(3.2);
    if (u.m > m0 + 1) hits++;
  }
  ok(hits === 8, "isabet " + hits + "/8");
});

test("meteor çarpması momentumu korur (tam esnek olmayan katılma)", () => {
  const w = boot();
  const u = w.planet("Uranüs");
  const m0 = u.m;
  // aynı hızla sürüklenen meteor gezegeni hızlandırmamalı
  w.sim.launchMeteor(u.pos.clone(), u.vel.clone(), "");
  const v0 = u.vel.clone();
  w.sim.tick(0.001);
  ok(u.m > m0, "çarpma olmadı");
  ok(u.vel.distanceTo(v0) < 0.05, "göreli hız sıfırken tepme: " + u.vel.distanceTo(v0));
});

test("birden fazla cisim eklenebilir", () => {
  const w = boot();
  for (let i = 0; i < 5; i++) {
    ok(w.sim.createDynamicBody("gezegen", w.V(700 + i * 60, 0, 0), w.V(0, 0, 5)), (i + 1) + ". cisim reddedildi");
  }
});

test("Güneş meteorla değiştirilebilir (çökme yok)", () => {
  const w = boot();
  w.focus("Güneş");
  w.$("swapBody").click();
  w.$("swapType").value = "meteor";
  w.$("swapMass").value = "40"; w.$("swapSize").value = "2";
  w.$("swapConfirm").click();
  ok(!w.names().includes("Güneş"), "Güneş duruyor");
  w.sim.tick(0.05);
  ok(w.$("iMeteors") && /meteor/i.test(w.event()), "meteor yok: " + w.event());
});

test("cisim sınırındayken değiştirme Güneş'i yok etmez", () => {
  const w = boot();
  while (w.sim.createDynamicBody("gezegen", w.V(5000, 0, 0), w.V(0, 0, 0)) && w.sim.planets.length < 100);
  const n = w.sim.planets.length;
  w.focus("Güneş");
  w.$("swapBody").click();
  w.$("swapType").value = "yildiz";
  w.$("swapMass").value = "90"; w.$("swapSize").value = "20";
  w.$("swapConfirm").click();
  ok(w.sim.planets.length === n + 1, "Güneş gitti, yerine cisim gelmedi");
});

test("kara delik yutar ve olay ufku kütleyle büyür", () => {
  const w = boot();
  const bh = w.sim.createDynamicBody("karadelik", w.V(6000, 0, 0), w.V(0, 0, 0));
  const e = w.planet("Eris");
  e.m = 5000; e.pos.copy(bh.pos);
  w.sim.tick(0.001);
  ok(!w.sim.planets.includes(e), "yutulmadı");
  ok(bh.m > 5000, "kütle artmadı: " + bh.m);
  w.focus(bh.name);
  const R1 = bh.R;
  w.sim.editApply(bh, "mass", bh.m * 1e4);
  ok(bh.R > R1, "ufuk büyümedi: " + R1 + " → " + bh.R);
});

test("cisim adı HTML olarak yorumlanmaz", () => {
  const w = boot();
  w.$("newName").value = "<b>x</b>";
  w.sim.createDynamicBody("gezegen", w.V(900, 0, 0), w.V(0, 0, 4));
  w.sim.tick(0.4);
  ok(!w.$("dilTable").innerHTML.includes("<b>x"), "kaçışlanmamış ad");
});

test("saat hiçbir koşulda durmanın ötesine geçemez", () => {
  const w = boot();
  w.planet("Mars").vel.set(0, 200, 0);
  w.sim.tick(0.4);
  const mars = w.$("dilTable").innerHTML.match(/Mars<\/td><td>([^<]*)/)[1];
  ok(/duruyor/.test(mars) || parseFloat(mars) >= -100, "Mars saati: " + mars);
});

test("Esc, yazı alanındayken de pencereyi kapatır", () => {
  const w = boot();
  w.focus("Mars");
  w.$("swapBody").click();
  w.key("Escape", w.$("swapName"));
  ok(!w.$("swapModal").classList.contains("open"), "pencere açık kaldı");
});

test("Ekle düğmesi hız yüzdesine uyar", () => {
  const w = boot();
  w.$("newSpeedPct").value = "50";
  w.$("newSpeedPct").dispatchEvent({ type: "input" });
  w.$("throwType").value = "gezegen";
  w.$("addOrbit").click();
  const p = w.sim.planets[w.sim.planets.length - 1];
  const vc = Math.sqrt(20000 / p.pos.length());
  ok(Math.abs(p.vel.length() / vc - 0.5) < 0.01, "hız oranı " + (p.vel.length() / vc));
});

test("kara delik Dünya'yı da yutar", () => {
  const w = boot();
  const e = w.planet("Dünya");
  w.sim.createDynamicBody("karadelik", e.pos.clone(), e.vel.clone());
  w.sim.tick(0.01);
  ok(!w.sim.planets.includes(e), "Dünya duruyor");
  w.sim.tick(0.4);
  ok(/Dünya yok/.test(w.$("dilTable").innerHTML), "saat tablosu referansı değişmedi");
});

test("özel adların hâl eki ünlü uyumuna uyar", () => {
  const w = boot();
  const dat = (n) => {
    w.$("newName").value = n;
    return w.sim.createDynamicBody("gezegen", w.V(900, 0, 0), w.V(0, 0, 4)).dat;
  };
  ["Vulkan'a", "Nova'ya", "Kepler'e", "Gezegen-6'ya"].forEach((want) => {
    const got = dat(want.split("'")[0]);
    ok(got === want, got + " (beklenen " + want + ")");
  });
});

test("oluşturma panelindeki kütle meteora uygulanır", () => {
  const w = boot();
  w.$("throwType").value = "meteor";
  w.$("newMass").value = "50";
  w.$("newMass").dispatchEvent({ type: "input" });
  w.$("addOrbit").click();
  const m = w.sim.getMeteors()[0].mass;
  ok(m > 1000, "meteor kütlesi " + m);
});

test("etiket yakınlaşınca ekranı kaplamaz, uzaktan okunur kalır", () => {
  const w = boot();
  const e = w.planet("Dünya");
  [3, 30, 5000].forEach((d) => {
    w.sim.camera.position.copy(e.pos).add(w.V(0, 0, d));
    w.sim.tick(0);
    const frac = e.label.scale.y / (2 * d * Math.tan(55 / 2 * Math.PI / 180));
    ok(frac > 0.02 && frac < 0.05, "uzaklık " + d + ": ekran oranı " + frac.toFixed(3));
  });
});

test("CME yön vektörü birim uzunlukta", () => {
  const w = boot();
  for (let i = 0; i < 10; i++) {
    const c = w.sim.launchCME(null);
    ok(c && Math.abs(c.dir.length() - 1) < 1e-9, "|dir| = " + (c && c.dir.length()));
  }
});

test("200 sim-saniyede (1× ve 64×) Dünya yörüngesi kararlı", () => {
  [0.05, 3.2].forEach((dt) => {
    const w = boot();
    for (let t = 0; t < 200; t += dt) w.sim.tick(dt);
    const r = w.planet("Dünya").pos.length();
    ok(Math.abs(r - 580) < 25, "dt=" + dt + " r=" + r.toFixed(1));
  });
});

// ---------- Fizik: bağımsız kuramsal sonuçlarla karşılaştırma ----------
const GM = 20000;          // G·M☉ (sim birimi)
const C = 63, C_PREC = 120; // simülasyondaki ışık hızları
const only = (w, names) => { // sahnede yalnızca bu gezegenleri bırak
  for (let i = w.sim.planets.length - 1; i >= 0; i--) {
    if (!names.includes(w.sim.planets[i].name)) w.sim.planets.splice(i, 1);
  }
};
const run = (w, total, dt) => { for (let t = 0; t < total - 1e-9; t += dt) w.sim.tick(dt); };

test("fizik: Güneş de çekilir — bağımsız eylemsiz N-cisim ile aynı sonuç", () => {
  const w = boot();
  only(w, ["Dünya", "Jüpiter"]);
  const star = w.sim.createDynamicBody("yildiz", w.V(0, 0, 2400), w.V(3, 0, 0));
  const Gs = GM / w.sim.sun().m;
  star.m = 0.2 * w.sim.sun().m;
  // referans: Güneş'in serbest olduğu eylemsiz çerçevede hız-Verlet
  const B = [{ m: w.sim.sun().m, r: [0, 0, 0], v: [0, 0, 0] }].concat(w.sim.planets.map((p) =>
    ({ m: p.m, r: p.pos.toArray(), v: p.vel.toArray() })));
  const acc = () => B.map((a) => {
    const f = [0, 0, 0];
    B.forEach((b) => {
      if (a === b) return;
      const d = b.r.map((x, k) => x - a.r[k]), q = Math.hypot(...d) ** 3;
      d.forEach((x, k) => { f[k] += Gs * b.m * x / q; });
    });
    return f;
  });
  const h = 0.01, T = 150;
  let a = acc();
  for (let s = 0; s < T / h; s++) {
    B.forEach((b, n) => b.r.forEach((_, k) => { b.r[k] += b.v[k] * h + 0.5 * a[n][k] * h * h; }));
    const a2 = acc();
    B.forEach((b, n) => b.v.forEach((_, k) => { b.v[k] += 0.5 * (a[n][k] + a2[n][k]) * h; }));
    a = a2;
  }
  run(w, T, 0.05);
  w.sim.planets.forEach((p, n) => {
    const err = Math.hypot(...p.pos.toArray().map((x, k) => x - (B[n + 1].r[k] - B[0].r[k])));
    ok(err < 2, p.name + " referanstan " + err.toFixed(1) + " birim saptı");
  });
});

// Schwarzschild ışık sapması (en yakın geçiş r0, kesin integral), derece
function exactDeflection(r0, rs) {
  const N = 2000; let s = 0;
  for (let i = 0; i < N; i++) {
    const x = Math.sin((i + 0.5) / N * Math.PI / 2);
    s += 1 / Math.sqrt(1 - (rs / r0) * (1 + x + x * x) / (1 + x));
  }
  return (2 * s * Math.PI / 2 / N - Math.PI) * 180 / Math.PI;
}

test("fizik: ışık sapması kesin Schwarzschild çözümüyle uyuşur", () => {
  const w = boot();
  only(w, []);
  const rs = 2 * GM / (C * C);
  [70, 110, 200].forEach((b) => {
    const beam = { remaining: 1e9, maxDef: 0, absorbed: 0, minB: Infinity };
    w.sim.makePhoton(w.V(-3300, 0, b), w.V(1, 0, 0), beam);
    const ph = w.sim.getPhotons()[0];
    while (w.sim.getPhotons().length) w.sim.tick(0.05);
    const def = ph.v0.angleTo(ph.vel) * 180 / Math.PI, exact = exactDeflection(ph.minB, rs);
    ok(Math.abs(def / exact - 1) < 0.02, "b=" + b + ": " + def.toFixed(2) + "° (kesin " + exact.toFixed(2) + "°)");
  });
});

test("fizik: kara delik ışığı b < 2.6 r_s'de yakalar, dışında bırakır", () => {
  const w = boot();
  only(w, []);
  const bh = w.sim.createDynamicBody("karadelik", w.V(0, 6000, 0), w.V(0, 0, 0));
  w.sim.editApply(bh, "mass", 2 * w.sim.sun().m);
  const rs = 2 * 2 * GM / (C * C);
  [[2.4, true], [2.8, false]].forEach(([k, captured]) => {
    bh.pos.set(0, 6000, 0); bh.vel.set(0, 0, 0);
    const beam = { remaining: 1e9, maxDef: 0, absorbed: 0, minB: Infinity };
    w.sim.makePhoton(w.V(-600, 6000, k * rs), w.V(1, 0, 0), beam);
    for (let i = 0; i < 800 && w.sim.getPhotons().length; i++) { w.sim.tick(0.05); bh.pos.set(0, 6000, 0); }
    ok((beam.absorbed > 0) === captured, "b=" + k + " r_s: " + (beam.absorbed ? "yutuldu" : "kaçtı"));
  });
});

test("fizik: Merkür devinimi kesin Schwarzschild yörüngesiyle uyuşur", () => {
  const w = boot();
  only(w, ["Merkür"]);
  const seen = [];
  for (let t = 0; t < 700; t += 0.05) {
    w.sim.tick(0.05);
    const m = w.$("iPrec").textContent.match(/^([-+\d.]+)°/);
    if (m && seen[seen.length - 1] !== +m[1]) seen.push(+m[1]);
  }
  // bağımsız çözüm: u'' = GM/L² + 3GMu²/c² − u, enberiden enberiye (RK4)
  const e = 0.2056, rp = 210 * (1 - e), L = rp * Math.sqrt(GM * (1 + e) / rp), h = 1e-3;
  const f = (u) => GM / (L * L) + 3 * GM * u * u / (C_PREC * C_PREC) - u;
  let u = 1 / rp, v = 0, phi = 0;
  for (let half = false; ;) {
    const k1 = v, l1 = f(u), k2 = v + h / 2 * l1, l2 = f(u + h / 2 * k1);
    const k3 = v + h / 2 * l2, l3 = f(u + h / 2 * k2), k4 = v + h * l3, l4 = f(u + h * k3);
    const v0 = v;
    u += h / 6 * (k1 + 2 * k2 + 2 * k3 + k4); v += h / 6 * (l1 + 2 * l2 + 2 * l3 + l4); phi += h;
    if (!half && v0 < 0 && v >= 0) half = true;
    else if (half && v0 > 0 && v <= 0) break;
  }
  const theory = (phi - 2 * Math.PI) * 180 / Math.PI;
  ok(seen.length > 0, "ölçüm yok");
  const shown = +w.$("iPrec").textContent.match(/GR: ([\d.]+)/)[1];
  ok(Math.abs(shown - theory) < 0.15, "paneldeki kuram " + shown + " / " + theory.toFixed(2));
  seen.forEach((x) => ok(Math.abs(x - theory) < 0.15, seen.join(", ") + " (kuram " + theory.toFixed(2) + ")"));
});

test("fizik: ayın hızı gezegenin kütlesine bağlı (Kepler)", () => {
  const w = boot();
  const j = w.planet("Jüpiter"), io = w.sim.moons.find((m) => m.name === "İo");
  const step = () => { // yörüngede kısa sürede dönülen açı
    const a = io.pos.clone().sub(j.pos); w.sim.tick(0.05);
    return a.angleTo(io.pos.clone().sub(j.pos));
  };
  const w1 = step();
  w.sim.editApply(j, "mass", j.m * 4);
  const ratio = step() / w1;
  ok(Math.abs(ratio - 2) < 0.02, "kütle ×4 → açısal hız ×" + ratio.toFixed(2) + " (beklenen ×2)");
});

test("fizik: aylar gerçek yörünge hızıyla döner (Ay ≈ 1.02 km/s)", () => {
  const w = boot();
  w.sim.tick(0.01);
  const moon = w.sim.moons[0], v = moon.vel.distanceTo(w.planet("Dünya").vel) * 2.58e8 / 50825 / 1000;
  ok(Math.abs(v - 1.02) < 0.03, v.toFixed(2) + " km/s");
});

test("fizik: periyot güncel yörüngeden hesaplanır", () => {
  const w = boot();
  only(w, ["Dünya"]);
  w.focus("Dünya");
  const e = w.planet("Dünya");
  e.vel.multiplyScalar(1.2);
  w.sim.tick(0.3);
  // vis-viva: a = 1/(2 − 1.44) r → T = a^1.5 yıl
  const want = Math.pow(1 / (2 - 1.44), 1.5), got = parseFloat(w.$("fcPeriod").textContent);
  ok(Math.abs(got / want - 1) < 0.03, w.$("fcPeriod").textContent + " (beklenen " + want.toFixed(2) + " yıl)");
});

test("fizik: yakındaki kara delik saati yavaşlatır", () => {
  const w = boot();
  const clock = () => {
    w.sim.tick(0.4);
    return parseFloat(w.$("dilTable").innerHTML.match(/Mars<\/td><td>([^<]*)/)[1].replace("duruyor", "-100"));
  };
  const before = clock();
  const mars = w.planet("Mars");
  const bh = w.sim.createDynamicBody("karadelik", mars.pos.clone().add(w.V(0, 60, 0)), mars.vel.clone());
  bh.m = 0.3 * w.sim.sun().m;
  mars.vel.set(0, 0, 0); mars.vel.copy(bh.vel);
  w.sim.tick(0);
  const after = clock();
  ok(after < before - 1, "Mars saati " + before + "% → " + after + "%");
});

test("fizik: çarpışan kara delikler birleşir, kütlenin ~%5'i ışınır", () => {
  const w = boot();
  const a = w.sim.createDynamicBody("karadelik", w.V(6000, 0, 0), w.V(0, 0, 2));
  const b = w.sim.createDynamicBody("karadelik", w.V(6000.1, 0, 0), w.V(0, 0, -2));
  const total = a.m + b.m;
  w.sim.tick(0.0001);
  const left = w.sim.planets.filter((p) => p.isBH);
  ok(left.length === 1, left.length + " kara delik kaldı");
  const loss = 1 - left[0].m / total;
  ok(loss > 0.045 && loss < 0.052, "ışınan oran " + loss.toFixed(3));
});

test("fizik: Güneş'e düşen yıldızın kütlesi Güneş'e katılır", () => {
  const w = boot();
  const M0 = w.sim.sun().m;
  const s = w.sim.createDynamicBody("yildiz", w.V(50, 0, 0), w.V(0, 0, 0));
  s.m = 0.1 * M0;
  w.sim.tick(0.01);
  ok(!w.sim.planets.includes(s), "yıldız duruyor");
  ok(Math.abs(w.sim.sun().m / M0 - 1.1) < 1e-3, "Güneş kütlesi ×" + (w.sim.sun().m / M0).toFixed(3));
});

test("fizik: Güneş'e dalan kara delik onu yutar", () => {
  const w = boot();
  const M0 = w.sim.sun().m;
  const bh = w.sim.createDynamicBody("karadelik", w.V(40, 0, 0), w.V(5, 0, 0));
  bh.m = M0;
  w.sim.tick(0.01);
  ok(!w.names().includes("Güneş"), "Güneş duruyor");
  ok(Math.abs(bh.m / M0 - 2) < 1e-3, "kara delik kütlesi ×" + (bh.m / M0).toFixed(2));
});

test("fizik: Dünya bir yıldıza çarparsa yıldız değil Dünya yok olur", () => {
  const w = boot();
  const e = w.planet("Dünya");
  const s = w.sim.createDynamicBody("yildiz", e.pos.clone().add(w.V(5, 0, 0)), e.vel.clone());
  s.m = 0.1 * w.sim.sun().m;
  w.sim.tick(0.01);
  ok(w.sim.planets.includes(s), "yıldız parçalandı");
  ok(!w.sim.planets.includes(e), "Dünya duruyor");
  w.sim.tick(0.4); // Dünya'sız saat tablosu ve kart çökmeden çalışmalı
  ok(/Mars/.test(w.$("dilTable").innerHTML), "saat tablosu boş");
});

test("fizik: enkazın ortalama hızı parçalanan cisminkine eşittir", () => {
  const w = boot();
  const u = w.planet("Uranüs");
  w.sim.launchMeteor(u.pos.clone(), u.vel.clone().add(w.V(0.1, 0, 0)), "");
  w.sim.tick(1e-6);
  const d = w.sim.getDebris(), mean = w.V(0, 0, 0);
  ok(d.length > 5, "enkaz yok");
  d.forEach((x) => mean.addScaledVector(x.vel, 1 / d.length));
  ok(mean.distanceTo(u.vel) < 0.01, "ortalama ile gezegen hızı farkı " + mean.distanceTo(u.vel).toFixed(2));
});

test("fizik: çok yüksek zaman hızında yörüngeler bozulmaz", () => {
  const w = boot();
  w.$("tsView").value = "500 yıl";
  w.$("tsView").dispatchEvent({ type: "blur" });
  for (let i = 0; i < 12; i++) w.sim.tick(0.05);
  [["Merkür", 210 * 0.7, 210 * 1.3], ["Dünya", 560, 600], ["Jüpiter", 1160, 1240]].forEach(([n, lo, hi]) => {
    const p = w.planet(n);
    ok(p, n + " yok oldu");
    const r = p.pos.length();
    ok(r > lo && r < hi, n + " r=" + r.toFixed(0));
  });
});

// ---------- Koşucu ----------
if (!isMainThread) {
  const { name, fn } = tests[workerData];
  let error = null;
  try { fn(); } catch (e) { error = e.message; }
  parentPort.postMessage({ name, error });
} else {
  // isteğe bağlı süzgeç: node tests/regression.js fizik
  const pick = tests.map((x, i) => i).filter((i) => !process.argv[2] || tests[i].name.includes(process.argv[2]));
  const results = [];
  let next = 0, done = 0;
  const report = () => {
    results.forEach((r) => console.log(r.error ? "  ✗ " + r.name + "\n      " + r.error : "  ✓ " + r.name));
    const failed = results.filter((r) => r.error).length;
    console.log("\n" + (pick.length - failed) + "/" + pick.length + " test geçti");
    process.exitCode = failed ? 1 : 0;
  };
  const launch = () => {
    if (next >= pick.length) return;
    const i = next++;
    const finish = (r) => {
      if (results[i]) return;
      results[i] = r;
      if (++done === pick.length) report(); else launch();
    };
    const wk = new Worker(__filename, { workerData: pick[i] });
    wk.on("message", finish);
    wk.on("error", (e) => finish({ name: tests[pick[i]].name, error: e.message }));
    wk.on("exit", () => finish({ name: tests[pick[i]].name, error: "sonuç vermeden kapandı" }));
  };
  // bilgisayarı boğmamak için çekirdeklerin yarısı, en çok 6
  const n = Math.max(1, Math.min(6, Math.floor(os.cpus().length / 2)));
  for (let k = 0; k < n; k++) launch();
}
