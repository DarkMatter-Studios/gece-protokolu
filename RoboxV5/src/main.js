import './styles/main.css';
import {startSiege} from './field/siege.js';
import {checkpoints,checkpoint} from './field/checkpoints.js';
import {FieldGame,readField,clearField} from './field/field.js';
import {gridGuide} from './ui/gridGuide.js';
import { act, execute, fresh, levels, sense, validate, restoreWorld } from './core/engine.js';
import { reaktor, sarj, uygula } from './core/reactor.js';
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
import { SceneTransition } from './ui/transition.js';

import { ICONS } from './ui/icons.js';

const $ = (id) => document.getElementById(id);

if (location.protocol !== 'file:' && !document.documentElement.hasAttribute('data-portable')) {
  const manifest = document.createElement('link');
  manifest.rel = 'manifest';
  manifest.href = './manifest.webmanifest';
  document.head.append(manifest);
}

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
  history: new Map(),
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
const transition = new SceneTransition($('transition-veil'));
const world3d = new World3D($('stage-3d'));

const field = new FieldGame(world3d,returnToMenu);
function enterField(saved) {
  stopRun();
  hideLog(true);
  overlays.closeAll();
  setScreen('game');
  world3d.setActive(true);
  field.enter(saved);
}
const partNames = ['Sol kol', 'Sol bacak', 'Sağ bacak', 'Kafa', 'Sağ kol'];
const buttons = [];
function resetBench() {
  buttons.forEach(b=>b.setAttribute('aria-pressed','true'));
  $('service-status').textContent='Sökmek için seç';
  world3d.showHangar();
}
world3d.robox.ready.then(()=>{
  for (const i of [4,2,3,1,0]) {
    const button = document.createElement('button');
    button.textContent=partNames[i];
    button.onclick=()=>{
      const detached=world3d.robox.toggle(i);
      audio.playModule(detached,.74);
      button.setAttribute('aria-pressed',String(!detached));
      $('service-status').textContent=partNames[i]+(detached?' · sökülüyor':' · takılıyor');
      clearTimeout(button.timer);
      button.timer=setTimeout(()=>{
        if ($('service-status').textContent.startsWith(partNames[i]))
          $('service-status').textContent=partNames[i]+(detached?' · takmak için seç':' · kilitlendi');
      },750);
    };
    buttons.push(button);
    $('parts').append(button);
  }
  resetBench();
  $('btn-boot-new').disabled=false;
  $('btn-login').disabled=false;
  $('test-launch').disabled=false;
  $('legacy-choice').hidden=!storage.hasLegacy;
  refreshBootMenu();
  requestAnimationFrame(() => requestAnimationFrame(() => $('stage-3d').classList.add('is-ready')));
}).catch(err=>{
  console.error(err);
  $('student-error').textContent='Robox modeli yüklenemedi.';
});
$('skip-intro').onclick=()=>world3d.finishOpening();
let logCloseTimer = null;
function hideLog(immediate = false) {
  const el = $('log');
  clearTimeout(logCloseTimer);
  logCloseTimer = null;
  if (el.hidden) return;
  const reduced = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  if (immediate || reduced) {
    el.classList.remove('is-closing');
    el.hidden = true;
    return;
  }
  el.classList.add('is-closing');
  logCloseTimer = setTimeout(() => {
    logCloseTimer = null;
    el.classList.remove('is-closing');
    el.hidden = true;
  }, 210);
}
$('log-close').onclick=()=>hideLog();
function logEntry(lv) {
  const el = $('log');
  clearTimeout(logCloseTimer);
  logCloseTimer = null;
  el.classList.remove('is-closing');
  $('log-title').textContent=lv.name+'  /  '+lv.site+'  ·  '+lv.part;
  $('log-text').textContent=lv.intro;
  el.hidden=false;
}

const modals = new ModalManager($('v3-modal'), {
  audio,
  overlays,
  onSelectLevel: (idx) => {
    if (state.screen === 'boot') {
      enterGameWithTransition(() => loadChapter(idx));
    } else {
      transition.run(() => {
        loadChapter(idx);
        world3d.handleResize();
      });
    }
  },
  onResetSave: () => {
    stopRun();
    storage.clearState();
    clearField();
    state.highest = 0;
    state.stats = defaultStats();
    state.lessonIndex = null;
    state.held = null;
    refreshBootMenu();
    if (state.screen === 'game') {
      transition.run(() => {
        loadChapter(0);
        world3d.handleResize();
      });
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
      assistant.say(guide.nextHint()||levels[state.world.i].hint, 'curious', true);
    }
  },
  onToggleLesson: () => {
    if (state.lessonIndex !== null) transition.run(() => { exitLesson(); world3d.handleResize(); });
    else transition.run(() => { startLesson(0); world3d.handleResize(); });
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
    onChange: () => {
      if (state.running && !state.auto) stopRun();
      guide.update();
      hideLog();
      persist();
    }
  }
);

const guide=gridGuide(state,editor,world3d);
function setScreen(next) {
  state.screen = next;
  document.body.dataset.screen = next;
}

function getValidSavedState() {
  const saved = storage.loadState();
  // The previous epilogue has been retired. Keep access to all four restored chapters.
  if(saved?.levelIndex===4 && levels.length===4)
    return {...saved,levelIndex:3,highest:3,program:[]};
  if (saved && Number.isInteger(saved.levelIndex) && saved.levelIndex >= 0 && saved.levelIndex < levels.length) {
    return saved;
  }
  return null;
}

function refreshBootMenu() {
  const saved = getValidSavedState();
  $('replay').hidden=!saved;
  const continueBtn = $('btn-boot-continue');
  const continueLabel = $('btn-boot-continue-label');
  const linkState = $('term-link-state');
  if (saved) {
    state.highest = Number.isInteger(saved.highest) ? Math.max(saved.highest, saved.levelIndex) : saved.levelIndex;
    continueBtn.hidden = false;
    if(readField() && saved.levelIndex===3 && saved.world?.done){
      continueLabel.textContent='Devam et · Arka tesis';
      linkState.textContent='R–04   /   5 MODÜL BAĞLI';
      return;
    }
    continueLabel.textContent = `Devam et (Bölüm ${saved.levelIndex + 1})`;
    linkState.textContent = `Kayıt hazır • Bölüm ${saved.levelIndex + 1}/${levels.length}`;
  } else {
    continueBtn.hidden = true;
    linkState.textContent = '03.17  /  GÜÇ YOK';
  }
}

function enterGameWithTransition(prepareGameFn, withIntro=false) {
  if ($('btn-boot-new').disabled) return;
  audio.unlock();
  if (!withIntro) audio.playBootWhir();
  overlays.closeAll();
  transition.run(() => {
    setScreen('game');
    prepareGameFn();
    if(field.live)return;
    world3d.setActive(true);
    sheet.openForEdit();
    if (withIntro) {
      document.body.dataset.sequence='opening';
      $('opening').hidden=false;
      world3d.awaken(()=>{
        delete document.body.dataset.sequence;
        $('opening').hidden=true;
        world3d.handleResize();
        transition.reveal(440);
      });
    }
    world3d.handleResize();
  });
}

$('replay').onclick=()=>{
  audio.unlock();
  overlays.closeAll();
  transition.run(() => {
    setScreen('game');
    hideLog(true);
    document.body.dataset.sequence='opening';
    $('opening').hidden=false;
    world3d.loadLevel(0,fresh(0));
    world3d.awaken(()=>{
      delete document.body.dataset.sequence;
      $('opening').hidden=true;
      setScreen('boot');
      resetBench();
      transition.reveal(440);
    });
  });
};

function returnToMenu() {
  stopRun();
  overlays.closeAll();
  audio.playWhoosh(false);
  transition.run(() => {
    hideLog(true);
    setScreen('boot');
    refreshBootMenu();
    resetBench();
  });
}

function setFeedback(msg, isError = false) {
  const el = $('sheet-feedback');
  el.textContent = msg;
  el.classList.toggle('is-error', isError);
}

function updateHeader() {
  guide.update(true);
  if (state.lessonIndex !== null) {
    $('chapter-pill').textContent = `Ders ${state.lessonIndex + 1}/5`;
    assistant.setContext({
      title: 'BLOK DERSİ',
      objective: lessons[state.lessonIndex].title,
      lessonActive: true
    });
  } else {
    const lv = levels[state.world.i];
    $('chapter-pill').textContent = `Bölüm ${state.world.i + 1}/${levels.length}`;
    assistant.setContext({
      title: `ROBOX • ${lv.name}`,
      objective: guide.spec()?.rule||`Hedef: ${lv.part} (${lv.site})`,
      lessonActive: false
    });
  }
}

function persist() {
  if (state.lessonIndex !== null) return;
  storage.saveState({
    world: state.world,
    history: [...state.history],
    levelIndex: state.world.i,
    highest: state.highest,
    program: editor.program,
    stats: state.stats
  });
}

function loadChapter(idx, savedProgram = [], saved = null) {
  stopRun();
  state.lessonIndex = null;
  state.world = restoreWorld(idx,saved?.world);
  state.history = new Map(saved?.world?.i===idx && Array.isArray(saved?.history)
    ? saved.history.filter(pair=>Array.isArray(pair) && typeof pair[0]==='string') : []);
  state.highest = Math.max(state.highest, idx);
  editor.setProgram(savedProgram, true);
  world3d.loadLevel(idx, state.world);
  updateHeader();
  logEntry(levels[idx]);
  assistant.say(levels[idx].intro, 'idle', false);
  setFeedback(state.world.t ? 'Kaldığın yerden devam ediyorsun. Yeni bir komut ekle.' : 'Blokları yerleştirip Çalıştır düğmesine bas.');
  if(guide.spec()&&!state.world.done)setFeedback(guide.spec().rule);
  if (state.world.done) finishRun();
  persist();
}

function startLesson(idx) {
  hideLog(true);
  stopRun();
  if (state.lessonIndex === null) {
    state.held = {
      levelIndex: state.world.i,
      world: state.world, history: [...state.history],
      program: JSON.parse(JSON.stringify(editor.program))
    };
  }
  state.lessonIndex = idx;
  state.history.clear();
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
  loadChapter(h ? h.levelIndex : 0, h ? h.program : [], h);
  assistant.setOpen(false, true);
}

let lastCharge=performance.now();
setInterval(()=>{
  const now=performance.now(), seconds=(now-lastCharge)/1000;
  lastCharge=now;
  const hud=$('reactor');
  hud.hidden=state.lessonIndex!==null;
  if(hud.hidden || field.live || state.screen!=='game' || document.body.dataset.sequence || document.hidden) return;
  const w=state.world, r=reaktor(w);
  sarj(w,seconds);
  const amount=(Math.floor(w.charge*100)/100).toFixed(2).replace('.',',');
  $('charge').textContent='⚡ '+amount+' / '+r.kapasite+' EB';
  $('slots').textContent='Modül '+r.takili+'/'+r.sinir;
  hud.style.setProperty('--level',100*w.charge/r.kapasite+'%');
  hud.classList.toggle('low',w.charge<.3);
  if(state.pending) setFeedback('Şarj bekleniyor · '+Math.ceil(Math.max(0,state.until-now)/1000)+' sn');
},100);
window.addEventListener('pagehide',()=>{
  if(state.screen!=='game' || document.body.dataset.sequence || state.lessonIndex!==null) return;
  const saved=storage.loadState();
  if(saved?.world?.i===state.world.i && saved.world.t===state.world.t) {
    saved.world.charge=state.world.charge;
    storage.saveState(saved);
  }
});

function stepDurationMs() {
  const base = Math.max(320, 600 - state.world.i * 55);
  return Math.round(base / state.speed);
}

function startRun(autoMode) {
  if(state.world.done) { if(!state.running) finishRun(); return; }
  if(state.running && (state.auto || state.pending || performance.now()<state.busyUntil)) return;
  hideLog();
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
    // A repaired program can unlock the module in place after a failed test.
    const ready=guide.spec()&&sense(state.world,'part')&&guide.check();
    state.iterator=ready?.ok?[ready.sample][Symbol.iterator]():execute(editor.program,state.world,state.history);
    guide.lock(true);
    state.running = true;
    state.steps = 0;
    state.stats.runs++;
    editor.setLocked(autoMode);
    $('btn-stop').disabled = false;
    $('btn-run').disabled = autoMode;
    if (autoMode) sheet.collapseForRun();
    bridge.emit('run:start', { auto: autoMode });
  }
  if (autoMode && !editor.locked) editor.setLocked(true);
  $('btn-run').disabled = autoMode;
  $('btn-step').disabled = autoMode;
  state.auto = autoMode;
  executeNextStep();
}

function executeNextStep() {
  if (!state.running || !state.iterator) return;
  clearTimeout(state.timer);

  const retry=state.pending;
  const next = retry ? {value:retry} : state.iterator.next();
  if (next.done) {
    finishRun();
    return;
  }

  if (!retry && ++state.steps > 700) {
    stopRun();
    setFeedback('700 adım sınırına ulaşıldı. Döngüleri kısalt.', true);
    sheet.openForEdit();
    return;
  }
  const ev = next.value;
  if (ev.label) {
    state.history.set(ev.key,ev.value);
    persist();
    if (ev.n.k === 'for') state.stats.loops++;
    else state.stats.ifs++;
    editor.setExecutionState(ev.n.id, ev.label, false);
    audio.playTick();
    if (state.auto) {
      const delay=guide.spec()?(ev.label==='Atlandı'?20:125):260;
      state.timer = setTimeout(executeNextStep, Math.round(delay / state.speed));
    }
    return;
  }

  if (ev.action) {
    const prev = { ...state.world };
    let dur = stepDurationMs();
    editor.setExecutionState(ev.n.id, '•', false);
    try {
      if(state.lessonIndex===null) {
        if(guide.spec()&&sense(state.world,'part')&&['collect','interact'].includes(ev.action)){
          const result=guide.check();
          if(!result.ok){
            stopRun();sheet.openForEdit();audio.playBonk();
            setFeedback('Parçanın üzerindesin. Kodu düzelt ve tekrar çalıştır. Konumun korunacak.',true);
            guide.check(true);return;
          }
        }
        const delay=uygula(state.world,ev.action,ev.n.arg);
        if(delay>0) {
          state.pending=ev;
          state.until=performance.now()+delay*1000;
          $('btn-step').disabled=$('btn-run').disabled=true;
          editor.setExecutionState(ev.n.id,'⚡',false);
          state.timer=setTimeout(executeNextStep,Math.ceil(delay*1000)+100);
          return;
        }
        state.pending=null;
        if(retry) setFeedback('Enerji hazır. Devam ediyorum.');
      } else act(state.world, ev.action, ev.n.arg);
      const moving=prev.x!==state.world.x || prev.y!==state.world.y;
      if(moving) dur=Math.round(([1840,1450,1290,1150][prev.i]+(prev.d!==state.world.d?310:0))/state.speed);
      state.history.set(ev.key,ev.value);
      state.stats.blocks++;
      persist();
      if(state.world.done) {
        overlays.closeAll();
        dur=2750;
        $('btn-step').disabled=true;
        $('btn-run').disabled=true;
        $('btn-stop').disabled=true;
      }
      const effect=state.world.done?'collect':ev.action;
      world3d.syncStep(prev, state.world, effect, dur);

      if (effect === 'collect') audio.playModule(false,dur/1000);
      else if (ev.action === 'left' || ev.action === 'right') audio.playTurn();
      else if (ev.action === 'scan') {
        audio.playScan();
        assistant.say(levels[state.world.i].hint, 'curious',true);
      }
      else if (effect === 'repair' || ev.action === 'power' || ev.action === 'interact') audio.playCollect();
      else if(moving) audio.playStep(prev.i,dur/1000,prev.d!==state.world.d);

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
    } else {
      state.busyUntil=performance.now()+dur;
      $('btn-run').disabled=$('btn-step').disabled=true;
      state.timer=setTimeout(()=>{ $('btn-run').disabled=$('btn-step').disabled=false; },dur+10);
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
        [idx === lessons.length - 1 ? 'Göreve Dön' : 'Sonraki Ders', () => transition.run(() => {
          if (idx === lessons.length - 1) exitLesson();
          else startLesson(idx + 1);
          world3d.handleResize();
        })]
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
      () => transition.run(() => {
        loadChapter(Math.min(levels.length - 1, state.world.i + 1));
        world3d.handleResize();
      }),
      () => transition.run(()=>enterField(readField()))
    );
  } else {
    setFeedback(state.steps ? 'Konum korundu. Yeni veya değiştirdiğin komutlarla devam et.' : 'Tüm komutlar işlendi. Komut ekle veya Başa dön.');
    sheet.openForEdit();
  }
}

function stopRun(keepHighlight = false) {
  clearTimeout(state.timer);
  state.running = false;
  state.auto = false;
  state.iterator = null;
  state.pending=null;
  state.busyUntil=0;
  editor.setLocked(false);
  guide.lock(false);
  if (!keepHighlight) editor.clearExecutionState();
  $('btn-stop').disabled = true;
  $('btn-run').disabled = false;
  $('btn-step').disabled = false;
}

// Keep student information in the current document only.
$('login-arrow').innerHTML=ICONS.arrowRight;
$('student-login').reset();
$('student-login').onsubmit=async e=>{
  e.preventDefault();
  if ($('btn-login').disabled) return;
  const name=$('student-name').value.trim().replace(/\s+/gu,' ');
  const number=$('student-number').value.trim();
  function invalid(id,message){
    $('student-error').textContent=message;
    $(id).focus();
  }
  if (!/\p{L}/u.test(name)) return invalid('student-name','Öğrenci adını yaz.');
  if (!/^\d+$/.test(number)) return invalid('student-number','Öğrenci numaranı yalnızca rakamlarla yaz.');
  $('btn-login').disabled=true;
  $('student-error').textContent='';
  audio.unlock();
  try {
    await storage.selectStudent(number,!$('legacy-choice').hidden && $('use-legacy').checked);
    $('student-display').textContent=name;
    $('student-login').reset();
    $('student-login').hidden=true;
    $('student-menu').hidden=false;
    $('test-launch').hidden=true;
    refreshBootMenu();
    if(getValidSavedState()) $('btn-boot-continue').click();
    else $('btn-boot-new').click();
  } catch(err) {
    console.error(err);
    $('student-error').textContent='Giriş yapılamadı. Tekrar dene.';
    $('student-login').hidden=false;
    $('student-menu').hidden=true;
    $('btn-login').disabled=false;
  }
};
$('switch-student').onclick=()=>location.reload();

// Wire Boot Menu Controls
$('btn-boot-continue').onclick = () => {
  const saved = getValidSavedState();
  if (!saved) {
    enterGameWithTransition(() => loadChapter(0));
    return;
  }
  enterGameWithTransition(() => {
    state.highest = Number.isInteger(saved.highest) ? saved.highest : saved.levelIndex;
    state.stats = defaultStats();
    for(const key of Object.keys(state.stats)) {
      const value=saved.stats?.[key];
      if(Number.isSafeInteger(value) && value>=0) state.stats[key]=value;
    }
    const expedition=readField();
    if(expedition && saved.levelIndex===3 && saved.world?.done) {
      state.world=restoreWorld(3,saved.world);
      enterField(expedition);
    } else loadChapter(saved.levelIndex, saved.program || [],saved);
  });
};

$('btn-boot-new').onclick = () => {
  const start = () => enterGameWithTransition(() => {
    state.stats = defaultStats();
    state.highest = 0;
    clearField();
    loadChapter(0, []);
  }, true);
  if (getValidSavedState()) {
    modals.showMessage('Yeni oyun', 'Mevcut program ve bölüm ilerlemesi sıfırlanacak.', [
      ['Vazgeç', null, 'neutral'], ['Baştan başla', start, 'warning']
    ]);
  } else start();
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
  world3d.syncInstant(state.world);
  persist();
  sheet.openForEdit();
  setFeedback('Durduruldu. Konum ve işlenen komutlar korundu.');
};
$('btn-restart').onclick = () => {
  stopRun();
  overlays.closeAll();
  state.history.clear();
  guide.update();
  state.world = state.lessonIndex !== null ? lessonWorld(state.lessonIndex) : fresh(state.world.i);
  world3d.syncInstant(state.world);
  persist();
  sheet.openForEdit();
  audio.playWhoosh(false);
  setFeedback('Bölüm başa alındı. Blokların korundu.');
  transition.reveal(360);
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

setScreen('boot');

// Test sessions never write to student save slots.
const picker=$('test-picker');
function openPicker(){
  if(picker.open||$('test-launch').disabled||(!storage.sandbox&&$('student-login').hidden))return;
  if(field.live)field.pause();
  if(state.running)stopRun();
  picker.showModal();
}
$('test-switch').onclick=$('test-launch').onclick=openPicker;
$('test-close').onclick=()=>picker.close();
$('test-exit').onclick=()=>location.reload();
window.addEventListener('keydown',e=>{
  if(e.code!=='F8'||e.repeat)return;
  e.preventDefault();
  if(picker.open)picker.close();else openPicker();
});
$('test-wave').onsubmit=e=>{
  e.preventDefault();
  startCheckpoint('siege',$('wave-number').valueAsNumber);
};
for(const [id,title] of checkpoints){
  const button=document.createElement('button');
  button.dataset.scene=id;button.textContent=title;
  button.onclick=()=>startCheckpoint(id);
  $('test-scenes').append(button);
}
function startCheckpoint(id,wave){
    storage.startTest();
    picker.close();modals.close(true);
    $('student-login').hidden=$('test-launch').hidden=true;
    $('student-menu').hidden=$('test-exit').hidden=$('test-switch').hidden=false;
    $('student-display').textContent='Test oturumu';
    $('switch-student').textContent='Testten çık';
    world3d.finishOpening();
    stopRun();hideLog(true);
    if(field.live)field.leave(false);
    state.lessonIndex=null;state.held=null;state.stats=defaultStats();
    state.highest=3;
    const start=()=>{
      if(id==='intro'||/^\d$/.test(id))return loadChapter(Number(id)||0);
      state.world=fresh(3);
      state.world.x=levels[3].map[state.world.y].indexOf('P');
      state.world.done=true;state.world.charge=16;
      state.history.clear();editor.setProgram([],true);persist();
      const saved=checkpoint(id);
      if(wave){
        saved.programs.uplink=['listen','branch','transmit'];
        startSiege(saved,wave);saved.z=-268;
      }
      enterField(saved);
      if(['lock','power','high'].includes(id))field.event('program',id);
    };
    enterGameWithTransition(start,id==='intro');
}
