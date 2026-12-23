# Güneş Sistemi Uzay-Zaman Simülasyonu — Genel Görelilik

Güneş'ten Kuiper Kuşağı'na uzanan, uzay-zaman bükülmesini 3 boyutlu gösteren
interaktif simülasyon. Gezegenler, aylar, cüce gezegenler, meteorlar ve ışık
demetlerinin bükülmüş uzay-zamanla nasıl etkileştiğini canlı izleyebilirsiniz.

> **English:** the app is bilingual (Turkish / English). Use the **EN / TR**
> button at the right end of the toolbar; the choice is remembered and the
> system language is detected on first launch.

## Çalıştırma (masaüstü uygulaması)

Kendi penceresinde açılan bir masaüstü uygulamasıdır (Electron).

**Hazır .exe:** `dist\GunesSistemiSimulasyonu.exe` — taşınabilir tek dosya,
kurulum ve Node.js gerektirmez. Başka bir Windows bilgisayara kopyalanabilir.

**.exe'yi yeniden derlemek:** `derle.bat` dosyasına çift tıklayın (ya da
`npm run dist:portable`). Yalnızca derleme için [Node.js](https://nodejs.org)
LTS gerekir.

**Geliştirme (komut satırı):**

```
npm install     # yalnızca ilk sefer
npm start       # uygulamayı aç
npm run dist    # Windows kurulum sihirbazı (NSIS) üretir
```

**Tarayıcıda:** proje klasöründe `python -m http.server 8123` çalıştırıp
`http://localhost:8123` adresini açın (gerçek foto-dokular yalnızca masaüstü
uygulamasında indirilir; tarayıcıda prosedürel dokular kullanılır).

Pencere içi kısayollar: **F11** tam ekran · **F12** geliştirici konsolu ·
**Ctrl+R** yeniden başlat.

### Gerçek gezegen dokuları

İlk açılışta Güneş, gezegenler ve Ay'ın gerçek foto-haritaları
(solarsystemscope, CC BY 4.0) uygulama tarafından indirilir ve
`%APPDATA%\gunes-sistemi-simulasyonu\tex-cache` klasörüne kaydedilir;
sonraki açılışlar internetsiz çalışır. İnternet yoksa prosedürel dokular
kullanılır. Kendi haritanızı kullanmak için `textures/<ad>.jpg` koyun
(taşınabilir .exe'de: exe'nin yanındaki `textures/` klasörü) — ayrıntılar
`textures/README.txt` içinde.

## Özellikler

### Güneş sistemi
- **Güneş + 8 gezegen + Plüton:** Merkür, Venüs, Dünya, Mars, Jüpiter (bantlı),
  Satürn (halkalı), Uranüs, Neptün ve 17° eğik yörüngeli Plüton — Kepler
  yörüngeleri, prosedürel dokular, yörünge kılavuz çemberleri, etiketler.
- **Cüce gezegenler:** Ceres, Plüton, Haumea, Makemake, Eris.
- **Asteroit kuşağı** (2200 parçacık) ve **Kuiper Kuşağı** (5200 parçacık)
  gezegenlerin çekimini hisseder (simplektik entegrasyon).
- **Aylar:** Ay, İo, Europa, Ganymede, Callisto, Titan ve diğerleri — gerçek
  kütle ve periyot oranlarıyla (Kepler'in 3. yasası korunur).
- **Tam N-cisim fiziği:** gerçek kütle oranları (G, SI çapasından türetilir);
  çarpışmalar momentumu korur; manyetosferler, güneş fırtınaları (CME).

### Uzay-zaman görselleştirmesi
- **3B uzay-zaman kafesi:** Schwarzschild metriğinin uzay kısmından
  (dℓ² = dr²/(1 − r_s/r) + r²dΩ²) hesaplanır. Çizgiler arasındaki adımlar eşit
  *gerçek* uzunluktadır; kütleye yakın aynı aralığa daha çok cetvel sığdığı
  için sıklaşırlar. Dönüşüm her kütle dağılımında birebirdir, çizgiler kesişmez.
- **Kafes bakılan cismi izler:** o cismi merkez alır, yakınlaştıkça gözleri
  küçülür. Kütle değişince bükülme her zaman aynı yönde değişir.
- **Renk** zaman kısmını (|Φ|/c²) gösterir: mavi normal, kehribar yavaş akan zaman.
- **Büyütme:** gerçek sapma gözle görülmez. Çizilen kuyu S = K·ln(1 + E·r_s/K):
  hafif cisimde kütleyle doğru orantılı, ağırda yavaşlayan ama hep artan bir
  büyütme. "Küçük cisimleri büyüt" 1× iken gerçek kütle oranı kullanılır.
- **Kütleçekim dalgaları (temsilî):** c hızında yayılan küresel cephe; gerilme
  enine, izsiz (hacim korunur), dört kutuplu ve 1/r ile azalır.

### Genel Görelilik gösterileri
- **Kara delikler:** olay ufku kütleden (r = 2GM/c²) hesaplanır; gölge
  (2.6 r), foton halkası ve yığılma diski çizilir; uzay-zaman kafesi ufkun
  yüzeyinde biter.
- **Merkür'ün enberi devinimi:** Eliptik yörünge + GR 1PN düzeltmesi
  (a = −GM/r²·(1 + 3L²/c²r²)); enberi her turda kayar, pembe iz rozet deseni
  çizer, kayma canlı ölçülür (~+7.9°/tur, abartılı; kesin Schwarzschild değeriyle uyuşur). Newton'un açıklayamadığı
  bu kayma (gerçekte 43″/yüzyıl) GR'nin ilk büyük doğrulamasıydı.
- **Işık bükülmesi (L):** Foton demeti Güneş'in yanından geçer — Eddington
  1919 deneyi. Zayıf alanda sapma Newton'un 2 katıdır (α = 4GM/c²b). Yol, kesin
  Schwarzschild eğriliğiyle hesaplanır; ölçülen sapma kuramla %2 içinde uyuşur. Yutulan ışınlar sayılır.
- **Zaman genişlemesi:** Panel her cismin saatini Dünya yüzeyine kıyaslar
  (dτ/dt = √(1 + 2Φ/c²)·√(1 − v²/c²); olay ufkunda saat durur): Güneş yüzeyi geri, dış gezegenler ileri;
  odaklanılan cismin saatinin Dünya'ya göre birikmiş farkı (ikiz saat) sayılır.

### Etkileşim
- **Odak/takip:** Bir gezegene tıklayın ya da "Odak" menüsünden seçin —
  kamera cismi izler, bilgi kartı (yörünge, hız, kütle, saat farkı) açılır.
  İzlerken döndürüp yakınlaşabilirsiniz; **Esc** odağı bırakır.
- **Meteor gönderme (M):** "Meteor hedefi" menüsünden seçilen cisme (ya da
  rastgele) öngörülü atış. Çarpma (kütle katımı, momentum tepmesi, yüzey
  ısınması), yakalanma, sapan etkisi (Jüpiter idealdir).
- **Cisim editörü:** seçilen yarıçapa (önizleme halkasıyla) yeni gezegen /
  uydu / yıldız / kara delik / meteor ekleme; odaktaki gezegeni türle
  değiştirme (aylar aktarılır); fare ile nişan alıp fırlatma.
- **Fizik düzenleme:** odaklanılan her cismin kütlesi, yörünge hızı ve
  boyutu fizik kartındaki ⚙ kaydırıcılarla canlı değiştirilebilir.
- **Yerleşim:** solda araç çubuğu (Cisim ekle, Ayarlar, Ölçümler, Yardım; aynı
  anda bir panel açılır), altta zaman çubuğu, sağda seçilen cismin kartı.
- Kaydırıcılar / değer kutuları (SI birimli): zaman hızı, bükülme şiddeti,
  küçük cisimleri büyütme, meteor hızı/kütlesi, yörünge yarıçapı.
- Kısayollar: **Boşluk** duraklat · **M** meteor · **L** ışık · **R** kamera ·
  **F / Shift+F** sonraki / önceki cisim · **Esc** odağı bırak.
- **Dönüştür:** fizik kartındaki Kayaç / Gaz / Yıldız / Kara delik düğmeleriyle herhangi bir cisim
  (kara delik dahil) başka türe çevrilir; kütle ve yarıçap türe göre ayarlanır.
- Cismin yakınına tıklamak seçmek için yeterli; imleç altında adı görünür.
  Fizik kartının ayrıntıları gizlenebilir.

## Fizik notları

- Kütle, boyut, mesafe ve ışık hızı gerçek ölçekte değildir — görülebilirlik
  için sıkıştırılmış/abartılmıştır (ör. Merkür devinimi, ışık bükülmesi);
  kütle oranları ise gerçektir. Bilgi kartı gerçek değerleri de gösterir.
- Gezegenler ve eklenen cisimler N-cisim (hız-Verlet) entegrasyonuyla, aylar
  ebeveyn gezegene göre Kepler hareketiyle (periyot gezegenin kütlesine bağlı),
  ışık Schwarzschild jeodeziğinin kesin eğriliğiyle hesaplanır.
- Sahne Güneş-merkezlidir ama Güneş çakılı değildir: gezegenlerin ve eklenen
  yıldızların Güneş'i çekmesi, ivmeli çerçevenin dolaylı terimiyle katılır.
  Sonuç, bağımsız bir eylemsiz çerçeve N-cisim çözümüyle test edilir.
- Çarpışmalarda kütle ve momentum taşınır; Güneş'e düşen kütle Güneş'e katılır,
  çarpışan kara delikler birleşir (kütlenin en çok ~%5'i dalga olarak ışınır).
- Zaman hızı en çok 10 yıl/sn'dir; üstünde yörüngeler doğru çözülemez.
- Kafes, metriğin zayıf alan (doğrusal) çözümüdür; Güneş sistemi gerçekte bu
  kadar zayıf alandadır. Kara delikte buna kesin Schwarzschild çözümü eklenir.
  İç içe yakın kara deliklerde toplam yaklaşıktır.
- Bilinen basitleştirmeler: 1PN düzeltmesi yalnız Merkür'e uygulanır; bir ay
  yıldıza çevrilse bile kendi gezegenini sarsmaz; çarpışma yarıçapları
  büyütülmüş görsel yarıçaplardır.

## Performans ve güvenlik (v18)

- Küre LOD (uzakta düşük, yakında yüksek ayrıntı), indeksli kafes geometrisi,
  düz dizili parçacık fiziği → sahne üçgenleri −83%, kare başı JS ~yarıya indi.
- Yavaş yüksek-DPI ekranlarda çözünürlük otomatik 1× piksel oranına iner.
- Masaüstü uygulaması `app://` protokolüyle, sandbox ve CSP altında çalışır;
  webSecurity açıktır, harici gezinme engellidir.

## Testler

```
node tests/regression.js
```

Bağımlılık gerekmez; DOM ve WebGL taklit edilir, gerçek `js/main.js` çalışır.

## Dosya yapısı

```
index.html          Arayüz, panel ve yardım metinleri (Türkçe kaynak)
js/i18n.js          Dil desteği (TR/EN): sözlük, dinamik çeviri, EN yardım
js/main.js          Fizik + Three.js görselleştirme
lib/                Three.js r128 + OrbitControls (yerel, çevrimdışı)
tests/              Tarayıcısız regresyon testleri (Node)
textures/           Yerel gerçek dokular (Dünya, Samanyolu) + README
main.electron.js    Electron ana süreci (app:// protokolü, doku önbelleği)
derle.bat           Taşınabilir tek dosya .exe derleyici
dist/               Derlenmiş .exe
CHANGELOG.md        Sürüm geçmişi, tarama bulguları ve ölçümler
```
