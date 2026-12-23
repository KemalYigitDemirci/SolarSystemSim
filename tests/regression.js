/* Tarayıcısız regresyon testleri:  node tests/regression.js
   DOM, 2B tuval ve WebGL taklit edilir; fizik ve arayüz mantığı gerçek
   js/main.js üzerinde çalışır. Her test taze bir simülasyon kurar. */
"use strict";
const fs = require("fs");
const path = require("path");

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
    blur() {}, focus() {}, setPointerCapture() {}, releasePointerCapture() {}
  };
  return el;
}

function boot() {
  const els = {};
  const win = makeElement("window");
  const body = makeElement("body");
  const document = {
    body, documentElement: makeElement("html"), activeElement: null,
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
    location: { reload() {} },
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
    const m = w.event().match(/sapma: ([\d.]+)°.*?\(b=([\d.]+)\)/);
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

test("yutan kara deliğin olay ufku r = 2Gm/c² ile büyür", () => {
  const w = boot();
  const bh = w.sim.createDynamicBody("karadelik", w.V(6000, 0, 0), w.V(0, 0, 0));
  const e = w.planet("Eris");
  e.m = 5000; e.pos.copy(bh.pos);
  w.sim.tick(0.001);
  ok(!w.sim.planets.includes(e), "yutulmadı");
  ok(Math.abs(bh.R - 2 * bh.m / (63 * 63)) < 1e-6, "R=" + bh.R + " m=" + bh.m);
});

test("çarpışan kara delikler birleşir", () => {
  const w = boot();
  const a = w.sim.createDynamicBody("karadelik", w.V(6000, 0, 0), w.V(0, 0, 2));
  const b = w.sim.createDynamicBody("karadelik", w.V(6000.1, 0, 0), w.V(0, 0, -2));
  a.m = 8000; b.m = 4000;
  w.sim.tick(0.0001);
  const left = w.sim.planets.filter((p) => p.isBH);
  ok(left.length === 1, left.length + " kara delik kaldı");
  ok(left[0].m > 11000 && left[0].m < 12000, "kalan kütle " + left[0].m);
});

test("Dünya Güneş'e düşerse uydular havada asılı kalmaz", () => {
  const w = boot();
  const e = w.planet("Dünya");
  e.pos.set(20, 0, 0);
  w.sim.tick(0.01);
  ok(!w.sim.planets.includes(e), "Dünya duruyor");
  w.sim.tick(0.4);
  ok(!/İYU|Jeo-Sabit/.test(w.$("dilTable").innerHTML), "uydular hâlâ saat tablosunda");
  w.$("resetSats").click();
  w.sim.tick(0.4);
  ok(!/İYU/.test(w.$("dilTable").innerHTML), "Dünya yokken uydu kuruldu");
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
  const mars = w.$("dilTable").innerHTML.match(/Mars<\/td><td>([-+\d.]+)%/);
  ok(mars && +mars[1] >= -100, "Mars saati " + (mars && mars[1]) + "%");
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

let failed = 0;
tests.forEach(({ name, fn }) => {
  try { fn(); console.log("  ✓ " + name); }
  catch (e) { failed++; console.log("  ✗ " + name + "\n      " + e.message); }
});
console.log("\n" + (tests.length - failed) + "/" + tests.length + " test geçti");
process.exit(failed ? 1 : 0);
