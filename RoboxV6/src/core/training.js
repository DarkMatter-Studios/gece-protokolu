/**
 * RoboxV6 — Sinyal Okulu (Hızlı Alıştırmalar)
 * Sıfır `for` döngülü, tamamen Türkçe temel blok örnekleri ve mini görevler.
 */

import { createBlock, evaluateProgram } from './engine.js';

export const TRAINING_LESSONS = [
  {
    id: 'train-1',
    title: 'Alıştırma 1 · Sıralı Adımlar',
    text: 'Robox patikada sağa doğru yürür. Çıkışa ulaşmak için iki kez ilerle() bloğu ekle.',
    praise: 'Harika! Komutları sırayla dizmeyi öğrendin.',
    chapter: {
      id: 'train-1',
      title: 'Sıralı Adımlar',
      mode: 'sequence',
      steps: 2,
      partName: null,
      successMessage: 'İki adımda çıkışa ulaştın!',
      unlocked: {
        actions: ['ilerle'],
        sensors: [],
        controls: [],
        allowNegation: false
      },
      scenarios: [
        {
          id: 'tr1-s1',
          label: 'Düz Patika',
          tiles: ['start', 'empty', 'exit'],
          mistyIndices: []
        }
      ]
    },
    exampleSolution: () => [createBlock('ilerle'), createBlock('ilerle')]
  },
  {
    id: 'train-2',
    title: 'Alıştırma 2 · Etkileşim ve Aşma',
    text: 'Önünde kilitli geçit varsa etkiles(), devrik kütük varsa as() kullan.',
    praise: 'Süper! Her engel için doğru eylemi seçtin.',
    chapter: {
      id: 'train-2',
      title: 'Etkileşim ve Aşma',
      mode: 'sequence',
      steps: 3,
      partName: null,
      successMessage: 'Geçidi açtın ve kütüğü aştın!',
      unlocked: {
        actions: ['ilerle', 'etkiles', 'as'],
        sensors: [],
        controls: [],
        allowNegation: false
      },
      scenarios: [
        {
          id: 'tr2-s1',
          label: 'Geçit ve Kütük',
          tiles: ['start', 'gate', 'barrier', 'exit'],
          mistyIndices: []
        }
      ]
    },
    exampleSolution: () => [
      createBlock('etkiles'),
      createBlock('ilerle'),
      createBlock('as'),
      createBlock('ilerle')
    ]
  },
  {
    id: 'train-3',
    title: 'Alıştırma 3 · if ile Akıllı Karar',
    text: 'Adım kuralı her karede otomatik çalışır! if (nesneVarMi()) içine etkiles() koy, altına ilerle() ekle.',
    praise: 'Sensörün harika çalıştı! Parça nerede olursa olsun Robox onu buluyor.',
    chapter: {
      id: 'train-3',
      title: 'if ile Akıllı Karar',
      mode: 'stepRule',
      steps: 3,
      partName: 'Mini pil',
      successMessage: 'Akıllı kuralın iki senaryoda da başarılı oldu!',
      unlocked: {
        actions: ['ilerle', 'etkiles'],
        sensors: ['nesneVarMi'],
        controls: ['if'],
        allowNegation: false
      },
      scenarios: [
        {
          id: 'tr3-s1',
          label: 'Senaryo 1',
          tiles: ['start', 'part', 'empty', 'exit'],
          mistyIndices: [1, 2]
        },
        {
          id: 'tr3-s2',
          label: 'Senaryo 2',
          tiles: ['start', 'empty', 'part', 'exit'],
          mistyIndices: [1, 2]
        }
      ]
    },
    exampleSolution: () => [
      createBlock('if', {
        condition: { sensor: 'nesneVarMi', negate: false },
        body: [createBlock('etkiles')]
      }),
      createBlock('ilerle')
    ]
  },
  {
    id: 'train-4',
    title: 'Alıştırma 4 · Tehlikede Bekle',
    text: 'Kıvılcım tuzağını görünce bekle() ile sönmesini sağla! if (tehlikeVarMi()) { bekle() } ardından ilerle() kur.',
    praise: 'Harika zamanlama! Artık kıvılcım tuzaklarına hazırsın.',
    chapter: {
      id: 'train-4',
      title: 'Tehlikede Bekle',
      mode: 'stepRule',
      steps: 3,
      partName: null,
      successMessage: 'Kıvılcım söndü, güvenle geçtin!',
      unlocked: {
        actions: ['ilerle', 'bekle'],
        sensors: ['tehlikeVarMi'],
        controls: ['if'],
        allowNegation: false
      },
      scenarios: [
        {
          id: 'tr4-s1',
          label: 'Senaryo 1',
          tiles: ['start', 'hazard', 'empty', 'exit'],
          mistyIndices: [1, 2]
        },
        {
          id: 'tr4-s2',
          label: 'Senaryo 2',
          tiles: ['start', 'empty', 'hazard', 'exit'],
          mistyIndices: [1, 2]
        }
      ]
    },
    exampleSolution: () => [
      createBlock('if', {
        condition: { sensor: 'tehlikeVarMi', negate: false },
        body: [createBlock('bekle')]
      }),
      createBlock('ilerle')
    ]
  }
];

export function evaluateTrainingLesson(lessonIndex, program) {
  const lesson = TRAINING_LESSONS[lessonIndex];
  if (!lesson) {
    throw new Error(`Geçersiz alıştırma indeksi: ${lessonIndex}`);
  }
  return evaluateProgram(program, lesson.chapter);
}
