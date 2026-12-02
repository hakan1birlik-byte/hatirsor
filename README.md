# Hatır Sor

Sevdiklerini aramayı, doğum günlerini ve evlilik yıldönümlerini hatırlatan; ne yazacağını bilemediğinde konuya ve tona uygun hazır mesajlar sunan telefon uygulaması.

- **Bugün:** arama sırası gelenler, bugünkü özel günler, yaklaşan 30 gün
- **Kişiler:** kişi başına arama sıklığı, arama geçmişi, doğum günü ve yıldönümü
- **Mesajlar:** 12 konu (bayram, kandil, Anneler/Babalar/Öğretmenler Günü dahil) × samimi / resmi / esprili; kişi seçilince yaş, evlilik yılı, son görüşme ve "değin" konusuna göre kişiselleştirilir; Claude / ChatGPT'ye hazır istekle yazdırma
- **Bayram ve kandiller:** Diyanet takvimine göre (2027 sonuna kadar) bayramda aranacaklar ve mesaj atılacaklar listesi, sırayla mesaj gönderme, ✓ işaretleri
- **Yakınlık çemberleri:** Çekirdek aile / Yakın çevre / Dostlar / Tanıdıklar, çember başına arama sıklığı
- **Esnek hatırlatma:** arama günleri ±birkaç gün kayar, aynı kişi hep aynı güne düşmez
- **Karnem:** seriler (🔥), haftalık ve aylık istatistik, 15 rozet
- **Geri sayım:** dini, millî ve özel günler 1 hafta önceden geri sayımla (Diyanet takvimi; Hristiyan ve Yahudi bayramları kişilerin dinine göre)
- **Dini mesaj:** Kur'an-ı Kerim (Arapça + Elmalılı meali, `kuran.json`), Buhârî/Müslim'den sahih hadisler (`hadis.json`), Tevrat/Zebur ve İncil (Yorumsuz Türkçe Çeviri, CC BY-ND 4.0, `kitab.json`)
- Ana ekrana eklenebilir (PWA), internetsiz açılır, günlük özet bildirimi verir
- Doğum günleri ve yıldönümleri telefon takvimine aktarılabilir (.ics)
- Hesapla giriş yapınca kişiler Supabase'de saklanır ("ne izledim" projesinde ayrı `hatirsor` tablosu; Film Arşivi'nden ayrı oturum, Hatır Sor üyeleri Film Arşivi üye listesinde görünmez), her cihazda aynı liste görünür; giriş yapılmazsa telefonda kalır
- Kurulum: `supabase-kurulum.sql` dosyasını Supabase SQL Editor'da bir kez çalıştır

Canlı adres: https://hakan1birlik-byte.github.io/hatirsor/
