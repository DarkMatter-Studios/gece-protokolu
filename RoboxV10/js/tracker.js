(function (R) {
  'use strict';

  const SESSION_KEY = 'robox_v7_student_session_v2';
  const LOCAL_STUDENTS_KEY = 'robox_v7_students_map_v2';
  const DEVICE_ID_KEY = 'robox_v7_device_id_v1';
  const DEVICE_REGISTRY_KEY = 'robox_v7_device_registry_v1';
  const FIREBASE_URL_KEY = 'robox_v7_firebase_url';
  const $ = (id) => document.getElementById(id);

  let currentStudent = null;
  let adminToken = null;
  let levelStartedAt = Date.now();
  let levelAttempts = 0;
  let levelErrors = [];
  let onLoginCallback = null;
  let onLogoutCallback = null;

  // --- Persistent Device ID (localStorage + Cookie backup) ---
  function readCookie(name) {
    try {
      const m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
      return m ? decodeURIComponent(m[1]) : '';
    } catch {
      return '';
    }
  }

  function writeCookie(name, val) {
    try {
      document.cookie =
        name + '=' + encodeURIComponent(val) + '; path=/; max-age=31536000; SameSite=Lax';
    } catch {}
  }

  function getOrCreateDeviceId() {
    let id = '';
    try {
      id = localStorage.getItem(DEVICE_ID_KEY) || '';
    } catch {}
    if (!id) id = readCookie(DEVICE_ID_KEY);
    if (!id) {
      const rand =
        window.crypto && crypto.getRandomValues
          ? [...crypto.getRandomValues(new Uint8Array(4))]
              .map((b) => b.toString(16).padStart(2, '0'))
              .join('')
              .toUpperCase()
          : Math.random().toString(16).slice(2, 10).toUpperCase();
      id = 'DEV-' + rand;
    }
    try {
      localStorage.setItem(DEVICE_ID_KEY, id);
    } catch {}
    writeCookie(DEVICE_ID_KEY, id);
    return id;
  }

  const DEVICE_ID = getOrCreateDeviceId();

  // --- Device Registry: remembers students who used this device & detects multi-account usage ---
  function readDeviceRegistry() {
    try {
      const list = JSON.parse(localStorage.getItem(DEVICE_REGISTRY_KEY) || '[]');
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  }

  function writeDeviceRegistry(list) {
    try {
      localStorage.setItem(DEVICE_REGISTRY_KEY, JSON.stringify(list));
    } catch {}
  }

  function normalizeText(s) {
    return String(s || '')
      .trim()
      .replace(/\s+/g, ' ')
      .toLowerCase()
      .replaceAll('ğ', 'g')
      .replaceAll('ü', 'u')
      .replaceAll('ş', 's')
      .replaceAll('ı', 'i')
      .replaceAll('ö', 'o')
      .replaceAll('ç', 'c');
  }

  function makeStudentKey(schoolNo, fullName) {
    const cleanNo = String(schoolNo || '').trim().replace(/\D+/g, '');
    const cleanName = normalizeText(fullName).replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    // SchoolNo + normalized name uniquely identifies a student; same schoolNo on same device is deduplicated below
    return (cleanNo ? 'no_' + cleanNo + '_' : '') + (cleanName || 'ogrenci');
  }

  function evaluateDeviceSecurity(student) {
    const registry = readDeviceRegistry();
    const others = registry.filter((r) => r.studentKey !== student.studentKey);
    const count = registry.length || 1;
    if (others.length === 0) {
      return {
        deviceId: DEVICE_ID,
        deviceStudentCount: count,
        securityFlag: 'Normal (Tekil Cihaz)',
      };
    }
    const first = registry[0];
    return {
      deviceId: DEVICE_ID,
      deviceStudentCount: count,
      securityFlag: `Çoklu Hesap (${count} öğrenci · İlk: ${first.fullName})`,
    };
  }

  // --- Firebase Realtime Database Helpers ---
  function getFirebaseUrl() {
    let url = '';
    try {
      url = localStorage.getItem(FIREBASE_URL_KEY) || '';
    } catch {}
    if (!url && window.ROBOX_FIREBASE_CONFIG?.databaseURL) {
      url = String(window.ROBOX_FIREBASE_CONFIG.databaseURL).trim();
    }
    return url.replace(/\/+$/, '');
  }

  function getFirebaseNodePath() {
    return (window.ROBOX_FIREBASE_CONFIG?.nodePath || 'roboxv7_students').replace(/^\/+|\/+$/g, '');
  }

  function setFirebaseUrl(url) {
    const clean = String(url || '').trim().replace(/\/+$/, '');
    try {
      if (clean) localStorage.setItem(FIREBASE_URL_KEY, clean);
      else localStorage.removeItem(FIREBASE_URL_KEY);
    } catch {}
    return clean;
  }

  // --- Background Pixel Art Renderer for Login Screen ---
  let bgRaf = 0;
  let bgLayers = null;
  let bgFireflies = null;

  function startAuthBackground() {
    const canvas = $('auth-bg-canvas');
    const heroCanvas = $('auth-hero-canvas');
    if (!canvas || !R.makeLandscape || !R.PixelArt) return;

    if (!bgLayers) {
      bgLayers = R.makeLandscape();
      const rng = R.PixelArt.random(9021);
      bgFireflies = Array.from({ length: 48 }, () => ({
        x: rng(),
        y: 0.15 + rng() * 0.72,
        speed: 0.004 + rng() * 0.008,
        phase: rng() * Math.PI * 2,
        size: rng() < 0.35 ? 2 : 1,
      }));
    }

    const g = canvas.getContext('2d', { alpha: false });
    const hg = heroCanvas ? heroCanvas.getContext('2d') : null;
    const H = 260;

    function resizeBg() {
      const w = window.innerWidth || 800;
      const h = window.innerHeight || 600;
      canvas.width = Math.min(960, Math.max(320, Math.round((H * w) / Math.max(1, h))));
      canvas.height = H;
      g.imageSmoothingEnabled = false;
    }
    resizeBg();

    function drawTile(img, scrollX, y) {
      const w = img.width;
      const start = -(((scrollX % w) + w) % w);
      for (let x = start; x < canvas.width; x += w) {
        g.drawImage(img, Math.round(x), y);
      }
    }

    function frame(now) {
      const overlay = $('auth-overlay');
      if (!overlay || overlay.hidden) {
        bgRaf = 0;
        return;
      }
      if (
        canvas.width < 10 ||
        Math.abs(canvas.width / canvas.height - window.innerWidth / Math.max(1, window.innerHeight)) > 0.25
      ) {
        resizeBg();
      }
      const t = now * 0.001;
      const W = canvas.width;
      g.fillStyle = '#240f24';
      g.fillRect(0, 0, W, H);
      if (bgLayers.sky) drawTile(bgLayers.sky, t * 2, 0);
      if (bgLayers.far) drawTile(bgLayers.far, t * 5, 0);
      if (bgLayers.mid) drawTile(bgLayers.mid, t * 11, 0);
      if (bgLayers.near) drawTile(bgLayers.near, t * 19, 0);

      for (const f of bgFireflies) {
        const fx = ((f.x + t * f.speed) % 1) * W;
        const fy = f.y * H + Math.sin(t * 2.1 + f.phase) * 7;
        const alpha = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * 3 + f.phase));
        g.fillStyle = 'rgba(255, 212, 128, ' + alpha.toFixed(2) + ')';
        g.fillRect(Math.round(fx), Math.round(fy), f.size, f.size);
      }

      if (hg && R.PixelArt.hero) {
        hg.clearRect(0, 0, heroCanvas.width, heroCanvas.height);
        hg.imageSmoothingEnabled = false;
        const sprite = R.PixelArt.hero('idle', t * 2.4);
        if (sprite) {
          hg.drawImage(sprite, 4, 4, heroCanvas.width - 8, heroCanvas.height - 8);
        }
      }

      bgRaf = requestAnimationFrame(frame);
    }

    if (!bgRaf) bgRaf = requestAnimationFrame(frame);
  }

  function stopAuthBackground() {
    if (bgRaf) {
      cancelAnimationFrame(bgRaf);
      bgRaf = 0;
    }
  }

  // --- Program AST Formatting ---
  function formatCondition(cond) {
    if (!cond) return '?';
    if (typeof cond === 'string') return R.labels[cond] || cond;
    return [cond.left || '?', cond.op || '?', cond.right || '?'].join(' ');
  }

  function formatProgramCode(ast, level, indent = '') {
    if (!Array.isArray(ast) || !ast.length) return '(boş)';
    const lines = [];
    for (const node of ast) {
      const lbl = R.label(node.type, level) || node.type;
      if (node.type === 'repeat') {
        lines.push(indent + lbl + '(' + (node.count || 2) + ') {');
        lines.push(formatProgramCode(node.body || [], level, indent + '  '));
        lines.push(indent + '}');
      } else if (node.type === 'if' || node.type === 'else_if') {
        lines.push(indent + lbl + ' (' + formatCondition(node.condition) + ') {');
        lines.push(formatProgramCode(node.body || [], level, indent + '  '));
        lines.push(indent + '}');
      } else if (node.type === 'else') {
        lines.push(indent + lbl + ' {');
        lines.push(formatProgramCode(node.body || [], level, indent + '  '));
        lines.push(indent + '}');
      } else {
        lines.push(indent + lbl);
      }
    }
    return lines.join('\n');
  }

  function summarizeBlocks(ast, level) {
    const counts = new Map();
    let total = 0;
    function walk(nodes) {
      if (!Array.isArray(nodes)) return;
      for (const n of nodes) {
        total++;
        const lbl = R.label(n.type, level) || n.type;
        counts.set(lbl, (counts.get(lbl) || 0) + 1);
        if (Array.isArray(n.body)) walk(n.body);
      }
    }
    walk(ast);
    const summary = [...counts.entries()].map(([k, v]) => k + ' (' + v + ')').join(', ');
    return { total, summary: summary || '-' };
  }

  // --- One-Row-Per-Student Aggregation ---
  function recomputeStudentSummary(studentRow) {
    const levels = studentRow.levels || {};
    let completedCount = 0;
    let totalDurationSec = 0;
    let totalAttempts = 0;
    let totalBlocks = 0;
    let totalErrors = 0;
    for (let i = 1; i <= 10; i++) {
      const lv = levels[i] || levels[String(i)];
      if (!lv) continue;
      const errCount = Array.isArray(lv.errors) ? lv.errors.length : Number(lv.errorCount) || 0;
      totalErrors += errCount;
      if (lv.passed !== false && (lv.passed === true || lv.durationSec > 0)) {
        completedCount++;
        totalDurationSec += Number(lv.durationSec) || 0;
        totalAttempts += Number(lv.attempts) || 0;
        totalBlocks += Number(lv.blockCount) || 0;
      } else {
        totalAttempts += Number(lv.attempts) || errCount;
      }
    }
    studentRow.completedCount = completedCount;
    studentRow.totalDurationSec = totalDurationSec;
    studentRow.totalDurationMin = Number((totalDurationSec / 60).toFixed(2));
    studentRow.totalAttempts = totalAttempts;
    studentRow.totalBlocks = totalBlocks;
    studentRow.totalErrors = totalErrors;
    studentRow.status = completedCount >= 10 ? '10 / 10 (Tamamlandı)' : completedCount + ' / 10';
    return studentRow;
  }

  function readLocalStudentsMap() {
    try {
      const raw = JSON.parse(localStorage.getItem(LOCAL_STUDENTS_KEY) || '{}');
      return raw && typeof raw === 'object' ? raw : {};
    } catch {
      return {};
    }
  }

  function getStudentCompletedCount() {
    if (!currentStudent) return 0;
    const map = readLocalStudentsMap();
    const row = map[currentStudent.studentKey];
    if (!row?.levels) return 0;
    let maxSequential = 0;
    for (let i = 1; i <= 10; i++) {
      const lv = row.levels[i] || row.levels[String(i)];
      if (lv && lv.passed !== false && (lv.passed === true || lv.durationSec > 0)) maxSequential = i;
    }
    return maxSequential;
  }

  function saveLocalStudentUpdate(payload) {
    try {
      const map = readLocalStudentsMap();
      const key = payload.studentKey;
      if (!key || !payload.fullName) return null;
      const existing = map[key] || {
        studentKey: key,
        fullName: payload.fullName,
        schoolNo: payload.schoolNo,
        grade: payload.grade,
        department: payload.department,
        deviceId: payload.deviceId,
        deviceStudentCount: payload.deviceStudentCount,
        securityFlag: payload.securityFlag,
        updatedAt: payload.timestamp,
        levels: {},
      };
      existing.deviceId = payload.deviceId || existing.deviceId;
      existing.deviceStudentCount = Math.max(
        Number(existing.deviceStudentCount) || 1,
        Number(payload.deviceStudentCount) || 1
      );
      if (payload.securityFlag && !String(payload.securityFlag).startsWith('Normal')) {
        existing.securityFlag = payload.securityFlag;
      } else if (!existing.securityFlag) {
        existing.securityFlag = payload.securityFlag || 'Normal (Tekil Cihaz)';
      }
      existing.updatedAt = payload.timestamp;
      existing.levels = existing.levels || {};

      const lvlId = payload.levelId;
      const curLvl = existing.levels[lvlId] || {
        levelId: lvlId,
        levelTitle: payload.levelTitle,
        passed: false,
        durationMin: 0,
        durationSec: 0,
        attempts: 0,
        blockCount: 0,
        blocksUsed: '-',
        code: '',
        steps: 0,
        errorCount: 0,
        errors: [],
        timestamp: payload.timestamp,
      };

      if (payload.eventType === 'error' && payload.errorEntry) {
        curLvl.errors = Array.isArray(curLvl.errors) ? curLvl.errors : [];
        if (curLvl.errors.length < 30) {
          curLvl.errors.push(payload.errorEntry);
        }
        curLvl.errorCount = curLvl.errors.length;
        curLvl.attempts = Math.max(curLvl.attempts || 0, Number(payload.attempts) || curLvl.errors.length);
        curLvl.timestamp = payload.timestamp;
        existing.levels[lvlId] = curLvl;
      } else if (!curLvl.passed) {
        curLvl.passed = true;
        curLvl.durationMin = payload.durationMin;
        curLvl.durationSec = payload.durationSec;
        curLvl.attempts = Math.max(1, Number(payload.attempts) || 1);
        curLvl.blockCount = payload.blockCount;
        curLvl.blocksUsed = payload.blocksUsed;
        curLvl.code = payload.code;
        curLvl.steps = payload.steps;
        if (Array.isArray(payload.errors) && payload.errors.length > (curLvl.errors?.length || 0)) {
          curLvl.errors = payload.errors;
        }
        curLvl.errorCount = (curLvl.errors || []).length;
        curLvl.timestamp = payload.timestamp;
        existing.levels[lvlId] = curLvl;
      }

      recomputeStudentSummary(existing);
      map[key] = existing;
      localStorage.setItem(LOCAL_STUDENTS_KEY, JSON.stringify(map));
      return existing;
    } catch {
      return null;
    }
  }

  // --- Firebase Sync ---
  async function syncStudentToFirebase(studentRow) {
    const fbUrl = getFirebaseUrl();
    if (!fbUrl || !studentRow?.studentKey) return { ok: false, skipped: true };
    try {
      const endpoint = `${fbUrl}/${getFirebaseNodePath()}/${encodeURIComponent(studentRow.studentKey)}.json`;
      const res = await fetch(endpoint, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(studentRow),
      });
      return { ok: res.ok };
    } catch {
      return { ok: false };
    }
  }

  async function fetchStudentsFromFirebase() {
    const fbUrl = getFirebaseUrl();
    if (!fbUrl) return null;
    try {
      const endpoint = `${fbUrl}/${getFirebaseNodePath()}.json`;
      const res = await fetch(endpoint, { cache: 'no-store' });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data || typeof data !== 'object') return [];
      return Object.entries(data)
        .filter(([, v]) => v && typeof v === 'object')
        .map(([k, v]) => recomputeStudentSummary({ studentKey: k, ...v }));
    } catch {
      return null;
    }
  }

  // --- Server Communication ---
  async function sendProgress(payload) {
    const updatedRow = saveLocalStudentUpdate(payload);
    if (updatedRow) {
      syncStudentToFirebase(updatedRow);
    }
    if (location.protocol === 'file:') return { ok: false, offline: true };
    try {
      const res = await fetch('/api/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) return { ok: false };
      return await res.json();
    } catch {
      return { ok: false, offline: true };
    }
  }

  function startLevelTimer() {
    levelStartedAt = Date.now();
    levelAttempts = 0;
    levelErrors = [];
  }

  function recordAttempt() {
    levelAttempts++;
  }

  function recordError({ level, event, state, ast }) {
    if (!event) return;
    const now = new Date();
    const atSec = Math.max(0, Math.round((now.getTime() - levelStartedAt) / 1000));
    const blockLabel = event.type ? R.label(event.type, level) || event.type : 'Doğrulama';
    const tile = state && Number.isFinite(state.x) ? 'Taş ' + state.x : 'Başlangıç';
    const usage = summarizeBlocks(ast || [], level);
    const codeText = formatProgramCode(ast || [], level);
    const entry = {
      attemptNo: Math.max(1, levelAttempts),
      atSec,
      step: event.steps || 0,
      where: `${tile} · ${blockLabel} (Adım ${event.steps || 0})`,
      reason: String(event.message || 'Bilinmeyen hata'),
      blockCount: usage.total,
      blocksUsed: usage.summary,
      code: codeText,
      timestamp: now.toLocaleString('tr-TR'),
    };
    if (levelErrors.length < 30) {
      levelErrors.push(entry);
    }

    // Immediately record failed run + code structure to local, Firebase, and server Excel
    const student = currentStudent;
    if (!student) return;
    const sec = evaluateDeviceSecurity(student);
    sendProgress({
      eventType: 'error',
      studentKey: student.studentKey,
      timestamp: entry.timestamp,
      fullName: student.fullName,
      schoolNo: student.schoolNo,
      grade: student.grade,
      department: student.department,
      deviceId: sec.deviceId,
      deviceStudentCount: sec.deviceStudentCount,
      securityFlag: sec.securityFlag,
      levelId: level.id,
      levelTitle: level.title,
      attempts: Math.max(1, levelAttempts),
      errorEntry: entry,
    });
  }

  async function recordLevelCompletion({ level, ast, steps, isGameComplete }) {
    const now = new Date();
    const durationSec = Math.max(1, Math.round((now.getTime() - levelStartedAt) / 1000));
    const durationMin = Number((durationSec / 60).toFixed(2));
    const usage = summarizeBlocks(ast, level);
    const codeText = formatProgramCode(ast, level);
    const student = currentStudent || {
      studentKey: 'misafir',
      fullName: 'Misafir',
      schoolNo: '-',
      grade: '-',
      department: '-',
    };
    const sec = evaluateDeviceSecurity(student);

    const payload = {
      studentKey: student.studentKey,
      timestamp: now.toLocaleString('tr-TR'),
      fullName: student.fullName,
      schoolNo: student.schoolNo,
      grade: student.grade,
      department: student.department,
      deviceId: sec.deviceId,
      deviceStudentCount: sec.deviceStudentCount,
      securityFlag: sec.securityFlag,
      levelId: level.id,
      levelTitle: level.title,
      isGameComplete: Boolean(isGameComplete),
      durationMin,
      durationSec,
      attempts: Math.max(1, levelAttempts),
      blockCount: usage.total,
      blocksUsed: usage.summary,
      code: codeText,
      steps: steps || 0,
      errorCount: levelErrors.length,
      errors: levelErrors.slice(),
    };

    return sendProgress(payload);
  }

  // --- Admin Panel ---
  let cachedStudents = [];
  let adminFromServer = false;

  function escapeHtml(val) {
    return String(val ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
  }

  function renderLevelCell(studentKey, lv, idx) {
    if (!lv) {
      return '<td class="cell-lvl empty-lvl">—</td>';
    }
    const errs = Array.isArray(lv.errors) ? lv.errors : [];
    const passed = lv.passed !== false && (lv.passed === true || lv.durationSec > 0);
    if (passed) {
      return (
        '<td class="cell-lvl">' +
        '<button type="button" class="lvl-badge passed" data-student="' +
        escapeHtml(studentKey) +
        '" data-lvl="' +
        idx +
        '" title="Bölüm ' +
        idx +
        ' detayını aç">' +
        '<span>✓ ' +
        escapeHtml(lv.durationMin) +
        'dk</span>' +
        (errs.length ? '<em class="err-dot">' + errs.length + 'h</em>' : '') +
        '</button></td>'
      );
    }
    return (
      '<td class="cell-lvl">' +
      '<button type="button" class="lvl-badge failed" data-student="' +
      escapeHtml(studentKey) +
      '" data-lvl="' +
      idx +
      '" title="Bölüm ' +
      idx +
      ' hatalarını incele">' +
      '<span>✗ ' +
      escapeHtml(errs.length || 1) +
      ' hata</span>' +
      '</button></td>'
    );
  }

  let activeDetailStudent = null;
  let activeDetailLevel = 1;

  function renderDetailLevel(levelId) {
    activeDetailLevel = levelId;
    const s = activeDetailStudent;
    if (!s) return;
    document.querySelectorAll('.detail-lvl-tab').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.lvl) === levelId);
    });
    const body = $('detail-body');
    const lv = (s.levels || {})[levelId] || (s.levels || {})[String(levelId)];
    const lvlMeta = R.LEVELS[levelId - 1];
    const title = lvlMeta ? `Bölüm ${levelId} · ${lvlMeta.title}` : `Bölüm ${levelId}`;

    if (!lv) {
      body.innerHTML =
        '<div class="detail-empty"><b>' +
        escapeHtml(title) +
        '</b><p>Öğrenci bu bölümde henüz deneme yapmadı.</p></div>';
      return;
    }

    const passed = lv.passed !== false && (lv.passed === true || lv.durationSec > 0);
    const errs = Array.isArray(lv.errors) ? lv.errors : [];

    let html =
      '<div class="detail-section-head">' +
      '<h4>' +
      escapeHtml(title) +
      '</h4>' +
      '<span class="status-pill ' +
      (passed ? 'done' : 'fail') +
      '">' +
      (passed ? '✓ Geçti' : '✗ Henüz Geçemedi') +
      '</span>' +
      '</div>';

    if (passed) {
      html +=
        '<div class="detail-card-box success-box">' +
        '<div class="detail-box-title"><b>Geçen Çözüm</b><span>' +
        escapeHtml(lv.durationMin) +
        ' dk (' +
        escapeHtml(lv.durationSec) +
        ' sn) · ' +
        escapeHtml(lv.attempts) +
        ' deneme · ' +
        escapeHtml(lv.blockCount) +
        ' blok</span></div>' +
        '<div class="detail-blocks"><b>Bloklar:</b> ' +
        escapeHtml(lv.blocksUsed) +
        '</div>' +
        '<pre class="detail-code">' +
        escapeHtml(lv.code) +
        '</pre>' +
        '</div>';
    }

    if (errs.length) {
      html += '<div class="detail-err-list"><h5>Hatalı Çalıştırmalar (' + errs.length + ')</h5>';
      errs.forEach((e, i) => {
        html +=
          '<div class="detail-card-box error-box">' +
          '<div class="detail-box-title">' +
          '<b>Hata #' +
          (i + 1) +
          ' · ' +
          escapeHtml(e.atSec) +
          '. saniye</b>' +
          '<span>' +
          escapeHtml(e.where) +
          '</span>' +
          '</div>' +
          '<div class="detail-reason"><b>Sebep:</b> ' +
          escapeHtml(e.reason) +
          '</div>' +
          (e.blocksUsed
            ? '<div class="detail-blocks"><b>O anki bloklar:</b> ' + escapeHtml(e.blocksUsed) + '</div>'
            : '') +
          (e.code ? '<pre class="detail-code err-code">' + escapeHtml(e.code) + '</pre>' : '') +
          '</div>';
      });
      html += '</div>';
    } else if (passed) {
      html += '<p class="detail-clean-note">Bu bölüm hatasız tek seferde tamamlandı.</p>';
    }

    body.innerHTML = html;
  }

  function openDetailModal(studentKey, initialLevel) {
    const s = cachedStudents.find((x) => x.studentKey === studentKey);
    if (!s) return;
    activeDetailStudent = s;
    $('detail-student-name').textContent = s.fullName + ' · No ' + s.schoolNo;
    $('detail-student-meta').textContent =
      `${s.grade} · ${s.department} · ${s.status} · Cihaz: ${s.deviceId || '-'} (${s.securityFlag || 'Normal'})`;

    const tabsEl = $('detail-level-tabs');
    let firstActive = initialLevel || 1;
    if (!initialLevel) {
      for (let i = 1; i <= 10; i++) {
        if ((s.levels || {})[i] || (s.levels || {})[String(i)]) {
          firstActive = i;
          break;
        }
      }
    }
    tabsEl.innerHTML = Array.from({ length: 10 }, (_, idx) => {
      const n = idx + 1;
      const lv = (s.levels || {})[n] || (s.levels || {})[String(n)];
      const cls = !lv
        ? 'empty'
        : lv.passed !== false && (lv.passed === true || lv.durationSec > 0)
          ? 'passed'
          : 'failed';
      return (
        '<button type="button" class="detail-lvl-tab ' +
        cls +
        '" data-lvl="' +
        n +
        '">B' +
        n +
        '</button>'
      );
    }).join('');
    tabsEl.querySelectorAll('.detail-lvl-tab').forEach((btn) => {
      btn.addEventListener('click', () => renderDetailLevel(Number(btn.dataset.lvl)));
    });

    renderDetailLevel(firstActive);
    $('detail-modal').hidden = false;
  }

  function renderAdminTable(filterText = '') {
    const tbody = $('admin-tbody');
    const empty = $('admin-empty');
    const stats = $('admin-stats');
    const q = filterText.trim().toLowerCase();

    const validStudents = cachedStudents.filter((s) => s && String(s.fullName || '').trim().length > 0);
    const filtered = q
      ? validStudents.filter((s) => {
          const levelText = Object.values(s.levels || {})
            .map((l) => [l.levelTitle, l.blocksUsed, l.code].join(' '))
            .join(' ');
          return [
            s.fullName,
            s.schoolNo,
            s.grade,
            s.department,
            s.status,
            s.deviceId,
            s.securityFlag,
            levelText,
          ]
            .join(' ')
            .toLowerCase()
            .includes(q);
        })
      : validStudents;

    const totalStudents = validStudents.length;
    const finishedCount = validStudents.filter((s) => (s.completedCount || 0) >= 10).length;
    const flaggedCount = validStudents.filter(
      (s) => s.securityFlag && !String(s.securityFlag).startsWith('Normal')
    ).length;
    const avgMin = totalStudents
      ? (
          validStudents.reduce((a, s) => a + (Number(s.totalDurationMin) || 0), 0) / totalStudents
        ).toFixed(2)
      : '0.00';

    if (stats) {
      stats.innerHTML =
        '<div class="stat-box"><span>Öğrenci</span><b>' +
        totalStudents +
        '</b></div>' +
        '<div class="stat-box"><span>Bitiren (10/10)</span><b>' +
        finishedCount +
        '</b></div>' +
        '<div class="stat-box"><span>Ort. Süre</span><b>' +
        avgMin +
        ' dk</b></div>' +
        '<div class="stat-box' +
        (flaggedCount ? ' stat-warn' : '') +
        '"><span>Cihaz Uyarı</span><b>' +
        flaggedCount +
        '</b></div>';
    }

    if (!filtered.length) {
      tbody.innerHTML = '';
      empty.hidden = false;
      return;
    }
    empty.hidden = true;
    tbody.innerHTML = filtered
      .map((s) => {
        const levels = s.levels || {};
        let lvlCells = '';
        for (let i = 1; i <= 10; i++) {
          lvlCells += renderLevelCell(s.studentKey, levels[i] || levels[String(i)], i);
        }
        const secFlag = s.securityFlag || 'Normal (Tekil Cihaz)';
        const isWarn = !String(secFlag).startsWith('Normal');
        return (
          '<tr>' +
          '<td class="col-student"><button type="button" class="student-link" data-student="' +
          escapeHtml(s.studentKey) +
          '">' +
          escapeHtml(s.fullName) +
          '</button></td>' +
          '<td class="col-no">' +
          escapeHtml(s.schoolNo) +
          '</td>' +
          '<td class="col-meta">' +
          escapeHtml(s.grade) +
          '</td>' +
          '<td class="col-meta"><span class="dept-pill">' +
          escapeHtml(s.department) +
          '</span></td>' +
          '<td class="col-summary"><span class="status-pill ' +
          ((s.completedCount || 0) >= 10 ? 'done' : '') +
          '">' +
          escapeHtml(s.status || (s.completedCount || 0) + ' / 10') +
          '</span></td>' +
          '<td class="col-summary"><b>' +
          escapeHtml(s.totalDurationMin) +
          ' dk</b></td>' +
          '<td class="col-summary"><span class="err-count-pill ' +
          ((s.totalErrors || 0) > 0 ? 'has-err' : '') +
          '">' +
          escapeHtml(s.totalErrors || 0) +
          '</span></td>' +
          '<td class="col-security"><span class="sec-pill ' +
          (isWarn ? 'warn' : 'ok') +
          '" title="' +
          escapeHtml(secFlag + ' · ' + (s.deviceId || '-')) +
          '">' +
          (isWarn ? 'Çoklu Cihaz' : 'Normal') +
          '</span></td>' +
          lvlCells +
          '</tr>'
        );
      })
      .join('');

    tbody.querySelectorAll('.lvl-badge').forEach((btn) => {
      btn.addEventListener('click', () =>
        openDetailModal(btn.dataset.student, Number(btn.dataset.lvl))
      );
    });
    tbody.querySelectorAll('.student-link').forEach((btn) => {
      btn.addEventListener('click', () => openDetailModal(btn.dataset.student, null));
    });
  }

  function mergeStudentLists(...lists) {
    const merged = new Map();
    for (const list of lists) {
      if (!Array.isArray(list)) continue;
      for (const item of list) {
        if (!item) continue;
        const key = item.studentKey || makeStudentKey(item.schoolNo, item.fullName);
        const cur = merged.get(key) || {
          studentKey: key,
          fullName: item.fullName || '',
          schoolNo: item.schoolNo || '',
          grade: item.grade || '',
          department: item.department || '',
          deviceId: item.deviceId || '',
          deviceStudentCount: item.deviceStudentCount || 1,
          securityFlag: item.securityFlag || 'Normal (Tekil Cihaz)',
          updatedAt: item.updatedAt || '',
          levels: {},
        };
        cur.fullName = cur.fullName || item.fullName;
        cur.schoolNo = cur.schoolNo || item.schoolNo;
        cur.grade = cur.grade || item.grade;
        cur.department = cur.department || item.department;
        if (item.deviceId) cur.deviceId = item.deviceId;
        if (item.securityFlag && !String(item.securityFlag).startsWith('Normal')) {
          cur.securityFlag = item.securityFlag;
        }
        if (item.updatedAt) cur.updatedAt = item.updatedAt;
        cur.levels = { ...(cur.levels || {}), ...(item.levels || {}) };
        recomputeStudentSummary(cur);
        merged.set(key, cur);
      }
    }
    return [...merged.values()];
  }

  async function loadAdminRecords() {
    const info = $('admin-source-info');
    adminFromServer = false;
    const sources = [];
    let serverList = [];
    let firebaseList = [];
    const localList = Object.values(readLocalStudentsMap()).map(recomputeStudentSummary);

    if (location.protocol !== 'file:') {
      try {
        const res = await fetch('/api/admin/records', {
          headers: adminToken ? { 'X-Admin-Token': adminToken } : {},
        });
        if (res.ok) {
          const data = await res.json();
          serverList = Array.isArray(data.records) ? data.records : [];
          adminFromServer = true;
          sources.push('Sunucu Excel');
        }
      } catch {}
    }

    const fbRecords = await fetchStudentsFromFirebase();
    if (fbRecords !== null) {
      firebaseList = fbRecords;
      sources.push('Firebase RTDB');
    }

    if (!sources.length) sources.push('Yerel Kayıtlar');
    cachedStudents = mergeStudentLists(localList, serverList, firebaseList);

    if (info) {
      info.textContent =
        'Kaynak: ' + sources.join(' + ') + ' · ' + cachedStudents.length + ' öğrenci (her öğrenci tek satır)';
    }
    renderAdminTable($('admin-search')?.value || '');
  }

  function downloadFallbackCsv() {
    const levelHeaders = R.LEVELS.map((l) => `B${l.id} (${l.title})`);
    const headers = [
      'Ad Soyad',
      'Okul No',
      'Sınıf',
      'Bölüm',
      'İlerleme',
      'Toplam Süre (dk)',
      'Toplam Deneme',
      'Toplam Blok',
      'Cihaz ID',
      'Güvenlik Durumu',
      'Son Güncelleme',
      ...levelHeaders,
    ];
    const esc = (v) => '"' + String(v ?? '').replaceAll('"', '""') + '"';
    const rows = cachedStudents.map((s) => {
      const lvls = [];
      for (let i = 1; i <= 10; i++) {
        const lv = (s.levels || {})[i] || (s.levels || {})[String(i)];
        lvls.push(
          lv ? `${lv.durationMin} dk | ${lv.attempts} deneme | ${lv.blocksUsed} | Kod: ${lv.code}` : '-'
        );
      }
      return [
        s.fullName,
        s.schoolNo,
        s.grade,
        s.department,
        s.status,
        s.totalDurationMin,
        s.totalAttempts,
        s.totalBlocks,
        s.deviceId || '-',
        s.securityFlag || 'Normal',
        s.updatedAt,
        ...lvls,
      ]
        .map(esc)
        .join(';');
    });
    const csv = '\uFEFF' + headers.map(esc).join(';') + '\n' + rows.join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'roboxv7-ogrenci-raporlari.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  async function downloadExcel() {
    if (adminFromServer && location.protocol !== 'file:') {
      try {
        const res = await fetch('/api/admin/export', {
          headers: adminToken ? { 'X-Admin-Token': adminToken } : {},
        });
        if (res.ok) {
          const blob = await res.blob();
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'roboxv7-ogrenci-raporlari.xlsx';
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 2000);
          return;
        }
      } catch {}
    }
    downloadFallbackCsv();
  }

  // --- Auth UI Management ---
  function updateStudentBadge() {
    const badge = $('student-badge');
    const logoutBtn = $('btn-student-logout');
    if (currentStudent) {
      if (badge) {
        badge.textContent =
          currentStudent.fullName +
          ' · No ' +
          currentStudent.schoolNo +
          ' · ' +
          currentStudent.grade +
          ' (' +
          currentStudent.department +
          ')';
        badge.hidden = false;
      }
      if (logoutBtn) logoutBtn.hidden = false;
    } else {
      if (badge) badge.hidden = true;
      if (logoutBtn) logoutBtn.hidden = true;
    }
  }

  function refreshDeviceRememberBox() {
    const box = $('device-remember-box');
    const nameEl = $('device-remember-name');
    if (!box || !nameEl) return;
    const registry = readDeviceRegistry();
    if (!registry.length) {
      box.hidden = true;
      return;
    }
    const last = registry[registry.length - 1];
    nameEl.textContent = `${last.fullName} · No ${last.schoolNo} (${last.grade})`;
    box.hidden = false;
  }

  function showAuthOverlay(defaultTab = 'student') {
    document.body.classList.add('auth-open');
    document.body.classList.remove('admin-open');
    $('admin-overlay').hidden = true;
    $('auth-overlay').hidden = false;
    $('rotate')?.close?.();
    // Request portrait orientation lock while login screen is open (where browser supports it)
    try {
      screen.orientation?.lock?.('portrait')?.catch?.(() => {});
    } catch {}
    refreshDeviceRememberBox();
    switchAuthTab(defaultTab);
    startAuthBackground();
  }

  function hideAuthOverlay() {
    document.body.classList.remove('auth-open');
    $('auth-overlay').hidden = true;
    stopAuthBackground();
    try {
      screen.orientation?.unlock?.();
    } catch {}
  }

  function openAdminOverlay() {
    hideAuthOverlay();
    document.body.classList.add('admin-open');
    $('admin-overlay').hidden = false;
    $('rotate')?.close?.();
    const fbInput = $('input-firebase-url');
    if (fbInput) fbInput.value = getFirebaseUrl();
    loadAdminRecords();
  }

  function switchAuthTab(tabName) {
    const isTeacher = tabName === 'teacher';
    document.querySelectorAll('.auth-tab').forEach((btn) => {
      btn.setAttribute('aria-selected', String(btn.dataset.authTab === tabName));
    });
    $('student-login-form').hidden = isTeacher;
    $('teacher-login-form').hidden = !isTeacher;
    $('student-login-error').hidden = true;
    $('teacher-login-error').hidden = true;
  }

  async function attemptAdminLogin(username, password) {
    const u = String(username || '').trim();
    const p = String(password || '').trim();
    if (location.protocol !== 'file:') {
      try {
        const res = await fetch('/api/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: u, password: p }),
        });
        if (res.ok) {
          const data = await res.json();
          adminToken = data.token || 'admin-local';
          openAdminOverlay();
          return true;
        }
        if (res.status === 401) return false;
      } catch {}
    }
    if (u === 'admin' && p === 'admin') {
      adminToken = 'admin-local';
      openAdminOverlay();
      return true;
    }
    return false;
  }

  function registerAndLoginStudent(fullName, schoolNo, grade, department, { skipValidation = false } = {}) {
    const cleanName = String(fullName || '').trim().replace(/\s+/g, ' ');
    const cleanNo = String(schoolNo || '').trim();
    const registry = readDeviceRegistry();

    if (!skipValidation) {
      if (cleanName.length < 3 || !/[a-zA-ZçğıöşüÇĞİÖŞÜ]{2,}/.test(cleanName)) {
        return { error: 'Lütfen geçerli bir Ad Soyad gir (en az 3 harf).' };
      }
      if (!/^\d{1,6}$/.test(cleanNo)) {
        return { error: 'Okul numarası yalnızca rakamlardan oluşmalı (1-6 hane).' };
      }
      if (!grade || !department) {
        return { error: 'Lütfen sınıf ve bölüm seç.' };
      }
    }

    const normName = normalizeText(cleanName);

    // Prevent duplicate registrations on the same device:
    // 1. Same School No already registered on this device -> enforce original student profile
    const byNo = registry.find((r) => r.schoolNo === cleanNo);
    if (byNo) {
      if (normalizeText(byNo.fullName) !== normName) {
        return {
          error: `Okul no ${cleanNo} bu cihazda zaten "${byNo.fullName}" adına kayıtlı. Kendi bilgilerinle gir veya üstten "Devam Et" düğmesini kullan.`,
        };
      }
      // Same student returning -> keep original first-entered grade/department!
      completeStudentLogin(byNo);
      return { ok: true, reused: true };
    }

    // 2. Same Full Name already registered on this device -> reuse original profile to prevent duplicate rows
    const byName = registry.find((r) => normalizeText(r.fullName) === normName);
    if (byName) {
      completeStudentLogin(byName);
      return { ok: true, reused: true };
    }

    // 3. Brand new student on this device -> create isolated profile starting from level 1
    const newProfile = {
      studentKey: makeStudentKey(cleanNo, cleanName),
      fullName: cleanName,
      schoolNo: cleanNo,
      grade,
      department,
      deviceId: DEVICE_ID,
      firstSeenAt: new Date().toLocaleString('tr-TR'),
    };
    registry.push(newProfile);
    writeDeviceRegistry(registry);
    completeStudentLogin(newProfile);
    return { ok: true, reused: false };
  }

  function completeStudentLogin(profile) {
    currentStudent = { ...profile, deviceId: DEVICE_ID };
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(currentStudent));
    } catch {}
    updateStudentBadge();
    hideAuthOverlay();
    startLevelTimer();
    onLoginCallback?.(currentStudent);
  }

  function logout() {
    currentStudent = null;
    adminToken = null;
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {}
    updateStudentBadge();
    showAuthOverlay('student');
    onLogoutCallback?.();
  }

  function init({ onLogin, onLogout } = {}) {
    onLoginCallback = onLogin;
    onLogoutCallback = onLogout;

    document.querySelectorAll('.auth-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchAuthTab(btn.dataset.authTab));
    });

    $('btn-device-continue')?.addEventListener('click', () => {
      const registry = readDeviceRegistry();
      if (!registry.length) return;
      completeStudentLogin(registry[registry.length - 1]);
    });

    $('student-login-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fullName = $('input-full-name').value.trim();
      const schoolNo = $('input-school-no').value.trim();
      const grade = $('input-grade').value.trim();
      const department = $('input-department').value.trim();
      const err = $('student-login-error');

      if (fullName.toLowerCase() === 'admin' && schoolNo.toLowerCase() === 'admin') {
        const ok = await attemptAdminLogin('admin', 'admin');
        if (ok) return;
      }

      const result = registerAndLoginStudent(fullName, schoolNo, grade, department);
      if (result.error) {
        err.textContent = result.error;
        err.hidden = false;
        return;
      }
      err.hidden = true;
    });

    $('teacher-login-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const user = $('input-admin-user').value.trim();
      const pass = $('input-admin-pass').value.trim();
      const err = $('teacher-login-error');
      const ok = await attemptAdminLogin(user, pass);
      if (!ok) {
        err.textContent = 'Kullanıcı adı veya şifre hatalı (admin / admin).';
        err.hidden = false;
      } else {
        err.hidden = true;
      }
    });

    $('btn-firebase-config')?.addEventListener('click', () => {
      const bar = $('firebase-bar');
      if (!bar) return;
      bar.hidden = !bar.hidden;
      if (!bar.hidden) {
        $('input-firebase-url').value = getFirebaseUrl();
        $('input-firebase-url').focus();
      }
    });
    $('btn-firebase-close')?.addEventListener('click', () => {
      $('firebase-bar').hidden = true;
    });
    $('btn-firebase-save')?.addEventListener('click', async () => {
      const url = setFirebaseUrl($('input-firebase-url').value);
      if (location.protocol !== 'file:' && adminToken) {
        try {
          await fetch('/api/admin/firebase-config', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Admin-Token': adminToken,
            },
            body: JSON.stringify({ databaseURL: url }),
          });
        } catch {}
      }
      $('firebase-bar').hidden = true;
      loadAdminRecords();
    });

    $('btn-student-logout')?.addEventListener('click', logout);
    $('btn-admin-logout')?.addEventListener('click', logout);
    $('btn-admin-refresh')?.addEventListener('click', loadAdminRecords);
    $('btn-admin-download')?.addEventListener('click', downloadExcel);
    $('admin-search')?.addEventListener('input', (e) => renderAdminTable(e.target.value));
    $('btn-detail-close')?.addEventListener('click', () => {
      $('detail-modal').hidden = true;
    });
    $('detail-backdrop')?.addEventListener('click', () => {
      $('detail-modal').hidden = true;
    });

    const params = new URLSearchParams(location.search);
    if (params.get('autologin') === '1') {
      registerAndLoginStudent('Test Öğrenci', '100', '5. Sınıf', 'Genel Yetenek', { skipValidation: true });
      return;
    }

    try {
      const saved = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
      if (saved && saved.fullName && saved.schoolNo && saved.studentKey) {
        completeStudentLogin(saved);
        return;
      }
    } catch {}

    showAuthOverlay('student');
  }

  R.Tracker = {
    init,
    startLevelTimer,
    recordAttempt,
    recordError,
    recordLevelCompletion,
    getStudentCompletedCount,
    logout,
    get deviceId() {
      return DEVICE_ID;
    },
    get student() {
      return currentStudent;
    },
    get isOverlayOpen() {
      return document.body.classList.contains('auth-open') || document.body.classList.contains('admin-open');
    },
  };
})(window.Robox);
