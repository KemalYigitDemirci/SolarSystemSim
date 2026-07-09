# Uzay-Zaman Simülasyonu — Genel Görelilik

Dünya çevresindeki uzay-zaman bükülmesini 3 boyutlu gösteren interaktif simülasyon.
Ay, yapay uydular, meteorlar ve ışık demetlerinin bükülmüş uzay-zamanla nasıl
etkileştiğini canlı olarak izleyebilirsiniz.

## Çalıştırma

`index.html` dosyasını çift tıklayarak herhangi bir tarayıcıda açın — internet
bağlantısı gerekmez (Three.js kütüphanesi `lib/` klasöründe yereldir).

İsterseniz yerel sunucuyla da açabilirsiniz:

```
python -m http.server 8123
# sonra tarayıcıda: http://localhost:8123
```

## Özellikler

### Uzay-zaman görselleştirmesi
- **Uzay-zaman kumaşı (gömme diyagramı):** Her cismin kütleçekim potansiyeli
  (Φ = −GM/r) ızgarayı çukurlaştırır; renk derinliğe göre değişir.
- **3B kafes:** Uzayın hacimsel büzülmesi — kafes çizgileri her yönden
  kütlelere doğru çekilir.
- **Kütleçekim dalgaları (temsilî):** Yakın geçiş ve çarpma anlarında ızgarada
  yayılan halkalar.

### Cisimler ve etkileşim
- **Ay ve 4 yapay uydu:** İYU (alçak yörünge), kutupsal, navigasyon ve jeo-sabit
  uydular; her biri kendi küçük çukurunu oluşturur.
- **Dinamik uydular:** Uydular sayısal entegre edilir (hız-Verlet) ve Dünya +
  Ay + meteorların çekimini hisseder. Ağır bir meteor uydu yörüngesini fiilen
  saptırır; sapma %25'i aşarsa olay bildirimi gösterilir.
- **Meteor gönderme (M):** Rastgele yönden fırlatılan meteorun yörüngesi
  bükülmüş uzay-zamanda sapar — çarpma (Dünya, Ay veya uydu), yörüngeye
  yakalanma veya sapan etkisi görülebilir.
- **Uyduları Sıfırla:** Bozulan takımyıldızı başlangıç yörüngelerine döndürür.

### Genel Görelilik gösterileri
- **Işık bükülmesi (L):** Paralel foton demeti Dünya'nın yanından geçerken
  Newton öngörüsünün 2 katı sapar (α = 4GM/c²b — Eddington 1919). Çıkışta en
  büyük sapma açısı raporlanır; Dünya'ya çarpan ışınlar yutulur.
- **Zaman genişlemesi:** Sağ alttaki panel her cismin saatinin yüzey saatine
  göre farkını gösterir (dτ/dt ≈ 1 + Φ/c² − v²/2c²) ve İYU için birikmiş
  ikiz-saat farkını sayar — GPS'in her gün düzelttiği gerçek etki.

### Kontroller
- Kaydırıcılar: zaman hızı, bükülme şiddeti, kütle abartması, meteor hızı/kütlesi
- Anahtarlar: ızgara, 3B kafes, yörünge izleri, etiketler
- Kısayollar: **Boşluk** = duraklat · **M** = meteor · **L** = ışık · **R** = kamera
- Fare: sol tuş döndür, tekerlek yakınlaş, sağ tuş kaydır

## Fizik notları

- Görünürlük için kütle, boyut, mesafe ve ışık hızı gerçek ölçekte değildir;
  Ay ve uyduların bükmesi kasıtlı olarak abartılmıştır (gerçekte bir uydunun
  bükmesi ölçülemez).
- Yörünge dinamiği zayıf alan limitinde Newton yaklaşımıyla (hız-Verlet
  entegrasyonu) hesaplanır; ışık için GR'nin 2× sapma faktörü uygulanır.
- Izgara ve kafes, GR'nin standart gömme diyagramı görselleştirmeleridir;
  zaman genişlemesi zayıf alan formülüyle hesaplanır.

## Dosya yapısı

```
index.html      Arayüz (Türkçe), panel ve yardım metinleri
js/main.js      Fizik + Three.js görselleştirme
lib/            Three.js r128 + OrbitControls (yerel, çevrimdışı)
CHANGELOG.md    Sürüm geçmişi ve tarama bulguları
```
