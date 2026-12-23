# Sürüm Geçmişi

## v16 — Doğruluk düzeltmeleri, kara delik birleşmesi, dar ekran (2026-12-23)

**Düzeltmeler**
- **Hızlı zamanda "tünelleme":** 64×'te ışık, meteor ve gezegenler Güneş'in ve
  birbirlerinin içinden geçiyordu (çarpışma karede bir kez sınanıyordu).
  Fizik artık ≤0.1 sim-saniyelik dilimlerle ilerliyor.
- **Cisim sınırı:** sistem 13 cisimle başlarken sınır 14'tü, yalnızca 1 cisim
  eklenebiliyordu; sınır 26 oldu ve değiştirme işlemini engellemiyor.
- **Güneş'i değiştirme:** meteor seçilince uygulama hata veriyor, sınırdayken
  Güneş yerine hiçbir şey gelmeden yok oluyordu.
- **Meteor çarpması** momentumu korumuyordu; artık esnek olmayan katılma.
- **Kara delik ufku** yutulan kütleyle gerçekten büyüyor.
- Dünya Güneş'e düşünce uydular havada asılı kalıyordu.
- CME yön vektörü birim değildi; rastgele fırtınalar yanlış hızla gidiyordu.
- "Yörüngeye Ekle" hız yüzdesini, oluşturma paneli meteor kütlesini yok
  sayıyordu; Güneş yokken yerleştirme hâlâ eski Güneş kütlesini kullanıyordu.
- Saat farkı −%100'ün altına inebiliyordu.
- Esc, yazı alanındayken pencereyi kapatmıyordu; sağ tık atış yapıyordu;
  cisim adları saat tablosunda HTML olarak yorumlanıyordu.
- Yok edilen cisim, meteor ve etiketlerin dokuları GPU belleğinde kalıyordu.

**Yenilikler**
- **Kara delik birleşmesi:** momentum korunur, kütlenin %5'i dalga olur.
- **Canlı yörünge öğeleri:** fizik kartında a, e ve anlık periyot.
- Ekrana göre ölçeklenen etiketler; kafes parlaklığı kaydırıcısı.
- Kısayollar: +/− zaman, 0–8 odak, H panelleri gizle.
- Telefon ve dar pencere düzeni; taşan SI değerleri düzeltildi.
- Güneş'in yerine konan yıldız sistemi aydınlatır.
- Kafes köşeleri paylaşılıyor (14520 → 4961): ölçülen kare süresi 4.9 → 3.1 ms.
- `node tests/regression.js`: 16 regresyon testi.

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

## v15 — Manyetosferler, CME ve çarpma etkileri (2026-07-16)

- **Manyetosferler:** Dünya/Jüpiter/Satürn dipol alan çizgileri
  (r=L·cos²λ), güneş rüzgârıyla basık gündüz + manyeto-kuyruk;
  anahtarla açılır.
- **Güneş fırtınaları:** periyodik CME fırlatmaları; hedefe varınca
  jeomanyetik fırtına — sıkışan parlak alan çizgileri + kutup auroraları
  (canlı doğrulandı: CME→Satürn zinciri).
- **Çarpma etkisi:** çarpılan gezegen kütle kazanır, momentum tepmesi
  alır, yüzeyi közlenir.
- Olay geçmişi (son 3), iz seyreltme (~6× uzun yaylar), kurulum çökmesi
  düzeltildi (addMagnetosphere sırası).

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
