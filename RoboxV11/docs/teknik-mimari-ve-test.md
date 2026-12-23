# RoboxV7 · Teknik notlar

## Açılış

`index.html`, `js`, `css` ve `assets` birlikte taşınır. Proje statik bir mobil web oyunudur. Derleme, sunucu tarafı kodu veya harici görsel isteği gerektirmez. ZIP dosyasını açtıktan sonra bilgisayarda `index.html` ile çalıştırılabilir. Mobil tarayıcıda bu dört öğeyi aynı dizin yapısında sunan bir web adresi kullanmak en kolay yoldur.

## Önceki sürümden geçiş

Gemini sürümünün `window.Robox` yapısı, Canvas çizim yardımcıları, nesne çizimleri, iç içe program düğümleri ve yürütme yığını temel alındı. Eski haritalardaki birbirinden bağımsız ızgaralar ve bölüm başına sabit arka plan kaydırması yerini ortak bir yatay rotaya bıraktı. Merdiven, yön değiştirme ve kasa itme yerine değişkenleri görünür kılan kristal, anahtar, kapı ve ısı görevleri kullanıldı. Toplama ve kilit açma ayrı eylemlerdir.

| Dosya | Sorumluluk |
| --- | --- |
| `js/levels.js` | On görev, yol, başlangıç programı, hazır koşullar, izin verilen parçalar ve ipuçları |
| `js/engine.js` | Program doğrulama, yığın tabanlı yorumlayıcı, eylemler, koşullar ve görev sonucu |
| `js/pixelArt.js` | Piksel paleti, çizim yardımcıları, Lina'nın ayrı saç, atkı, gövde ve uzuv katmanları |
| `js/landscape.js` | Sabit tohumlu orman çizimi, derinlik katmanları, gündüz ve gece paletleri |
| `js/renderer.js` | Ortak dünya konumu, kamera, nesneler, ışık, gölge, parçacıklar ve geçiş yürüyüşü |
| `js/blocks.js` | Sürükleme ve dokunma, yuvalar, tekrar sayısı, taşıma, geri alma ve etkin blok vurgusu |
| `js/app.js` | Çalıştırma, tek adım, durdurma, kayıt, yönlendirme ve tam ekran |
| `js/icons.js`, `css/style.css` | Piksel simgeleri, basılı düğmeler ve ekran boyutlarına göre yerleşim |

Her bölümün başlangıç koordinatı önceki yolun uzunluğundan hesaplanır. Bir bölüm bitince birkaç taşlık bağlantı yolu boyunca karakter ve kamera birlikte ilerler. Sonraki bölümün nesneleri önceden aynı dünyadadır. Gökyüzü, uzak orman, yakın ağaçlar ve ön plan farklı hızlarda yatay olarak döşenir. Başarıdan sonra otomatik geçiş yapılır. Özellikle sıfırlama veya açılmış bölümler arasında elle seçim yapılırsa başlangıç konumuna doğrudan dönülür.

Statik katmanlar, köprü ve karakter kareleri önbelleğe alınır. Canvas çözünürlüğü ekrandaki cihaz piksel yoğunluğundan bağımsızdır. Sekme görünmezken çizime ara verilir. Tarayıcı tam ekran ve yatay kilit desteklemiyorsa haritayı büyütme işlevi sayfa içinde çalışır. Yazı tipi [Kode Mono](../assets/Kode-Mono-LICENSE.txt) yerel Latin ve Latin Extended dosyalarından yüklenir. Bütün çizimler kodla oluşturulur.

Blokları düzenlemek yürütmeyi geçersiz kılar. Durdurma veya sıfırlama sonrasında önceki zamanlayıcılar yeni çalışmayı ilerletemez. Program 45 blokla, tek döngü 20 turla ve çalışma 80 işlemle sınırlıdır. `robox_v7_orman` anahtarı tamamlanan bölüm sayısı ile ses tercihini saklar. Eski kayıtlar silinmez. Depolama kapalıysa ilerleme mevcut sayfada sürer.

## Doğrulama

Proje kökünde Node.js ile `node tests/engine.cjs` çalışır. Tarayıcı testlerinde yerel Chrome ve Playwright Core kullanılır. Test bağımlılıklarını `npm ci --prefix tests` ile yükleyip `npm --prefix tests test` çalıştır. Önizlemeleri yenilemek için `npm --prefix tests run preview` kullanılabilir.

| Test | Kapsam |
| --- | --- |
| [Motor](../tests/engine.cjs) | 10 çözüm, ilk doğru dal, boş program, eksik koşul, yanlış karşılaştırma, eşitlik, eksik anahtar ve kristal |
| [Yerleşim](../tests/layout.cjs) | 568 × 320 ile 1440 × 900 arasında 10 ölçü, her birinde 10 bölüm ve açık sekmelerde yatay taşma kontrolü |
| [Dokunmatik editör](../tests/edit.cjs) | 667 × 375 boyutunda son programın tamamını tek tek dokunarak oluşturma, temizleme, geri alma ve sıfırlama |
| [Mobil akış](../tests/mobile.cjs) | 844 × 390 boyutunda dokunma, gerçek tarayıcı sürüklemesi, sıralama, if içine yerleştirme, değişken/işaret/sayı sürükleme, adım, durdurma, harita, kayıt, ekran döndürme ve geçiş koordinatları |

Mobil akışta ilk iki geçiş ve yedinci bölüm normal sürede oynanır. Ek on bölümlük regresyon turunda örnek programlar doğal animasyon hızında yürütülür. Tarayıcı denetimleri Chrome'un mobil emülasyonundadır. Fiziksel Android ve iOS cihazlarında dokunma hassasiyeti, tarayıcı çubukları, güvenli alanlar, pil tüketimi ve kare hızı ayrıca ölçülmedi.

## Hareket ve mevsim geçişi

Otomatik yürütme, koşulları ve seçilen dalın eylemini aynı animasyonda gösterir. Tek adım modunda her koşul ayrı incelenebilir. Hareketler tarayıcının çizim döngüsünde birbirine bağlanır. Kamera 5. bölümün çıkışından 6. bölümün başlangıcına ilerlerken kar yoğunluğu ve kış katmanlarının görünürlüğü artar. Kış görünümü final boyunca korunur.

[Hareket testi](../tests/motion.cjs) 4, 5 ve 7. bölümlerdeki kareleri izler. [Kışa geçiş videosu](onizleme/kis-gecisi.mp4) için `node tests/preview.cjs --winter` kullanılabilir.

## Önizlemeler

[İlk iki geçişin videosu](onizleme/yolculuk.mp4) · [Yatay oyun](onizleme/orman.png) · [Koşul editörü](onizleme/kosul.png) · [Tam ekran orman](onizleme/harita.png) · [Buz Köprüsü](onizleme/buz-koprusu.png)

