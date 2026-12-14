import { fresh } from './engine.js';

export const lessons = [
  {
    title: 'Adım 1 · Koordinat',
    text: 'move sekmesinden x += bloğunu ekle. 123 sekmesinden 1 bloğunu alıp x yuvasına bağla. x sağa, y aşağı doğru artar.',
    keys: ['x', 1],
    praise: 'Hareket bağlantısı kuruldu!',
    ok: (w) => w.x === 2
  },
  {
    title: 'Adım 2 · Sıralama',
    text: 'İki x += bloğu ekle. İkisinin de sayı yuvasına 1 bağla. Program sonunda x = 3 olmalı.',
    keys: ['x', 1],
    praise: 'Artık komutları sıraya koyabiliyoruz!',
    ok: (w, p) => w.x === 3 && p.length >= 2
  },
  {
    title: 'Adım 3 · Koşul',
    text: 'if bloğuna doğuBoşMu() sensörünü bağla. Gövdeye x +=, onun sayı yuvasına 1 ekle.',
    keys: ['if', 'eastFree', 'x', 1],
    praise: 'Sensörüm karar verdi. Yol açıkken ilerledim!',
    ok: (w, p) =>
      w.x === 2 &&
      p.some((n) => n.k === 'if' && n.arg === 'eastFree' && n.body.some((b) => b.k === 'x' && b.arg === 1))
  },
  {
    title: 'Adım 4 · if / else if / else',
    text: 'if (kuzeyBoşMu()) gövdesine y += -1 koy. Altına else if (güneyBoşMu()) ekle ve gövdesinde y += 1 kur. Son else dalına turn(-90°) bağla.',
    keys: ['if', 'else if', 'else', 'northFree', 'southFree', 'y', -1, 1, 'left'],
    praise: 'Kuzey kapalıydı. Güney açık olduğu için yalnızca y += 1 çalıştı!',
    ok: (w, p) =>
      w.y === 3 &&
      p.some(
        (n, index) =>
          n.k === 'if' &&
          n.arg === 'northFree' &&
          n.body.some((b) => b.k === 'y' && b.arg === -1) &&
          p[index + 1]?.k === 'else if' &&
          p[index + 1].arg === 'southFree' &&
          p[index + 1].body.some((b) => b.k === 'y' && b.arg === 1) &&
          p[index + 2]?.k === 'else' && p[index + 2].body.some(b => b.k === 'left')
      )
  },
  {
    title: 'Adım 5 · Döngü',
    text: 'for bloğunun sınırına 3 bağla. Gövdeye x += 1 kur. Döngü sonunda x = 4 olmalı.',
    keys: ['for', 3, 'x', 1],
    praise: 'Üç adımı tek döngüye sığdırdın. Şimdi birlikte yolumuzu bulabiliriz!',
    ok: (w, p) =>
      w.x === 4 &&
      p.some((n) => n.k === 'for' && n.arg === 3 && n.body.some((b) => b.k === 'x' && b.arg === 1))
  }
];

export function lessonWorld(i) {
  const start = fresh(0);
  if (i === 3) {
    start.x = 3;
    start.d = 3;
  }
  return start;
}
