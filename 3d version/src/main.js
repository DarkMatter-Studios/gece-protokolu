import './styles/main.css';
import { act, execute, fresh, levels, validate } from './core/engine.js';
import { lessons, lessonWorld } from './core/training.js';
import { defaultStats, storage } from './core/storage.js';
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
  world: fresh(0),
  highest: 0,
  stats: defaultStats(),
  lessonIndex: null,
  held: null,
  running: false,
  auto: false,
  iterator: null,
  timer: null,
  speed: 1
};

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

// Global delegated tactile click SFX for all tactile buttons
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
      assistant.say(lessons[state.lessonIndex].text, 'curious', true);
    } else {
      assistant.say(levels[state.world.i].hint, 'curious', true);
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
    paletteEl: $('lego-palette'),
    treeEl: $('lego-tree'),
    countEl: $('block-count'),
    undoBtn: $('btn-undo'),
    redoBtn: $('btn-redo')
  },
  {
    audio,
    getContext: () => ({
      levelIndex: state.world.i,
      lessonIndex: state.lessonIndex,
      runs: state.stats.runs
    }),
    onChange: () => persist()
  }
);

function setScreen(next) {
  state.screen = next;
  document.body.dataset.screen = next;
}

function getValidSavedState() {
  const saved = storage.loadState();
  if (saved && Number.isInteger(saved.levelIndex) && saved.levelIndex >= 0 && saved.levelIndex < levels.length) {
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
    state.highest = Number.isInteger(saved.highest) ? Math.max(saved.highest, saved.levelIndex) : saved.levelIndex;
    continueBtn.hidden = false;
    continueLabel.textContent = `Devam et (Bölüm ${saved.levelIndex + 1})`;
    linkState.textContent = `Kayıt hazır • Bölüm ${saved.levelIndex + 1}/5`;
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
  el.textContent = msg;
  el.classList.toggle('is-error', isError);
}

function updateHeader() {
  if (state.lessonIndex !== null) {
    $('chapter-pill').textContent = `Ders ${state.lessonIndex + 1}/5`;
    assistant.setContext({
      title: 'BLOK DERSİ',
      objective: lessons[state.lessonIndex].title,
      lessonActive: true
    });
  } else {
    const lv = levels[state.world.i];
    $('chapter-pill').textContent = `Bölüm ${state.world.i + 1}/5`;
    assistant.setContext({
      title: `ROBOX • ${lv.name}`,
      objective: `Hedef: ${lv.part} (${lv.site})`,
      lessonActive: false
    });
  }
}

function persist() {
  if (state.lessonIndex !== null) return;
  storage.saveState({
    levelIndex: state.world.i,
    highest: state.highest,
    program: editor.program,
    stats: state.stats
  });
}

function loadChapter(idx, savedProgram = []) {
  stopRun();
  state.lessonIndex = null;
  state.world = fresh(idx);
  state.highest = Math.max(state.highest, idx);
  editor.setProgram(savedProgram, true);
  world3d.loadLevel(idx, state.world);
  updateHeader();
  assistant.say(levels[idx].intro, 'idle', false);
  setFeedback('Blokları yerleştirip Çalıştır düğmesine bas.');
  persist();
}

function startLesson(idx) {
  stopRun();
  if (state.lessonIndex === null) {
    state.held = {
      levelIndex: state.world.i,
      program: JSON.parse(JSON.stringify(editor.program))
    };
  }
  state.lessonIndex = idx;
  state.world = lessonWorld(idx);
  editor.setProgram([], true);
  world3d.loadLevel(0, state.world);
  updateHeader();
  assistant.say(lessons[idx].text, 'curious', true);
  setFeedback('Blok dersi: blokları yerleştir ve çalıştır.');
}

function exitLesson() {
  stopRun();
  const h = state.held;
  state.held = null;
  state.lessonIndex = null;
  loadChapter(h ? h.levelIndex : 0, h ? h.program : []);
  assistant.setOpen(false, true);
}

function stepDurationMs() {
  const base = Math.max(320, 600 - state.world.i * 55);
  return Math.round(base / state.speed);
}

function startRun(autoMode) {
  audio.unlock();
  overlays.closeAll();
  if (!state.running) {
    try {
      validate(editor.program);
    } catch (err) {
      audio.playBonk();
      setFeedback(err.message, true);
      assistant.say(err.message, 'error', false);
      sheet.openForEdit();
      return;
    }
    if (!editor.program.length) {
      audio.playBonk();
      setFeedback('Önce çalışma alanına en az bir blok ekle.', true);
      return;
    }
    state.world = state.lessonIndex !== null ? lessonWorld(state.lessonIndex) : fresh(state.world.i);
    world3d.syncInstant(state.world);
    state.iterator = execute(editor.program, state.world);
    state.running = true;
    state.stats.runs++;
    editor.setLocked(true);
    $('btn-stop').disabled = false;
    $('btn-run').disabled = true;
    if (autoMode) sheet.collapseForRun();
    bridge.emit('run:start', { auto: autoMode });
  }
  state.auto = autoMode;
  executeNextStep();
}

function executeNextStep() {
  if (!state.running || !state.iterator) return;
  clearTimeout(state.timer);

  const next = state.iterator.next();
  if (next.done) {
    finishRun();
    return;
  }

  const ev = next.value;
  if (ev.label) {
    if (ev.n.k === 'for') state.stats.loops++;
    else state.stats.ifs++;
    editor.setExecutionState(ev.n.id, ev.label, false);
    audio.playTick();
    if (state.auto) {
      state.timer = setTimeout(executeNextStep, Math.round(260 / state.speed));
    }
    return;
  }

  if (ev.action) {
    const prev = { ...state.world };
    const dur = stepDurationMs();
    editor.setExecutionState(ev.n.id, '•', false);
    try {
      act(state.world, ev.action, ev.n.arg);
      state.stats.blocks++;
      world3d.syncStep(prev, state.world, ev.action, dur);

      if (ev.action === 'left' || ev.action === 'right') audio.playTurn();
      else if (ev.action === 'scan') audio.playScan();
      else if (ev.action === 'collect' || ev.action === 'repair' || ev.action === 'power') audio.playCollect();
      else audio.playStep(world3d.robox.legCount());

      bridge.emit('run:step', { action: ev.action, world: state.world });
    } catch (err) {
      state.stats.errors++;
      world3d.playBonk();
      audio.playBonk();
      editor.setExecutionState(ev.n.id, '!', true);
      setFeedback(err.message, true);
      assistant.say(err.message, 'error', false);
      stopRun(true);
      sheet.openForEdit();
      return;
    }

    if (state.world.done) {
      state.timer = setTimeout(() => finishRun(), dur + 180);
      return;
    }
    if (state.auto) {
      state.timer = setTimeout(executeNextStep, dur + 60);
    }
  }
}

function finishRun() {
  stopRun();
  if (state.lessonIndex !== null) {
    const idx = state.lessonIndex;
    const ok = lessons[idx].ok(state.world, editor.program);
    if (ok) {
      audio.playVictory();
      modals.showMessage(lessons[idx].title, lessons[idx].praise, [
        [idx === lessons.length - 1 ? 'Göreve Dön' : 'Sonraki Ders', () => (idx === lessons.length - 1 ? exitLesson() : startLesson(idx + 1))]
      ]);
    } else {
      audio.playBonk();
      setFeedback('Hedefe henüz ulaşmadı. Blokları kontrol edip tekrar dene.', true);
      sheet.openForEdit();
    }
    return;
  }

  if (state.world.done) {
    audio.playVictory();
    state.highest = Math.max(state.highest, Math.min(levels.length - 1, state.world.i + 1));
    persist();
    assistant.say(levels[state.world.i].memory, 'happy', false);
    modals.showVictory(
      state.world.i,
      state.stats,
      () => loadChapter(Math.min(levels.length - 1, state.world.i + 1)),
      () => {
        state.stats = defaultStats();
        loadChapter(0);
      }
    );
  } else {
    setFeedback('Program bitti ama hedefe henüz ulaşılmadı.');
    sheet.openForEdit();
  }
}

function stopRun(keepHighlight = false) {
  clearTimeout(state.timer);
  state.running = false;
  state.auto = false;
  state.iterator = null;
  editor.setLocked(false);
  if (!keepHighlight) editor.clearExecutionState();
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

$('btn-boot-chapters').onclick = () => {
  modals.showChapters(state.highest);
};

$('btn-boot-settings').onclick = () => {
  modals.showSettings(state.highest, { includeChapters: false });
};

// Wire Gameplay Controls
$('btn-home').onclick = () => returnToMenu();
$('btn-run').onclick = () => startRun(true);
$('btn-step').onclick = () => startRun(false);
$('btn-stop').onclick = () => {
  audio.playPop();
  stopRun();
  state.world = state.lessonIndex !== null ? lessonWorld(state.lessonIndex) : fresh(state.world.i);
  world3d.syncInstant(state.world);
  setFeedback('Durduruldu ve başa alındı.');
};
$('btn-speed').onclick = () => {
  state.speed = state.speed === 1 ? 2 : 1;
  $('btn-speed').textContent = `${state.speed}×`;
  audio.playTick();
};
$('btn-undo').onclick = () => editor.undo(false);
$('btn-redo').onclick = () => editor.undo(true);
$('btn-clear').onclick = () => editor.clear();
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

// Initialize on V2 Terminal Boot Screen (3D WebGL loop stays paused!)
world3d.setActive(false);
setScreen('boot');
refreshBootMenu();
