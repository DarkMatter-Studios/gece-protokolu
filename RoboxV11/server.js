'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ExcelJS = require('exceljs');

const PORT = Number(process.env.PORT) || 3007;
const ROOT_DIR = __dirname;
const DATA_DIR = path.join(ROOT_DIR, 'data');
const STORE_PATH = path.join(DATA_DIR, 'students-store.json');
const FB_CONFIG_PATH = path.join(DATA_DIR, 'firebase-config.json');
const EXCEL_PATH = path.join(DATA_DIR, 'roboxv7-ogrenci-raporlari.xlsx');
const SHEET_NAME = 'Öğrenci Raporları';
const FB_NODE_PATH = 'roboxv7_students';

const ADMIN_USER = process.env.ROBOX_ADMIN_USER || 'admin';
const ADMIN_PASS = process.env.ROBOX_ADMIN_PASS || 'admin';
const adminTokens = new Set();

const LEVEL_TITLES = [
  'Kızıl Orman',
  'Dikenli Patika',
  'Bakır Kilit',
  'İki Olasılık',
  'Üçüncü Yol',
  'Kor Taşları',
  'Buz Köprüsü',
  'Kristal Kilidi',
  'Isı Dengesi',
  'Şafak Geçidi',
];

const SUMMARY_SHEET = 'Öğrenci Özeti';
const DETAIL_SHEET = 'Kod ve Hata Detayları';

const COLUMNS = [
  { header: 'Ad Soyad', key: 'fullName', width: 22 },
  { header: 'Okul Adı', key: 'schoolNo', width: 22 },
  { header: 'Sınıf', key: 'grade', width: 11 },
  { header: 'Bölüm', key: 'department', width: 22 },
  { header: 'İlerleme', key: 'status', width: 16 },
  { header: 'Toplam Süre (dk)', key: 'totalDurationMin', width: 15 },
  { header: 'Toplam Deneme', key: 'totalAttempts', width: 13 },
  { header: 'Toplam Hata', key: 'totalErrors', width: 12 },
  { header: 'Cihaz ID', key: 'deviceId', width: 15 },
  { header: 'Güvenlik Durumu', key: 'securityFlag', width: 30 },
  { header: 'Son Güncelleme', key: 'updatedAt', width: 19 },
  ...LEVEL_TITLES.map((title, i) => ({
    header: `B${i + 1} · ${title}`,
    key: `lvl_${i + 1}`,
    width: 24,
  })),
];

const DETAIL_COLUMNS = [
  { header: 'Tarih / Saat', key: 'timestamp', width: 19 },
  { header: 'Ad Soyad', key: 'fullName', width: 20 },
  { header: 'Okul Adı', key: 'schoolNo', width: 20 },
  { header: 'Sınıf', key: 'grade', width: 11 },
  { header: 'Bölüm', key: 'department', width: 20 },
  { header: 'Bölüm No', key: 'levelId', width: 10 },
  { header: 'Bölüm Adı', key: 'levelTitle', width: 18 },
  { header: 'Sonuç', key: 'result', width: 18 },
  { header: 'Süre / Saniye', key: 'timing', width: 15 },
  { header: 'Hata Yeri', key: 'where', width: 28 },
  { header: 'Sebep / Açıklama', key: 'reason', width: 40 },
  { header: 'Kullanılan Bloklar', key: 'blocksUsed', width: 32 },
  { header: 'O Anki Kod Yapısı', key: 'code', width: 42 },
];

// Simple in-memory rate limiter per IP (max 60 progress writes / minute)
const rateBucket = new Map();
function checkRateLimit(ip) {
  const now = Date.now();
  const entry = rateBucket.get(ip) || { count: 0, resetAt: now + 60_000 };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + 60_000;
  }
  entry.count++;
  rateBucket.set(ip, entry);
  return entry.count <= 60;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.zip': 'application/zip',
};

let ioQueue = Promise.resolve();
function enqueue(task) {
  const next = ioQueue.then(task, task);
  ioQueue = next.catch(() => {});
  return next;
}

function makeStudentKey(schoolNo, fullName) {
  const raw = (String(schoolNo || '').trim() + '_' + String(fullName || '').trim())
    .toLowerCase()
    .replaceAll('ğ', 'g')
    .replaceAll('ü', 'u')
    .replaceAll('ş', 's')
    .replaceAll('ı', 'i')
    .replaceAll('ö', 'o')
    .replaceAll('ç', 'c')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return raw || 'ogrenci_' + Date.now();
}

function sanitizeCell(val, maxLen = 2000) {
  const s = String(val ?? '').slice(0, maxLen);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function getFirebaseUrl() {
  if (process.env.FIREBASE_DB_URL) return String(process.env.FIREBASE_DB_URL).trim().replace(/\/+$/, '');
  try {
    if (fs.existsSync(FB_CONFIG_PATH)) {
      const cfg = JSON.parse(fs.readFileSync(FB_CONFIG_PATH, 'utf8'));
      return String(cfg.databaseURL || '').trim().replace(/\/+$/, '');
    }
  } catch {}
  return '';
}

function saveFirebaseUrl(url) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const clean = String(url || '').trim().replace(/\/+$/, '');
  fs.writeFileSync(FB_CONFIG_PATH, JSON.stringify({ databaseURL: clean }, null, 2), 'utf8');
  return clean;
}

function recomputeSummary(student) {
  const levels = student.levels || {};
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
  student.completedCount = completedCount;
  student.totalDurationSec = totalDurationSec;
  student.totalDurationMin = Number((totalDurationSec / 60).toFixed(2));
  student.totalAttempts = totalAttempts;
  student.totalBlocks = totalBlocks;
  student.totalErrors = totalErrors;
  student.status = completedCount >= 10 ? '10 / 10 (Tamamlandı)' : `${completedCount} / 10`;
  return student;
}

function loadStore() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(STORE_PATH)) return {};
  try {
    const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveStore(map) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(STORE_PATH, JSON.stringify(map, null, 2), 'utf8');
}

function formatLevelSummaryCell(lv) {
  if (!lv) return '-';
  const errs = Array.isArray(lv.errors) ? lv.errors : [];
  const passed = lv.passed !== false && (lv.passed === true || lv.durationSec > 0);
  if (passed) {
    return sanitizeCell(
      `✓ ${lv.durationMin} dk (${lv.attempts} deneme, ${errs.length} hata, ${lv.blockCount} blok)`,
      200
    );
  }
  return sanitizeCell(`✗ Geçemedi (${errs.length} hata)`, 200);
}

async function rebuildWorkbook(storeMap) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const wb = new ExcelJS.Workbook();
  wb.creator = 'RoboxV7 Server';
  wb.modified = new Date();

  const thinBorder = {
    top: { style: 'thin', color: { argb: 'FFD0CADB' } },
    left: { style: 'thin', color: { argb: 'FFD0CADB' } },
    bottom: { style: 'thin', color: { argb: 'FFD0CADB' } },
    right: { style: 'thin', color: { argb: 'FFD0CADB' } },
  };

  // --- Sheet 1: Clean One-Row-Per-Student Summary ---
  const sheet = wb.addWorksheet(SUMMARY_SHEET, {
    views: [{ state: 'frozen', xSplit: 2, ySplit: 1 }],
  });
  sheet.columns = COLUMNS;

  const headerRow = sheet.getRow(1);
  headerRow.height = 26;
  headerRow.eachCell((cell, colNumber) => {
    let bg = 'FF2B233A';
    if (colNumber <= 4) bg = 'FF4A2E35';
    else if (colNumber <= 8) bg = 'FF1F4B3C';
    else if (colNumber <= 11) bg = 'FF5C3A21';
    else bg = colNumber % 2 === 0 ? 'FF293A5C' : 'FF3A2D5C';
    cell.font = { bold: true, color: { argb: 'FFFFF4DC' }, size: 11 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
    cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
    cell.border = thinBorder;
  });

  // --- Sheet 2: Detailed Code & Error Log (every failed run + every passing solution) ---
  const detailSheet = wb.addWorksheet(DETAIL_SHEET, {
    views: [{ state: 'frozen', xSplit: 2, ySplit: 1 }],
  });
  detailSheet.columns = DETAIL_COLUMNS;
  const dHead = detailSheet.getRow(1);
  dHead.height = 26;
  dHead.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFF4DC' }, size: 11 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2B233A' } };
    cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
    cell.border = thinBorder;
  });

  const students = Object.values(storeMap)
    .filter((s) => s && String(s.fullName || '').trim().length > 0)
    .map(recomputeSummary);

  students.forEach((s, idx) => {
    const isAlt = idx % 2 === 1;
    const secFlag = sanitizeCell(s.securityFlag || 'Normal (Tekil Cihaz)', 100);
    const isWarn = !secFlag.startsWith('Normal');
    const rowObj = {
      fullName: sanitizeCell(s.fullName, 80),
      schoolNo: sanitizeCell(s.schoolNo, 30),
      grade: sanitizeCell(s.grade, 20),
      department: sanitizeCell(s.department, 40),
      status: sanitizeCell(s.status, 30),
      totalDurationMin: Number(s.totalDurationMin) || 0,
      totalAttempts: Number(s.totalAttempts) || 0,
      totalErrors: Number(s.totalErrors) || 0,
      deviceId: sanitizeCell(s.deviceId || '-', 32),
      securityFlag: secFlag,
      updatedAt: sanitizeCell(s.updatedAt, 40),
    };
    const levels = s.levels || {};
    for (let i = 1; i <= 10; i++) {
      const lv = levels[i] || levels[String(i)];
      rowObj[`lvl_${i}`] = formatLevelSummaryCell(lv);

      // Populate Sheet 2 (every error run + passing run)
      if (lv) {
        const errs = Array.isArray(lv.errors) ? lv.errors : [];
        for (const e of errs) {
          const er = detailSheet.addRow({
            timestamp: sanitizeCell(e.timestamp || lv.timestamp || s.updatedAt, 32),
            fullName: sanitizeCell(s.fullName, 80),
            schoolNo: sanitizeCell(s.schoolNo, 30),
            grade: sanitizeCell(s.grade, 20),
            department: sanitizeCell(s.department, 40),
            levelId: i,
            levelTitle: sanitizeCell(lv.levelTitle || LEVEL_TITLES[i - 1], 40),
            result: '✗ Hatalı Çalıştırma',
            timing: `${e.atSec || 0}. sn`,
            where: sanitizeCell(e.where || '-', 100),
            reason: sanitizeCell(e.reason || '-', 240),
            blocksUsed: sanitizeCell(e.blocksUsed || '-', 300),
            code: sanitizeCell(e.code || '-', 3000),
          });
          er.alignment = { vertical: 'top', wrapText: true };
          er.eachCell((cell) => {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF0EE' } };
            cell.border = thinBorder;
            cell.font = { color: { argb: 'FF4A181B' }, size: 10 };
          });
        }
        const passed = lv.passed !== false && (lv.passed === true || lv.durationSec > 0);
        if (passed) {
          const pr = detailSheet.addRow({
            timestamp: sanitizeCell(lv.timestamp || s.updatedAt, 32),
            fullName: sanitizeCell(s.fullName, 80),
            schoolNo: sanitizeCell(s.schoolNo, 30),
            grade: sanitizeCell(s.grade, 20),
            department: sanitizeCell(s.department, 40),
            levelId: i,
            levelTitle: sanitizeCell(lv.levelTitle || LEVEL_TITLES[i - 1], 40),
            result: '✓ Bölüm Geçildi',
            timing: `${lv.durationMin} dk (${lv.durationSec} sn)`,
            where: 'Geçit',
            reason: `${lv.attempts} denemede tamamlandı (${errs.length} hata)`,
            blocksUsed: sanitizeCell(lv.blocksUsed || '-', 300),
            code: sanitizeCell(lv.code || '-', 3000),
          });
          pr.alignment = { vertical: 'top', wrapText: true };
          pr.eachCell((cell) => {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFECF9F2' } };
            cell.border = thinBorder;
            cell.font = { color: { argb: 'FF123B2B' }, size: 10 };
          });
        }
      }
    }

    const row = sheet.addRow(rowObj);
    row.height = 24;
    row.alignment = { vertical: 'middle', wrapText: true };

    row.eachCell((cell, colNumber) => {
      let bg = isAlt ? 'FFF6F3FA' : 'FFFFFFFF';
      if (colNumber <= 4) {
        bg = isAlt ? 'FFF7ECDC' : 'FFFFF8EC';
      } else if (colNumber <= 8) {
        bg = s.completedCount >= 10 ? 'FFD9F5E5' : isAlt ? 'FFE6F4EC' : 'FFF2FBF6';
      } else if (colNumber <= 11) {
        bg = isWarn ? 'FFFDE2D8' : isAlt ? 'FFECF5EE' : 'FFF5FBF6';
      } else {
        const lvlIdx = colNumber - 11;
        const lv = levels[lvlIdx] || levels[String(lvlIdx)];
        if (!lv) {
          bg = isAlt ? 'FFF2F2F6' : 'FFF8F8FB';
        } else if (lv.passed !== false && (lv.passed === true || lv.durationSec > 0)) {
          bg = isAlt ? 'FFDEF5E9' : 'FFECFBF2';
        } else {
          bg = isAlt ? 'FFFBE1DF' : 'FFFFEEEC';
        }
      }
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      cell.border = thinBorder;
      if (colNumber === 1) cell.font = { bold: true, color: { argb: 'FF1E1729' } };
      else if (colNumber === 10 && isWarn) cell.font = { bold: true, color: { argb: 'FF9E2A2B' }, size: 10 };
      else cell.font = { color: { argb: 'FF1F1B2C' }, size: 10 };
    });
  });

  await wb.xlsx.writeFile(EXCEL_PATH);
  return students.length;
}

async function syncSingleStudentToFirebase(student) {
  const fbUrl = getFirebaseUrl();
  if (!fbUrl || !student?.studentKey) return;
  try {
    await fetch(`${fbUrl}/${FB_NODE_PATH}/${encodeURIComponent(student.studentKey)}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(student),
    });
  } catch {}
}

async function pullFirebaseIntoStore(storeMap) {
  const fbUrl = getFirebaseUrl();
  if (!fbUrl) return false;
  try {
    const res = await fetch(`${fbUrl}/${FB_NODE_PATH}.json`);
    if (!res.ok) return false;
    const data = await res.json();
    if (!data || typeof data !== 'object') return false;
    let changed = false;
    for (const [key, item] of Object.entries(data)) {
      if (!item || typeof item !== 'object') continue;
      const cur = storeMap[key] || {
        studentKey: key,
        fullName: item.fullName || '',
        schoolNo: item.schoolNo || '',
        grade: item.grade || '',
        department: item.department || '',
        updatedAt: item.updatedAt || '',
        levels: {},
      };
      cur.fullName = item.fullName || cur.fullName;
      cur.schoolNo = item.schoolNo || cur.schoolNo;
      cur.grade = item.grade || cur.grade;
      cur.department = item.department || cur.department;
      if (item.updatedAt) cur.updatedAt = item.updatedAt;
      cur.levels = { ...(cur.levels || {}), ...(item.levels || {}) };
      recomputeSummary(cur);
      storeMap[key] = cur;
      changed = true;
    }
    return changed;
  } catch {
    return false;
  }
}

function updateDeviceSecurityFlags(store) {
  const byDevice = new Map();
  for (const s of Object.values(store)) {
    const dev = s.deviceId;
    if (!dev || dev === '-') continue;
    if (!byDevice.has(dev)) byDevice.set(dev, []);
    byDevice.get(dev).push(s);
  }
  for (const [, list] of byDevice.entries()) {
    if (list.length > 1) {
      const first = list[0];
      const names = list.map((x) => x.fullName).join(', ');
      for (const s of list) {
        s.deviceStudentCount = list.length;
        s.securityFlag = `Çoklu Hesap (${list.length} öğrenci · Aynı Cihaz · İlk: ${first.fullName})`;
        s.devicePeers = names;
      }
    } else if (list.length === 1 && !list[0].securityFlag) {
      list[0].securityFlag = 'Normal (Tekil Cihaz)';
      list[0].deviceStudentCount = 1;
    }
  }
}

function recordStudentProgress(data) {
  return enqueue(async () => {
    const store = loadStore();
    const key = data.studentKey || makeStudentKey(data.schoolNo, data.fullName);
    const existing = store[key] || {
      studentKey: key,
      fullName: sanitizeCell(data.fullName || 'Misafir', 80),
      schoolNo: sanitizeCell(data.schoolNo || '-', 30),
      grade: sanitizeCell(data.grade || '-', 20),
      department: sanitizeCell(data.department || '-', 40),
      deviceId: sanitizeCell(data.deviceId || '-', 32),
      deviceStudentCount: Number(data.deviceStudentCount) || 1,
      securityFlag: sanitizeCell(data.securityFlag || 'Normal (Tekil Cihaz)', 100),
      updatedAt: data.timestamp || new Date().toLocaleString('tr-TR'),
      levels: {},
    };

    // Preserve first-entered student identity fields (prevent overwriting original profile)
    if (data.deviceId) existing.deviceId = sanitizeCell(data.deviceId, 32);
    if (data.securityFlag && !String(data.securityFlag).startsWith('Normal')) {
      existing.securityFlag = sanitizeCell(data.securityFlag, 100);
    }
    existing.updatedAt = data.timestamp || new Date().toLocaleString('tr-TR');
    existing.levels = existing.levels || {};

    const lvlId = Math.min(10, Math.max(1, Number(data.levelId) || 1));
    const curLvl = existing.levels[lvlId] || {
      levelId: lvlId,
      levelTitle: sanitizeCell(data.levelTitle || LEVEL_TITLES[lvlId - 1] || `Bölüm ${lvlId}`, 60),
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
      timestamp: existing.updatedAt,
    };

    if (data.eventType === 'error' && data.errorEntry) {
      const e = data.errorEntry;
      curLvl.errors = Array.isArray(curLvl.errors) ? curLvl.errors : [];
      if (curLvl.errors.length < 30) {
        curLvl.errors.push({
          attemptNo: Math.max(1, Number(e.attemptNo) || curLvl.errors.length + 1),
          atSec: Math.max(0, Number(e.atSec) || 0),
          step: Math.max(0, Number(e.step) || 0),
          where: sanitizeCell(e.where || '-', 100),
          reason: sanitizeCell(e.reason || '-', 240),
          blockCount: Number(e.blockCount) || 0,
          blocksUsed: sanitizeCell(e.blocksUsed || '-', 300),
          code: sanitizeCell(e.code || '-', 3000),
          timestamp: sanitizeCell(e.timestamp || existing.updatedAt, 32),
        });
      }
      curLvl.errorCount = curLvl.errors.length;
      curLvl.attempts = Math.max(curLvl.attempts || 0, Number(data.attempts) || curLvl.errors.length);
      curLvl.timestamp = existing.updatedAt;
      existing.levels[lvlId] = curLvl;
    } else if (!curLvl.passed) {
      curLvl.passed = true;
      curLvl.durationMin = Number(data.durationMin) || 0;
      curLvl.durationSec = Number(data.durationSec) || 0;
      curLvl.attempts = Math.max(1, Number(data.attempts) || 1);
      curLvl.blockCount = Number(data.blockCount) || 0;
      curLvl.blocksUsed = sanitizeCell(data.blocksUsed || '-', 500);
      curLvl.code = sanitizeCell(data.code || '-', 3000);
      curLvl.steps = Number(data.steps) || 0;
      if (Array.isArray(data.errors) && data.errors.length > (curLvl.errors?.length || 0)) {
        curLvl.errors = data.errors.slice(0, 30).map((e) => ({
          attemptNo: Math.max(1, Number(e.attemptNo) || 1),
          atSec: Math.max(0, Number(e.atSec) || 0),
          step: Math.max(0, Number(e.step) || 0),
          where: sanitizeCell(e.where || '-', 100),
          reason: sanitizeCell(e.reason || '-', 240),
          blockCount: Number(e.blockCount) || 0,
          blocksUsed: sanitizeCell(e.blocksUsed || '-', 300),
          code: sanitizeCell(e.code || '-', 3000),
          timestamp: sanitizeCell(e.timestamp || existing.updatedAt, 32),
        }));
      }
      curLvl.errorCount = (curLvl.errors || []).length;
      curLvl.timestamp = existing.updatedAt;
      existing.levels[lvlId] = curLvl;
    }

    recomputeSummary(existing);
    store[key] = existing;
    updateDeviceSecurityFlags(store);
    saveStore(store);
    const totalStudents = await rebuildWorkbook(store);
    syncSingleStudentToFirebase(store[key]);
    return { ok: true, totalStudents, securityFlag: store[key].securityFlag };
  });
}

function getAllStudentsMerged() {
  return enqueue(async () => {
    const store = loadStore();
    const pulled = await pullFirebaseIntoStore(store);
    if (pulled || !fs.existsSync(EXCEL_PATH)) {
      saveStore(store);
      await rebuildWorkbook(store);
    }
    return Object.values(store).map(recomputeSummary);
  });
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 256 * 1024) {
        reject(new Error('Body too large'));
        req.destroy();
        return;
      }
      body += chunk;
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, payload) {
  const data = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(data),
    'Cache-Control': 'no-store',
  });
  res.end(data);
}

function isAuthorizedAdmin(req) {
  const token = req.headers['x-admin-token'];
  return typeof token === 'string' && adminTokens.has(token);
}

function serveStatic(req, res, pathname) {
  let rel = pathname === '/' ? '/index.html' : pathname;
  try {
    rel = decodeURIComponent(rel);
  } catch {
    res.writeHead(400);
    return res.end('Bad Request');
  }
  const normalized = path.normalize(rel).replace(/^(\.\.(\/|\\|$))+/, '');
  const firstSegment = normalized.split(path.sep).filter(Boolean)[0] || '';
  if (
    ['node_modules', 'data', 'tests'].includes(firstSegment) ||
    ['server.js', 'package.json', 'package-lock.json'].includes(firstSegment)
  ) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  const fullPath = path.join(ROOT_DIR, normalized);
  if (!fullPath.startsWith(ROOT_DIR) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    res.writeHead(404);
    return res.end('Not Found');
  }
  const ext = path.extname(fullPath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(fullPath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const { pathname } = url;

  try {
    if (req.method === 'POST' && pathname === '/api/progress') {
      const ip = req.socket?.remoteAddress || 'unknown';
      if (!checkRateLimit(ip)) {
        return sendJson(res, 429, { ok: false, error: 'Too many requests' });
      }
      const payload = await readJsonBody(req);
      const result = await recordStudentProgress(payload);
      return sendJson(res, 200, result);
    }

    if (req.method === 'POST' && pathname === '/api/admin/login') {
      const { username, password } = await readJsonBody(req);
      if (String(username).trim() === ADMIN_USER && String(password).trim() === ADMIN_PASS) {
        const token = crypto.randomBytes(24).toString('hex');
        adminTokens.add(token);
        return sendJson(res, 200, { ok: true, token });
      }
      return sendJson(res, 401, { ok: false, error: 'Unauthorized' });
    }

    if (req.method === 'POST' && pathname === '/api/admin/firebase-config') {
      if (!isAuthorizedAdmin(req)) return sendJson(res, 401, { ok: false, error: 'Unauthorized' });
      const { databaseURL } = await readJsonBody(req);
      const saved = saveFirebaseUrl(databaseURL);
      return sendJson(res, 200, { ok: true, databaseURL: saved });
    }

    if (req.method === 'GET' && pathname === '/api/admin/records') {
      if (!isAuthorizedAdmin(req)) return sendJson(res, 401, { ok: false, error: 'Unauthorized' });
      const records = await getAllStudentsMerged();
      return sendJson(res, 200, {
        ok: true,
        file: 'data/roboxv7-ogrenci-raporlari.xlsx',
        firebaseConfigured: Boolean(getFirebaseUrl()),
        records,
      });
    }

    if (req.method === 'GET' && pathname === '/api/admin/export') {
      if (!isAuthorizedAdmin(req)) return sendJson(res, 401, { ok: false, error: 'Unauthorized' });
      await getAllStudentsMerged();
      const buf = fs.readFileSync(EXCEL_PATH);
      res.writeHead(200, {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="roboxv7-ogrenci-raporlari.xlsx"',
        'Content-Length': buf.length,
        'Cache-Control': 'no-store',
      });
      return res.end(buf);
    }

    if (req.method === 'GET' || req.method === 'HEAD') {
      return serveStatic(req, res, pathname);
    }

    res.writeHead(405);
    res.end('Method Not Allowed');
  } catch (err) {
    console.error('[RoboxV7 Server Error]', err);
    sendJson(res, 500, { ok: false, error: 'Internal Server Error' });
  }
});

enqueue(async () => {
  const store = loadStore();
  await rebuildWorkbook(store);
})
  .then(() => {
    server.listen(PORT, () => {
      console.log(`RoboxV7 sunucusu çalışıyor: http://localhost:${PORT}`);
      console.log(`Sabit Excel dosyası: ${EXCEL_PATH}`);
    });
  })
  .catch((err) => {
    console.error('Excel başlatma hatası:', err);
    process.exit(1);
  });
