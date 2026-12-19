import './styles/main.css';
import { CHAPTERS, createInitialState, evaluateProgram, execute, validateAST } from './core/engine.js';
import { TRAINING_LESSONS, evaluateTrainingLesson } from './core/training.js';
import { defaultStats, storage, STUDENT_DEPARTMENTS } from './core/storage.js';
import { bridge } from './core/bridge.js';
import { World3D } from './scene/world3d.js';
import { audio } from './audio/audio.js';
import { LegoEditor } from './ui/editor.js';
import { CodingSheet } from './ui/sheet.js';
import { RoboxAssistant } from './ui/assistant.js';
import { ModalManager } from './ui/modals.js';
import { OverlayManager } from './ui/overlayManager.js';
import { TerminalBoot } from './ui/terminalBoot.js';
import { ICONS } from './ui/icons.js';

const $ = (id) => document.getElementById(id);

const state = {
  screen: 'boot', // 'boot' | 'loading' | 'game'
  student: null,
  chapterIndex: 0,
  highest: 0,
  stats: defaultStats(),
  chapterStartMs: Date.now(),
  lessonIndex: null,
  held: null,
  running: false,
  auto: false,
  iterator: null,
  timer: null,
  speed: 1,
  stepHistory: [],
  checkpoint: null
};

function stripBlockIds(nodes) {
  if (!Array.isArray(nodes)) return [];
  return nodes.map((n) => ({
    type: n.type,
    action: n.action || null,
    condition: n.condition ? { sensor: n.condition.sensor, negate: Boolean(n.condition.negate) } : null,
    body: stripBlockIds(n.body)
  }));
}

function serializePrefix(program, count) {
  return JSON.stringify(stripBlockIds((program || []).slice(0, Math.max(0, count))));
}

function currentChapter() {
  if (state.lessonIndex !== null) {
    return TRAINING_LESSONS[state.lessonIndex].chapter;
  }
  return CHAPTERS[state.chapterIndex] || CHAPTERS[0];
}

// Mount crisp custom inline SVG icons (zero OS emojis)
function mountStaticIcons() {
  $('icon-boot-continue').innerHTML = ICONS.arrowRight;
  $('icon-boot-new').innerHTML = ICONS.arrowUpRight;
  $('icon-boot-chapters').innerHTML = ICONS.chapters;
  $('icon-boot-settings').innerHTML = ICONS.settings;

  $('btn-home').innerHTML = ICONS.home;
  $('btn-cam-reset').innerHTML = ICONS.cameraReset;
  $('btn-mute').innerHTML = audio.prefs.master > 0.01 ? ICONS.soundOn : ICONS.soundOff;
  $('btn-settings').innerHTML = ICONS.settings;

  $('icon-run').innerHTML = ICONS.play;
  $('icon-step').innerHTML = ICONS.step;
  $('icon-stop').innerHTML = ICONS.stop;

  $('btn-undo').innerHTML = ICONS.undo;
  $('btn-redo').innerHTML = ICONS.redo;
  $('btn-clear').innerHTML = ICONS.trash;
}
mountStaticIcons();

// Global delegated tactile Lego click SFX for all tactile buttons
document.addEventListener('pointerdown', (e) => {
  const btn = e.target.closest?.('.lego-btn, .term-btn');
  if (btn && !btn.disabled) {
    audio.playLegoClick();
  }
});

const overlays = new OverlayManager();
const world3d = new World3D($('stage-3d'));

const terminalBoot = new TerminalBoot({
  homeEl: $('terminal-home'),
  deviceEl: $('terminal-device'),
  screenEl: $('term-screen'),
  bootPanel: $('term-boot'),
  loadingPanel: $('term-loading'),
  radarCanvas: $('term-radar'),
  mechCanvas: $('term-mechanism'),
  loadStatus: $('term-load-status'),
  loadProgress: $('term-load-progress'),
  loadPercent: $('term-load-percent')
});

const modals = new ModalManager($('v3-modal'), {
  audio,
  overlays,
  onSelectLevel: (idx) => {
    if (state.screen === 'boot') {
      enterGameWithTransition(() => loadChapter(idx));
    } else {
      loadChapter(idx);
    }
  },
  onResetSave: () => {
    stopRun();
    storage.clearState();
    state.highest = 0;
    state.stats = defaultStats();
    state.lessonIndex = null;
    state.held = null;
    refreshBootMenu();
    if (state.screen === 'game') {
      loadChapter(0);
    }
  }
});

const assistant = new RoboxAssistant($('assistant-root'), {
  audio,
  overlays,
  onHint: () => {
    if (state.lessonIndex !== null) {
      assistant.say(TRAINING_LESSONS[state.lessonIndex].text, 'curious', true);
    } else {
      const ch = CHAPTERS[state.chapterIndex] || CHAPTERS[0];
      assistant.say(ch.hint, 'curious', true);
    }
  },
  onToggleLesson: () => {
    if (state.lessonIndex !== null) exitLesson();
    else startLesson(0);
  }
});

const sheet = new CodingSheet($('coding-sheet'), $('sheet-handle'), {
  audio,
  onChange: (info) => world3d.setViewportInfo(info)
});

const editor = new LegoEditor(
  {
    panelEl: $('coding-sheet'),
    tabsEl: $('cat-tabs'),
    portraitTabsEl: $('cat-tabs-portrait'),
    toolboxEl: $('scratch-toolbox'),
    paletteEl: $('lego-palette'),
    workspaceEl: $('lego-workspace'),
    stepRuleBannerEl: $('step-rule-banner'),
    treeEl: $('lego-tree'),
    countEl: $('block-count'),
    undoBtn: $('btn-undo'),
    redoBtn: $('btn-redo'),
    clearBtn: $('btn-clear')
  },
  {
    audio,
    onChange: () => persist(),
    onHintFeedback: (msg) => setFeedback(msg, true)
  }
);

function setScreen(next) {
  state.screen = next;
  document.body.dataset.screen = next;
}

function getValidSavedState() {
  const saved = storage.loadState();
  if (
    saved &&
    Number.isInteger(saved.levelIndex) &&
    saved.levelIndex >= 0 &&
    saved.levelIndex < CHAPTERS.length
  ) {
    return saved;
  }
  return null;
}

function refreshBootMenu() {
  const saved = getValidSavedState();
  const continueBtn = $('btn-boot-continue');
  const continueLabel = $('btn-boot-continue-label');
  const linkState = $('term-link-state');
  if (saved) {
    state.highest = Number.isInteger(saved.highest)
      ? Math.min(CHAPTERS.length - 1, Math.max(saved.highest, saved.levelIndex))
      : saved.levelIndex;
    continueBtn.hidden = false;
    continueLabel.textContent = `Devam et (Bölüm ${saved.levelIndex + 1})`;
    linkState.textContent = `Kayıt hazır • Bölüm ${saved.levelIndex + 1}/${CHAPTERS.length}`;
  } else {
    continueBtn.hidden = true;
    linkState.textContent = 'Sinyal bekleniyor';
  }
}

function enterGameWithTransition(prepareGameFn) {
  if (state.screen === 'loading') return;
  audio.unlock();
  audio.playBootWhir();
  overlays.closeAll();
  setScreen('loading');

  let prepared = false;
  const ensurePrepared = () => {
    if (prepared) return;
    prepared = true;
    prepareGameFn();
    world3d.setActive(true);
    sheet.openForEdit();
    requestAnimationFrame(() => world3d.handleResize());
  };

  terminalBoot.beginLoading({
    onPreReveal: () => {
      ensurePrepared();
      document.body.dataset.portalReveal = '1';
    },
    onComplete: () => {
      ensurePrepared();
      document.body.dataset.portalReveal = '1';
      audio.playWhoosh(true);
      terminalBoot.playPortalZoom(() => {
        delete document.body.dataset.portalReveal;
        setScreen('game');
        requestAnimationFrame(() => world3d.handleResize());
      });
    }
  });
}

function returnToMenu() {
  stopRun();
  overlays.closeAll();
  audio.playWhoosh(false);
  delete document.body.dataset.portalReveal;
  setScreen('boot');
  terminalBoot.resetToBoot();
  refreshBootMenu();
  terminalBoot.playPortalReturn(() => {
    world3d.setActive(false);
  });
}

function setFeedback(msg, isError = false) {
  const el = $('sheet-feedback');
  if (!el) return;
  el.textContent = msg;
  el.classList.toggle('is-error', isError);
}

function updateHeader() {
  if (state.lessonIndex !== null) {
    const lesson = TRAINING_LESSONS[state.lessonIndex];
    $('chapter-pill').textContent = `Sinyal Okulu ${state.lessonIndex + 1}/${TRAINING_LESSONS.length}`;
    assistant.setContext({
      title: 'SİNYAL OKULU',
      objective: lesson.title,
      goal: lesson.chapter.mode === 'stepRule' ? 'Adım kuralını kur ve çalıştır.' : 'Blokları sırala ve çalıştır.',
      stepRule: lesson.chapter.mode === 'stepRule',
      lessonActive: true
    });
  } else {
    const ch = CHAPTERS[state.chapterIndex] || CHAPTERS[0];
    $('chapter-pill').textContent = `Bölüm ${state.chapterIndex + 1}/${CHAPTERS.length}`;
    assistant.setContext({
      title: ch.title,
      objective: ch.subtitle,
      goal: ch.goal,
      stepRule: ch.mode === 'stepRule',
      lessonActive: false
    });
  }
}

function persist() {
  if (state.lessonIndex !== null) return;
  storage.saveState({
    levelIndex: state.chapterIndex,
    highest: state.highest,
    program: editor.getProgram(),
    stats: state.stats
  });
}

function loadSceneChapter(chapter, scenarioIndex = 0, opts = {}) {
  const ready = world3d.robox?.ready;
  if (ready && typeof ready.then === 'function') {
    ready.then(() => world3d.loadChapter(chapter, scenarioIndex, opts));
  } else {
    world3d.loadChapter(chapter, scenarioIndex, opts);
  }
}

function loadChapter(idx, savedProgram = [], opts = {}) {
  stopRun();
  state.stepHistory = [];
  state.checkpoint = null;
  const safeIdx = Math.max(0, Math.min(CHAPTERS.length - 1, idx));
  const ch = CHAPTERS[safeIdx];
  state.lessonIndex = null;
  state.chapterIndex = safeIdx;
  state.highest = Math.max(state.highest, safeIdx);
  state.chapterStartMs = Date.now();

  editor.setChapter(ch);
  editor.setProgram(savedProgram, true);
  loadSceneChapter(ch, 0, { seamless: Boolean(opts.seamless) });
  updateHeader();

  assistant.say(ch.story, 'idle', false);
  setFeedback(
    ch.mode === 'stepRule'
      ? 'Her adımda tekrar uygulanacak karar kuralını kur ve Çalıştır düğmesine bas.'
      : 'Lego bloklarını sağdaki alana sürükleyip Çalıştır düğmesine bas.'
  );
  persist();
}

function startLesson(idx) {
  stopRun();
  state.stepHistory = [];
  state.checkpoint = null;
  const safeIdx = Math.max(0, Math.min(TRAINING_LESSONS.length - 1, idx));
  if (state.lessonIndex === null) {
    state.held = {
      chapterIndex: state.chapterIndex,
      program: editor.getProgram()
    };
  }
  state.lessonIndex = safeIdx;
  const lesson = TRAINING_LESSONS[safeIdx];

  editor.setChapter(lesson.chapter);
  editor.setProgram([], true);
  loadSceneChapter(lesson.chapter, 0, { seamless: false });
  updateHeader();

  assistant.say(lesson.text, 'curious', true);
  setFeedback('Sinyal Okulu: Blokları yerleştirip Çalıştır düğmesine bas.');
}

function exitLesson() {
  stopRun();
  state.stepHistory = [];
  state.checkpoint = null;
  const held = state.held;
  state.held = null;
  state.lessonIndex = null;
  loadChapter(held ? held.chapterIndex : 0, held ? held.program : []);
  assistant.setOpen(false, true);
}

function stepDurationMs(ev) {
  let base = 540;
  if (ev.tileEvent === 'part_collected') base = 1200;
  else if (ev.action === 'as') base = 620;
  else if (ev.action === 'ilerle') base = 560;
  else if (ev.action === 'etkiles' || ev.action === 'bekle') base = 480;
  else if (ev.type === 'sensor') base = ev.skipped ? 180 : 320;
  return Math.round(base / state.speed);
}

function startRun(autoMode) {
  audio.unlock();
  overlays.closeAll();

  const chapter = currentChapter();
  const program = editor.getProgram();

  if (!state.running) {
    const validation = validateAST(program, chapter);
    if (!validation.ok) {
      const first = validation.errors[0];
      state.stats.errors += 1;
      world3d.playBonk();
      audio.playBonk();
      editor.highlightBlock(first.blockId, 'error', '!');
      setFeedback(first.message, true);
      assistant.say(first.message, 'error', false);
      sheet.openForEdit();
      return;
    }

    let execOptions = {};
    const cp = state.checkpoint;
    if (
      cp &&
      cp.chapterId === chapter.id &&
      cp.lessonIndex === state.lessonIndex &&
      state.stepHistory.length > 0
    ) {
      if (chapter.mode === 'sequence') {
        // Find deepest valid history entry whose preceding program prefix still matches
        let matchEntry = state.stepHistory[0];
        for (let i = state.stepHistory.length - 1; i >= 1; i--) {
          const entry = state.stepHistory[i];
          if (
            entry.blockIndex <= program.length &&
            serializePrefix(program, entry.blockIndex) === entry.prefixSig
          ) {
            matchEntry = entry;
            break;
          }
        }
        const matchIdx = state.stepHistory.indexOf(matchEntry);
        state.stepHistory = state.stepHistory.slice(0, matchIdx + 1);
        world3d.syncFromEngineState(matchEntry.engineState);
        if (world3d.currentStep !== matchEntry.engineState.pos) {
          world3d.stepBackTo(matchEntry.engineState, chapter);
        }
        execOptions = {
          startState: matchEntry.engineState,
          startBlockIndex: matchEntry.blockIndex
        };
      } else {
        world3d.syncFromEngineState(cp.engineState);
        execOptions = {
          startState: cp.engineState,
          startBlockIndex: 0
        };
      }
      state.checkpoint = null;
    } else {
      state.checkpoint = null;
      state.stepHistory = [
        {
          engineState: createInitialState(chapter, 0),
          blockIndex: 0,
          prefixSig: ''
        }
      ];
      world3d.resetToScenario(chapter, 0);
    }

    editor.clearHighlight();
    state.iterator = execute(program, chapter, 0, execOptions);
    state.running = true;
    state.stats.runs += 1;
    editor.setLocked(true);
    $('btn-stop').disabled = false;
    $('btn-run').disabled = true;

    if (autoMode) sheet.collapseForRun();
    bridge.emit('run:start', { auto: autoMode, chapterId: chapter.id });
  }

  state.auto = autoMode;
  executeNextStep();
}

function executeNextStep() {
  if (!state.running || !state.iterator) return;
  clearTimeout(state.timer);

  const chapter = currentChapter();
  const next = state.iterator.next();

  if (next.done) {
    stopRun();
    return;
  }

  const ev = next.value;

  if (ev.type === 'error') {
    const isIncomplete = ev.reason === 'DID_NOT_REACH_EXIT';
    const currentProg = editor.getProgram();
    if (isIncomplete) {
      const lastEntry =
        state.stepHistory[state.stepHistory.length - 1] || {
          engineState: createInitialState(chapter, 0),
          blockIndex: 0,
          prefixSig: ''
        };
      state.checkpoint = {
        chapterId: chapter.id,
        lessonIndex: state.lessonIndex,
        engineState: lastEntry.engineState,
        blockIndex: lastEntry.blockIndex
      };
      audio.playTick();
      editor.highlightBlock(ev.blockId, 'ok', '→');
      setFeedback(
        `Komutlar bitti — Robox Adım ${lastEntry.engineState.pos} noktasında bekliyor. Yeni komut ekleyip Çalıştır'a bas!`,
        false
      );
      assistant.say(ev.message, 'curious', false);
    } else {
      state.stats.errors += 1;
      // Step back to ONE step before the failing step rather than resetting to Step 0
      const history = state.stepHistory;
      let targetIdx = Math.max(0, history.length - 1);
      if (history.length >= 2) {
        const lastEntry = history[history.length - 1];
        if (lastEntry.engineState.pos === ev.fromPos) {
          // Blocked/failed right at lastEntry.pos -> roll back 1 step to history[length - 2]
          targetIdx = history.length - 2;
        }
        // If ev.fromPos > lastEntry.pos (e.g. MISSED_PART moved onto exit during the same step? Actually MISSED_PART yields after 'step' pushed pos=exitPos, so lastEntry.pos === ev.fromPos, targetIdx = length - 2 = pos 2!)
      }
      const prevEntry =
        history[targetIdx] || {
          engineState: createInitialState(chapter, 0),
          blockIndex: 0,
          prefixSig: ''
        };
      state.stepHistory = history.slice(0, targetIdx + 1);
      state.checkpoint = {
        chapterId: chapter.id,
        lessonIndex: state.lessonIndex,
        engineState: prevEntry.engineState,
        blockIndex: prevEntry.blockIndex
      };
      world3d.stepBackTo(prevEntry.engineState, chapter);
      world3d.playBonk();
      audio.playBonk();
      editor.highlightBlock(ev.blockId, 'error', '!');
      const backMsg = `${ev.message} (Başa alınmadı, Adım ${prevEntry.engineState.pos} noktasına geri dönüldü.)`;
      setFeedback(backMsg, true);
      assistant.say(backMsg, 'error', false);
    }
    stopRun(true);
    sheet.openForEdit();
    return;
  }

  if (ev.type === 'done') {
    editor.highlightBlock(ev.blockId, 'ok', '✓');
    setFeedback(ev.message || 'Çıkışa ulaşıldı!');
    state.timer = setTimeout(() => handleScenarioZeroSuccess(editor.getProgram(), chapter), 240);
    return;
  }

  if (ev.type === 'sensor') {
    const dur = stepDurationMs(ev);
    if (!ev.skipped) state.stats.ifs += 1;
    const badge = ev.skipped ? '—' : ev.result ? '✓' : '✕';
    editor.highlightBlock(ev.blockId, 'sensor', badge);
    setFeedback(ev.message);

    if (!ev.skipped && ev.action !== 'else') {
      world3d.applyStepEvent({
        action: 'scan',
        fromStep: ev.fromPos,
        toStep: ev.toPos,
        targetStep: ev.fromPos + 1,
        durationMs: dur
      });
      audio.playScan();
    } else {
      audio.playTick();
    }

    if (state.auto) {
      state.timer = setTimeout(executeNextStep, dur + 40);
    }
    return;
  }

  if (ev.type === 'step') {
    const dur = stepDurationMs(ev);
    state.stats.blocks += 1;
    const progNow = editor.getProgram();
    const nextBlkIdx = Number.isInteger(ev.topBlockIndex) ? ev.topBlockIndex + 1 : state.stepHistory.length;
    state.stepHistory.push({
      engineState: ev.state,
      blockIndex: nextBlkIdx,
      prefixSig: serializePrefix(progNow, nextBlkIdx)
    });
    editor.highlightBlock(ev.blockId, 'running', '•');
    setFeedback(ev.message);

    const isPart = ev.tileEvent === 'part_collected';
    const visualAction = isPart ? 'collect' : ev.action;

    world3d.applyStepEvent({
      action: visualAction,
      fromStep: ev.fromPos,
      toStep: ev.toPos,
      targetStep: Number.isInteger(ev.targetPos) ? ev.targetPos : ev.fromPos + 1,
      durationMs: dur,
      limbStage: isPart && Number.isInteger(chapter.limbStageAfter) ? chapter.limbStageAfter : undefined
    });

    if (isPart) {
      audio.playModule(false, dur / 1000);
    } else if (ev.tileEvent === 'gate_opened') {
      audio.playCollect();
    } else if (ev.action === 'bekle') {
      audio.playTick();
    } else {
      audio.playStep(world3d.robox?.stage ?? 0, dur / 1000, false);
    }

    bridge.emit('run:step', { action: ev.action, tileEvent: ev.tileEvent, state: ev.state });

    if (state.auto) {
      state.timer = setTimeout(executeNextStep, dur + 60);
    }
  }
}

function handleScenarioZeroSuccess(program, chapter) {
  stopRun();

  // Verify all remaining hidden misty scenarios when chapter has multiple scenarios
  if (Array.isArray(chapter.scenarios) && chapter.scenarios.length > 1) {
    const evalRes =
      state.lessonIndex !== null
        ? evaluateTrainingLesson(state.lessonIndex, program)
        : evaluateProgram(program, chapter);

    if (!evalRes.passed) {
      state.stats.errors += 1;
      world3d.resetToScenario(chapter, evalRes.failedScenarioIndex);
      world3d.playBonk();
      audio.playBonk();
      editor.highlightBlock(evalRes.failedBlockId, 'error', '!');
      const msg = `Sisli senaryo testi başarısız (${evalRes.failedScenarioIndex + 1}/${evalRes.totalCount}): ${evalRes.failedReason}`;
      setFeedback(msg, true);
      assistant.say(msg, 'error', false);
      sheet.openForEdit();
      return;
    }
  }

  audio.playVictory();

  if (state.lessonIndex !== null) {
    const idx = state.lessonIndex;
    const lesson = TRAINING_LESSONS[idx];
    const isLast = idx === TRAINING_LESSONS.length - 1;
    setFeedback(lesson.praise);
    modals.showMessage(lesson.title, lesson.praise, [
      [
        isLast ? 'Göreve Dön' : 'Sonraki Alıştırma',
        () => (isLast ? exitLesson() : startLesson(idx + 1)),
        'success'
      ]
    ]);
    return;
  }

  if (Number.isInteger(chapter.limbStageAfter)) {
    world3d.setLimbStage(chapter.limbStageAfter);
  }

  state.highest = Math.max(state.highest, Math.min(CHAPTERS.length - 1, state.chapterIndex + 1));
  const chapterDurationSec = Math.max(1, Math.round((Date.now() - state.chapterStartMs) / 1000));
  persist();

  assistant.say(chapter.memory || chapter.successMessage, 'happy', false);
  setFeedback(chapter.successMessage);

  modals.showVictory(
    state.chapterIndex,
    {
      ...state.stats,
      blocksUsed: editor.getBlockCount(),
      chapterDurationSec
    },
    () => loadChapter(Math.min(CHAPTERS.length - 1, state.chapterIndex + 1), [], { seamless: true }),
    () => {
      state.stats = defaultStats();
      loadChapter(0, []);
    }
  );
}

function stopRun(keepHighlight = false) {
  clearTimeout(state.timer);
  state.running = false;
  state.auto = false;
  state.iterator = null;
  editor.setLocked(false);
  if (!keepHighlight) editor.clearHighlight();
  $('btn-stop').disabled = true;
  $('btn-run').disabled = false;
}

// Wire Boot Menu Controls
$('btn-boot-continue').onclick = () => {
  const saved = getValidSavedState();
  if (!saved) {
    enterGameWithTransition(() => loadChapter(0));
    return;
  }
  enterGameWithTransition(() => {
    state.highest = Number.isInteger(saved.highest) ? saved.highest : saved.levelIndex;
    state.stats = Object.assign(defaultStats(), saved.stats || {});
    loadChapter(saved.levelIndex, saved.program || []);
  });
};

$('btn-boot-new').onclick = () => {
  enterGameWithTransition(() => {
    state.stats = defaultStats();
    loadChapter(0, []);
  });
};

$('btn-boot-chapters').onclick = () => modals.showChapters(state.highest);
$('btn-boot-settings').onclick = () => modals.showSettings(state.highest, { includeChapters: false });

// Wire Gameplay Controls
$('btn-home').onclick = () => returnToMenu();
$('btn-run').onclick = () => startRun(true);
$('btn-step').onclick = () => startRun(false);
$('btn-stop').onclick = () => {
  audio.playPop();
  stopRun();
  state.stepHistory = [];
  state.checkpoint = null;
  world3d.resetToScenario(currentChapter(), 0);
  setFeedback('Durduruldu ve başa alındı.');
};
$('btn-speed').onclick = () => {
  state.speed = state.speed === 1 ? 2 : 1;
  $('btn-speed').textContent = `${state.speed}×`;
  audio.playTick();
};
$('btn-undo').onclick = () => editor.undo();
$('btn-redo').onclick = () => editor.redo();
$('btn-clear').onclick = () => {
  editor.clear();
  state.stepHistory = [];
  state.checkpoint = null;
  world3d.resetToScenario(currentChapter(), 0);
};
$('btn-cam-reset').onclick = () => {
  audio.playTick();
  world3d.resetCamera();
};
$('btn-mute').onclick = () => {
  const on = audio.toggleMute();
  $('btn-mute').innerHTML = on ? ICONS.soundOn : ICONS.soundOff;
};
$('btn-settings').onclick = () => {
  audio.playTick();
  modals.showSettings(state.highest, { includeChapters: true });
};

function updateStudentUI() {
  const badge = $('student-badge');
  const badgeText = $('student-badge-text');
  if (!badge || !badgeText) return;
  if (state.student) {
    badgeText.textContent = `${state.student.fullName} • #${state.student.studentNumber} • ${state.student.department}`;
    badge.hidden = false;
  } else {
    badge.hidden = true;
  }
}

function openStudentOnboarding(prefill = false) {
  const overlay = $('student-onboarding');
  const errEl = $('student-form-error');
  if (!overlay) return;
  if (errEl) {
    errEl.hidden = true;
    errEl.textContent = '';
  }
  if (prefill && state.student) {
    $('student-name').value = state.student.fullName || '';
    $('student-number').value = state.student.studentNumber || '';
    $('student-dept').value = state.student.department || '';
  }
  overlay.hidden = false;
  requestAnimationFrame(() => $('student-name')?.focus());
}

function initStudentOnboarding() {
  const form = $('student-form');
  const overlay = $('student-onboarding');
  const errEl = $('student-form-error');
  const editBtn = $('btn-student-edit');

  state.student = storage.loadStudent();
  updateStudentUI();

  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const fullName = ($('student-name')?.value || '').trim();
      const studentNumber = ($('student-number')?.value || '').trim();
      const department = ($('student-dept')?.value || '').trim();

      if (!fullName || !studentNumber || !STUDENT_DEPARTMENTS.includes(department)) {
        if (errEl) {
          errEl.textContent = 'Lütfen ad soyad, öğrenci numarası girin ve bölüm seçin.';
          errEl.hidden = false;
        }
        audio.playPop();
        return;
      }

      const profile = { fullName, studentNumber, department };
      storage.saveStudent(profile);
      state.student = storage.loadStudent() || profile;
      updateStudentUI();
      if (errEl) errEl.hidden = true;
      if (overlay) overlay.hidden = true;
      audio.unlock();
      audio.playSnap();
    });
  }

  if (editBtn) {
    editBtn.addEventListener('click', () => {
      audio.playTick();
      openStudentOnboarding(true);
    });
  }

  if (!state.student) {
    openStudentOnboarding(false);
  }
}

world3d.setActive(false);
setScreen('boot');
refreshBootMenu();
initStudentOnboarding();
