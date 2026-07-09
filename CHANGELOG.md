# Sürüm Geçmişi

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
