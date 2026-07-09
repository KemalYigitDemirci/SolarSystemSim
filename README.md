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
- **Güneş + 8 gezegen + Plüton:** Merkür, Venüs, Dünya, Mars, Jüpiter (bantlı),
  Satürn (halkalı), Uranüs, Neptün ve 17° eğik yörüngeli Plüton — Kepler
  yörüngeleri, prosedürel dokular, yörünge kılavuz çemberleri, etiketler.
- **Asteroit kuşağı** (Mars–Jüpiter arası, 1800 parçacık) ve **Kuiper Kuşağı**
  (Neptün ötesi, 4500 parçacık) Kepler hızlarıyla döner.
- **Ay** Dünya'yla birlikte taşınır; **yapay uydular** (İYU, Jeo-Sabit)
  Dünya-merkezli çerçevede sayısal entegre edilir.

### Uzay-zaman görselleştirmesi
- **Uzay-zaman kumaşı (gömme diyagramı):** Güneş dev bir kuyu; gezegenler
  kendi çukurlarını onun yamacında taşır (Φ = −GM/r; renk derinliğe göre).
- **3B kafes:** Uzayın hacimsel büzülmesi — çizgiler kütlelere doğru çekilir.
- **Kütleçekim dalgaları (temsilî):** Yakın geçiş ve çarpmalarda yayılan halkalar.

### Genel Görelilik gösterileri
- **Merkür'ün enberi devinimi:** Eliptik yörünge + GR 1PN düzeltmesi
  (a = −GM/r²·(1 + 3L²/c²r²)); enberi her turda kayar, pembe iz rozet deseni
  çizer, kayma canlı ölçülür (~+14°/tur, abartılı). Newton'un açıklayamadığı
  bu kayma (gerçekte 43″/yüzyıl) GR'nin ilk büyük doğrulamasıydı.
- **Işık bükülmesi (L):** Foton demeti Güneş'in yanından geçer — Eddington
  1919 deneyi. Sapma Newton'un 2 katıdır (α = 4GM/c²b); simülasyonda ölçülen
  16.6°, teorik 16.4° ile uyumludur. Yutulan ışınlar sayılır.
- **Zaman genişlemesi:** Panel her cismin saatini Dünya yüzeyine kıyaslar
  (dτ/dt ≈ 1 + Φ/c² − v²/2c²): Güneş yüzeyi ~−5% geri, dış gezegenler ileri;
  İYU için birikmiş ikiz-saat farkı sayılır.

### Etkileşim
- **Odak/takip:** Bir gezegene tıklayın ya da "Odak" menüsünden seçin —
  kamera cismi izler, bilgi kartı (yörünge, hız, kütle, saat farkı) açılır.
  İzlerken döndürüp yakınlaşabilirsiniz; **Esc** odağı bırakır.
- **Meteor gönderme (M):** "Meteor hedefi" menüsünden seçilen cisme (ya da
  rastgele) öngörülü atış. Çarpma, yakalanma, sapan etkisi (Jüpiter idealdir);
  ağır meteorlar Dünya uydularının yörüngesini fiilen saptırır.
- **Cisim editörü:** seçilen yarıçapa (önizleme halkasıyla) yeni gezegen /
  uydu / yıldız / kara delik / meteor ekleme; odaktaki gezegeni türle
  değiştirme (aylar aktarılır); fare ile nişan alıp fırlatma.
- **Fizik düzenleme:** odaklanılan her cismin kütlesi, yörünge hızı ve
  boyutu fizik kartındaki ⚙ kaydırıcılarla canlı değiştirilebilir.
- Kaydırıcılar: zaman hızı (8×'e kadar), bükülme şiddeti, kütle abartması,
  meteor hızı/kütlesi, ekleme yarıçapı.
- Kısayollar: **Boşluk** duraklat · **M** meteor · **L** ışık · **R** kamera ·
  **Esc** odağı bırak.
- Uyduları görmek için Dünya'ya odaklanıp yakınlaşın.

## Fizik notları

- Kütle, boyut, mesafe ve ışık hızı gerçek ölçekte değildir — görülebilirlik
  için sıkıştırılmış/abartılmıştır (ör. Merkür devinimi ve uyduların bükmesi).
- Gezegenler analitik Kepler hareketiyle; Merkür, uydular ve meteorlar
  hız-Verlet entegrasyonuyla; ışık, null jeodezik yaklaşımıyla (2× Newton
  sapması) hesaplanır. Uydular Dünya-merkezli çerçevede entegre edilir —
  sıkıştırılmış ölçeğin yapay gelgit kararsızlıkları bilinçli olarak dışlanır.

## Dosya yapısı

```
index.html      Arayüz (Türkçe), panel ve yardım metinleri
js/main.js      Fizik + Three.js görselleştirme
lib/            Three.js r128 + OrbitControls (yerel, çevrimdışı)
CHANGELOG.md    Sürüm geçmişi ve tarama bulguları
```
