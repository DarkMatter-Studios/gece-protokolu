(function (R) {
  'use strict';
  const { LEVELS, Renderer: scene, GameEngine: engine, BlockWorkspace: blocks, icon } = R;
  const $ = (id) => document.getElementById(id);
  const body = document.body,
    canvas = $('game-canvas'),
    modal = $('sheet');

  const key = 'robox_v7_orman';
  const num = (n) => String(n).padStart(2, '0');
  let index = 0,
    level,
    steps,
    timer,
    sound = true,
    audio,
    completed = 0,
    phase = 'ready',
    version = 0;
  let manual = false,
    enteredFullscreen = false;

  try {
    const saved = JSON.parse(localStorage.getItem(key) || '{}');
    if (Number.isInteger(saved.completed)) completed = Math.min(10, Math.max(0, saved.completed));
    sound = saved.sound !== false;
  } catch {}
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify({ completed, sound }));
    } catch {}
  }
  function ping(note = 530, duration = 0.08) {
    if (!sound || !window.AudioContext) return;
    try {
      audio ||= new AudioContext();
      if (audio.state === 'suspended') audio.resume();
      const tone = audio.createOscillator(),
        gain = audio.createGain();
      const t = audio.currentTime;
      tone.type = 'triangle';
      tone.frequency.value = note;
      gain.gain.setValueAtTime(0.075, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      tone.connect(gain).connect(audio.destination);
      tone.start();
      tone.stop(t + duration);
    } catch {}
  }
  function notify(msg, tone = '', duration = 2950) {
    clearTimeout(timer);
    const el = $('toast');
    el.className = tone;
    el.hidden = !msg;
    el.textContent = msg;
    if (duration) timer = setTimeout(() => (el.hidden = true), duration);
  }
  function inventory(s) {
    const el = $('inventory'),
      texts = [];
    if (level.heat) texts.push('Isı ' + (s.heat[s.x + 1] ?? 5));
    if (level.cost || s.bag) texts.push('Çanta ' + s.bag);
    if (level.key) texts.push(s.key ? 'Anahtar var' : 'Anahtar yok');
    if (level.path.length > 6) texts.push('Geçide ' + (level.path.length - 1 - s.x) + ' taş');
    el.textContent = texts.join(' · ');
    el.hidden = !texts.length;
    canvas.setAttribute(
      'aria-label',
      level.title +
        '. Lina ' +
        s.x +
        '. taşta. Geçide ' +
        (level.path.length - 1 - s.x) +
        ' adım kaldı. ' +
        el.textContent
    );
  }
  function mode(p) {
    phase = p;
    const running = p === 'running',
      moving = p === 'travel';
    blocks.lock(running || moving || p === 'stepping');
    $('btn-run').innerHTML =
      icon(running ? 'stop' : 'play') + (running ? 'Durdur' : p === 'paused' ? 'Devam et' : 'Çalıştır');
    $('btn-run').classList.toggle('stop', running);
    $('btn-run').disabled = moving || p === 'stepping';
    $('btn-reset').disabled = moving;
    $('btn-step').disabled = moving || running || p === 'stepping';
    $('level-select').disabled = $('btn-hint').disabled = moving || running || p === 'stepping';
  }
  function restart() {
    version++;
    steps = 0;
    $('step-counter').textContent = '0 adım';
    blocks.highlightBlock();
    const s = engine.loadLevel(level);
    scene.reset(index, s);
    inventory(s);
    notify('');
    mode('ready');
  }
  function loadLevel(i) {
    index = i;
    level = LEVELS[i];
    $('level-no').textContent = num(i + 1) + ' / 10';
    $('level-title').textContent = level.title;
    $('mission-text').textContent = level.question;
    $('sheet').close();
    blocks.loadLevel(level);
    restart();
  }
  function edit() {
    if (phase !== 'ready') restart();
    else {
      notify('');
      blocks.highlightBlock();
    }
    ping(401, 0.045);
  }
  function enlarge(value) {
    body.classList.toggle('expand-editor', value);
    $('btn-editor').setAttribute('aria-pressed', String(value));
  }
  function panel(title, message) {
    $('sheet-title').textContent = title;
    const content = $('sheet-body');
    content.replaceChildren();
    if (message) {
      const p = document.createElement('p');
      p.textContent = message;
      content.append(p);
    }
    modal.showModal();
    return content;
  }
  function listLevels() {
    const el = panel('Bölümler');
    LEVELS.forEach((l, i) => {
      const b = document.createElement('button');
      b.className = 'level' + (i === index ? ' current' : '');
      b.disabled = i > completed;
      b.textContent = num(l.id) + '  ' + l.title;
      const badge = document.createElement('span');
      badge.textContent = i === index ? 'Şimdi' : b.disabled ? 'Kilitli' : '✓';
      b.append(badge);
      b.onclick = () => (i === index ? modal.close() : loadLevel(i));
      el.append(b);
    });
    el.querySelector('.current').scrollIntoView({ block: 'nearest' });
  }
  function win(token) {
    mode('travel');
    completed = Math.max(completed, index + 1);
    save();
    ping(880, 0.27);
    notify('Bölüm ' + num(level.id) + ' tamamlandı!', 'good', 1200);

    if (token !== version) return;
    if (index === LEVELS.length - 1) {
      leaveMap();
      mode('finished');
      notify('');
      const el = panel(
        '10 / 10 · Şafak Geçidi',
        'Lina ormandan çıktı! Artık bir programda sırayı belirleyebiliyor, koşul kurabiliyor ve farklı durumlar için doğru dalı seçebiliyorsun.'
      );
      const b = document.createElement('button');
      b.className = 'pixel';
      b.textContent = 'Bölümleri gör';
      b.onclick = () => {
        modal.close();
        listLevels();
      };
      el.append(b);
      return;
    }
    const next = engine.initial(LEVELS[index + 1]);
    scene.animate(next, 'walk', 1750, () => {
      if (token === version) loadLevel(index + 1);
    }, true);
  }
  function execute(single) {
    if (phase === 'running') return restart();
    if (!['ready', 'paused', 'finished'].includes(phase)) return;
    if (phase === 'finished') restart();
    enlarge(false);
    const ast = blocks.getProgram(), token = ++version;
    mode(single ? 'stepping' : 'running');
    notify('');
    ping();

    function advance() {
      if (token !== version) return;
      // Control nodes have no physical duration. Preserve their trace while moving.
      const decisions = [];
      let event;
      do {
        event = engine.stepProgram(ast);
        if (event.passed !== undefined) decisions.push(event);
      } while (!single && !event.done && !event.motion);

      steps = event.steps;
      $('step-counter').textContent = steps + ' adım';
      const bad = event.done && !event.won;
      blocks.highlightBlock(event.id, bad || event.passed === false ? 'bad' : 'good', single ? [] : decisions);
      const state = engine.getState();
      inventory(state);
      if (bad) {
        notify(event.message, 'bad', 5500);
        ping(128, 0.2);
      } else if (decisions.length) {
        const last = decisions[decisions.length - 1];
        notify(decisions.map(d => d.message).join(' · '), last.passed ? 'good' : '', single ? 0 : 720);
      } else if (single) notify(event.message, '', 0);

      function complete() {
        if (token !== version) return;
        if (event.done) {
          if (event.won) return win(token);
          mode('finished');
        } else if (single) mode('paused');
        else advance();
      }

      if (!event.motion) return complete();
      if (!bad) ping(event.motion === 'collect' ? 998 : event.motion === 'jump' ? 660 : 246, 0.11);
      const duration = event.motion === 'jump' ? 530 : event.motion === 'walk' ? 350 : 300;
      scene.animate(state, event.motion, duration, complete);
    }
    advance();
  }
  function leaveMap() {
    body.classList.remove('map-only');
    canvas.removeAttribute('tabindex');
    if (enteredFullscreen && document.fullscreenElement) document.exitFullscreen()?.catch(() => {});
    enteredFullscreen = false;
    if (manual) $('btn-fullscreen').focus();
    manual = false;
  }
  async function enterMap() {
    manual = true;
    body.classList.add('map-only');
    canvas.tabIndex = 0;
    canvas.focus();
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
      try {
        await document.documentElement.requestFullscreen();
        enteredFullscreen = true;
        if (!manual) return leaveMap();
        if (screen.orientation?.lock) await screen.orientation.lock('landscape');
      } catch {
        /* Edge-to-edge canvas also works without the browser API. */
      }
    }
  }
  function rotate() {
    const portrait = matchMedia('(orientation: portrait)').matches;
    if (!portrait) {
  
      $('rotate').close();
    } else if (!$('rotate').open) $('rotate').showModal();
  }
  function updateSound() {
    $('btn-sound').innerHTML = icon(sound ? 'sound' : 'mute');
    $('btn-sound').setAttribute('aria-pressed', String(sound));
  }
  R.App = {
    notify,
    get currentLevelIndex() {
      return index;
    },
    get phase() {
      return phase;
    },
  };
  blocks.init($('block-palette'), $('code-workspace'), edit);
  scene.init(canvas);
  loadLevel(Math.min(completed, 9));
  updateSound();
  $('btn-sound').onclick = () => {
    sound = !sound;
    updateSound();
    save();
    ping();
  };
  $('level-select').onclick = listLevels;
  $('btn-run').onclick = () => execute(false);
  $('btn-step').onclick = () => execute(true);
  $('btn-reset').onclick = () => {
    restart();
    ping(294);
  };
  $('close').onclick = () => modal.close();
  $('btn-editor').onclick = () => enlarge(!body.classList.contains('expand-editor'));
  $('btn-hint').onclick = () => panel('İpucu · ' + level.title, level.hint);
  $('btn-fullscreen').onclick = enterMap;
  canvas.onclick = () => {
    if (manual) leaveMap();
  };
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && manual) leaveMap();
  });
  document.addEventListener('keydown', (e) => {
    if (manual && ['Escape', 'Enter', ' '].includes(e.key)) leaveMap();
  });
  $('rotate').oncancel = e => e.preventDefault();
  matchMedia('(orientation: portrait)').addEventListener('change', rotate);
  rotate();
})(window.Robox);


