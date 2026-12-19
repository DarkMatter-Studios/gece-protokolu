/**
 * RoboxV6 — Sıfır `for` Döngülü, Çocuk Dostu Algoritmik Düşünme Motoru
 *
 * Ortaokul öğrencileri için tamamen Türkçe, 1B orman patikası üzerinde çalışan
 * 4 eylem, 3 sensör ve if / else if / else karar yapılarıyla tasarlanmıştır.
 */

export const ACTIONS = {
  ilerle: {
    id: 'ilerle',
    label: 'ilerle()',
    shortLabel: 'İlerle',
    category: 'action',
    description: 'Orman patikasında 1 adım sağa ilerler.'
  },
  etkiles: {
    id: 'etkiles',
    label: 'etkiles()',
    shortLabel: 'Etkileş',
    category: 'action',
    description: 'Önündeki kayıp parçayı alır veya kilitli geçidi açar.'
  },
  as: {
    id: 'as',
    label: 'as()',
    shortLabel: 'Aş',
    category: 'action',
    description: 'Önündeki devrik kütük veya engelin üstünden atlar.'
  },
  bekle: {
    id: 'bekle',
    label: 'bekle()',
    shortLabel: 'Bekle',
    category: 'action',
    description: '1 vuruş bekler; önündeki kıvılcım tuzağını güvenli hale getirir.'
  }
};

export const SENSORS = {
  yolAcikMi: {
    id: 'yolAcikMi',
    label: 'yolAcikMi()',
    shortLabel: 'Yol açık mı?',
    category: 'sensor',
    description: 'Önündeki adım şu an yürümeye açıksa (boş veya çıkış) doğru döner.'
  },
  nesneVarMi: {
    id: 'nesneVarMi',
    label: 'nesneVarMi()',
    shortLabel: 'Nesne var mı?',
    category: 'sensor',
    description: 'Önündeki adımda toplanacak parça veya kilitli geçit varsa doğru döner.'
  },
  tehlikeVarMi: {
    id: 'tehlikeVarMi',
    label: 'tehlikeVarMi()',
    shortLabel: 'Tehlike var mı?',
    category: 'sensor',
    description: 'Önündeki adımda aktif kıvılcım tuzağı varsa doğru döner.'
  }
};

export const CONTROLS = {
  if: {
    id: 'if',
    label: 'if',
    shortLabel: 'Eğer',
    category: 'control',
    needsCondition: true,
    description: 'Koşul doğruysa içindeki komutları çalıştırır.'
  },
  elseIf: {
    id: 'elseIf',
    label: 'else if',
    shortLabel: 'Değilse eğer',
    category: 'control',
    needsCondition: true,
    description: 'Önceki koşul yanlış ama bu koşul doğruysa çalışır.'
  },
  else: {
    id: 'else',
    label: 'else',
    shortLabel: 'Değilse',
    category: 'control',
    needsCondition: false,
    description: 'Üstteki hiçbir koşul tutmazsa çalışır.'
  }
};

export const CHAPTERS = [
  {
    id: 1,
    slug: 'sisli-cayir',
    title: 'Bölüm 1 — Sisli Çayır',
    subtitle: 'Temel Sıralama',
    concept: 'Komutları doğru sıraya dizmek',
    mode: 'sequence',
    steps: 3,
    partName: 'Sol kol',
    limbStageBefore: 0,
    limbStageAfter: 1,
    story:
      'Sisli bir çayırda gözlerimi açtım. Sol kolum patikanın ilerisinde hafifçe parlıyor. Beni ona ulaştırıp parçamı almama yardım eder misin?',
    goal: 'Sol kolu al ve patikanın sonundaki çıkışa ulaş.',
    hint: 'İki kez ilerle() ile parçanın üstüne gel, etkiles() ile al ve bir kez daha ilerle() ile çıkışa ulaş.',
    successMessage: 'Sol kolum yerine takıldı! Artık sisin içinde daha dengeliyim.',
    memory: 'Bu elle birinin elini tuttuğumu hatırlıyorum…',
    unlocked: {
      actions: ['ilerle', 'etkiles'],
      sensors: [],
      controls: [],
      allowNegation: false
    },
    scenarios: [
      {
        id: 'ch1-s1',
        label: 'Sisli Patika',
        tiles: ['start', 'empty', 'part', 'exit'],
        mistyIndices: []
      }
    ]
  },
  {
    id: 2,
    slug: 'pasli-gecit',
    title: 'Bölüm 2 — Paslı Geçit',
    subtitle: 'Ön Koşul ve Sıra Mantığı',
    concept: 'Engelleri doğru araçla aşmak',
    mode: 'sequence',
    steps: 4,
    partName: null,
    limbStageBefore: 1,
    limbStageAfter: 1,
    story:
      'Önümüzde paslı bir bahçe geçidi ve devrilmiş eski bir kütük var. Her engelin kendine özgü bir çözümü bulunuyor.',
    goal: 'Geçidi aç, devrik kütüğü aş ve orman çıkışına var.',
    hint: 'Geçidi etkiles() ile açıp iki kez ilerle(). Devrik kütüğe gelince as() kullan, sonra çıkışa ilerle().',
    successMessage: 'Harika sıralama! Geçit de kütük de bizi durduramadı.',
    memory: 'Paslı menteşenin gıcırtısı tanıdık geldi…',
    unlocked: {
      actions: ['ilerle', 'etkiles', 'as'],
      sensors: [],
      controls: [],
      allowNegation: false
    },
    scenarios: [
      {
        id: 'ch2-s1',
        label: 'Paslı Geçit Yolu',
        tiles: ['start', 'gate', 'empty', 'barrier', 'exit'],
        mistyIndices: []
      }
    ]
  },
  {
    id: 3,
    slug: 'belirsiz-iz',
    title: 'Bölüm 3 — Belirsiz İz',
    subtitle: 'Tekli if ve Sisli Kutu',
    concept: 'Adım kuralı + if (nesneVarMi())',
    mode: 'stepRule',
    steps: 4,
    partName: 'Sol bacak',
    limbStageBefore: 1,
    limbStageAfter: 2,
    story:
      'Sis yoğunlaştı! Sol bacağımın hangi sisli kutunun (?) içinde olduğu her seferinde değişiyor. Artık tek bir akıllı adım kuralı yazmalıyız; Robox çıkana kadar bu kuralı her adımda kendi uygulayacak.',
    goal: 'Her iki sisli senaryoda da sol bacağı bul ve çıkışa ulaş.',
    hint: 'Eğer nesneVarMi() doğruysa etkiles() yap, ardından her durumda ilerle().',
    successMessage: 'Sol bacağım tamam! Sis ne saklarsa saklasın kuralın işe yaradı.',
    memory: 'İlk adımın sesi kulağımda yankılandı.',
    unlocked: {
      actions: ['ilerle', 'etkiles'],
      sensors: ['nesneVarMi'],
      controls: ['if'],
      allowNegation: false
    },
    scenarios: [
      {
        id: 'ch3-s1',
        label: 'Senaryo 1 (Parça 2. adımda)',
        tiles: ['start', 'empty', 'part', 'empty', 'exit'],
        mistyIndices: [2, 3]
      },
      {
        id: 'ch3-s2',
        label: 'Senaryo 2 (Parça 3. adımda)',
        tiles: ['start', 'empty', 'empty', 'part', 'exit'],
        mistyIndices: [2, 3]
      }
    ]
  },
  {
    id: 4,
    slug: 'devrik-kutuk',
    title: 'Bölüm 4 — Devrik Kütük',
    subtitle: 'if / else İki İhtimalli Yol',
    concept: 'Yol açıksa ilerle, değilse engeli aş',
    mode: 'stepRule',
    steps: 4,
    partName: null,
    limbStageBefore: 2,
    limbStageAfter: 2,
    story:
      'Fırtına patikaya devrik kütükler savurmuş. Sis yüzünden önümüzün açık mı yoksa kütükle kapalı mı olduğunu ancak yaklaşınca görebiliyoruz.',
    goal: 'İki farklı kütük diziliminde de takılmadan çıkışa ulaş.',
    hint: 'if (yolAcikMi()) bloğuna ilerle(), else bloğuna as() yerleştir.',
    successMessage: 'Mükemmel karar! Açık yolda yürüdük, kütükleri kolayca aştık.',
    memory: 'Kütüklerin arasından koşarken rüzgârı hissettim.',
    unlocked: {
      actions: ['ilerle', 'as'],
      sensors: ['yolAcikMi'],
      controls: ['if', 'else'],
      allowNegation: false
    },
    scenarios: [
      {
        id: 'ch4-s1',
        label: 'Senaryo 1 (Ortada kütük)',
        tiles: ['start', 'empty', 'barrier', 'empty', 'exit'],
        mistyIndices: [1, 2, 3]
      },
      {
        id: 'ch4-s2',
        label: 'Senaryo 2 (Çift kütük)',
        tiles: ['start', 'barrier', 'empty', 'barrier', 'exit'],
        mistyIndices: [1, 2, 3]
      }
    ]
  },
  {
    id: 5,
    slug: 'kivilcim-tuzagi',
    title: 'Bölüm 5 — Kıvılcım Tuzağı',
    subtitle: 'Savunmacı Mantık ve Zamanlama',
    concept: 'if / else if / else + tehlikeVarMi() & bekle()',
    mode: 'stepRule',
    steps: 4,
    partName: 'Sağ bacak',
    limbStageBefore: 2,
    limbStageAfter: 3,
    story:
      'Kopan eski kablolar kıvılcım saçıyor! Sağ bacağım bu tehlikeli bölgenin içinde. Kıvılcım görünce önce bekleyip sönmesini sağlamalıyız.',
    goal: 'Kıvılcım tuzaklarından korun, sağ bacağı topla ve çıkışa ulaş.',
    hint: 'Önce tehlikeVarMi() kontrolüyle bekle() ve ilerle() yap. else if (nesneVarMi()) ile etkiles() ve ilerle(), else ile ilerle().',
    successMessage: 'Sağ bacağım da yerine oturdu! Artık iki ayağımın üzerinde koşabilirim.',
    memory: 'İki adımın ritmi birlikte çok güzel duyuluyor.',
    unlocked: {
      actions: ['ilerle', 'etkiles', 'bekle'],
      sensors: ['tehlikeVarMi', 'nesneVarMi'],
      controls: ['if', 'elseIf', 'else'],
      allowNegation: false
    },
    scenarios: [
      {
        id: 'ch5-s1',
        label: 'Senaryo 1 (Önce kıvılcım, sonra parça)',
        tiles: ['start', 'hazard', 'part', 'empty', 'exit'],
        mistyIndices: [1, 2, 3]
      },
      {
        id: 'ch5-s2',
        label: 'Senaryo 2 (Önce boş, sonra kıvılcım ve parça)',
        tiles: ['start', 'empty', 'hazard', 'part', 'exit'],
        mistyIndices: [1, 2, 3]
      }
    ]
  },
  {
    id: 6,
    slug: 'orman-cikisi',
    title: 'Bölüm 6 — Orman Çıkışı',
    subtitle: 'Tam Sentez',
    concept: 'Tüm sensörler, tüm eylemler ve tam karar ağacı',
    mode: 'stepRule',
    steps: 5,
    partName: 'Kafa',
    limbStageBefore: 3,
    limbStageAfter: 4,
    story:
      'Ormanın en derin noktasındayız. Kafa modülüm sisin ardında beni bekliyor; geçitler, kütükler ve kıvılcımlar her senaryoda yer değiştiriyor. Öğrendiğin her şeyi tek bir algoritmada birleştir!',
    goal: '3 farklı sisli senaryonun tamamında kafa modülünü topla ve ormandan çık.',
    hint: 'Sırayla tehlikeVarMi() → bekle()+ilerle(), nesneVarMi() → etkiles()+ilerle(), yolAcikMi() → ilerle(), else → as() kuralını kur.',
    successMessage: '4/4 uzuv tamamlandı! Artık kim olduğumu hatırlıyorum. Teşekkür ederim dostum!',
    memory: 'Başta yalnızca sisin içinde küçük bir sinyaldik. Şimdi birlikte ormandan çıkıyoruz.',
    unlocked: {
      actions: ['ilerle', 'etkiles', 'as', 'bekle'],
      sensors: ['yolAcikMi', 'nesneVarMi', 'tehlikeVarMi'],
      controls: ['if', 'elseIf', 'else'],
      allowNegation: true
    },
    scenarios: [
      {
        id: 'ch6-s1',
        label: 'Senaryo 1 (Geçit, kütük, kıvılcım, parça)',
        tiles: ['start', 'gate', 'barrier', 'hazard', 'part', 'exit'],
        mistyIndices: [1, 2, 3, 4]
      },
      {
        id: 'ch6-s2',
        label: 'Senaryo 2 (Kıvılcım, parça, kütük, boş)',
        tiles: ['start', 'hazard', 'part', 'barrier', 'empty', 'exit'],
        mistyIndices: [1, 2, 3, 4]
      },
      {
        id: 'ch6-s3',
        label: 'Senaryo 3 (Kütük, kıvılcım, geçit, parça)',
        tiles: ['start', 'barrier', 'hazard', 'gate', 'part', 'exit'],
        mistyIndices: [1, 2, 3, 4]
      }
    ]
  }
];

let blockCounter = 0;

function nextBlockId() {
  blockCounter += 1;
  return `blk_${blockCounter}`;
}

/**
 * Yeni bir AST bloğu oluşturur.
 * @param {'ilerle'|'etkiles'|'as'|'bekle'|'if'|'elseIf'|'else'} kind
 * @param {object} [options]
 */
export function createBlock(kind, options = {}) {
  if (kind === 'for') {
    throw new Error('Bu macerada for döngüsü kullanılmaz. Adım kuralı otomatik tekrar eder!');
  }

  const id = options.id || nextBlockId();

  if (Object.hasOwn(ACTIONS, kind)) {
    return {
      id,
      type: 'action',
      action: kind
    };
  }

  if (kind === 'if' || kind === 'elseIf') {
    let condition = null;
    if (options.condition !== undefined) {
      condition = options.condition
        ? { sensor: options.condition.sensor, negate: Boolean(options.condition.negate) }
        : null;
    } else if (options.sensor) {
      condition = { sensor: options.sensor, negate: Boolean(options.negate) };
    }
    return {
      id,
      type: kind,
      condition,
      body: Array.isArray(options.body) ? [...options.body] : []
    };
  }

  if (kind === 'else') {
    return {
      id,
      type: 'else',
      condition: null,
      body: Array.isArray(options.body) ? [...options.body] : []
    };
  }

  throw new Error(`Bilinmeyen blok türü: ${String(kind)}`);
}

const MAX_AST_DEPTH = 6;
const MAX_STEP_RULE_CYCLES = 24;

/**
 * Öğrenci programının AST yapısını ve bölüm kilit kurallarını doğrular.
 * @param {Array} program
 * @param {object} [chapter]
 * @returns {{ ok: boolean, errors: Array<{ blockId: string|null, code: string, message: string }> }}
 */
export function validateAST(program, chapter = null) {
  const errors = [];

  if (!Array.isArray(program) || program.length === 0) {
    return {
      ok: false,
      errors: [
        {
          blockId: null,
          code: 'EMPTY_PROGRAM',
          message: 'Çalışma alanına en az bir komut bloğu eklemelisin.'
        }
      ]
    };
  }

  const unlocked = chapter?.unlocked || null;

  function walk(nodes, depth) {
    if (depth > MAX_AST_DEPTH) {
      errors.push({
        blockId: nodes[0]?.id ?? null,
        code: 'MAX_DEPTH',
        message: `Bloklar en fazla ${MAX_AST_DEPTH} kat iç içe yerleştirilebilir.`
      });
      return;
    }

    let prevType = null;

    for (const node of nodes) {
      if (!node || typeof node !== 'object') {
        errors.push({
          blockId: null,
          code: 'INVALID_NODE',
          message: 'Geçersiz bir blok tespit edildi.'
        });
        prevType = null;
        continue;
      }

      const blockId = node.id ?? null;

      if (node.type === 'for' || node.action === 'for') {
        errors.push({
          blockId,
          code: 'FORBIDDEN_LOOP',
          message: 'Bu macerada for döngüsü kullanılmaz. Adım kuralı otomatik tekrar eder!'
        });
        prevType = node.type;
        continue;
      }

      if (node.type === 'action') {
        if (!Object.hasOwn(ACTIONS, node.action)) {
          errors.push({
            blockId,
            code: 'UNKNOWN_ACTION',
            message: 'Tanınmayan bir eylem bloğu var.'
          });
        } else if (unlocked && !unlocked.actions.includes(node.action)) {
          errors.push({
            blockId,
            code: 'LOCKED_ACTION',
            message: `${ACTIONS[node.action].label} komutu bu bölümde henüz açık değil.`
          });
        }
        prevType = 'action';
        continue;
      }

      if (Object.hasOwn(CONTROLS, node.type)) {
        const ctrlMeta = CONTROLS[node.type];

        if (unlocked && !unlocked.controls.includes(node.type)) {
          errors.push({
            blockId,
            code: 'LOCKED_CONTROL',
            message: `${ctrlMeta.label} bloğu bu bölümde henüz açık değil.`
          });
        }

        if ((node.type === 'elseIf' || node.type === 'else') && prevType !== 'if' && prevType !== 'elseIf') {
          errors.push({
            blockId,
            code: 'ORPHAN_BRANCH',
            message: `${ctrlMeta.label} bloğunu mutlaka bir if bloğunun hemen altına yerleştir.`
          });
        }

        if (ctrlMeta.needsCondition) {
          const cond = node.condition;
          if (!cond || typeof cond !== 'object' || !Object.hasOwn(SENSORS, cond.sensor)) {
            errors.push({
              blockId,
              code: 'MISSING_CONDITION',
              message: `${ctrlMeta.label} koşul yuvasına bir sensör yerleştir.`
            });
          } else {
            if (unlocked && !unlocked.sensors.includes(cond.sensor)) {
              errors.push({
                blockId,
                code: 'LOCKED_SENSOR',
                message: `${SENSORS[cond.sensor].label} sensörü bu bölümde henüz açık değil.`
              });
            }
            if (cond.negate === true && unlocked && !unlocked.allowNegation) {
              errors.push({
                blockId,
                code: 'LOCKED_NEGATION',
                message: 'Değil (!) işareti bu bölümde henüz açık değil.'
              });
            }
          }
        }

        if (!Array.isArray(node.body) || node.body.length === 0) {
          errors.push({
            blockId,
            code: 'EMPTY_BODY',
            message: `${ctrlMeta.label} bloğunun içine en az bir komut yerleştir.`
          });
        } else {
          walk(node.body, depth + 1);
        }

        prevType = node.type;
        continue;
      }

      errors.push({
        blockId,
        code: 'UNKNOWN_BLOCK',
        message: 'Tanınmayan bir blok türü kullanıldı.'
      });
      prevType = null;
    }
  }

  walk(program, 0);

  return {
    ok: errors.length === 0,
    errors
  };
}

export function createInitialState(chapter, scenarioIndex = 0) {
  const scenario = chapter.scenarios[scenarioIndex];
  if (!scenario) {
    throw new Error(`Geçersiz senaryo indeksi: ${scenarioIndex}`);
  }
  return {
    chapterId: chapter.id,
    scenarioIndex,
    scenarioId: scenario.id,
    pos: 0,
    tiles: [...scenario.tiles],
    mistyIndices: [...(scenario.mistyIndices || [])],
    revealedIndices: [],
    partCollected: false,
    needsPart: Boolean(chapter.partName),
    stepCount: 0,
    cycleCount: 0,
    exitPos: scenario.tiles.length - 1,
    done: false,
    failed: false
  };
}

function hydrateState(chapter, scenarioIndex, startState) {
  const base = createInitialState(chapter, scenarioIndex);
  if (!startState || typeof startState !== 'object') return base;
  return {
    ...base,
    pos: Number.isInteger(startState.pos) ? startState.pos : base.pos,
    tiles: Array.isArray(startState.tiles) ? [...startState.tiles] : base.tiles,
    mistyIndices: Array.isArray(startState.mistyIndices) ? [...startState.mistyIndices] : base.mistyIndices,
    revealedIndices: Array.isArray(startState.revealedIndices) ? [...startState.revealedIndices] : base.revealedIndices,
    partCollected: Boolean(startState.partCollected),
    stepCount: Number.isInteger(startState.stepCount) ? startState.stepCount : 0,
    cycleCount: Number.isInteger(startState.cycleCount) ? startState.cycleCount : 0,
    done: false,
    failed: false
  };
}

function snapshotState(state) {
  return {
    ...state,
    tiles: [...state.tiles],
    mistyIndices: [...state.mistyIndices],
    revealedIndices: [...state.revealedIndices]
  };
}

function revealAhead(state) {
  const nextPos = state.pos + 1;
  if (
    nextPos <= state.exitPos &&
    state.mistyIndices.includes(nextPos) &&
    !state.revealedIndices.includes(nextPos)
  ) {
    state.revealedIndices.push(nextPos);
  }
}

export function evaluateSensor(state, sensorId) {
  const curTile = state.tiles[state.pos];
  const nextTile = state.tiles[state.pos + 1];
  switch (sensorId) {
    case 'yolAcikMi':
      return nextTile === 'empty' || nextTile === 'exit';
    case 'nesneVarMi':
      return curTile === 'part' || nextTile === 'part' || nextTile === 'gate';
    case 'tehlikeVarMi':
      return nextTile === 'hazard';
    default:
      return false;
  }
}

function formatCondition(condition) {
  const meta = SENSORS[condition.sensor];
  const label = meta ? meta.label : String(condition.sensor);
  return condition.negate ? `!${label}` : label;
}

/**
 * Verilen programı belirtilen bölüm ve senaryo üzerinde adım adım çalıştıran generator.
 * Her adımda animasyon ve hata ayıklama için zengin olay nesnesi üretir.
 * options.startState ve options.startBlockIndex verilerek hatadan sonra kalınan adımdan devam edilebilir.
 */
export function* execute(program, chapter, scenarioIndex = 0, options = {}) {
  const { startState = null, startBlockIndex = 0 } = options || {};
  const state = startState ? hydrateState(chapter, scenarioIndex, startState) : createInitialState(chapter, scenarioIndex);
  const validation = validateAST(program, chapter);

  if (!validation.ok) {
    const first = validation.errors[0];
    state.failed = true;
    yield {
      type: 'error',
      blockId: first.blockId,
      topBlockIndex: null,
      action: null,
      fromPos: state.pos,
      toPos: state.pos,
      tileEvent: 'validation_error',
      state: snapshotState(state),
      message: first.message,
      ok: false,
      reason: first.code
    };
    return;
  }

  let lastBlockId = null;
  let currentTopBlockIndex = 0;
  let actionsInCurrentCycle = 0;

  function* runNodes(nodes, topOffset = 0, depth = 0) {
    let branchMatched = false;

    for (let idx = 0; idx < nodes.length; idx++) {
      const node = nodes[idx];
      if (state.done || state.failed) return;
      if (depth === 0) currentTopBlockIndex = topOffset + idx;
      lastBlockId = node.id ?? null;

      if (node.type === 'if' || node.type === 'elseIf' || node.type === 'else') {
        if (node.type === 'if') {
          branchMatched = false;
        }

        if (branchMatched) {
          yield {
            type: 'sensor',
            blockId: node.id ?? null,
            topBlockIndex: currentTopBlockIndex,
            action: node.type,
            fromPos: state.pos,
            toPos: state.pos,
            tileEvent: 'branch_skipped',
            state: snapshotState(state),
            message: 'Önceki koşul tuttuğu için bu dal atlandı.',
            ok: true,
            reason: null,
            result: false,
            skipped: true,
            condition: node.condition || null
          };
          continue;
        }

        if (node.type === 'else') {
          branchMatched = true;
          yield {
            type: 'sensor',
            blockId: node.id ?? null,
            topBlockIndex: currentTopBlockIndex,
            action: 'else',
            fromPos: state.pos,
            toPos: state.pos,
            tileEvent: 'branch_entered',
            state: snapshotState(state),
            message: 'Üstteki koşullar tutmadı, else dalı çalışıyor.',
            ok: true,
            reason: null,
            result: true,
            skipped: false,
            condition: null
          };
          yield* runNodes(node.body, topOffset, depth + 1);
          continue;
        }

        revealAhead(state);
        const raw = evaluateSensor(state, node.condition.sensor);
        const result = node.condition.negate ? !raw : raw;
        const condText = formatCondition(node.condition);

        yield {
          type: 'sensor',
          blockId: node.id ?? null,
          topBlockIndex: currentTopBlockIndex,
          action: node.type,
          fromPos: state.pos,
          toPos: state.pos,
          tileEvent: result ? 'sensor_true' : 'sensor_false',
          state: snapshotState(state),
          message: `${condText} → ${result ? 'Doğru' : 'Yanlış'}`,
          ok: true,
          reason: null,
          result,
          skipped: false,
          condition: node.condition
        };

        if (result) {
          branchMatched = true;
          yield* runNodes(node.body, topOffset, depth + 1);
        }
        continue;
      }

      // Action execution
      branchMatched = false;
      actionsInCurrentCycle += 1;
      revealAhead(state);

      const fromPos = state.pos;
      const nextPos = state.pos + 1;
      const nextTile = state.tiles[nextPos];

      if (node.action === 'ilerle') {
        if (nextPos > state.exitPos) {
          state.failed = true;
          yield {
            type: 'error',
            blockId: node.id ?? null,
            topBlockIndex: currentTopBlockIndex,
            action: 'ilerle',
            fromPos,
            toPos: fromPos,
            tileEvent: 'out_of_bounds',
            state: snapshotState(state),
            message: 'Patikanın sonuna ulaştın, daha ileri gidemezsin.',
            ok: false,
            reason: 'OUT_OF_BOUNDS'
          };
          return;
        }

        if (nextTile === 'empty' || nextTile === 'exit' || nextTile === 'part') {
          state.pos = nextPos;
          state.stepCount += 1;
          yield {
            type: 'step',
            blockId: node.id ?? null,
            topBlockIndex: currentTopBlockIndex,
            action: 'ilerle',
            fromPos,
            toPos: state.pos,
            targetPos: state.pos,
            tileEvent: nextTile === 'exit' ? 'reached_exit' : nextTile === 'part' ? 'stepped_on_part' : 'moved',
            state: snapshotState(state),
            message:
              nextTile === 'exit'
                ? 'Robox çıkışa ulaştı!'
                : nextTile === 'part'
                  ? 'Robox parçanın yanına ulaştı! Almak için etkiles() kullan.'
                  : 'Robox bir adım ilerledi.',
            ok: true,
            reason: null
          };
        } else {
          state.failed = true;
          const failMap = {
            gate: ['BLOCKED_BY_GATE', 'Önünde kilitli geçit var! Önce etkiles() ile aç.'],
            barrier: ['BLOCKED_BY_BARRIER', 'Önünde devrik kütük var! Üstünden geçmek için as() kullan.'],
            hazard: ['HIT_HAZARD', 'Önünde kıvılcım tuzağı var! İlerlemeden önce bekle() kullan.']
          };
          const [reason, message] = failMap[nextTile] || ['BLOCKED', 'Önündeki yol kapalı!'];
          yield {
            type: 'error',
            blockId: node.id ?? null,
            topBlockIndex: currentTopBlockIndex,
            action: 'ilerle',
            fromPos,
            toPos: fromPos,
            tileEvent: 'blocked',
            state: snapshotState(state),
            message,
            ok: false,
            reason
          };
          return;
        }
      } else if (node.action === 'etkiles') {
        const curTile = state.tiles[fromPos];
        if (curTile === 'part' || nextTile === 'part') {
          const targetIdx = curTile === 'part' ? fromPos : nextPos;
          state.tiles[targetIdx] = 'empty';
          state.partCollected = true;
          state.stepCount += 1;
          yield {
            type: 'step',
            blockId: node.id ?? null,
            topBlockIndex: currentTopBlockIndex,
            action: 'etkiles',
            fromPos,
            toPos: fromPos,
            targetPos: targetIdx,
            tileEvent: 'part_collected',
            state: snapshotState(state),
            message: `${chapter.partName || 'Parça'} toplandı!`,
            ok: true,
            reason: null
          };
        } else if (nextTile === 'gate') {
          state.tiles[nextPos] = 'empty';
          state.stepCount += 1;
          yield {
            type: 'step',
            blockId: node.id ?? null,
            topBlockIndex: currentTopBlockIndex,
            action: 'etkiles',
            fromPos,
            toPos: fromPos,
            targetPos: nextPos,
            tileEvent: 'gate_opened',
            state: snapshotState(state),
            message: 'Paslı geçit açıldı!',
            ok: true,
            reason: null
          };
        } else {
          state.failed = true;
          const failMap = {
            hazard: ['HAZARD_INTERACT', 'Tehlike varken etkileşime girilemez! Önce bekle() kullan.'],
            barrier: ['BARRIER_INTERACT', 'Devrik kütükle etkileşime girilemez! Üstünden geçmek için as() kullan.']
          };
          const [reason, message] = failMap[nextTile] || [
            'NOTHING_TO_INTERACT',
            'Önünde etkileşime girecek bir parça ya da geçit yok.'
          ];
          yield {
            type: 'error',
            blockId: node.id ?? null,
            topBlockIndex: currentTopBlockIndex,
            action: 'etkiles',
            fromPos,
            toPos: fromPos,
            tileEvent: 'interact_failed',
            state: snapshotState(state),
            message,
            ok: false,
            reason
          };
          return;
        }
      } else if (node.action === 'as') {
        if (nextTile === 'barrier') {
          state.tiles[nextPos] = 'empty';
          state.pos = nextPos;
          state.stepCount += 1;
          yield {
            type: 'step',
            blockId: node.id ?? null,
            topBlockIndex: currentTopBlockIndex,
            action: 'as',
            fromPos,
            toPos: state.pos,
            tileEvent: 'barrier_vaulted',
            state: snapshotState(state),
            message: 'Robox engelin üstünden atladı!',
            ok: true,
            reason: null
          };
        } else {
          state.failed = true;
          const failMap = {
            hazard: ['VAULT_HAZARD', 'Kıvılcım tuzağının üstünden atlanamaz! Önce bekle() kullan.'],
            gate: ['VAULT_GATE', 'Kilitli geçidin üstünden atlanamaz! Önce etkiles() ile aç.'],
            part: ['VAULT_PART', 'Önünde kayıp parça var! Almak için etkiles() kullan.']
          };
          const [reason, message] = failMap[nextTile] || [
            'NO_BARRIER',
            'Önünde aşılacak bir engel yok. Yol açıkken ilerle() kullan.'
          ];
          yield {
            type: 'error',
            blockId: node.id ?? null,
            topBlockIndex: currentTopBlockIndex,
            action: 'as',
            fromPos,
            toPos: fromPos,
            tileEvent: 'vault_failed',
            state: snapshotState(state),
            message,
            ok: false,
            reason
          };
          return;
        }
      } else if (node.action === 'bekle') {
        state.stepCount += 1;
        if (nextTile === 'hazard') {
          state.tiles[nextPos] = 'empty';
          yield {
            type: 'step',
            blockId: node.id ?? null,
            topBlockIndex: currentTopBlockIndex,
            action: 'bekle',
            fromPos,
            toPos: fromPos,
            tileEvent: 'hazard_cleared',
            state: snapshotState(state),
            message: 'Kıvılcım söndü, yol artık güvenli!',
            ok: true,
            reason: null
          };
        } else {
          yield {
            type: 'step',
            blockId: node.id ?? null,
            topBlockIndex: currentTopBlockIndex,
            action: 'bekle',
            fromPos,
            toPos: fromPos,
            tileEvent: 'waited',
            state: snapshotState(state),
            message: 'Robox bir vuruş bekledi.',
            ok: true,
            reason: null
          };
        }
      }

      // Check exit condition immediately after each action
      if (state.pos === state.exitPos) {
        if (state.needsPart && !state.partCollected) {
          state.failed = true;
          yield {
            type: 'error',
            blockId: node.id ?? null,
            topBlockIndex: currentTopBlockIndex,
            action: null,
            fromPos: state.pos,
            toPos: state.pos,
            tileEvent: 'missed_part',
            state: snapshotState(state),
            message: `Çıkışa ulaştın ama ${chapter.partName} parçasını almayı unuttun!`,
            ok: false,
            reason: 'MISSED_PART'
          };
          return;
        }

        state.done = true;
        yield {
          type: 'done',
          blockId: node.id ?? null,
          topBlockIndex: currentTopBlockIndex,
          action: null,
          fromPos: state.pos,
          toPos: state.pos,
          tileEvent: 'chapter_complete',
          state: snapshotState(state),
          message: chapter.successMessage || 'Harika! Robox çıkışa güvenle ulaştı!',
          ok: true,
          reason: 'COMPLETED'
        };
        return;
      }
    }
  }

  if (chapter.mode === 'sequence') {
    state.cycleCount = 1;
    const offset = Math.max(0, Math.min(program.length, Number.isInteger(startBlockIndex) ? startBlockIndex : 0));
    yield* runNodes(program.slice(offset), offset, 0);
    if (!state.done && !state.failed) {
      state.failed = true;
      yield {
        type: 'error',
        blockId: lastBlockId,
        topBlockIndex: currentTopBlockIndex,
        action: null,
        fromPos: state.pos,
        toPos: state.pos,
        tileEvent: 'incomplete',
        state: snapshotState(state),
        message: 'Komutlar bitti ama Robox henüz çıkışa ulaşamadı. Birkaç adım daha ekle!',
        ok: false,
        reason: 'DID_NOT_REACH_EXIT'
      };
    }
    return;
  }

  // stepRule mode: Robox repeats the student's decision rule automatically at each step
  let stalledCycles = 0;

  while (!state.done && !state.failed && state.cycleCount < MAX_STEP_RULE_CYCLES) {
    state.cycleCount += 1;
    actionsInCurrentCycle = 0;
    const posBefore = state.pos;
    const tilesBefore = state.tiles.join(',');

    yield* runNodes(program, 0, 0);

    if (state.done || state.failed) {
      return;
    }

    if (actionsInCurrentCycle === 0) {
      state.failed = true;
      yield {
        type: 'error',
        blockId: lastBlockId,
        action: null,
        fromPos: state.pos,
        toPos: state.pos,
        tileEvent: 'no_action',
        state: snapshotState(state),
        message: 'Bu adımda hiçbir komut çalışmadı! Koşulların bu durumu kapsamıyor olabilir.',
        ok: false,
        reason: 'NO_ACTION_IN_CYCLE'
      };
      return;
    }

    const madeProgress = state.pos !== posBefore || state.tiles.join(',') !== tilesBefore;
    if (!madeProgress) {
      stalledCycles += 1;
      if (stalledCycles >= 2) {
        state.failed = true;
        yield {
          type: 'error',
          blockId: lastBlockId,
          action: null,
          fromPos: state.pos,
          toPos: state.pos,
          tileEvent: 'stalled',
          state: snapshotState(state),
          message: 'Robox aynı yerde takılı kaldı! İlerleme veya engel aşma adımlarını kontrol et.',
          ok: false,
          reason: 'STALLED'
        };
        return;
      }
    } else {
      stalledCycles = 0;
    }
  }

  if (!state.done && !state.failed) {
    state.failed = true;
    yield {
      type: 'error',
      blockId: lastBlockId,
      action: null,
      fromPos: state.pos,
      toPos: state.pos,
      tileEvent: 'max_cycles',
      state: snapshotState(state),
      message: 'Robox çok fazla adım attı ama çıkışa ulaşamadı. Kuralını gözden geçir!',
      ok: false,
      reason: 'MAX_CYCLES_EXCEEDED'
    };
  }
}

/**
 * Bir bölümün TÜM senaryolarında programı senkron olarak test eder.
 * Sisli (?) senaryolarda ezber/sabit çözümleri yakalar ve genelliği doğrular.
 */
export function evaluateProgram(program, chapter) {
  const validation = validateAST(program, chapter);
  const totalCount = chapter.scenarios.length;

  if (!validation.ok) {
    const first = validation.errors[0];
    return {
      passed: false,
      passedCount: 0,
      totalCount,
      failedScenarioIndex: 0,
      failedReason: first.message,
      failedCode: first.code,
      failedBlockId: first.blockId,
      results: []
    };
  }

  const results = [];
  let passedCount = 0;
  let failedScenarioIndex = -1;
  let failedReason = null;
  let failedCode = null;
  let failedBlockId = null;

  for (let i = 0; i < totalCount; i++) {
    const events = [];
    let finalEvent = null;

    for (const ev of execute(program, chapter, i)) {
      events.push(ev);
      if (ev.type === 'done' || ev.type === 'error') {
        finalEvent = ev;
      }
    }

    const ok = Boolean(finalEvent && finalEvent.type === 'done' && finalEvent.ok);
    if (ok) {
      passedCount += 1;
    } else if (failedScenarioIndex === -1) {
      failedScenarioIndex = i;
      failedReason = finalEvent?.message || 'Senaryo tamamlanamadı.';
      failedCode = finalEvent?.reason || 'UNKNOWN_ERROR';
      failedBlockId = finalEvent?.blockId ?? null;
    }

    results.push({
      scenarioIndex: i,
      scenarioLabel: chapter.scenarios[i].label || `Senaryo ${i + 1}`,
      ok,
      reason: finalEvent?.reason || null,
      message: finalEvent?.message || '',
      failedBlockId: ok ? null : (finalEvent?.blockId ?? null),
      steps: finalEvent?.state?.stepCount ?? 0,
      events
    });
  }

  return {
    passed: passedCount === totalCount,
    passedCount,
    totalCount,
    failedScenarioIndex,
    failedReason,
    failedCode,
    failedBlockId,
    results
  };
}
