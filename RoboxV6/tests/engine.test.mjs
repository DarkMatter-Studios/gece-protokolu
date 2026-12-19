import assert from 'node:assert/strict';
import {
  CHAPTERS,
  ACTIONS,
  SENSORS,
  CONTROLS,
  createBlock,
  validateAST,
  execute,
  evaluateProgram
} from '../src/core/engine.js';
import { TRAINING_LESSONS, evaluateTrainingLesson } from '../src/core/training.js';

// 1. Zero `for` loop guarantee across engine exports and chapters
assert.equal(Object.hasOwn(CONTROLS, 'for'), false, 'CONTROLS must not contain for');
assert.equal(Object.hasOwn(ACTIONS, 'x'), false, 'ACTIONS must not contain coordinate x');
assert.equal(Object.hasOwn(ACTIONS, 'y'), false, 'ACTIONS must not contain coordinate y');
assert.deepEqual(Object.keys(ACTIONS), ['ilerle', 'etkiles', 'as', 'bekle']);
assert.deepEqual(Object.keys(SENSORS), ['yolAcikMi', 'nesneVarMi', 'tehlikeVarMi']);
assert.deepEqual(Object.keys(CONTROLS), ['if', 'elseIf', 'else']);
assert.equal(CHAPTERS.length, 6);

for (const ch of CHAPTERS) {
  assert.equal(ch.unlocked.controls.includes('for'), false, `Chapter ${ch.id} must not unlock for`);
  assert.equal(/\bfor\b/i.test(ch.hint), false, `Chapter ${ch.id} hint must not mention for`);
}

assert.throws(() => createBlock('for'), /for döngüsü kullanılmaz/i);

const fakeForValidation = validateAST([{ id: 'bad_for', type: 'for', body: [] }], CHAPTERS[5]);
assert.equal(fakeForValidation.ok, false);
assert.equal(fakeForValidation.errors[0].code, 'FORBIDDEN_LOOP');
assert.equal(fakeForValidation.errors[0].blockId, 'bad_for');

// 2. Canonical solutions for all 6 chapters pass 100% of their scenarios
const canonicalSolutions = [
  // Bölüm 1 — Sisli Çayır (4 blocks)
  [
    createBlock('ilerle'),
    createBlock('etkiles'),
    createBlock('ilerle'),
    createBlock('ilerle')
  ],
  // Bölüm 2 — Paslı Geçit (5 blocks)
  [
    createBlock('etkiles'),
    createBlock('ilerle'),
    createBlock('ilerle'),
    createBlock('as'),
    createBlock('ilerle')
  ],
  // Bölüm 3 — Belirsiz İz (stepRule, single if)
  [
    createBlock('if', {
      condition: { sensor: 'nesneVarMi', negate: false },
      body: [createBlock('etkiles')]
    }),
    createBlock('ilerle')
  ],
  // Bölüm 4 — Devrik Kütük (stepRule, if / else)
  [
    createBlock('if', {
      condition: { sensor: 'yolAcikMi', negate: false },
      body: [createBlock('ilerle')]
    }),
    createBlock('else', {
      body: [createBlock('as')]
    })
  ],
  // Bölüm 5 — Kıvılcım Tuzağı (stepRule, if / else if / else)
  [
    createBlock('if', {
      condition: { sensor: 'tehlikeVarMi', negate: false },
      body: [createBlock('bekle'), createBlock('ilerle')]
    }),
    createBlock('elseIf', {
      condition: { sensor: 'nesneVarMi', negate: false },
      body: [createBlock('etkiles'), createBlock('ilerle')]
    }),
    createBlock('else', {
      body: [createBlock('ilerle')]
    })
  ],
  // Bölüm 6 — Orman Çıkışı (stepRule, full synthesis)
  [
    createBlock('if', {
      condition: { sensor: 'tehlikeVarMi', negate: false },
      body: [createBlock('bekle'), createBlock('ilerle')]
    }),
    createBlock('elseIf', {
      condition: { sensor: 'nesneVarMi', negate: false },
      body: [createBlock('etkiles'), createBlock('ilerle')]
    }),
    createBlock('elseIf', {
      condition: { sensor: 'yolAcikMi', negate: false },
      body: [createBlock('ilerle')]
    }),
    createBlock('else', {
      body: [createBlock('as')]
    })
  ]
];

CHAPTERS.forEach((chapter, idx) => {
  const program = canonicalSolutions[idx];
  const evalRes = evaluateProgram(program, chapter);
  assert.equal(
    evalRes.passed,
    true,
    `Chapter ${chapter.id} (${chapter.title}) failed: ${evalRes.failedReason}`
  );
  assert.equal(evalRes.passedCount, chapter.scenarios.length);
  assert.equal(evalRes.totalCount, chapter.scenarios.length);
  assert.equal(evalRes.failedScenarioIndex, -1);
  assert.equal(evalRes.failedBlockId, null);
});

// 2b. Negation (!) works in Chapter 6 and is locked in earlier chapters
const ch6NegatedSolution = [
  createBlock('if', {
    condition: { sensor: 'tehlikeVarMi', negate: false },
    body: [createBlock('bekle'), createBlock('ilerle')]
  }),
  createBlock('elseIf', {
    condition: { sensor: 'nesneVarMi', negate: false },
    body: [createBlock('etkiles'), createBlock('ilerle')]
  }),
  createBlock('elseIf', {
    condition: { sensor: 'yolAcikMi', negate: true },
    body: [createBlock('as')]
  }),
  createBlock('else', {
    body: [createBlock('ilerle')]
  })
];
assert.equal(evaluateProgram(ch6NegatedSolution, CHAPTERS[5]).passed, true);

const lockedNegationCheck = validateAST(
  [
    createBlock('if', {
      id: 'neg_ch4',
      condition: { sensor: 'yolAcikMi', negate: true },
      body: [createBlock('as')]
    })
  ],
  CHAPTERS[3]
);
assert.equal(lockedNegationCheck.ok, false);
assert.equal(lockedNegationCheck.errors[0].code, 'LOCKED_NEGATION');
assert.equal(lockedNegationCheck.errors[0].blockId, 'neg_ch4');

// 3. Natural walk-onto-part solution works AND wrong solutions fail cleanly with exact blockId
// 3a. Walking ONTO the part and collecting it in Chapter 1 passes!
const ch1WalkOntoPartAndCollect = [
  createBlock('ilerle'),
  createBlock('ilerle'),
  createBlock('etkiles'),
  createBlock('ilerle')
];
assert.equal(evaluateProgram(ch1WalkOntoPartAndCollect, CHAPTERS[0]).passed, true);

// 3a-2. Walking past the part straight to exit without collecting it fails with MISSED_PART
const ch1SkipPart = [
  createBlock('ilerle', { id: 'b1_s1' }),
  createBlock('ilerle', { id: 'b1_s2' }),
  createBlock('ilerle', { id: 'b1_skip_part' })
];
const ch1Fail = evaluateProgram(ch1SkipPart, CHAPTERS[0]);
assert.equal(ch1Fail.passed, false);
assert.equal(ch1Fail.failedBlockId, 'b1_skip_part');
assert.equal(ch1Fail.failedCode, 'MISSED_PART');
assert.match(ch1Fail.failedReason, /Sol kol parçasını almayı unuttun/);

// 3b. Interacting with a hazard in Chapter 5
const ch5InteractHazard = [
  createBlock('etkiles', { id: 'b5_hazard_interact' })
];
const ch5Fail = evaluateProgram(ch5InteractHazard, CHAPTERS[4]);
assert.equal(ch5Fail.passed, false);
assert.equal(ch5Fail.failedBlockId, 'b5_hazard_interact');
assert.equal(ch5Fail.failedCode, 'HAZARD_INTERACT');
assert.match(ch5Fail.failedReason, /Tehlike varken etkileşime girilemez! Önce bekle\(\) kullan\./);

// 3c. Vaulting over an empty tile in Chapter 2
const ch2VaultEmpty = [
  createBlock('etkiles', { id: 'b2_open' }),
  createBlock('ilerle', { id: 'b2_m1' }),
  createBlock('as', { id: 'b2_bad_vault' })
];
const ch2Fail = evaluateProgram(ch2VaultEmpty, CHAPTERS[1]);
assert.equal(ch2Fail.passed, false);
assert.equal(ch2Fail.failedBlockId, 'b2_bad_vault');
assert.equal(ch2Fail.failedCode, 'NO_BARRIER');
assert.match(ch2Fail.failedReason, /aşılacak bir engel yok/i);

// 3d. Orphan else block caught by validateAST with exact blockId
const orphanElse = [
  createBlock('else', { id: 'orphan_1', body: [createBlock('ilerle')] })
];
const orphanVal = validateAST(orphanElse, CHAPTERS[3]);
assert.equal(orphanVal.ok, false);
assert.equal(orphanVal.errors[0].code, 'ORPHAN_BRANCH');
assert.equal(orphanVal.errors[0].blockId, 'orphan_1');

// 3e. Missing condition sensor caught by validateAST
const missingCond = [
  createBlock('if', { id: 'no_sensor_if', condition: null, body: [createBlock('ilerle')] })
];
const missingVal = validateAST(missingCond, CHAPTERS[2]);
assert.equal(missingVal.ok, false);
assert.equal(missingVal.errors[0].code, 'MISSING_CONDITION');
assert.equal(missingVal.errors[0].blockId, 'no_sensor_if');

// 4. Multi-scenario misty `?` validation catches hardcoded non-general solutions
// Hardcoded for Chapter 3 Scenario 1 (part at index 2), fails Scenario 2 (part at index 3)
const ch3Hardcoded = [
  createBlock('ilerle', { id: 'hc_1' }),
  createBlock('etkiles', { id: 'hc_2' }),
  createBlock('ilerle', { id: 'hc_3' }),
  createBlock('ilerle', { id: 'hc_4' }),
  createBlock('ilerle', { id: 'hc_5' })
];
const ch3HardcodedEval = evaluateProgram(ch3Hardcoded, CHAPTERS[2]);
assert.equal(ch3HardcodedEval.passed, false);
assert.equal(ch3HardcodedEval.passedCount, 1);
assert.equal(ch3HardcodedEval.totalCount, 2);
assert.equal(ch3HardcodedEval.failedScenarioIndex, 1);
assert.equal(ch3HardcodedEval.failedBlockId, 'hc_2');
assert.equal(ch3HardcodedEval.failedCode, 'NOTHING_TO_INTERACT');

// 5. Generator execute() yields rich step/sensor/done events and reveals misty tiles
const ch3Events = [...execute(canonicalSolutions[2], CHAPTERS[2], 0)];
assert.ok(ch3Events.some((e) => e.type === 'sensor' && e.tileEvent === 'sensor_true'));
assert.ok(ch3Events.some((e) => e.type === 'step' && e.tileEvent === 'part_collected'));
const lastCh3Ev = ch3Events[ch3Events.length - 1];
assert.equal(lastCh3Ev.type, 'done');
assert.equal(lastCh3Ev.ok, true);
assert.equal(lastCh3Ev.state.partCollected, true);
assert.ok(lastCh3Ev.state.revealedIndices.includes(2));

// 5b. Checkpoint resume (`startState` + `startBlockIndex`) continues cleanly without resetting to pos 0
const ch1Partial = [createBlock('ilerle'), createBlock('ilerle'), createBlock('ilerle')];
const ch1Events = [...execute(ch1Partial, CHAPTERS[0], 0)];
assert.equal(ch1Events[ch1Events.length - 1].reason, 'MISSED_PART');
// Step immediately before the last move was pos = 2
const pos2State = ch1Events.find((e) => e.type === 'step' && e.toPos === 2)?.state;
assert.ok(pos2State);
const ch1ResumedProgram = [
  createBlock('ilerle'),
  createBlock('ilerle'),
  createBlock('etkiles'),
  createBlock('ilerle')
];
const resumedEvents = [...execute(ch1ResumedProgram, CHAPTERS[0], 0, { startState: pos2State, startBlockIndex: 2 })];
assert.equal(resumedEvents[0].fromPos, 2, 'Resumed execution must start at pos 2, not pos 0');
assert.equal(resumedEvents[resumedEvents.length - 1].type, 'done');
assert.equal(resumedEvents[resumedEvents.length - 1].ok, true);

// 5c. stepRule mode checkpoint resume starts directly from pos = 1
const ch3Resumed = [
  ...execute(canonicalSolutions[2], CHAPTERS[2], 0, {
    startState: { pos: 1, tiles: [...CHAPTERS[2].scenarios[0].tiles], partCollected: false },
    startBlockIndex: 0
  })
];
assert.equal(ch3Resumed[0].fromPos, 1, 'Resumed stepRule execution must start at pos 1, not pos 0');
assert.equal(ch3Resumed[ch3Resumed.length - 1].type, 'done');

// 6. Training lessons all pass with their canonical example solutions
TRAINING_LESSONS.forEach((lesson, idx) => {
  const res = evaluateTrainingLesson(idx, lesson.exampleSolution());
  assert.equal(res.passed, true, `Training lesson ${lesson.id} failed: ${res.failedReason}`);
});

console.log('PASS RoboxV6 engine: 6 chapters, zero for loops, Turkish errors, misty multi-scenario validation, training lessons');
