// Electron ana süreci — Güneş Sistemi Simülasyonunu masaüstü penceresinde açar.
//
// v18 güvenlik düzeni:
//   • Sayfa file:// yerine özel app:// protokolünden yüklenir; webSecurity
//     AÇIK kalır, sayfa sandbox içinde çalışır (Node erişimi yok).
//   • Gerçek gezegen foto-haritaları (solarsystemscope, CORS başlığı yok)
//     tarayıcıdan değil ANA SÜREÇTEN indirilir ve kullanıcı klasörüne
//     önbelleklenir → ilk açılıştan sonra internet gerekmez.
//   • Harici bağlantılara gitme / yeni pencere açma engellenir.
const { app, BrowserWindow, Menu, protocol, net, shell } = require("electron");
const path = require("path");
const fs = require("fs");
const { pathToFileURL } = require("url");

const APP_ROOT = __dirname;
const REMOTE_BASE = "https://www.solarsystemscope.com/textures/download/";
const REMOTE_OK = /^2k_[a-z_]+\.jpg$/; // yalnızca bilinen doku adları indirilebilir

// WebGL / GPU: donanım hızlandırmasını zorla (en akıcı render)
app.commandLine.appendSwitch("ignore-gpu-blocklist");
app.commandLine.appendSwitch("enable-gpu-rasterization");

protocol.registerSchemesAsPrivileged([
  { scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }
]);

const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css", ".json": "application/json",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp"
};
const notFound = () => new Response("bulunamadı", { status: 404 });

// Kullanıcının kendi dokuları: taşınabilir .exe'nin yanındaki textures/
// klasörü (paketlenmiş uygulamada asar içine dosya eklenemez).
function userTexDir() {
  if (!app.isPackaged) return null;
  const base = process.env.PORTABLE_EXECUTABLE_DIR || path.dirname(app.getPath("exe"));
  return path.join(base, "textures");
}

// İçerik güvenlik politikası: yalnızca uygulamanın kendi betikleri çalışır;
// dışarıya hiçbir bağlantı kurulamaz (dokular ana süreç üzerinden gelir).
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
            "img-src 'self' data: blob: app:; connect-src 'self' app:; object-src 'none'; base-uri 'none'";

function serveFile(file) {
  const ext = path.extname(file).toLowerCase();
  return fs.promises.readFile(file).then((buf) => {
    const headers = { "content-type": MIME[ext] || "application/octet-stream" };
    if (ext === ".html") headers["content-security-policy"] = CSP;
    return new Response(buf, { headers });
  }, notFound);
}

async function handleTexCache(name) {
  if (!REMOTE_OK.test(name)) return notFound();
  const dir = path.join(app.getPath("userData"), "tex-cache");
  const file = path.join(dir, name);
  if (fs.existsSync(file)) return serveFile(file);
  try {
    const res = await net.fetch(REMOTE_BASE + name);
    if (!res.ok) return notFound();
    const buf = Buffer.from(await res.arrayBuffer());
    fs.promises.mkdir(dir, { recursive: true })
      .then(() => fs.promises.writeFile(file + ".tmp", buf))
      .then(() => fs.promises.rename(file + ".tmp", file))
      .catch(() => {}); // önbelleğe yazılamasa da doku gösterilir
    return new Response(buf, { headers: { "content-type": "image/jpeg" } });
  } catch (e) {
    return notFound(); // çevrimdışı → sayfa prosedürel dokuya düşer
  }
}

function registerAppProtocol() {
  protocol.handle("app", async (req) => {
    const u = new URL(req.url);
    const rel = decodeURIComponent(u.pathname).replace(/^\/+/, "");
    if (u.host === "tex-cache") return handleTexCache(rel);
    if (u.host !== "local") return notFound();
    // kullanıcı dokusu önceliklidir
    const ud = userTexDir();
    if (ud && rel.startsWith("textures/")) {
      const uf = path.join(ud, path.basename(rel));
      if (fs.existsSync(uf)) return serveFile(uf);
    }
    const file = path.normalize(path.join(APP_ROOT, rel));
    if (!file.startsWith(APP_ROOT + path.sep)) return notFound(); // dizin dışına çıkma engeli
    return serveFile(file);
  });
}

let win = null;
function createWindow() {
  win = new BrowserWindow({
    width: 1600,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: "#04060d",
    autoHideMenuBar: true,
    show: false,
    title: "Güneş Sistemi Uzay-Zaman Simülasyonu",
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false }
  });
  Menu.setApplicationMenu(null);        // menü çubuğu yok — tam ekran his
  win.once("ready-to-show", () => win.show()); // beyaz/boş pencere parlaması yok
  win.loadURL("app://local/index.html");

  // harici bağlantı: sistem tarayıcısında aç; uygulama içinde gezinme yok
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => { if (!url.startsWith("app://local/")) e.preventDefault(); });

  // F11 = tam ekran, F12 = geliştirici konsolu, Ctrl+R = yeniden başlat
  win.webContents.on("before-input-event", (e, i) => {
    if (i.type !== "keyDown") return;
    if (i.key === "F11") { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    else if (i.key === "F12") { win.webContents.toggleDevTools(); e.preventDefault(); }
    else if (i.control && (i.key === "r" || i.key === "R")) { win.webContents.reload(); e.preventDefault(); }
  });
  win.on("closed", () => { win = null; });
}

// tek örnek: ikinci kez açılınca mevcut pencere öne gelir
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  });
  app.whenReady().then(() => {
    registerAppProtocol();
    createWindow();
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
}
