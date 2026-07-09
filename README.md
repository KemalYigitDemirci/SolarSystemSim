# Uzay-Zaman Simülasyonu — Genel Görelilik

Dünya çevresindeki uzay-zaman bükülmesini 3 boyutlu gösteren interaktif simülasyon.
Ay, yapay uydular ve gönderdiğiniz meteorların uzay-zamanı nasıl büktüğünü ve bükülmüş
uzayda yörüngelerin nasıl saptığını canlı olarak izleyebilirsiniz.

## Çalıştırma

`index.html` dosyasını çift tıklayarak herhangi bir tarayıcıda açın — internet
bağlantısı gerekmez (Three.js kütüphanesi `lib/` klasöründe yereldir).

İsterseniz yerel sunucuyla da açabilirsiniz:

```
python -m http.server 8123
# sonra tarayıcıda: http://localhost:8123
```

## Özellikler

- **Uzay-zaman kumaşı (gömme diyagramı):** Her cismin kütleçekim potansiyeli
  (Φ = −GM/r) ızgarayı çukurlaştırır; renk derinliğe göre değişir.
- **3B kafes:** Uzayın hacimsel büzülmesi — kafes çizgileri kütlelere doğru çekilir.
- **Ay ve 4 yapay uydu:** Farklı yükseklik ve eğimlerde yörüngeler (İYU, kutupsal,
  navigasyon, jeo-sabit); her biri kendi küçük çukurunu oluşturur.
- **Meteor gönderme:** Rastgele yönden fırlatılan meteorun yörüngesi Dünya ve Ay'ın
  kütleçekimiyle bükülür — çarpma, yakalanma veya sapan etkisi görülebilir.
- **Kütleçekim dalgaları (temsilî):** Yakın geçiş ve çarpma anlarında ızgarada
  yayılan halkalar.
- **Kontroller:** Zaman hızı, bükülme şiddeti, kütle abartması, meteor hızı/kütlesi;
  ızgara/kafes/iz/etiket açma-kapama. Fare ile döndürme, yakınlaşma, kaydırma.

## Fizik notları

- Görünürlük için kütle, boyut ve mesafeler gerçek ölçekte değildir; Ay ve uyduların
  bükmesi kasıtlı olarak abartılmıştır (gerçekte bir uydunun bükmesi ölçülemez).
- Yörünge dinamiği zayıf alan limitinde Newton yaklaşımıyla (hız-Verlet
  entegrasyonu) hesaplanır; ızgara ise GR'nin gömme diyagramı görselleştirmesidir.
