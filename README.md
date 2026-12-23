# Güneş Sistemi Uzay-Zaman Simülasyonu — Genel Görelilik

Güneş'ten Kuiper Kuşağı'na uzanan, uzay-zaman bükülmesini 3 boyutlu gösteren
interaktif simülasyon. Gezegenler, Ay, yapay uydular, meteorlar ve ışık
demetlerinin bükülmüş uzay-zamanla nasıl etkileştiğini canlı izleyebilirsiniz.

## Çalıştırma

`index.html` dosyasını çift tıklayarak herhangi bir tarayıcıda açın — internet
bağlantısı gerekmez (Three.js kütüphanesi `lib/` klasöründe yereldir).

İsterseniz yerel sunucuyla da açabilirsiniz:

```
python -m http.server 8123
# sonra tarayıcıda: http://localhost:8123
```

## Özellikler

### Güneş sistemi
- **Güneş + 8 gezegen + 5 cüce gezegen:** Merkür'den Neptün'e, ayrıca Ceres,
  Plüton (17° eğik), Haumea, Makemake ve Eris (44° eğik) — hepsi N-cisim
  dinamiğinde; prosedürel dokular, yörünge kılavuz çemberleri, etiketler.
- **Asteroit kuşağı** (2200 parçacık) ve **Kuiper Kuşağı** (5200 parçacık):
  tüm büyük cisimlerin çekimini hisseden test parçacıkları.
- **Doğal uydular:** Ay, dört Galilei uydusu, Titan, Enceladus, Triton, Charon.
- **Manyetosferler ve güneş fırtınaları** (Dünya, Jüpiter, Satürn).
- **Yapay uydular** (İYU, Jeo-Sabit)
  Dünya-merkezli çerçevede sayısal entegre edilir.

### Uzay-zaman görselleştirmesi
- **3B bükülme kafesi:** Tüm sistemi saran tel kafesin çizgileri kütlelere
  doğru içe çöker, büküldükçe parlar; parlaklığı ayarlanabilir.
- **Kütleçekim dalgaları (temsilî):** Yakın geçiş, çarpma ve kara
  delik birleşmelerinde kafeste yayılan dalgalanmalar.

### Genel Görelilik gösterileri
- **Merkür'ün enberi devinimi:** Eliptik yörünge + GR 1PN düzeltmesi
  (a = −GM/r²·(1 + 3L²/c²r²)); enberi her turda kayar, pembe iz rozet deseni
  çizer, kayma canlı ölçülür (~+7–10°/tur, abartılı). Newton'un açıklayamadığı
  bu kayma (gerçekte 43″/yüzyıl) GR'nin ilk büyük doğrulamasıydı.
- **Işık bükülmesi (L):** Foton demeti Güneş'in yanından geçer — Eddington
  1919 deneyi. Sapma Newton'un 2 katıdır (α = 4GM/c²b); ölçülen sapma
  olay satırında GR ve Newton öngörüleriyle karşılaştırılır (Güneş'i sıyıran
  ışında zayıf alan formülünden büyük çıkması beklenir). Yutulan ışınlar sayılır.
- **Zaman genişlemesi:** Panel her cismin saatini Dünya yüzeyine kıyaslar
  (dτ/dt ≈ 1 + Φ/c² − v²/2c²): Güneş yüzeyi ~−17% geri, dış gezegenler ileri;
  İYU için birikmiş ikiz-saat farkı sayılır.

### Etkileşim
- **Odak/takip:** Bir gezegene tıklayın ya da "Odak" menüsünden seçin —
  kamera cismi izler, bilgi kartı (yörünge, hız, kütle, saat farkı) açılır.
  İzlerken döndürüp yakınlaşabilirsiniz; **Esc** odağı bırakır.
- **Meteor gönderme:** ☄ ile tıklanan cisme öngörülü atış, **M** ile rastgele
  hedef. Çarpma, yakalanma, sapan etkisi; ağır meteorlar Dünya uydularının
  yörüngesini fiilen saptırır.
- **Kara delikler:** ufuk r = 2Gm/c²; yuttukça büyür, iki kara delik çarpışınca
  birleşir ve kütlenin ~%5'i kütleçekim dalgası olarak yayılır.
- **Cisim editörü:** seçilen yarıçapa (önizleme halkasıyla) yeni gezegen /
  uydu / yıldız / kara delik / meteor ekleme; odaktaki gezegeni türle
  değiştirme (aylar aktarılır); fare ile nişan alıp fırlatma.
- **Fizik düzenleme:** odaklanılan her cismin kütlesi, yörünge hızı ve
  boyutu fizik kartındaki ⚙ kaydırıcılarla canlı değiştirilebilir.
- Kaydırıcılar: zaman hızı (64×'e kadar), bükülme şiddeti, kafes parlaklığı,
  meteor hızı/kütlesi, ekleme yarıçapı.
- Kısayollar: **Boşluk** duraklat · **+/−** zaman hızı · **0–8** Güneş/gezegen
  odağı · **M** meteor · **L** ışık · **R** kamera · **H** panelleri gizle ·
  **Esc** odağı bırak.
- Uyduları görmek için Dünya'ya odaklanıp yakınlaşın.

## Fizik notları

- Kütle, boyut, mesafe ve ışık hızı gerçek ölçekte değildir — görülebilirlik
  için sıkıştırılmış/abartılmıştır (ör. Merkür devinimi ve uyduların bükmesi).
- Gezegenler ve eklenen cisimler N-cisim hız-Verlet entegrasyonuyla, doğal
  aylar analitik Kepler hareketiyle; ışık, null jeodezik yaklaşımıyla
  (2× Newton sapması) hesaplanır. Yapay uydular Dünya-merkezli çerçevede
  entegre edilir — sıkıştırılmış ölçeğin yapay gelgit kararsızlıkları
  bilinçli olarak dışlanır.
- Fizik en çok 0.1 sim-saniyelik dilimlerle ilerler; çarpışmalar her dilimde
  sınandığı için 64× hızda da cisimler birbirinin içinden geçmez.

## Testler

```
node tests/regression.js
```

Bağımlılık gerekmez; DOM ve WebGL taklit edilir, gerçek `js/main.js` çalışır.

## Dosya yapısı

```
index.html      Arayüz (Türkçe), panel ve yardım metinleri
js/main.js      Fizik + Three.js görselleştirme
tests/          Tarayıcısız regresyon testleri (Node)
lib/            Three.js r128 + OrbitControls (yerel, çevrimdışı)
CHANGELOG.md    Sürüm geçmişi ve tarama bulguları
```
