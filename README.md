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

## Yapay zekâ ile yaz (Claude / ChatGPT)

Mesajlar sekmesindeki "Claude ile yaz" ve "ChatGPT ile yaz" düğmeleri, kişinin bilgileriyle 3 mesaj önerisini uygulamanın içinde gösterir. API anahtarları tarayıcıya hiç gitmez; Supabase'deki `hatirsor-yz` fonksiyonunda gizli ayar olarak durur. Yalnızca giriş yapmış kullanıcılar kullanabilir, kişi başı günde 40 istek sınırı vardır.

Kurulum (bir kez):
1. Supabase → SQL Editor: `supabase-yz-kurulum.sql` dosyasını çalıştırın.
2. Supabase → Edge Functions → yeni fonksiyon `hatirsor-yz`: `supabase/functions/hatirsor-yz/index.ts` içeriğini yapıştırıp yayınlayın.
3. Supabase → Edge Functions → Secrets:
   - `ANTHROPIC_API_KEY` (console.anthropic.com) → Claude
   - `OPENAI_API_KEY` (platform.openai.com) → ChatGPT
   - İsteğe bağlı: `ANTHROPIC_MODEL`, `OPENAI_MODEL`, `HATIRSOR_YZ_SINIR`

Anahtar eklenmemiş sağlayıcıda uygulama, isteği o sağlayıcının sitesinde açma seçeneği sunar.
