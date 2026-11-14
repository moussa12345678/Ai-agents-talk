#!/usr/bin/env node
// working-image-evidence.mjs — STAGE 05 · PHASE 14 · FR-T5-005 (الجلسة 2)
// ============================================================================
// مولّد الدليل البصري المقيس لمحرك صورة العمل — يُشغَّل بعد الذهب الأخضر.
// لكل حالة من tests/fixtures/corpus/working-image/manifest.json: قاعدة مشروع
// حقيقية (مرآة مولّد الذهب حرفياً) + دورة P05 الكاملة حتى ACCEPTED، ثم
// النداء الحي buildWorkingImage عبر tsx-eval:
//   ok   ⇒ ثلاثية PNG [الأصل | المرشح | صورة العمل] بفاصل 8px + خريطة فرق
//          مرمزة: أحمر = تغيير داخل النطاق، أزرق = تغيير خارجه (الأزرق
//          صفر دائماً — هو صحة المزج السليم)، والباقي محايد داكن.
//   refuse ⇒ لوحة صغيرة تحمل الرمز نصاً (لا مخرج صورة مزج).
// بوابة النزاهة: أي outsideMismatch > 0 في حالة ok ⇒ رفض كتابة الدليل كله
// والخروج 1؛ وأي حالة رفض غيّرت قاعدتها/شجرتها ⇒ كذلك.
// الحتمية: تمريرتان متطابقتان قبل الكتابة.
// التشغيل:  node scripts/working-image-evidence.mjs
// ============================================================================
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const CORPUS_DIR = join(ROOT, 'tests', 'fixtures', 'corpus', 'working-image');
const MANIFEST_PATH = join(CORPUS_DIR, 'manifest.json');
const OUT_DIR = join(ROOT, 'docs', 'stage-05', 'cleaning', 'evidence-working-image');
const ENGINE_URL = pathToFileURL(join(ROOT, 'src', 'main', 'services', 'cleaning', 'workingImage.ts')).href;
const STORE_URL = pathToFileURL(join(ROOT, 'src', 'main', 'services', 'cleaning', 'cleanupStore.ts')).href;
const SCHEMA_PATH = join(ROOT, 'src', 'main', 'db', 'schema.sql');

const EVAL_SRC = `
(async () => {
  const { createHash } = await import('node:crypto');
  const { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const Database = (await import('better-sqlite3')).default;
  const sharp = (await import('sharp')).default;
  const { buildWorkingImage } = await import(ENGINE_URL);
  const store = await import(STORE_URL);
  const MANIFEST = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
  const SCHEMA_SQL = readFileSync(SCHEMA_PATH, 'utf8');
  const PW = MANIFEST.pageW, PH = MANIFEST.pageH;
  const sha256 = (b) => createHash('sha256').update(b).digest('hex');
  const shaFile = (p) => sha256(new Uint8Array(readFileSync(p)));
  function treeFingerprint(root) {
    const entries = [];
    const walk = (rel) => {
      for (const de of readdirSync(join(root, rel), { withFileTypes: true })) {
        const r = rel ? rel + '/' + de.name : de.name;
        if (de.isDirectory()) walk(r); else entries.push(r + ':' + shaFile(join(root, r)));
      }
    };
    walk('');
    entries.sort();
    return entries.join('|');
  }
  // مرايا الهندسة (المصدر الثالث المستقل)
  function stampPolygonMask(w, h, polygon) {
    const data = new Uint8Array(w * h);
    if (!Array.isArray(polygon) || polygon.length < 3) return data;
    const ys = polygon.map((p) => p[1]);
    const yStart = Math.max(0, Math.floor(Math.min(...ys)));
    const yEnd = Math.min(h - 1, Math.ceil(Math.max(...ys)));
    for (let y = yStart; y <= yEnd; y++) {
      const yc = y + 0.5;
      const xs = [];
      for (let i = 0; i < polygon.length; i++) {
        const p1 = polygon[i]; const p2 = polygon[(i + 1) % polygon.length];
        if (p1[1] === p2[1]) continue;
        const ymin = Math.min(p1[1], p2[1]); const ymax = Math.max(p1[1], p2[1]);
        if (yc < ymin || yc >= ymax) continue;
        xs.push(p1[0] + ((yc - p1[1]) / (p2[1] - p1[1])) * (p2[0] - p1[0]));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const xa = Math.max(0, Math.round(xs[i])); const xb = Math.min(w - 1, Math.round(xs[i + 1]));
        for (let x = xa; x <= xb; x++) data[y * w + x] = 255;
      }
    }
    return data;
  }
  function stampRectMask(w, h, rect) {
    const data = new Uint8Array(w * h);
    const x0 = Math.max(0, Math.floor(rect.x)); const y0 = Math.max(0, Math.floor(rect.y));
    const x1 = Math.min(w, Math.ceil(rect.x + rect.w)); const y1 = Math.min(h, Math.ceil(rect.y + rect.h));
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) data[y * w + x] = 255;
    return data;
  }
  function twinBand(w, h, snapshot, maskAlpha) {
    const band = new Uint8Array(w * h);
    if (snapshot && snapshot.polygon) {
      const p = stampPolygonMask(w, h, snapshot.polygon);
      for (let i = 0; i < band.length; i++) if (p[i]) band[i] = 1;
    }
    if (snapshot && snapshot.bbox) {
      const r = stampRectMask(w, h, snapshot.bbox);
      for (let i = 0; i < band.length; i++) if (r[i]) band[i] = 1;
    }
    if (maskAlpha) for (let i = 0; i < band.length; i++) if (maskAlpha[i] >= 128) band[i] = 1;
    return band;
  }

  const results = [];
  for (const c of MANIFEST.cases) {
    const pageId = 'pg-' + c.id.toLowerCase();
    const projDir = mkdtempSync(join(tmpdir(), 'wi-evid-'));
    mkdirSync(join(projDir, 'pages'), { recursive: true });
    copyFileSync(join(CORPUS_DIR, c.pageFile), join(projDir, 'pages/wi.png'));
    const pageHash = shaFile(join(projDir, 'pages/wi.png'));
    const db = new Database(join(projDir, 'project.db'));
    try {
      db.exec(SCHEMA_SQL);
      db.prepare("INSERT INTO chapters (id, title, sort_order, mode) VALUES ('ch', 'فصل', 0, NULL)").run();
      db.prepare(
        'INSERT INTO pages (id, chapter_id, sort_order, file_name, original_path, width, height, hash, mode, status) ' +
        "VALUES (?, 'ch', 0, 'wi.png', 'pages/wi.png', ?, ?, ?, NULL, 'imported')",
      ).run(pageId, c.pageW, c.pageH, pageHash);
      let maskVersionId = null; let maskAlpha = null;
      if (c.maskFile) {
        const pngBytes = new Uint8Array(readFileSync(join(CORPUS_DIR, c.maskFile)));
        const docId = 'mdoc-' + c.id.toLowerCase();
        store.insertMaskDocument(db, {
          id: docId, pageId, regionId: null, kind: 'clean',
          imageHash: pageHash, width: c.pageW, height: c.pageH,
        });
        const ver = store.insertMaskVersion(db, projDir, {
          documentId: docId, version: 1, png: pngBytes, width: c.maskW, height: c.maskH,
          sourceImageHash: pageHash, sourceWidth: c.pageW, sourceHeight: c.pageH,
          strokes: [], paintedPx: 40, author: 'user',
        });
        maskVersionId = ver.id;
        if (!c.maskWrongDims) {
          const { data } = await sharp(Buffer.from(pngBytes)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
          const alpha = new Uint8Array(c.maskW * c.maskH);
          for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3];
          maskAlpha = alpha;
        }
      }
      const specs = c.twoCalls
        ? [{ f: c.candidateFile, w: c.candidateW, h: c.candidateH, job: 'cj-a', mask: true, bytes: new Uint8Array(readFileSync(join(CORPUS_DIR, c.candidateFile))) },
           { f: c.candidate2File, w: c.candidate2W, h: c.candidate2H, job: 'cj-b', mask: false, bytes: new Uint8Array(readFileSync(join(CORPUS_DIR, c.candidate2File))) }]
        : (c.candidateFile
          ? [{ f: c.candidateFile, w: c.candidateW, h: c.candidateH, job: 'cj-a', mask: true, bytes: new Uint8Array(readFileSync(join(CORPUS_DIR, c.candidateFile))) }]
          : [{ f: null, w: c.pageW, h: c.pageH, job: 'cj-a', mask: true, bytes: null }]);
      for (let si = 0; si < specs.length; si++) {
        const spec = specs[si];
        const call = si + 1;
        const jobId = spec.job + '-' + c.id.toLowerCase();
        if (spec.bytes) {
          store.insertCleanupJob(db, {
            id: jobId, projectId: 'prj', pageId, scope: 'region', regionIds: ['r1'],
            intent: 'background-restoration', method: 'traditional', imageHash: pageHash,
            request: { zone: 'region', regionId: 'r1', regionType: 'dialogue', bbox: (c.snapshot && c.snapshot.bbox) || null, polygon: (c.snapshot && c.snapshot.polygon) || null, locked: false },
          });
          store.setCleanupJobStatus(db, jobId, 'READY');
          store.setCleanupJobStatus(db, jobId, 'RUNNING');
          const art = store.storeCleanupArtifact(db, projDir, {
            jobId, pageId, regionId: 'r1', role: 'clean', png: spec.bytes,
            width: spec.w, height: spec.h, inputHash: pageHash,
            maskVersionId: spec.mask ? maskVersionId : null, providerId: null,
          });
          store.setCleanupJobStatus(db, jobId, 'CANDIDATE');
          store.setCleanupJobStatus(db, jobId, 'REVIEW_REQUIRED');
          store.recordCleanupReview(db, projDir, art.id, { decision: 'ACCEPTED', reviewer: 'user', reason: 'wi-evidence' });
          if (c.artifactDeleted) {
            const row = db.prepare('SELECT file_path FROM cleanup_artifacts WHERE id = ?').get(art.id);
            rmSync(join(projDir, row.file_path), { force: true });
          }
          if (c.artifactShaLiedInDb) {
            const flipped = (c.candidateSha256[0] === '0' ? '1' : '0') + c.candidateSha256.slice(1);
            db.prepare('UPDATE cleanup_artifacts SET sha256 = ? WHERE id = ?').run(flipped, art.id);
          }
          if (c.artifactTampered) {
            const row = db.prepare('SELECT file_path FROM cleanup_artifacts WHERE id = ?').get(art.id);
            writeFileSync(join(projDir, row.file_path), new Uint8Array([7, 7, 7]));
          }
          if (c.originalTampered) {
            writeFileSync(join(projDir, 'pages/wi.png'), new Uint8Array(readFileSync(join(CORPUS_DIR, c.candidateFile))));
          }
        }
        const treeBefore = treeFingerprint(projDir);
        const res = buildWorkingImage(db, projDir, c.missingPage ? 'pg-missing' : pageId);
        let outcome = res && res.ok ? 'ok' : 'refuse';
        let code = null;
        if (res && res.ok === false) code = res.refusal.code;
        if (outcome === 'ok') {
          // بناء الثلاثية + خريطة الفرق
          const row = db.prepare('SELECT file_path FROM working_images WHERE page_id = ?').get(pageId);
          if (!row) {
            // د2: بلا ملف — لوحة أصل فقط
            const origPng = readFileSync(join(projDir, 'pages/wi.png'));
            results.push({ id: c.id, call, outcome: 'ok-noartifacts', png: origPng.toString('base64') });
          } else {
            const band = twinBand(c.pageW, c.pageH, c.snapshot || {}, spec.mask ? maskAlpha : null);
            const orig = (await sharp(join(projDir, 'pages/wi.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true })).data;
            const work = (await sharp(join(projDir, row.file_path)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })).data;
            // خريطة الفرق: أحمر داخل-النطاق متغير، أزرق خارج-النطاق متغير
            const diff = Buffer.alloc(c.pageW * c.pageH * 4);
            let inChanged = 0, outChanged = 0;
            for (let i = 0; i < c.pageW * c.pageH; i++) {
              let changed = false;
              for (let ch = 0; ch < 4; ch++) if (orig[i * 4 + ch] !== work[i * 4 + ch]) { changed = true; break; }
              if (changed) {
                if (band[i]) { inChanged++; diff[i * 4] = 220; diff[i * 4 + 1] = 30; diff[i * 4 + 2] = 30; diff[i * 4 + 3] = 255; }
                else { outChanged++; diff[i * 4] = 30; diff[i * 4 + 1] = 60; diff[i * 4 + 2] = 220; diff[i * 4 + 3] = 255; }
              } else { diff[i * 4] = 28; diff[i * 4 + 1] = 28; diff[i * 4 + 2] = 32; diff[i * 4 + 3] = 255; }
            }
            if (outChanged > 0) { console.error('INTEGRITY FAIL: ' + c.id + '#' + call + ' outside=' + outChanged); process.exit(1); }
            // الثلاثية الأفقية بفاصل 8px + خريطة الفرق تحتها
            const GAP = 8;
            const tri = Buffer.alloc(c.pageH * (c.pageW * 3 + GAP * 2) * 4, 255);
            const place = (src, idx) => {
              for (let y = 0; y < c.pageH; y++) {
                for (let x = 0; x < c.pageW; x++) {
                  const tIdx = (y * (c.pageW * 3 + GAP * 2) + idx * (c.pageW + GAP) + x) * 4;
                  const sIdx = (y * c.pageW + x) * 4;
                  tri[tIdx] = src[sIdx]; tri[tIdx + 1] = src[sIdx + 1]; tri[tIdx + 2] = src[sIdx + 2]; tri[tIdx + 3] = 255;
                }
              }
            };
            place(orig, 0); place(spec.bytes, 1); place(work, 2);
            const final = Buffer.concat([
              tri,
              Buffer.alloc(GAP * (c.pageW * 3 + GAP * 2) * 4, 255),
              (() => { const scaled = Buffer.alloc(c.pageH * (c.pageW * 3 + GAP * 2) * 4, 255); for (let y = 0; y < c.pageH; y++) for (let x = 0; x < c.pageW * 3 + GAP * 2; x++) { const dIdx = (y * (c.pageW * 3 + GAP * 2) + x) * 4; const sIdx = (y * c.pageW + Math.min(x, c.pageW - 1)) * 4; if (x < c.pageW) { scaled[dIdx] = diff[sIdx]; scaled[dIdx + 1] = diff[sIdx + 1]; scaled[dIdx + 2] = diff[sIdx + 2]; } } return scaled; })(),
            ]);
            const png = await sharp(final, { raw: { width: c.pageW * 3 + GAP * 2, height: c.pageH * 2 + GAP, channels: 4 } }).png().toBuffer();
            results.push({ id: c.id, call, outcome: 'ok', inChanged, outChanged, png: png.toString('base64') });
          }
        } else {
          const treeAfter = treeFingerprint(projDir);
          if (treeAfter !== treeBefore) { console.error('INTEGRITY FAIL (refusal wrote): ' + c.id); process.exit(1); }
          results.push({ id: c.id, call, outcome: 'refuse', code, png: null });
        }
        if (c.originalTampered) break;
      }
    } finally {
      db.close();
      rmSync(projDir, { recursive: true, force: true });
    }
  }
  console.log(JSON.stringify(results));
})().catch((e) => { console.error('EVAL FAIL:', e); process.exit(1); });
`;

function runEval() {
  const src = `const ENGINE_URL=${JSON.stringify(ENGINE_URL)};\nconst STORE_URL=${JSON.stringify(STORE_URL)};\nconst MANIFEST_PATH=${JSON.stringify(MANIFEST_PATH)};\nconst SCHEMA_PATH=${JSON.stringify(SCHEMA_PATH)};\nconst CORPUS_DIR=${JSON.stringify(CORPUS_DIR)};\n${EVAL_SRC}`;
  return execFileSync('npx', ['tsx', '-e', src], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    env: { ...process.env, TSX_TSCONFIG_PATH: join(ROOT, 'tsconfig.node.json') },
  });
}

console.log('→ التمريرة الأولى...');
const pass1 = runEval();
console.log('→ التمريرة الثانية (الحتمية)...');
const pass2 = runEval();
if (pass1 !== pass2) { console.error('✗ غير حتمي — لا دليل'); process.exit(1); }
console.log('✓ تمريرتان متطابقتان');

const results = JSON.parse(pass1);
rmSync(OUT_DIR, { recursive: true, force: true });
mkdirSync(OUT_DIR, { recursive: true });
let okN = 0, refuseN = 0;
for (const r of results) {
  if (r.outcome === 'refuse') { refuseN++; continue; }
  okN++;
  if (r.png) {
    const name = r.call === 2 ? `${r.id.toLowerCase()}-call2.png` : `${r.id.toLowerCase()}.png`;
    writeFileSync(join(OUT_DIR, name), Buffer.from(r.png, 'base64'));
  }
}
console.log(`✓ الدليل: ${OUT_DIR}`);
console.log(`  ok=${okN} (لوحات ثلاثية+خريطة فرق) · refuse=${refuseN} (بلا مخرج صورة — الرموز في الذهبي)`);
