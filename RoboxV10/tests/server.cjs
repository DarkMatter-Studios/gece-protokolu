'use strict';

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');

const port = 3099;
const base = `http://127.0.0.1:${port}`;
const root = path.resolve(__dirname, '..');
const dataDir = path.join(root, 'data');
const excelPath = path.join(dataDir, 'roboxv7-ogrenci-raporlari.xlsx');
const storePath = path.join(dataDir, 'students-store.json');

const backups = [];
for (const p of [excelPath, storePath]) {
  if (fs.existsSync(p)) {
    const bak = p + '.bak';
    fs.copyFileSync(p, bak);
    fs.unlinkSync(p);
    backups.push([p, bak]);
  }
}

const srv = spawn(process.execPath, ['server.js'], {
  cwd: root,
  env: { ...process.env, PORT: String(port) },
});
srv.stderr.on('data', (d) => process.stderr.write(d));

async function waitReady() {
  for (let i = 0; i < 35; i++) {
    try {
      const r = await fetch(base + '/');
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Server did not start');
}

(async () => {
  try {
    await waitReady();

    // Student 1 completes Level 1 and Level 2 (should merge into 1 row!)
    // Student 2 completes Level 1 (should be row 2!)
    const payloads = [
      {
        fullName: 'Zeynep Kaya',
        schoolNo: '142',
        grade: '6. Sınıf',
        department: 'Genel Yetenek + Resim',
        deviceId: 'DEV-AAA11111',
        levelId: 1,
        levelTitle: 'Kızıl Orman',
        durationMin: 1.2,
        durationSec: 72,
        attempts: 1,
        blockCount: 5,
        blocksUsed: 'İleri git (3), Kristali topla (1), Zıpla (1)',
        code: 'İleri git\nKristali topla\nZıpla',
        steps: 5,
      },
      {
        fullName: 'Zeynep Kaya',
        schoolNo: '142',
        grade: '6. Sınıf',
        department: 'Genel Yetenek + Resim',
        deviceId: 'DEV-AAA11111',
        levelId: 2,
        levelTitle: 'Dikenli Patika',
        durationMin: 0.8,
        durationSec: 48,
        attempts: 2,
        blockCount: 4,
        blocksUsed: 'İleri git (2), if (1), Zıpla (1)',
        code: 'İleri git\nif (Önde diken var) {\n  Zıpla\n}\nİleri git',
        steps: 4,
        errors: [
          {
            atSec: 18,
            step: 2,
            where: 'Taş 1 · İleri git (Adım 2)',
            reason: 'Önde diken var. Bir adım önce zıplamayı dene.',
          },
        ],
      },
      {
        eventType: 'error',
        fullName: 'Ali Yılmaz',
        schoolNo: '205',
        grade: '7. Sınıf',
        department: 'Müzik',
        deviceId: 'DEV-AAA11111',
        levelId: 2,
        levelTitle: 'Dikenli Patika',
        attempts: 1,
        errorEntry: {
          attemptNo: 1,
          atSec: 9,
          step: 2,
          where: 'Taş 1 · İleri git (Adım 2)',
          reason: 'Önde diken var. Bir adım önce zıplamayı dene.',
          blockCount: 2,
          blocksUsed: 'İleri git (2)',
          code: 'İleri git\nİleri git',
        },
      },
      {
        fullName: 'Ali Yılmaz',
        schoolNo: '205',
        grade: '7. Sınıf',
        department: 'Müzik',
        deviceId: 'DEV-AAA11111',
        levelId: 1,
        levelTitle: 'Kızıl Orman',
        durationMin: 1.5,
        durationSec: 90,
        attempts: 1,
        blockCount: 5,
        blocksUsed: 'İleri git (3), Kristali topla (1), Zıpla (1)',
        code: 'İleri git\nKristali topla',
        steps: 5,
      },
    ];

    const writeResults = await Promise.all(
      payloads.map((p) =>
        fetch(base + '/api/progress', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(p),
        }).then((r) => r.json())
      )
    );
    if (!writeResults.every((x) => x.ok)) throw new Error('Concurrent write failed');

    // Admin login
    const goodLogin = await fetch(base + '/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin' }),
    }).then((r) => r.json());
    if (!goodLogin.ok || !goodLogin.token) throw new Error('Admin login failed');

    // Read merged one-row-per-student records
    const recRes = await fetch(base + '/api/admin/records', {
      headers: { 'X-Admin-Token': goodLogin.token },
    }).then((r) => r.json());
    if (!recRes.ok || recRes.records.length !== 2) {
      throw new Error('Expected 2 student rows (one per student), got ' + recRes.records?.length);
    }
    const zeynep = recRes.records.find((r) => r.schoolNo === '142');
    const ali = recRes.records.find((r) => r.schoolNo === '205');
    if (!zeynep || zeynep.completedCount !== 2 || !zeynep.levels[1] || !zeynep.levels[2]) {
      throw new Error('Expected Zeynep to have 2 merged levels in a single row');
    }
    if (!String(zeynep.securityFlag).includes('Çoklu Hesap') || !String(ali.securityFlag).includes('Çoklu Hesap')) {
      throw new Error('Expected multi-account same-device security flag on both students');
    }

    // Export and inspect actual 2-sheet Excel workbook
    const expRes = await fetch(base + '/api/admin/export', {
      headers: { 'X-Admin-Token': goodLogin.token },
    });
    const buf = Buffer.from(await expRes.arrayBuffer());
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf);
    if (wb.worksheets.length !== 2) {
      throw new Error('Expected 2 Excel worksheets (Summary + Detail), got ' + wb.worksheets.length);
    }
    const summaryWs = wb.worksheets[0];
    const detailWs = wb.worksheets[1];
    // Summary: Header + 2 student rows = 3 rows, 21 columns
    if (summaryWs.rowCount !== 3 || summaryWs.columnCount !== 21) {
      throw new Error(`Unexpected Summary dimensions: rows=${summaryWs.rowCount}, cols=${summaryWs.columnCount}`);
    }
    // Detail sheet should include both error runs (with their code) and passing runs
    if (detailWs.rowCount < 5 || detailWs.columnCount !== 13) {
      throw new Error(`Unexpected Detail dimensions: rows=${detailWs.rowCount}, cols=${detailWs.columnCount}`);
    }

    console.log('TWO_SHEET_EXCEL_AND_LIVE_ERROR_TESTS_PASSED', {
      studentRows: recRes.records.length,
      summaryCols: summaryWs.columnCount,
      detailRows: detailWs.rowCount,
      xlsxBytes: buf.length,
    });
  } finally {
    srv.kill();
    await new Promise((r) => setTimeout(r, 150));
    for (const p of [excelPath, storePath]) {
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
    for (const [orig, bak] of backups) {
      if (fs.existsSync(bak)) fs.renameSync(bak, orig);
    }
  }
})();
