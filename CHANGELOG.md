# Sürüm Geçmişi

## v24 — Kütleye doğru tepki veren kafes, yeni arayüz (2026-12-23)

| # | Hata (ölçülen) | Düzeltme |
|---|----------------|----------|
| 1 | **Kütle artınca uzay düzleşiyordu** (v23 hatası): Güneş ×10 yapılınca 250 birimdeki çekilme 139'dan 21'e düşüyordu. Büyütmenin üst sınırı sabitti, yumuşatma yarıçapı ise kütleyle büyüyordu | Kuyu S = K·ln(1 + E·r_s/K): kütleyle her zaman artar; gezegen yıldıza ya da kara deliğe dönüşürken de sığlaşmaz |
| 2 | Kafesin gözleri sabitti (259–778 birim): bir gezegene yaklaşınca çevresinde çizgi kalmıyor, kütlesini değiştirmek görünmüyordu | Kafes bakılan cismi merkez alır, gözleri kamera uzaklığına uyar |
| 3 | Ağır cisim bütün kafesi içine çekip yok ediyordu | İçeri çekilen çizgilerin yerini dıştakiler alır |
| 4 | Çizgi kalabalığı okunmuyordu | Kenarlara doğru solan küresel kafes; mavi → kehribar renk zamanın yavaşlamasını gösterir |
| 5 | Paneller sahneyi kaplıyordu | Yeni arayüz: sol araç çubuğu, aynı anda tek panel, altta zaman çubuğu, sağda cisim kartı, kısa yardım metni, telefon yerleşimi |

- Esc artık sırayla nişanı, açık paneli, sonra seçimi kapatır.
- 4 yeni kafes testi (toplam 42).
- Maliyet: kare başına ortanca JS süresi 4.8 → 6.1 ms.

## v23 — Uzay-zaman kafesi metrikten hesaplanıyor (2026-12-23)

| # | Hata (ölçülen) | Düzeltme |
|---|----------------|----------|
| 1 | Kafes uydurma bir yasayla (d' = d²/(κ+d)) büzülüyordu: radyal sıkışma 1/r² ile sönüyordu (10 r_s'de %0.8, kesin değer %5.7) | Schwarzschild metriğinin uzay kısmı: eşit gerçek uzunlukta adımlar, dr/dℓ = √(1 − r_s/r) |
| 2 | Birden çok kütlede çöküşün merkezi cisimlerin üstüne düşmüyordu | Katkılar cismin gerçek yerinden toplanır, köşe Newton yöntemiyle çözülür; çizgiler kanıtlı olarak kesişmez |
| 3 | Kara delik ufku kafese ayrı bir uydurma formülle ekleniyordu; bazı köşeler ufkun içine giriyordu | Kesin çözüm ufukta biter; aynı kütleli yıldız ve kara deliğin uzak kafesi aynıdır |
| 4 | Kütleçekim dalgası yalnız dikey esniyordu, cephesi silindirdi; dalga boyu (70) kafesin çözebildiğinden (175) kısaydı | Küresel cephe; enine, izsiz, dört kutuplu gerilme; çözülebilir dalga boyu |
| 5 | Güneş'e en yakın kafes çizgisi 550 birim uzaktaydı; güçlü bükülme görünmüyordu | Ortada üç kat ince iç kafes |

- 6 yeni kafes testi: `node tests/regression.js kafes` (toplam 38).
- Maliyet: kare başına ortanca JS süresi 3.0 → 4.8 ms.

## v22 — Fizik düzeltmeleri (2026-12-23)

Her madde kuramdan ya da bağımsız bir çözümden hesaplanan değerle ölçüldü:

| # | Hata (ölçülen) | Düzeltme |
|---|----------------|----------|
| 1 | Güneş merkeze çakılıydı; hiçbir cisim onu çekemiyordu (0.2 M☉ yıldız eklenince Dünya 150 sim-s'de 10.4 birim sapıyordu) | Güneş'in ivmesi hesaplanıp çerçeveden çıkarılır; eylemsiz N-cisim referansıyla fark < 2 birim |
| 2 | Işık yolu güçlü alanda sapmayı ~%8 az veriyordu (21.6° / kesin 23.5°); kuram değeri yutulan ışının geçişiyle hesaplanıyordu | Kesin Schwarzschild eğriliği; ölçüm ve kuram aynı ışına ait |
| 3 | Aylar gezegenin kütlesinden bağımsız dönüyordu | ω ∝ √(M+m) |
| 4 | Ay'ın hızı 5.5 km/s'ydi (gerçek 1.02) — serbest kalan aylar fırlıyordu | Hız gerçek yörünge yarıçapından |
| 5 | Periyot ve yörünge, hız/kütle değişse de başlangıç değerini gösteriyordu | Anlık a, e ve periyot; bağlı değilse "kaçıyor" |
| 6 | Saatler yalnız Güneş'in potansiyelini görüyordu; yandaki kara delik etkisizdi | Tüm cisimlerin potansiyeli toplanır |
| 7 | Kara delikler birbirinin ve Güneş'in içinden geçiyordu | Birleşme (≤ %4.8 ışınım) ve Güneş'i yutma |
| 8 | Güneş'e düşen yıldızın kütlesi yok oluyordu | Kütle ve momentum Güneş'e katılır |
| 9 | Dünya'ya çarpan yıldız parçalanıyordu | Dünya da aynı kurallara uyar |
| 10 | Enkaz, cismin hızının %40'ıyla geride kalıyordu | Ortalama hız = cismin hızı |
| 11 | Çarpışma enerjisi göreli değil mutlak hızdan hesaplanıyordu | ½μv² (indirgenmiş kütle, göreli hız) |
| 12 | Çok yüksek zaman hızında Merkür yok oluyordu | Dilim ≤ 1 sim-saniye, hız ≤ 10 yıl/sn |
| 13 | Merkür deviniminin ölçümü adım boyuna göre oynuyordu; kuram değeri gösterilmiyordu | Geçiş anı ara değerlenir; panelde kesin GR değeri (7.9°) |

- Meteorlar birbirini, yıldıza çevrilen aylar gezegenleri çeker.
- 14 yeni fizik testi: `node tests/regression.js fizik` (toplam 32).

## v21 — Çarpışma, değiştirme ve etiket düzeltmeleri (2026-12-23)

| # | Hata | Çözüm |
|---|------|-------|
| 1 | Hızlı zamanda (64×) ışık, meteor ve gezegenler Güneş'in / birbirinin içinden geçiyordu (ölçülen meteor isabeti 2/8) | Fizik ≤0.1 sim-saniyelik dilimlerle ilerler; çarpışma adım boyunca **süpürülerek** sınanır → 8/8 |
| 2 | Güneş "meteor" ile değiştirilince uygulama hata veriyordu | Güneş meteora dönüşür, merkezi kütle kalkar |
| 3 | Cisim sınırındayken Güneş değiştirilince yerine hiçbir şey gelmiyordu | Değiştirme sınırdan muaf |
| 4 | Güneş yokken yerleştirme/ekleme hâlâ eski Güneş kütlesini kullanıyordu | Merkez: sistemdeki en ağır cisim |
| 5 | Güneş'in yerine konan yıldız sistemi aydınlatmıyordu (ışık menzili 150 birim) | Merkez yıldız tüm sistemi aydınlatır; kaldırılan yıldız ışık kotasını geri verir |
| 6 | "Yörüngeye Ekle" hız yüzdesini, oluşturma paneli meteor kütlesini yok sayıyordu | İkisi de uygulanır |
| 7 | Rastgele güneş fırtınalarının yön vektörü birim değildi (yanlış hız) | Tek açıdan birim vektör |
| 8 | Yakınlaşınca etiketler ekranı kaplıyor, uzaktan okunmuyordu | Etiket boyu ekrana göre sınırlanır |
| 9 | Meteor, parlama, CME ve serbest kalan ay dokuları GPU'da kalıyordu (30 meteorda +30 doku) | Paylaşılan parlama dokusu + tam temizlik (+1) |
| 10 | Patlama parlaması hızlı zamanda tek karede bitiyordu | Süre gerçek saniyeyle ölçülür |
| 11 | Esc yazı alanındayken pencereyi kapatmıyordu; sağ tık atış yapıyordu; Dünya–kara delik teması aynı olayı her karede basıyordu | Düzeltildi |
| 12 | Türkçe ekler: "Dünya'de", "Vulkan'e" | Ünlü uyumuna göre: "Dünya'da", "Vulkan'a" |

- **Testler:** `node tests/regression.js` — tarayıcısız 18 regresyon testi.
- Maliyet: 64× hızda kare başına ~+1 ms; 1×'te ölçülebilir fark yok.

## v20 — Dönüşüm düzeltmesi ve daha kullanışlı arayüz (2026-09-25)

**Hata:** kara delik yıldıza (ya da gezegene) çevrilemiyordu. Dönüşüm
gerçekleşiyor ama yarıçap ufuk boyunda kalıyordu; cisim hâlâ kendi
Schwarzschild yarıçapının içinde olduğu için kütleye/boyuta ilk dokunuşta
yeniden kara deliğe çöküyordu.

**Çözüm:** kara delikten, kendi ufkuna sığmayan ya da tür için fazla ağır bir
cisimden dönüşümde kütle ve yarıçap türe uygun kurulur:
- Yıldız: R ∝ M^0.8 (M < 1 M☉) / M^0.57 (M ≥ 1 M☉), en fazla 20 M☉
- Gaz devi: ~Jüpiter boyu, en fazla 0.075 M☉ (≈ 80 Jüpiter, kahverengi cüce sınırı)
- Kayaç: R ∝ M^0.27, en fazla 10⁻⁴ M☉ (≈ 33 Dünya)
- Yarıçap her zaman ≥ 1.3 × ufuk (görsel c) → yeniden çökme olmaz.
  Kütle düşürülürse olay mesajı eski → yeni değeri gösterir.

**Arayüz:**
- "Madde / dönüşüm" açılır menüsü yerine tek tıkla çalışan **tür düğmeleri**
  (🪨 Kayaç · 🪐 Gaz · ⭐ Yıldız · ⚫ Kara delik); geçerli tür vurgulu.
- Fizik kartı başlığı: **tür rozeti**, **▾ daralt** (ayrıntıları gizler,
  tercih hatırlanır) ve **✕ kapat**.
- Kara delikte "Boyut" devre dışı (olay ufku kütleden gelir); ipucu açıklar.
- **Kolay seçim:** cisme tam isabet gerekmez, ~16 px yakınına tıklamak yeter;
  imleç altında cismin **adı** görünür, imleç el işaretine döner.
- **F / Shift+F:** sıradaki / önceki cisme odaklan.
- Sol kontrol paneli **başlığına tıklayınca daralır** (tercih hatırlanır).
- Eklenebilir cisim sınırı 14 → **24** (varsayılan sistemde yalnızca 1 cisim
  eklenebiliyordu).
- Tüm yeni metinler İngilizceye de çevrildi.

## v19 — İngilizce dil desteği (2026-09-25)

- **TR / EN dil seçimi:** araç çubuğunun sağındaki düğme (EN ↔ TR). Seçim
  hatırlanır; ilk açılışta sistem dili algılanır (Türkçe sistem → Türkçe,
  diğerleri → İngilizce).
- Yeni `js/i18n.js`: arayüzdeki ~230 metin, ~60 dinamik olay mesajı, bilgi
  kartı, zaman genişlemesi tablosu, birimler (h, days, yr…), gök cismi
  adları ve 3B etiketler çevrilir. Dinamik metinler ekrana yazıldığı anda
  çevrildiği için fizik kodu dile bağımlı değildir.
- Zaman hızı kutusu İngilizce birimleri de kabul eder (`3 days`, `5 h`,
  `2 months`, `1 yr`).
- İngilizce yardım paneli güncel özelliklere göre yeniden yazıldı (kara
  delik gölgesi, √ biçimli zaman genişlemesi, N-cisim, doku önbelleği).
- Test: tüm paneller, olay mesajları (meteor, CME, ışık, kara delik, Güneş'e
  düşürme, nişan modu), odak kartı ve iki yönlü dil geçişi Electron'da
  doğrulandı; İngilizce modda ekranda Türkçe metin kalmadı.

## v18.2 — Kara delik görünümü ve fiziği (2026-09-25)

| # | Sorun | Çözüm |
|---|-------|-------|
| 1 | Kütle artırılınca olay ufku eski boyutunda kalıyordu (10⁵ M☉ kara delik 3813 km'lik görünmez bir nokta) | Ufuk her kütle değişiminde R = 2GM/c² ile güncellenir |
| 2 | "Boyut" kaydırıcısı kara deliğe keyfi yarıçap verebiliyordu | Kara delikte boyut kilitli; kütleden hesaplanır, kullanıcıya bildirilir |
| 3 | Kafes çizgileri kara deliğin tam merkezinden geçiyordu (ufuk yok gibi) | Kara delik kaynağında d' = √(g² + r_h²): uzay ufkun içine çizilmez, çizgiler ufuk küresine yığılır |
| 4 | Görünüm: siyah küre + düz turuncu halka | Ufkun 2.6 katı **gölge** + ince parlak **foton halkası** (EHT görüntüleri gibi), içte beyaz-sıcak dışta kızıl, türbülanslı **yığılma diski** |
| 5 | Görsel c küçük olduğundan 10⁵ M☉ ufku ~10⁶ birim (tüm sistemden büyük) çıkıyordu | Çizilen ufuk yumuşak sınırlı: r = 300·tanh(r_s/300) (≈40 M☉'ya kadar birebir) |

- Kara deliğe odaklanınca kamera ufkun 16 katı uzaklığa geçer (gölge ekranı kaplamaz).
- Paylaşılan gölge/disk dokuları tek kez üretilir; cisim kaldırılınca silinmez.

## v18.1 — Ekran görüntülerindeki hatalar (2026-09-24)

| # | Belirti | Neden | Çözüm |
|---|---------|-------|-------|
| 1 | Güneş'e odaklanınca tüm ekran sarı-beyaz, yüzey görünmüyor | Toplamalı korona sprite'ları (140/260 birim) kamerayı içine alıyordu | Parıltı, kamera uzaklığı / sprite boyu oranıyla yumuşakça söner; Güneş boyutuyla ölçeklenir |
| 2 | Güneş'in içinden geçen kalın beyaz dikey çizgi ve "X" düğümü | Kafeste (N=10) x=0,z=0 çizgisi tam kütle merkezinden geçip tek noktaya çöküyordu | N=9 (tek) → hiçbir çizgi merkezden geçmez; varsayılan kamera tam köşegenden alındı (çizgiler ekran ortasında üst üste binmiyor) |
| 3 | Kütle artırılınca kafes birbirine dolanan bir yumak / küre oluyor | (a) Kaynak yer değiştirmeleri toplanıyordu → birden çok güçlü kütlede çizgiler katlanıp kesişiyordu; (b) κ kafes boyutunu aşınca tüm kafes küçük bir topa çöküyordu | (a) Güçlü kaynaklar (Güneş/yıldız/kara delik) ard arda uygulanır: birebir dönüşümlerin bileşkesi → katlanma yok. (b) κ yumuşak sınır: κ' = 1200·tanh(κ/1200) (1× Güneş'te etkisi ~%2) |
| 4 | Güneş kütlesi ×80'de "Saat: +1616% ileri" | Doğrusal dτ/dt = 1+Φ/c² güçlü alanda NEGATİF oluyor, iki negatifin oranı anlamsız sayı veriyordu | dτ/dt = √(1+2Φ/c²)·√(1−v²/c²): olay ufkunda saat "duruyor"; Dünya ufkun içindeyse tablo "uzak gözlemciye göre" gösterir |

- Performans korundu: güçlü kaynaklar seri, zayıflar (gezegen/meteor)
  paralel toplanır → kafes güncellemesi 0.9 → ~0.7 ms.
- Test: Güneş ×81.8 kütle + ek yıldız/kara delik senaryosu, Güneş odak
  yakın planı ve varsayılan görünüm Electron'da görsel olarak doğrulandı.

## v18 — Tarama, güvenlik ve performans (2026-09-24)

Uygulama baştan tarandı; bulunan eksikler ve yapılanlar:

| # | Bulgu | Etki | Çözüm |
|---|-------|------|-------|
| 1 | Electron'da `webSecurity: false` (uzak dokular CORS'suz yüklensin diye) | Güvenlik: sayfa her kökene erişebiliyordu | Özel `app://` protokolü; webSecurity açık, `sandbox: true`, CSP başlığı |
| 2 | Uzak foto-dokular her açılışta yeniden indiriliyordu | İnternetsiz açılışta gerçek dokular yok | Ana süreç indirir ve `%APPDATA%/…/tex-cache` klasörüne önbellekler |
| 3 | Tarayıcı / `file://` modunda 14 uzak doku isteği CORS hatası veriyordu | Konsol kirliliği, boşa ağ isteği | Uzak doku yalnız masaüstü uygulamasında istenir |
| 4 | Harici gezinme / yeni pencere açma engellenmemişti | Güvenlik | `will-navigate` ve `setWindowOpenHandler` ile engellendi |
| 5 | F11/F12 hem tuşa basışta hem bırakışta tetikleniyordu | F11 tam ekranı açıp hemen kapatıyordu | Yalnız `keyDown`; Ctrl+R = yeniden başlat eklendi |
| 6 | Uygulama iki kez açılabiliyordu; açılışta boş pencere parlaması | UX | Tek örnek kilidi, `ready-to-show` |
| 7 | Kaldırılan/dönüştürülen cisimlerin geometri + 2k dokuları GPU'da kalıyordu | Bellek sızıntısı (her patlamada onlarca MB) | `disposeTree()` — paylaşılan kaynaklar korunarak serbest bırakma |
| 8 | "İYU saati" göstergesi: yapay uydular kaldırılmıştı, hep +0.00 s | Ölü özellik | İkiz saat artık **odaktaki cismi** izler (Güneş, gezegen, ay) |
| 9 | WebGL yoksa siyah ekran | Hata mesajı yok | Anlaşılır uyarı ekranı |
| 10 | GPU bağlamı kaybolunca (uyku/sürücü) donma | Kurtarma yok | Çizim durur, bağlam dönünce temiz yeniden yükleme |
| 11 | Sol panel dar ekranda yatay taşıyordu (değer kutuları kesik) | UI | `min-width: 0` + `overflow-x: hidden` |
| 12 | Gizli/küçültülmüş pencerede de her tick çiziliyordu | Boşa GPU | Gizliyken çizim atlanır, fizik sürer |

**Performans** (aynı sahne, ölçülen):

| Ölçüt | v17 | v18 | Değişim |
|-------|-----|-----|---------|
| Sahne üçgen sayısı | 210 544 | 35 392 | **−83%** (küre LOD: uzakta 32×24, yakında 96×64) |
| Kare başı JS süresi (fizik + güncelleme) | 6.1–9.1 ms | 3.7 ms | **~%40–60 daha az** |
| Uzay-zaman kafesi güncellemesi | 2.7 ms | 0.9 ms | **−67%** (indeksli tekil köşe 29 040 → 14 883, düz diziler) |
| Kuşak parçacıkları (7 400) | 1.6–1.8 ms | 0.65 ms | **−60%** (düz diziler, Kuiper iki karede bir) |
| Kare başına nesne üretimi (kafes kaynakları) | her karede yeni dizi+nesneler | 0 | çöp toplayıcı baskısı yok |

- **Uyarlanabilir çözünürlük:** yüksek DPI ekranda kare süresi 3 sn boyunca
  33 ms'yi aşarsa piksel oranı bir kez 1×'e iner.
- Taşınabilir .exe kullanıcıları kendi dokularını **exe'nin yanındaki
  `textures/` klasörüne** koyabilir (paket içine dosya eklenemiyordu).
- Yerel doku yoklaması `.webp` denemesi kaldırılarak sadeleşti.
- Doğrulama: Electron 31 + Chromium'da otomatik test — sayfa hatası yok,
  `app://` dizin dışına çıkma denemesi 404, bilinmeyen önbellek adı 404,
  Node erişimi yok, gezegen yok etme (dispose) yolu hatasız.

## v17 — Uzay-zaman kafesi fiziğe bağlandı (2026-09-18)

- **Katlanma hatası giderildi:** köşeler PULL·m/d² kadar kaydırılıp
  1000 birimde kırpılıyordu; Güneş'e 350–700 birim uzaktaki köşeler
  Güneş'in içinden karşı tarafa geçiyor, kafes kendi üstüne
  katlanıyordu. Yeni yasa d' = d²/(κ+d) daima artan ve pozitif:
  çizgiler kütleye doğru sıklaşır ama asla kesişmez.
- **Derinlik kütleyle orantılı:** κ = 2GM/c² (görsel c). Uzakta büzülme
  oranı ≈ 2GM/(rc²), yani zayıf alan metriğiyle aynı 1/r biçiminde.
  Eskiden kuyular kütleden bağımsız sabitlerdi (Güneş 4000, Jüpiter
  1100: Jüpiter Güneş'in %27'si gibi görünüyordu; Güneş'in kütlesini
  değiştirmek kuyusunu değiştirmiyordu).
- **Gezegen kuyusu abartması** kaydırıcısı (1× = gerçek oran,
  varsayılan 100×). Güneş, yıldız ve kara delikler hiç abartılmaz.
- **Parlaklık = potansiyel derinliği** (o noktada zamanın yavaşlaması).
- **Kütleçekim dalgaları enine gerilme:** δy = ½·h·y (konumla orantılı),
  genlik 1/r ile azalır. Eskiden tüm köşeleri aynı miktar yukarı-aşağı
  kaydıran, üstel sönümlü bir dalgaydı.
- Kafes çizgi başına 20 yerine 40 köşe: eğrilik daha pürüzsüz.

## v16 — Fizik düzeltmeleri (2026-09-18)

- **Birim tutarsızlığı giderildi:** G = 1 ile kütle birimi (1.99e23 kg)
  birbiriyle çelişiyordu; Güneş dinamikte yalnızca ~667 Dünya kütlesi
  gibi davranıyordu. Artık G SI çapasından türetiliyor (G·M☉ = 20000
  korunur), Güneş = 1.99×10³⁰ kg.
- **Gerçek kütle oranları:** Dünya 30, Jüpiter 9534, Satürn 2855 …
  (eskiden Dünya, Jüpiter'in %60'ı kadardı). Eski kütlelerle 100 000
  sim-s'lik testte Mars e=0.73'e, Neptün 2500→1136'ya savruluyordu;
  yeni kütlelerle 400 000 sim-s'de tüm dışmerkezlikler < 0.04.
- **Ceres** 1030 → 945 (Jüpiter'in kaotik bölgesinin dışına);
  asteroit kuşağı 850–1000. Merkür e = 0.2056 (gerçek).
- **Aylar:** gerçek kütle ve gerçek periyot (Ay 27.3 gün; eskiden
  sözde-kütleyle ~11 saat). Aynı gezegenin ayları arasında Kepler'in
  3. yasası korunur (Europa/Ganymede/Callisto/Titan yarıçapları buna
  göre ayarlandı).
- **Çarpışmalar momentum korur:** meteor, gezegen-gezegen ve kara
  delik yutmalarında v' = (Mv + m·u)/(M + m); kara deliğin olay ufku
  kütleyle büyür. Serbest kalan aylara verilen keyfi %15 hız tepmesi
  kaldırıldı.
- **Kuşaklar** artık gezegenlerin çekimini hissediyor (eskiden Jüpiter
  asteroitleri hiç etkilemiyordu) ve alt adımlı simplektik entegrasyonla
  yüksek zaman hızında kararlı.
- **Bilgi kartı:** yüzey çekimi / kaçış hızı / boyut fiziksel yarıçapla
  (görsel 20× büyütme hariç) hesaplanıyor — Dünya 9.82 m/s², 11.2 km/s.
  Sıkıştırılmış mesafe ve periyotların yanında gerçek değerler de
  gösteriliyor (ör. Jüpiter "2.97 yıl sim · gerçek 11.86 yıl").
- Bilinçli olarak korunan basitleştirmeler: sıkıştırılmış yörünge
  mesafeleri, görselde büyütülmüş cisimler, abartılı ışık hızı
  (Merkür devinimi, ışık bükülmesi ve zaman genişlemesi gösterileri).

## v15 — Manyetosferler, güneş fırtınaları, çarpma fiziği (2026-07-16)

- **Manyetosferler:** Dünya/Jüpiter/Satürn'e dipol alan çizgileri (eğik
  dipol); güneş rüzgârı gündüz basısı + gece manyeto-kuyruğu. Kapatılabilir.
- **Güneş fırtınaları (CME):** 🌩 düğmesi + otomatik; gezegene ulaşınca
  manyetosfer sıkışır, kutup auroraları parlar (jeomanyetik fırtına).
- **Çarpma → değişim:** meteor gezegene çarpınca kütle katımı + momentum
  tepmesi + yüzey ısınması (doğrulandı: Venüs 25→32.5, ısı 1.0).
- **Olay geçmişi:** son 3 olay görünür (yeni üstte, eskiler soluk).
- **Çevrimdışı doğrulandı:** fetch/XHR/modül yok → index.html çift
  tıklayarak sunucusuz çalışır.
- İz seyreltme (~6× uzun yaylar); kurulum çökmesi düzeltildi
  (addMagnetosphere sırası).

## v14 — Sistem boyu beyaz bükülme kafesi (2026-07-11)

- Tüm yatay kumaş katmanları ve dikey ızgaralar kaldırıldı — tek
  görselleştirme, sistemi (Kuiper/Eris dahil) saran ±3500 birimlik
  beyaz tel kafes: çizgiler her kütleye doğru içe çöker, çöktükçe
  beyaz parlar; Güneş merkezde derin çöküş, gezegenler gezici çukurlar.
- Kütleçekim dalgaları kafes üzerinde ışık hızında dikey dalgalanma
  olarak yayılıyor; anahtar "Uzay-zaman kafesi" adını aldı.

## v13 — Bükülme kafesi ve değiştirme penceresi (2026-07-11)

- **Bükülme kafesi:** odaklanılan cismi saran yoğun tel küp — çizgiler
  kütleye doğru içe çöker, çöktükçe camgöbeği parlar (referans "uzay-zaman
  kutusu" görünümü). Kafes odakla taşınır ve cisme göre boyutlanır; eski
  seyrek global kafesin yerini aldı.
- **Değiştirme penceresi:** "Seçili Türle Değiştir" artık tür + isim +
  kütle + boyut soran bir iletişim kutusu açar (SI varsayılanlarıyla);
  Esc önce pencereyi kapatır. Test: Mars → "Nova" (yıldız, m=5000).

## v12 — 10× ölçek, Güneş değiştirme, araç çubuğu (2026-07-11)

- **Güneş dahil her cisim değiştirilebilir:** "Seçili Türle Değiştir"
  fizik kartına taşındı; Güneş değiştirilince merkezi kütle kalkar ve
  sistem yeni cismin çekimine göre savrulur (test: GÜNEŞ → Gargantua).
- **Orta-üst araç çubuğu:** ➕ oluşturma paneli, ☄/💡 fare atışları,
  ⏸/▶, −/+ zaman (64×'e kadar). Sol paneldeki hedef menüsü ve atış
  düğmeleri kaldırıldı — atışlar tamamen fareyle (cisme öngörülü,
  boşluğa tam nişan).
- **Dikey ızgaralar:** z=0 ve x=0 düzlemlerinde bükülen iki dikey kafes —
  uzay-zamanın 3B eğriliği yandan da görünür.
- **10× ölçek:** kendine-benzer Kepler ölçeklemesi (mesafe ×10, yarıçap
  ×3, hızlar ÷√10, C=63) — SI çapası aynen korundu (Dünya 29.8 km/s).
- **Yeni cisimler:** Ceres, Haumea, Makemake, Eris (44° eğik!) +
  Triton (retrograd) ve Charon.

## v11 — SI birimleri, etkileşimli kuşaklar, hedefe atış (2026-07-10)

- **SI birim sistemi:** çapa Dünya (30 sim-kütle = 5.97×10²⁴ kg, 58 birim
  = 1 AU, Dünya periyodu = 1 yıl) — Dünya'nın yörünge hızı kendiliğinden
  29.8 km/s'ye oturdu (doğrulandı). Tüm kaydırıcılar, fizik kartı, sim
  zamanı ve olay mesajları SI; birimler otomatik ölçeklenir (m→km,
  gün→yıl, ×10ⁿ). Çarpışma enerjileri Joule. Yüzey nicelikleri gerçek
  G/c ile; ışık sapması yay-saniye.
- **Etkileşimli kuşaklar:** 7400 kuşak parçacığı gerçek test parçacığı
  oldu — Güneş + tüm büyük cisimlerin çekimini hissediyor, yutulabiliyor.
  Test: kuşağa konan kara delik 15 sim-saniyede 155 parçacık süpürdü.
- **Hedefe atış:** 🎯 tıklanan cisme öngörülü atış, boş noktaya tam nişan.
- **İsimlendirme:** oluşturulan cisimlere panelden özel ad verilebiliyor.
- **3B bükülme:** kumaş 5 katman (±55, ±115), kafes çekimi 4.5 ve daha
  sık örgü — hacimsel bükülme çok daha belirgin; tek anahtarla açılıp
  kapanıyor.

## v10 — Tam fizik sandbox (2026-07-10)

- **Yapay kısıt sıfır:** yörünge bekçisi, kuplaj kısıtları ve meteor kuvvet
  kısması kaldırıldı — her cisim her an herkesi tam kuvvetle çeker. Bunu
  mümkün kılan, dinamik kütlelerin gerçekçi oranlara inmesi (Jüpiter/Güneş
  %0.25). Görsel kuyu derinlikleri kasıtlı abartılı kalır (ayrı katman).
- **Rezonans avı (belgelenmiş):** Satürn 165'te Jüpiter'le 8:5 rezonansına
  oturup dışa göçüyor, Uranüs'ü eziyordu → r=182'ye (oran 1.87, güçlü
  rezonanslardan uzak) taşındı; dış gezegenler seyreltildi. 181 sim-saniye
  koşusunda 9 gezegen hayatta; Mars'ın Jüpiter kaynaklı 80→88 salınımı
  gibi GERÇEK tedirginlikler artık görünür. Merkür devinimi +9°/tur
  (GR + gerçek gezegensel katkı).
- **🧪 Cisim Oluştur paneli:** oluşturma kontrolleri yalnızca istenince
  açılan ayrı panele taşındı (✕ kapatınca modlar da kapanır).
- **3B uzay-zaman:** kumaş 3 katman (ana + ±90); kafes ±300 ve gerilmeye
  göre camgöbeği parlıyor.
- **Görsel:** PBR malzemeler, kaynayan Güneş yüzeyi, dev gezegen
  atmosferleri, 5 arka plan nebulası, pozlama 1.22.
- **Ölçek:** Merkür a=21 … Plüton 295, Kuiper 265-320, ızgara 640 birim.

## v9 — Tıkla-yerleştir ve özellik ön-seçimi (2026-07-10)

- **Çakışma düzeltmesi:** kontrol paneli bilgi paneline 300px yer bırakır,
  taşan içerik panel içinde kayar — sol sütun çakışması yapısal olarak bitti.
- **📍 Tıkla-yerleştir modu:** imleç gezerken tıklanacak noktadaki cismin
  öngörülen Kepler yörüngesi canlı çizilir (%100 hız = çember, farklı
  hızlarda elips, kaçışta kırmızı işaret); tıklayınca cisim oraya konur,
  mod Esc'e kadar açık kalır. Doğrulama: r=369'a %70 hızla yerleştirme
  birebir (v = 0.7 × v_dairesel).
- **Özellik ön-seçimi:** ⚙ yeni kütle / boyut / hız kaydırıcıları tüm
  ekleme yollarında (yerleştir, yörüngeye ekle, fırlat, değiştir) geçerli;
  tür değişince varsayılanlar yüklenir; kara delik yarıçapı kütleden
  (r_s = 2Gm/c²) hesaplanır.

## v8 — Büyük ölçek, yer seçimi ve fizik düzenleme (2026-07-10)

- **Ölçek büyütme:** yörüngeler ~1.6× genişledi (Merkür a=14 … Plüton 172,
  Kuiper 155–190), cisimler ~1.25 kat büyüdü (Güneş R=7, Jüpiter 4.2);
  ızgara 420 birime, kafes ±190'a, kamera/yıldız alanı/dalga-foton
  ölçekleri uyumlu şekilde genişletildi. Periyotlar uzadı (Dünya ~10.4 s)
  — daha ağırbaşlı bir sistem hissi.
- **Yer seçimi:** "📍 Ekleme yarıçapı" kaydırıcısı (20–190) + yeşil
  önizleme halkası; "➕ Yörüngeye Ekle" cismi tam seçilen yarıçapa
  dairesel hızla yerleştirir (doğrulama: r=120 → cisim 120.0'da).
- **Fizik düzenleme:** fizik kartında ⚙ kütle / hız / boyut kaydırıcıları.
  Kütle: kuyu derinliği, çekim, saat oranı, çarpışma eşiği canlı değişir
  (ızgara kuyusu artık her cismin güncel kütlesiyle ölçekleniyor).
  Hız: yörüngeyi eliptikleştirir/kaçırtır; düzenlenen cisim yörünge
  bekçisinden kalıcı muaf olur. Boyut: mesh + çarpışma yarıçapı.
  Güneş sistem çapası olduğundan düzenlenemez.
- Doğrulama: yeni ölçekte 18 sim-saniye taban koşusu — 9 gezegen nominal;
  Mars kütlesi 300→5000 ve hızı 12'ye çekildi → elips dalışı (52→42).

## v7 — N-cisim fiziği ve cisim editörü (2026-07-10)

- **Fizik kartı** ekranın orta-altına taşındı (iki sütunlu ızgara);
  boşluğa tıklamak seçimi bırakır — çakışma ve "kaybolmama" şikâyeti çözüldü.
- **N-cisim fiziği:** gezegenler simetrik hız-Verlet ile sayısal entegre
  edilir; Merkür'ün GR terimi merkezi ivme alanında. Olaya karışan her cisim
  tam kuvvetle etkileşir: düşürülen gezegen diğerlerini sürükler, %35+
  sarsılan gezegen yörüngesinden kopar, eklenen yıldız/kara delik herkesi
  çeker; gezegen-gezegen çarpışması ve kara delik yutması var.
- **Kararlılık deneyleri (belgelenmiş):** abartılı kütleli sıkışık sistemde
  yerli-yerli kuplaj 0.2 ve 0.05'te bile seküler göçle dağılma; suçlular
  Jüpiter-Satürn yakınsaması ve meteor tekmeleri (Satürn'e 0.6 birimden
  geçen meteor Güneş çekiminin 17 katı tekme atıyordu). Çözüm: sakin yerli
  çiftler arası kuplaj 0 + yörünge bekçisi + meteor→gezegen kuvvetinin
  fiziksel oranla kısılması. 90 s taban koşusu: 9 gezegen nominal.
- **Fare ile fırlatma:** cisim türü menüsü (meteor/ışık/gezegen/uydu/
  yıldız/kara delik) + nişan modu; kara deliğin yarıçapı gerçek olay ufku
  (2Gm/c²), yuttukça büyür.
- **Yörünge editörü:** seçili türü dairesel yörüngeye ekleme (odaklı
  gezegene ay ekleme dahil), odaklanılan gezegeni türle değiştirme
  (aylar yeni cisme aktarılır — Satürn→Yıldız testinde Titan taşındı),
  sistemi sıfırlama.
- Doğrulanan dram zinciri: Jüpiter düşerken Dünya'yı kopardı, Merkür'ü
  ezdi, Güneş'e çarptı; parkedilen kara delik + yıldız iç sistemi sarstı.

## v6 — Aylar, felaket fiziği ve çakışmasız arayüz (2026-07-09)

- **Arayüz yeniden düzeni:** paneller esnek akış sütunlarına alındı
  (sol alt: fizik kartı + bilgi; sağ: yardım + göreli zaman) — çakışma
  yapısal olarak imkânsız hale geldi; uzun içerik panel içinde kayar.
- **Newton karşılaştırmaları:** ışık raporunda ölçülen · GR · Newton yan
  yana; Merkür devinimine "Newton: 0°" notu; fizik kartına kenardan ışık
  sapması satırı (GR = 2 × Newton).
- **Doğal uydular:** İo, Europa, Ganymede, Callisto (Jüpiter) ve Titan,
  Enceladus (Satürn) — tek uydu fabrikasından, odaklanabilir, fizik
  kartlı, meteor çarpışmalı.
- **Gezegen felaketleri:** "🔥 Güneş'e Düşür" ile gezegen Güneş'e dalar;
  çarpışma enerjisi (½mv² + GMm/R) raporlanır; patlama zinciri: dev
  parlama, art arda kütleçekim dalgaları, kütleçekim altında uçan enkaz
  bulutu, Güneş parlaması, serbest kalan uydular. Ağır meteor küçük
  gezegenleri parçalayabilir. Dünya (referans çerçevesi) korunur.
- Test: Jüpiter düşüşü uçtan uca doğrulandı — E ≈ 25.5M birim, 4 Galilei
  uydusu serbest kalıp kaçış hızıyla sistemden ayrıldı (fiziksel olarak
  tutarlı). `__sim.tick(dt)` deterministik test kancası eklendi.

## v5 — Görsel/etkileşim büyük paketi (2026-07-09)

- **Görsel kalite:** sRGB + ACES ton eşleme, iki katmanlı renkli yıldız alanı,
  nabızlı Güneş koronası + dış hale, Dünya atmosferi, Cassini boşluklu Satürn
  halkaları, meteor ışıması, toplamsal gradyanlı izler (kuyruk doğal söner).
- **Animasyonlu arayüz:** kademeli panel girişleri, düğme kalkma/basma
  geçişleri, olay vurgusu, yumuşak fizik kartı, akordeon paneller.
- **Optimizasyon:** kaynak başına etki yarıçapı kırpması (küçük kütleler
  yalnızca yakın ızgara köşelerini günceller, sınırda süreklilik korunur) ve
  kare süresi uzayınca ızgara/kafes güncellemesinin seyreltilmesi.
- **Fare ile fırlatma:** ☄/💡 nişan modu — tıklanan yöne kameradan meteor
  ya da paralel ışık demeti; Esc kapatır.
- **Daha fazla fizik:** fizik kartında periyot, kaçış hızı, yüzey çekimi,
  Schwarzschild yarıçapı; ışık raporunda ölçülen sapma ↔ 4GM/c²b teorisi
  karşılaştırması; yardımda sim sabitleri.

## v4 — Etkileşim paketi (2026-07-09)

### Tarama bulguları ve karşılıkları

| # | Eksik | Durum |
|---|-------|-------|
| 1 | Kamera hareketli cisimleri takip edemiyordu (Merkür rozetini izlemek imkânsızdı) | ✅ Odak/takip sistemi |
| 2 | Cisme tıklayarak seçim yoktu | ✅ Raycaster ile tıkla-izle |
| 3 | Seçili cisim hakkında bilgi gösterilmiyordu | ✅ Canlı bilgi kartı (yörünge, hız, kütle, saat farkı) |
| 4 | Meteor hedefi seçilemiyordu (hep rastgele) | ✅ Hedef menüsü |
| 5 | Kuiper Kuşağı'nda hiç cisim yoktu | ✅ Plüton (17° eğik yörünge) |
| 6 | Gezegen altyapısı eğik yörünge desteklemiyordu | ✅ posAt/kılavuz eğim desteği |
| 7 | Ay'ın hız vektörü tutulmuyordu (saat oranı hesaplanamıyordu) | ✅ Eklendi |
| 8 | Zaman hızı 4× ile sınırlıydı (dış sistem yavaş) | ✅ 8×'e çıkarıldı |
| 9 | rAF kısıtlanınca (arka plan sekmesi) simülasyon tamamen donuyordu | ✅ Yedek zamanlayıcı (250 ms) |
| 10 | Pencere 0×0 yüklenirse projeksiyon matrisi NaN oluyordu | ✅ Boyut koruması |

### Ayrıntılar
- **Odak/takip:** Kamera hedefi her karede cismin konumuna, kamera da cismin
  yer değiştirmesi kadar taşınır — izlerken fareyle döndürme/yakınlaşma çalışır.
  Esc veya R odağı bırakır; menüden seçim kamerayı cisme ışınlar.
- **Plüton:** r=107 (Kuiper Kuşağı içinde), 17° eğik yörünge, kendi çukuru,
  zaman genişlemesi satırı (+4.4% ileri) ve meteor hedefi olarak seçilebilirlik.
- **Sağlamlık:** `requestAnimationFrame` kısıtlanırsa 250 ms'lik yedek
  zamanlayıcı simülasyonu düşük tempoda canlı tutar; 0×0 pencere boyutunda
  1280×720 varsayılanı kullanılır. `window.__sim` konsol test kancası eklendi.

## v3 — Güneş sistemi genişletmesi (2026-07-09)

Simülasyon Dünya-merkezliden Güneş-merkezliye dönüştürüldü:

- **Güneş + 8 gezegen** (Merkür→Neptün): Kepler yörüngeleri, prosedürel
  dokular (bantlı Jüpiter/Satürn, halka), yörünge kılavuzları, etiketler.
- **Merkür enberi devinimi:** eliptik yörünge + GR 1PN düzeltmesiyle sayısal
  entegrasyon; kayma canlı ölçülür (~+14°/tur, abartılı), pembe iz rozet çizer.
- **Asteroit kuşağı + Kuiper Kuşağı:** 6300 parçacık, Kepler hızlarıyla döner.
- **Işık demeti artık Güneş'i yalar** (Eddington 1919): ölçülen 16.6° sapma,
  teorik 4GM/c²b = 16.4° ile uyumlu doğrulandı.
- **Zaman genişlemesi** tüm gezegenler için Dünya yüzeyi referansıyla
  (Güneş yüzeyi ~−5% geri, dış gezegenler ileri).
- Meteorlar hedefe **öngörülü atışla** fırlatılır; tüm cisimlerle çarpışma,
  yakın geçiş dalgası, sapan etkisi; yüksek zaman hızında tünellemeye karşı
  uyarlanabilir alt-adım.
- Izgara 270 birime, 3B kafes ±120'ye genişletildi; kamera/yıldız alanı ölçeklendi.

Genişletme sırasında bulunan ve düzeltilen hatalar:
1. Uydular güneş-merkezli çerçevede entegre edilince Jüpiter/Venüs'ün
   (abartılı kütleli) çekimi onları Dünya'dan koparıyordu → uydular
   **Dünya-merkezli çerçeveye** alındı (meteor sapması korunur).
2. Sıkıştırılmış ölçekte Ay, Jeo-Sabit uyduya periyodik yakın geçişlerle
   yapay kararsızlık veriyordu (gerçek Ay 60 Dünya yarıçapı uzaklıktadır) →
   Ay uydu ivmesinden bilinçli olarak çıkarıldı.

## Tarama bulguları (2026-07-09)

İlk sürüm tarandı; tespit edilen eksikler ve durumları:

| # | Eksik | Durum |
|---|-------|-------|
| 1 | Uydular analitik yörüngedeydi — meteorlar onları etkileyemiyordu (istenen "etkileşim"in yarısı yoktu) | ✅ Dinamik uydular |
| 2 | Meteor kütlesi yalnızca görseldi, dinamiğe etkisi yoktu | ✅ Uyduları fiilen çekiyor |
| 3 | Meteor–uydu çarpışması yoktu | ✅ Eklendi |
| 4 | Yok edilen uyduları geri getirme yolu yoktu | ✅ "Uyduları Sıfırla" |
| 5 | Işık bükülmesi yoktu (GR'nin en ünlü öngörüsü) | ✅ Işık demeti + sapma raporu |
| 6 | Kütleçekimsel zaman genişlemesi yoktu (GPS etkisi) | ✅ Göreli Zaman paneli |
| 7 | İzler kapatılıp açılınca "sıçrama çizgisi" oluşuyordu | ✅ Düzeltildi |
| 8 | Duraklatmada ızgara/kafes her karede boşuna hesaplanıyordu | ✅ Düzeltildi |
| 9 | FPS göstergesi yoktu | ✅ Eklendi |
| 10 | Klavye kısayolu yoktu | ✅ Boşluk/M/L/R |
| 11 | Tarayıcı önbelleği eski betiği sunabiliyordu | ✅ ?v= sürümleme |

Bilinçli olarak yapılmayanlar: Ay hâlâ analitik yörüngede (kütle oranı gereği
meteorlardan etkilenmesi ihmal edilebilir); meteorlar birbirini çekmiyor
(görsel katkısı düşük, maliyeti yüksek); tam GR jeodezik entegrasyonu yerine
zayıf alan yaklaşımı kullanılıyor (eğitim amaçlı görselleştirme için yeterli).

## Sürümler

### v2 — Genel Görelilik gösterileri
- **Işık bükülmesi:** 6 paralel fotonlu demet (L kısayolu); null jeodezik
  yaklaşımı ile Newton'un 2 katı sapma (α = 4GM/c²b), çıkışta açı raporu,
  yutulan ışın sayacı, sönümlenen izler.
- **Zaman genişlemesi paneli:** dτ/dt ≈ 1 + Φ/c² − v²/2c² ile tüm cisimler
  için yüzeye göre saat farkı; İYU için birikmiş ikiz-saat sayacı.

### v1.5 — Dinamik uydular
- Uydular hız-Verlet ile sayısal entegrasyona geçirildi; Dünya + Ay + kütleli
  meteorların çekimini hissediyorlar.
- Meteor–uydu çarpışması, atmosfere düşme, sistemden fırlama olayları.
- Yörünge sapması bildirimi (%25 eşik) ve "Uyduları Sıfırla" düğmesi.

### v1.1 — Cila
- İz temizleme düzeltmesi, duraklatmada CPU tasarrufu, FPS sayacı,
  klavye kısayolları, kısayol ipucu satırı.

### v1 — İlk sürüm
- Uzay-zaman kumaşı (gömme diyagramı) + 3B kafes + yıldız alanı.
- Dünya, Ay, 4 uydu; meteor gönderme; temsilî kütleçekim dalgaları;
  Türkçe arayüz ve yardım paneli; çevrimdışı çalışma.
