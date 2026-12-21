# Kızıl Orman

RoboxV7, 13–15 yaş için bir algoritma oyunudur. Öğrenci gezgin Lina'nın yolunu önceden planlar. Karakteri yön tuşlarıyla hareket ettiremez. Bütün kararları kurduğu program verir.

## Oynanış

1. Telefonu yatay tut. Soldaki haritada ışıklı taşları, engelleri ve geçidi incele.
2. Sağ paneldeki blokları **Başla** altına sürükle veya dokunarak ekle. **İleri git** bir taş ilerletir. **Zıpla** öndeki tehlikenin üzerinden bir sonraki taşa geçirir. Kristal veya anahtar, Lina aynı taşta dururken toplanır.
3. **Akış** sekmesindeki dallara eylemleri yerleştir. Bir dal diğerinin altında aynı hizaya bağlanır. Girintili eylemler o dalın içindedir. Boş yuvaya dokunarak ekleme yerini seçebilirsin.
4. **Koşul** sekmesi açıldığında soldan sağa iki değer arasına bir karşılaştırma işareti koy. Dolu bir yuvaya başka bir parçayı bırakabilir veya yuvaya, ardından yeni parçaya dokunabilirsin.
5. **Adım adım** ile çalışacak dalı tahmin et ve denetle. **Devam et** kalan komutları çalıştırır. **Sıfırla** Lina'yı bölüm başına döndürür ve programı korur. Çöp kutusu programı temizler. Geri al oku son düzenlemeyi geri getirir.
6. Program alanını genişletmek için yukarı oka bas. Sağ üstteki tam ekran düğmesi haritayı ve editörü birlikte büyütür. Sol üstteki çarpı ile çıkabilirsin. Normal görünümde yalnızca haritayı görmek için haritaya iki kez dokun. Tek dokunuşla editöre dön.
7. Geçide ulaşınca Lina sonraki bölüme yürür. Sol üstteki bölüm listesinden açılmış bir bölümü tekrar oynayabilirsin.

## Öğretim sırası

| Bölüm | Öğrencinin kararı | Derste sorulabilecek soru |
| --- | --- | --- |
| 1 · Kızıl Orman | Hareket, toplama ve zıplamayı sırala. | Kristalin olduğu taşa gelmeden toplarsan ne olur? |
| 2 · Dikenli Patika | Hazır `if` koşuluna eylem bağla. | Bir adım erken kontrol edersen diken önünde olur mu? |
| 3 · Bakır Kilit | Anahtarı al ve taşıdığını kontrol et. | Anahtarı almadan kapıya gelince hangi komut atlanır? |
| 4 · İki Olasılık | Dört kez aynı soruyu sor. `if` yanlışsa `else` çalışır. | İlk kararda neden yürüyüp ikinci kararda zıplarsın? |
| 5 · Üçüncü Yol | Kristali, dikeni ve boş yolu tek zincirle yönet. | Kristali topladığın turda neden aynı zamanda yürümüyorsun? |
| 6 · Kor Taşları | Hazır `Isı > 5` koşulunu üç farklı taşta izle. | Isı tam 5 olduğunda hangi dal çalışır? |
| 7 · Buz Köprüsü | Değişkeni, işareti ve sayıyı kendin birleştir. | `Isı < 3` ile `3 > Isı` aynı kararı verir mi? |
| 8 · Kristal Kilidi | Çantadaki kristal sayısını denetle. | Çantada tek kristal varsa kilit açılmalı mı? |
| 9 · Isı Dengesi | Alt ve üst sınırı sırayla denetle. | Bir taşı soğuttuktan sonra aynı koşul neden farklı sonuç verir? |
| 10 · Şafak Geçidi | Toplamayı, sıcaklık döngüsünü ve kilit kontrolünü birleştir. | Kapı koşulunu neden döngünün dışında kullanmak işini kolaylaştırır? |

**Isı** öndeki taşın değeridir. Sayı yazmayan taşlarda 5 kabul edilir. Isıt ve Soğut eylemleri ısıyı 5 yapar ve Lina yerinde kalır. **Çanta** toplanan kristal sayısını tutar. `>` büyüktür, `<` küçüktür, `==` eşittir anlamındadır. Bir zincirde ilk doğru dal çalışır. Hiçbir koşul doğru değilse ve `else` varsa o çalışır.

Öğretmen için örnek çözümler [motor testinde](../tests/engine.cjs) yer alır. Oyun, öğrencinin blok dizisini bu cevaplarla karşılaştırmaz. Programı adım adım yürütür, yol üzerindeki durumu ve görevde istenen dalların kullanılıp kullanılmadığını kontrol eder.



