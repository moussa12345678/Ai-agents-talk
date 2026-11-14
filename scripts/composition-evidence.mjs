// ═══════════════════════════════════════════════════════════════════════════
// STAGE 05 · PHASE 13 (FR-T5-009 · صف 15) · composition-evidence.mjs
// مولّد الدليل البصري المقيس لمحرك التركيب غير الإتلافي — يُشغَّل بعد هبوط
// المحرك فقط (src/main/services/cleaning/composition.ts — المحرك والمجموعة
// مدقّقان سلفاً بمولّد الذهب).
//
// ماذا يفعل — لكل حالة من حالات tests/fixtures/corpus/composition/manifest.json:
// 1) يُقلب قاعدة مشروع حقيقي في دليل مؤقت (مرآة مولّد الذهب حرفياً — مخطط
//    المستودع الحي src/main/db/schema.sql عبر better-sqlite3): صفحة الأساس
//    تُنسخ إلى pages/<page>، صف pages {width, height, hash: sha256(الملف)}،
//    صفوف regions من البيان (ghost/regionRowShiftPx/locked/neighbor)، مستند
//    قناع إن لزم (نسخة kind='clean' أو حماية kind='protect')، ثم دورة المهمة
//    الكاملة (insertCleanupJob→RUNNING→storeCleanupArtifact→CANDIDATE→
//    REVIEW_REQUIRED حيث تقتضي الحالة) بلقطة طلب تحمل هندسة الإرسال.
// 2) يستدعي runCompositionAccept الحي عبر tsx-eval (TSX_TSCONFIG_PATH حصراً —
//    درس --tsconfig الموثّق): القبول يُلتقط تقريره (affectedPx/outsidePx/
//    bandPx/maxChannelErr/identityProven)؛ والرفض يُصنَّف رمزه من أي شكل قدّمه
//    المحرك ويُثبَّت ثنائي الاتجاه: بصمة ملف القاعدة + شجرة ملفات المشروع
//    + بصمة المرشح الخام قبل ≡ بعد (صفر كتابة) — أي حالة رفض غيّرت صورتها
//    تُرفض كتابة الدليل كله.
// 3) لكل نداء قبول: ثلاثية PNG [الأساس | المرشح | المقبول] بفاصل 8px +
//    خريطة فروق مرمزة كاملة الصفحة: أحمر = تغيير داخل النطاق، أزرق = تغيير
//    خارجه (الصفر الأزرق هو صحة القبول السليم)، والباقي محايد داكن.
//
// بوابة النزاهة (لا كتابة جزئية): أي خارج ≠ 0 في حالة قبول ⇒ رفض الكتابة
// والخروج 1؛ وأي حالة رفض تغيّرت صورتها (قاعدة/شجرة/مرشح) ⇒ كذلك.
//
// التشغيل من جذر المستودع بعد هبوط المحرك:  node scripts/composition-evidence.mjs
// ═══════════════════════════════════════════════════════════════════════════
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const CORPUS_DIR = join(ROOT, 'tests', 'fixtures', 'corpus', 'composition');
const MANIFEST_PATH = join(CORPUS_DIR, 'manifest.json');
const EVIDENCE_OUT = join(ROOT, 'docs', 'stage-05', 'cleaning', 'evidence-composition');
const ENGINE_URL = pathToFileURL(join(ROOT, 'src', 'main', 'services', 'cleaning', 'composition.ts')).href;
const CONTRACT_URL = pathToFileURL(join(ROOT, 'src', 'shared', 'cleaning', 'composition.ts')).href;
const STORE_URL = pathToFileURL(join(ROOT, 'src', 'main', 'services', 'cleaning', 'cleanupStore.ts')).href;
const SCHEMA_PATH = join(ROOT, 'src', 'main', 'db', 'schema.sql');
const SEPARATOR_PX = 8;

const CASE_COUNT = 16;
const CALL_COUNT = 17;
const OUTCOME_TALLY = { accept: 6, refuse: 11 };
const CODE_TALLY = {
  COMPOSITION_OUT_OF_SCOPE: 1, COMPOSITION_DIMS_MISMATCH: 1, REGION_NOT_FOUND: 1,
  REGION_CHANGED_AT_ACCEPT: 1, REGION_LOCKED: 1, PROTECTED_TOUCHED: 1, NEIGHBOR_LOCKED: 1,
  INPUT_EVOLVED: 1, COMPOSITION_DECODE_FAILED: 1, CANDIDATE_TAMPERED: 1, JOB_NOT_IN_REVIEW: 1,
};
const EXPECTED_CASE_ORDER = [
  'CP-01', 'CP-02', 'CP-03', 'CP-04', 'CP-05', 'CP-06', 'CP-07', 'CP-08',
  'CP-09', 'CP-10', 'CP-11', 'CP-12', 'CP-13', 'CP-14', 'CP-15', 'CP-16',
];
const REFUSAL_CODES = [
  'ARTIFACT_NOT_FOUND', 'JOB_NOT_IN_REVIEW', 'CANDIDATE_TAMPERED', 'COMPOSITION_DECODE_FAILED',
  'COMPOSITION_FORMAT_INVALID', 'COMPOSITION_DIMS_MISMATCH', 'ANCHOR_STALE', 'INPUT_EVOLVED',
  'REGION_NOT_FOUND', 'REGION_CHANGED_AT_ACCEPT', 'REGION_LOCKED', 'MASK_VERSION_NOT_FOUND',
  'MASK_DIMS_MISMATCH', 'PROTECTED_TOUCHED', 'NEIGHBOR_LOCKED', 'COMPOSITION_OUT_OF_SCOPE',
  'COMPOSITE_IDENTITY_BROKEN',
];

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const sha256File = (abs) => sha256(readFileSync(abs));

// ── تقييم TS مضمّن: يستورد المحرك الحي ويطبع JSON نقياً على stdout ──
const EVAL_BODY = `
(async () => {
  const { createHash } = await import('node:crypto');
  const { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const Database = (await import('better-sqlite3')).default;
  const sharp = (await import('sharp')).default;
  const MANIFEST = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
  const SCHEMA_SQL = readFileSync(SCHEMA_PATH, 'utf8');

  function sha256(buf) { return createHash('sha256').update(buf).digest('hex'); }

  // ══ مرايا هندسة النطاق (مرآة tests/helpers/compositionZones.ts — معاد تنفيذها) ══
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
        const p1 = polygon[i];
        const p2 = polygon[(i + 1) % polygon.length];
        if (p1[1] === p2[1]) continue;
        const ymin = Math.min(p1[1], p2[1]);
        const ymax = Math.max(p1[1], p2[1]);
        if (yc < ymin || yc >= ymax) continue;
        xs.push(p1[0] + ((yc - p1[1]) / (p2[1] - p1[1])) * (p2[0] - p1[0]));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const xa = Math.max(0, Math.round(xs[i]));
        const xb = Math.min(w - 1, Math.round(xs[i + 1]));
        for (let x = xa; x <= xb; x++) data[y * w + x] = 255;
      }
    }
    return data;
  }
  function stampRectMask(w, h, box) {
    const data = new Uint8Array(w * h);
    const x0 = Math.max(0, Math.floor(box.x));
    const y0 = Math.max(0, Math.floor(box.y));
    const x1 = Math.min(w - 1, Math.ceil(box.x + box.w) - 1);
    const y1 = Math.min(h - 1, Math.ceil(box.y + box.h) - 1);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) data[y * w + x] = 255;
    return data;
  }
  function unionBand(w, h, parts) {
    const out = new Uint8Array(w * h);
    if (parts.polygon) { const m = stampPolygonMask(w, h, parts.polygon); for (let i = 0; i < out.length; i++) if (m[i] === 255) out[i] = 255; }
    if (parts.bbox) { const m = stampRectMask(w, h, parts.bbox); for (let i = 0; i < out.length; i++) if (m[i] === 255) out[i] = 255; }
    if (parts.maskAlpha) { for (let i = 0; i < out.length; i++) if (parts.maskAlpha[i] >= MANIFEST.bounds.maskAlphaThreshold) out[i] = 255; }
    return out;
  }
  async function decodeRgba(bytes) {
    const { data, info } = await sharp(Buffer.from(bytes)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    if (info.channels !== 4) throw new Error('evidence.decodeRgba: القنوات ' + info.channels + ' ≠ 4');
    return { width: info.width, height: info.height, rgba: new Uint8Array(data) };
  }
  async function decodeMaskAlpha(bytes) {
    const { rgba, width, height } = await decodeRgba(bytes);
    const out = new Uint8Array(width * height);
    for (let i = 0; i < out.length; i++) out[i] = rgba[i * 4 + 3];
    return out;
  }
  function treeFingerprint(rootDir) {
    const entries = [];
    const walk = (rel) => {
      const abs = join(rootDir, rel);
      for (const de of readdirSync(abs, { withFileTypes: true })) {
        const r = rel ? rel + '/' + de.name : de.name;
        if (de.isDirectory()) walk(r);
        else entries.push(r + ':' + sha256(readFileSync(join(rootDir, r))));
      }
    };
    walk('');
    entries.sort();
    return entries.join('|');
  }
  function flipHexByte(hex) { return (hex[0] === '0' ? '1' : '0') + hex.slice(1); }
  function codeFromRefusal(raw) {
    const s = String(raw === null || raw === undefined ? '' : raw);
    for (const code of REFUSAL_CODES) if (s.indexOf(code) >= 0) return code;
    return null;
  }

  const entries = [];
  const images = [];
  for (const c of MANIFEST.cases) {
    const pageId = 'page-' + c.id.toLowerCase();
    const projDir = mkdtempSync(join(tmpdir(), 'cp-evidence-'));
    mkdirSync(join(projDir, 'pages'), { recursive: true });
    const pageRel = 'pages/' + c.pageFile;
    copyFileSync(join(CORPUS_DIR, c.pageFile), join(projDir, pageRel));
    const dbPath = join(projDir, 'project.db');
    const db = new Database(dbPath);
    db.exec(SCHEMA_SQL);
    db.prepare('INSERT INTO chapters (id, title, sort_order, mode) VALUES (?, ?, 0, NULL)')
      .run('ch-cp', 'دليل تركيب الصف 15');
    const pageHash = sha256(readFileSync(join(projDir, pageRel)));
    db.prepare(
      'INSERT INTO pages (id, chapter_id, sort_order, file_name, original_path, width, height, hash, mode, status) ' +
      "VALUES (?, 'ch-cp', 0, ?, ?, ?, ?, ?, NULL, 'imported')",
    ).run(pageId, c.pageFile, pageRel, c.pageW, c.pageH, pageHash);

    const insRegion = db.prepare(
      'INSERT INTO regions (id, page_id, type, bbox, polygon, direction, script, orientation, language, bubble_id, confidence, locked, edit_status, proc_status) ' +
      "VALUES (?, ?, ?, ?, ?, 'rtl', 'arabic', 'horizontal', 'ar', NULL, 0.9, ?, 'new', 'pending')",
    );
    const shift = c.region.regionRowShiftPx ?? 0;
    const rowBBox = shift
      ? { x: c.region.bbox.x + shift, y: c.region.bbox.y, w: c.region.bbox.w, h: c.region.bbox.h }
      : c.region.bbox;
    const rowPolygon = c.region.polygon
      ? (shift ? c.region.polygon.map((p) => [p[0] + shift, p[1]]) : c.region.polygon)
      : null;
    if (!c.region.ghost) {
      insRegion.run(c.region.id, pageId, c.region.type, JSON.stringify(rowBBox),
        rowPolygon ? JSON.stringify(rowPolygon) : null, c.region.locked ?? 0);
    }
    if (c.neighbor) {
      insRegion.run(c.neighbor.id, pageId, c.neighbor.type, JSON.stringify(c.neighbor.bbox),
        JSON.stringify(c.neighbor.polygon), c.neighbor.locked ?? 0);
    }
    // منطقة نداء المتابعة (CP-15 الثاني) — نفس اصطياد الذهب.
    if (c.followUp && !c.followUp.region.ghost) {
      insRegion.run(c.followUp.region.id, pageId, c.followUp.region.type,
        JSON.stringify(c.followUp.region.bbox),
        c.followUp.region.polygon ? JSON.stringify(c.followUp.region.polygon) : null,
        c.followUp.region.locked ?? 0);
    }

    let copyMask = null;
    if (c.maskDoc && c.maskDoc.kind === 'copy') {
      const docId = 'mdoc-' + c.id.toLowerCase() + '-copy';
      const png = readFileSync(join(CORPUS_DIR, c.maskDoc.file));
      STORE.insertMaskDocument(db, {
        id: docId, pageId, regionId: c.region.ghost ? null : c.region.id, kind: 'clean',
        imageHash: pageHash, width: c.pageW, height: c.pageH,
      });
      STORE.insertMaskVersion(db, projDir, {
        documentId: docId, version: 1, png, width: c.pageW, height: c.pageH,
        sourceImageHash: pageHash, sourceWidth: c.pageW, sourceHeight: c.pageH,
        strokes: [], paintedPx: c.maskDoc.paintedPx, author: 'user',
      });
      copyMask = { docId, alpha: await decodeMaskAlpha(png) };
    }
    if (c.maskDoc && c.maskDoc.kind === 'protect') {
      const docId = 'mdoc-' + c.id.toLowerCase() + '-protect';
      const png = readFileSync(join(CORPUS_DIR, c.maskDoc.file));
      STORE.insertMaskDocument(db, {
        id: docId, pageId, regionId: c.region.ghost ? null : c.region.id, kind: 'protect',
        imageHash: pageHash, width: c.pageW, height: c.pageH,
      });
      STORE.insertMaskVersion(db, projDir, {
        documentId: docId, version: 1, png, width: c.pageW, height: c.pageH,
        sourceImageHash: pageHash, sourceWidth: c.pageW, sourceHeight: c.pageH,
        strokes: [], paintedPx: c.maskDoc.paintedPx, author: 'user',
      });
    }

    const callSpecs = c.followUp
      ? [{ spec: c, call: 1, jobId: 'job-' + c.id.toLowerCase() + '-a' },
         { spec: c.followUp, call: 2, jobId: 'job-' + c.id.toLowerCase() + '-b' }]
      : [{ spec: c, call: 1, jobId: 'job-' + c.id.toLowerCase() }];
    try {
      for (const { spec, call, jobId } of callSpecs) {
        const snapshot = {
          zone: 'region',
          regionId: spec.region.id,
          regionType: spec.region.type,
          bbox: spec.region.bbox,
          polygon: spec.region.polygon,
          locked: (spec.region.locked ?? 0) === 1,
          maskDocumentId: copyMask && call === 1 ? copyMask.docId : null,
          maskVersion: copyMask && call === 1 ? 1 : null,
          bounds: { ...MANIFEST.bounds },
          engineVersion: MANIFEST.engineVersion,
          method: 'traditional',
        };
        STORE.insertCleanupJob(db, {
          id: jobId, projectId: 'prj-' + c.id.toLowerCase(), pageId, scope: 'region',
          regionIds: [spec.region.id], intent: 'background-restoration', method: 'traditional',
          imageHash: pageHash, request: snapshot,
        });
        // الدورة القانونية (آلة STATUS_TRANSITIONS: PENDING→READY→RUNNING —
        // نفس اصطياد التشغيل الأول في الذهب).
        STORE.setCleanupJobStatus(db, jobId, 'READY');
        STORE.setCleanupJobStatus(db, jobId, 'RUNNING');
        const candBytes = readFileSync(join(CORPUS_DIR, spec.candidateFile));
        const art = STORE.storeCleanupArtifact(db, projDir, {
          jobId, pageId, regionId: spec.region.id, role: 'clean',
          png: candBytes, width: spec.candidateW, height: spec.candidateH,
          inputHash: c.inputHashOverride ?? pageHash,
          maskVersionId: null, providerId: null,
        });
        STORE.setCleanupJobStatus(db, jobId, 'CANDIDATE');
        if (spec.jobStatus === 'REVIEW_REQUIRED') STORE.setCleanupJobStatus(db, jobId, 'REVIEW_REQUIRED');
        if (spec.candidateShaTampered) {
          db.prepare('UPDATE cleanup_artifacts SET sha256 = ? WHERE id = ?').run(flipHexByte(art.sha256), art.id);
        }

        const candPath = join(projDir, 'assets', 'cleanup', 'candidates', jobId, pageId + '.png');
        const pageRgba = await decodeRgba(readFileSync(join(projDir, pageRel)));
        // CP-13: المرشح المبتور لا يُفك — التثبيت بصمة الملف (بلا فك);
        // CP-06: يُفك بأبعاد 319×240 — خريطة الفروق تُتخطى (الرفض يسبقها).
        const candFileBytesBefore = readFileSync(candPath);
        const candFileShaBefore = sha256(candFileBytesBefore);
        let candRgbaBefore = null;
        try { candRgbaBefore = await decodeRgba(candFileBytesBefore); } catch (e) { candRgbaBefore = null; }
        const maskAlpha = copyMask && call === 1 ? copyMask.alpha : null;
        const band = unionBand(c.pageW, c.pageH, {
          polygon: spec.region.polygon, bbox: spec.region.bbox, maskAlpha,
        });
        const dbShaBefore = sha256(readFileSync(dbPath));
        const treeBefore = treeFingerprint(projDir);

        let historyOrdinal = 0;
        const writeHistory = (dbHandle, entry) => {
          const e = entry && typeof entry === 'object' ? entry : {};
          // المعرّف يميَّز بالنداء — نفس اصطياد تصادم قيد PRIMARY KEY في الذهب.
          const id = typeof e.id === 'string' ? e.id : 'hist-' + pageId + '-c' + call + '-' + historyOrdinal;
          const kind = typeof e.kind === 'string' ? e.kind : 'cleanup:accept';
          dbHandle.prepare(
            'INSERT INTO history (id, page_id, kind, payload, inverse, label, actor, provider_id, ts, revision) ' +
            "VALUES (?, ?, ?, '{}', '{}', ?, ?, NULL, 0, ?)",
          ).run(id, pageId, kind, 'composition:' + kind, 'user', historyOrdinal++);
          return historyOrdinal;
        };
        const input = {
          reviewer: 'user', reason: 'composition-evidence',
          issues: [{ kind: 'edge-artifact', severity: 'info', note: 'composition-evidence' }],
        };
        let outcome = 'accept';
        let code = null;
        let result = null;
        try {
          result = ENGINE.runCompositionAccept(db, projDir, art.id, input, { writeHistory });
          if (result && typeof result === 'object' && result.ok === false) {
            outcome = 'refuse';
            code = (typeof result.code === 'string' && REFUSAL_CODES.indexOf(result.code) >= 0)
              ? result.code
              : codeFromRefusal(result.code !== undefined ? result.code : (result.detail ?? ''));
          }
        } catch (err) {
          outcome = 'refuse';
          code = codeFromRefusal(err && err.message ? err.message : err);
        }

        const dbShaAfter = sha256(readFileSync(dbPath));
        const treeAfter = treeFingerprint(projDir);
        const candFileShaAfter = sha256(readFileSync(candPath));

        if (outcome === 'refuse') {
          entries.push({
            id: c.id, call, outcome, code,
            integrity: {
              imageUnchanged: candFileShaAfter === candFileShaBefore,
              dbUnchanged: dbShaAfter === dbShaBefore,
              treeUnchanged: treeAfter === treeBefore,
            },
          });
          continue;
        }

        // ---- قبول: التقرير المختصر + الثلاثية + خريطة الفروق المرمزة ----
        // المرشح هنا قابل للفك قطعاً (الرفض بفك/أبعاد استُنفد قبل هذه النقطة).
        const candRgbaAfter = await decodeRgba(readFileSync(candPath));
        const report = result && typeof result === 'object' && result.report ? result.report : null;
        // إعادة العد بالمرآة (تصنيف داخل/خارج للخريطة) — بوابة النزاهة تقارنها بالتقرير
        let inside = 0;
        let outside = 0;
        const diffRgba = new Uint8Array(c.pageW * c.pageH * 4);
        for (let i = 0; i < c.pageW * c.pageH; i++) {
          diffRgba[i * 4] = 24; diffRgba[i * 4 + 1] = 24; diffRgba[i * 4 + 2] = 24; diffRgba[i * 4 + 3] = 255;
        }
        for (let p = 0; p < c.pageW * c.pageH; p++) {
          const o = p * 4;
          const dr = Math.abs(pageRgba.rgba[o] - candRgbaAfter.rgba[o]);
          const dg = Math.abs(pageRgba.rgba[o + 1] - candRgbaAfter.rgba[o + 1]);
          const db2 = Math.abs(pageRgba.rgba[o + 2] - candRgbaAfter.rgba[o + 2]);
          const da = Math.abs(pageRgba.rgba[o + 3] - candRgbaAfter.rgba[o + 3]);
          if (dr === 0 && dg === 0 && db2 === 0 && da === 0) continue;
          if (band[p] === 255) {
            inside++;
            diffRgba[o] = 255; diffRgba[o + 1] = 0; diffRgba[o + 2] = 0; diffRgba[o + 3] = 255;
          } else {
            outside++;
            diffRgba[o] = 0; diffRgba[o + 1] = 0; diffRgba[o + 2] = 255; diffRgba[o + 3] = 255;
          }
        }
        const diffPng = await sharp(Buffer.from(diffRgba), { raw: { width: c.pageW, height: c.pageH, channels: 4 } }).png().toBuffer();
        const acceptedPath = join(projDir, 'assets', 'cleanup', 'accepted', pageId, art.id + '.png');
        const nameBase = call === 1 ? c.id.toLowerCase() : c.id.toLowerCase() + '.b';
        entries.push({
          id: c.id, call, outcome,
          report: {
            affectedPx: report ? report.affectedPx ?? null : null,
            outsidePx: report ? report.outsidePx ?? null : null,
            bandPx: report ? report.bandPx ?? null : null,
            maxChannelErr: report ? report.maxChannelErr ?? null : null,
            identityProven: report ? report.identityProven ?? null : null,
            previousAcceptedArtifactId: spec.expect.supersedesFirst ? 'first' : null,
          },
          recount: { insidePx: inside, outsidePx: outside },
          triptych: {
            base: nameBase + '.png',
            diff: nameBase + '.diff.png',
          },
          integrity: { imageUnchanged: true, dbUnchanged: null, treeUnchanged: null },
        });
        images.push({
          nameBase,
          w: c.pageW, h: c.pageH,
          baseB64: readFileSync(join(CORPUS_DIR, c.pageFile)).toString('base64'),
          candidateB64: readFileSync(candPath).toString('base64'),
          acceptedB64: readFileSync(acceptedPath).toString('base64'),
          diffB64: diffPng.toString('base64'),
        });
      }
    } finally {
      db.close();
      rmSync(projDir, { recursive: true, force: true });
    }
  }
  console.log(JSON.stringify({
    engineVersion: COMPOSITION_ENGINE_VERSION,
    corpusManifestVersion: MANIFEST.version,
    entries,
    images,
  }));
})().catch((e) => { console.error(e); process.exit(1); });
`;

const EVAL_SRC =
  'import * as ENGINE from ' + JSON.stringify(ENGINE_URL) + ';\n' +
  'import * as STORE from ' + JSON.stringify(STORE_URL) + ';\n' +
  'import { COMPOSITION_ENGINE_VERSION } from ' + JSON.stringify(CONTRACT_URL) + ';\n' +
  'const MANIFEST_PATH = ' + JSON.stringify(MANIFEST_PATH) + ';\n' +
  'const CORPUS_DIR = ' + JSON.stringify(CORPUS_DIR) + ';\n' +
  'const SCHEMA_PATH = ' + JSON.stringify(SCHEMA_PATH) + ';\n' +
  'const REFUSAL_CODES = ' + JSON.stringify(REFUSAL_CODES) + ';\n' +
  EVAL_BODY;

/** تمريرة تقييم واحدة — مرآة المولّد الذهبي (TSX_TSCONFIG_PATH حصراً). */
function runEvalPass() {
  return execFileSync('npx', ['tsx', '-e', EVAL_SRC], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    env: { ...process.env, TSX_TSCONFIG_PATH: join(ROOT, 'tsconfig.node.json') },
  });
}

/** تحقق سلسلة المجموعة: بصمات القرص = بصمات البيان حرفياً. */
function verifyCorpusIntegrity(manifest) {
  const problems = [];
  for (const c of manifest.cases) {
    if (sha256File(join(CORPUS_DIR, c.pageFile)) !== c.pageSha256) {
      problems.push(`${c.id}: بصمة الأساس على القرص تخالف البيان`);
    }
    if (sha256File(join(CORPUS_DIR, c.candidateFile)) !== c.candidateSha256) {
      problems.push(`${c.id}: بصمة المرشح على القرص تخالف البيان`);
    }
    if (c.followUp && sha256File(join(CORPUS_DIR, c.followUp.candidateFile)) !== c.followUp.candidateSha256) {
      problems.push(`${c.id}: بصمة نداء المتابعة على القرص تخالف البيان`);
    }
    if (c.maskDoc && sha256File(join(CORPUS_DIR, c.maskDoc.file)) !== c.maskDoc.sha256) {
      problems.push(`${c.id}: بصمة القناع على القرص تخالف البيان`);
    }
  }
  return problems;
}

/** حرّاس الترتيب/العدد — مرآة المولّد الذهبي حرفياً. */
function verifyOrderGuards(manifest) {
  const problems = [];
  if (manifest.caseCount !== CASE_COUNT) problems.push(`caseCount=${manifest.caseCount} ≠ ${CASE_COUNT}`);
  if (manifest.callCount !== CALL_COUNT) problems.push(`callCount=${manifest.callCount} ≠ ${CALL_COUNT}`);
  if (manifest.cases.length !== CASE_COUNT) problems.push(`عدد الحالات ${manifest.cases.length} ≠ ${CASE_COUNT}`);
  for (let i = 0; i < CASE_COUNT; i++) {
    if (manifest.cases[i] && manifest.cases[i].id !== EXPECTED_CASE_ORDER[i]) {
      problems.push(`ترتيب الحالات انحرف عند ${i}: ${manifest.cases[i] ? manifest.cases[i].id : 'مفقودة'} ≠ ${EXPECTED_CASE_ORDER[i]}`);
    }
  }
  if (manifest.outcomeTally.accept !== OUTCOME_TALLY.accept || manifest.outcomeTally.refuse !== OUTCOME_TALLY.refuse) {
    problems.push(`outcomeTally=${JSON.stringify(manifest.outcomeTally)} ≠ المجمد`);
  }
  for (const [code, count] of Object.entries(CODE_TALLY)) {
    if ((manifest.codeTally?.[code] ?? 0) !== count) {
      problems.push(`codeTally.${code}=${manifest.codeTally?.[code] ?? 0} ≠ ${count} (المجمد)`);
    }
  }
  return problems;
}

/**
 * بوابة النزاهة — أي خرق يُرفض الدليل كله ولا يُكتب أي ملف:
 * - القبول: خارج النطاق = 0 من الطرفين (تقرير المحرك + إعادة العد بالمرآة).
 * - الرفض: الرمز حرفياً + الصورة لم تتغير (مرشح/قاعدة/شجرة كلها قبل ≡ بعد).
 */
function integrityGate(ev, manifest) {
  const failures = [];
  if (ev.entries.length !== CALL_COUNT) {
    failures.push(`عدد مقادير التقييم ${ev.entries.length} ≠ ${CALL_COUNT}`);
    return failures;
  }
  const expected = [];
  for (const c of manifest.cases) {
    // حقول التوقع مفكّكة (نفس اصطياد تداخل {id,call,exp} في الذهب).
    expected.push({ id: c.id, call: 1, ...c.expect });
    if (c.followUp) expected.push({ id: c.id, call: 2, ...c.followUp.expect });
  }
  for (let i = 0; i < ev.entries.length; i++) {
    const en = ev.entries[i];
    const exp = expected[i];
    if (!en || !exp || en.id !== exp.id || en.call !== exp.call) {
      failures.push(`ترتيب المقادير انحرف عند ${i}`);
      continue;
    }
    const tag = `${en.id}#${en.call}`;
    if (en.outcome !== exp.outcome) {
      failures.push(`${tag}: الاتجاه ${en.outcome} ≠ المتوقع ${exp.outcome} — لا دليل`);
      continue;
    }
    if (en.outcome === 'refuse') {
      if (en.code !== exp.code) {
        failures.push(`${tag}: رمز فعلي ${en.code} ≠ المتوقع ${exp.code}`);
        continue;
      }
      const pin = en.integrity ?? {};
      if (pin.imageUnchanged !== true) failures.push(`${tag}: حالة رفض غيّرت صورتها — المرشح ليس كما كان`);
      if (pin.dbUnchanged !== true) failures.push(`${tag}: حالة رفض كتبت في القاعدة`);
      if (pin.treeUnchanged !== true) failures.push(`${tag}: حالة رفض غيّرت شجرة الملفات`);
      continue;
    }
    if ((en.report?.outsidePx ?? null) !== 0) {
      failures.push(`${tag}: خارج النطاق ${en.report?.outsidePx} ≠ 0 — لا كتابة دليل`);
    }
    if ((en.recount?.outsidePx ?? null) !== 0) {
      failures.push(`${tag}: إعادة العد بالمرآة خارج=${en.recount?.outsidePx} ≠ 0`);
    }
    if ((en.report?.outsidePx ?? null) !== (en.recount?.outsidePx ?? null)) {
      failures.push(`${tag}: تقرير المحرك وإعادة العد يختلفان في الخارج`);
    }
    if ((en.report?.affectedPx ?? null) !== exp.affectedPx) {
      failures.push(`${tag}: affectedPx=${en.report?.affectedPx} ≠ المتوقع ${exp.affectedPx}`);
    }
  }
  return failures;
}

/** تقرير لكل نداء — يُطبع دائماً. */
function printReport(ev) {
  console.log('id#call    | outcome | code                       | affectedPx | outsidePx | identity | image');
  for (const e of ev.entries) {
    const code = e.outcome === 'refuse' ? e.code ?? '—' : '—';
    const affected = e.outcome === 'accept' ? e.report?.affectedPx ?? '—' : '—';
    const outside = e.outcome === 'accept' ? e.report?.outsidePx ?? '—' : '—';
    const identity = e.outcome === 'accept' ? String(e.report?.identityProven ?? '—') : '—';
    const img = e.outcome === 'refuse'
      ? (e.integrity?.imageUnchanged && e.integrity?.dbUnchanged && e.integrity?.treeUnchanged ? '✓unchanged' : '✗CHANGED')
      : '—';
    console.log(
      `${(e.id + '#' + e.call).padEnd(10)} | ${e.outcome.padEnd(7)} | ${code.padEnd(26)} | ` +
        `${String(affected).padStart(10)} | ${String(outside).padStart(9)} | ${identity.padEnd(8)} | ${img}`,
    );
  }
}

/** ثلاثية [الأساس | المرشح | المقبول] بفاصل 8px (مرآة bg-evidence — التركيب
 *  بحجم كامل أولاً ثم لا تصغير: 320×240 صغيرة أصلاً). */
async function composeTriptych(img) {
  const totalW = 3 * img.w + 2 * SEPARATOR_PX;
  return sharp({ create: { width: totalW, height: img.h, channels: 4, background: '#1b1b1b' } })
    .composite([
      { input: Buffer.from(img.baseB64, 'base64'), left: 0, top: 0 },
      { input: Buffer.from(img.candidateB64, 'base64'), left: img.w + SEPARATOR_PX, top: 0 },
      { input: Buffer.from(img.acceptedB64, 'base64'), left: 2 * (img.w + SEPARATOR_PX), top: 0 },
    ])
    .png()
    .toBuffer();
}

async function main() {
  const manifest = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
  const orderProblems = verifyOrderGuards(manifest);
  if (orderProblems.length > 0) {
    console.error('composition-evidence: رفض — حرّاس الترتيب/العدد انكسروا:');
    for (const p of orderProblems) console.error(`  ✗ ${p}`);
    process.exit(1);
  }
  const corpusProblems = verifyCorpusIntegrity(manifest);
  if (corpusProblems.length > 0) {
    console.error('composition-evidence: رفض — سلسلة المجموعة مكسورة (القرص ≠ البيان):');
    for (const p of corpusProblems) console.error(`  ✗ ${p}`);
    process.exit(1);
  }

  const ev = JSON.parse(runEvalPass());
  const failures = integrityGate(ev, manifest);
  printReport(ev);
  if (failures.length > 0) {
    console.error(`composition-evidence: رفض — ${failures.length} خرق في بوابة النزاهة (لم يُكتب أي ملف):`);
    for (const f of failures) console.error(`  ✗ ${f}`);
    process.exit(1);
  }

  // ---- كل البوابات خضراء → التأليف ثم الكتابة (لا كتابة جزئية) ----
  mkdirSync(EVIDENCE_OUT, { recursive: true });
  const accepts = ev.entries.filter((e) => e.outcome === 'accept');
  const artifacts = [];
  for (const img of ev.images) {
    writeFileSync(join(EVIDENCE_OUT, img.nameBase + '.png'), await composeTriptych(img));
    writeFileSync(join(EVIDENCE_OUT, img.nameBase + '.diff.png'), Buffer.from(img.diffB64, 'base64'));
    artifacts.push(img.nameBase + '.png', img.nameBase + '.diff.png');
  }
  const evidence = {
    version: 1,
    engineVersion: ev.engineVersion,
    corpusManifestVersion: ev.corpusManifestVersion,
    cases: accepts,
    integrity: {
      law: 'any accept with outside!=0 refuses the whole write; any refusal that altered its image (db file sha256 + project file-tree fingerprint + candidate file-bytes sha256) refuses it too',
      refusals: ev.entries.filter((e) => e.outcome === 'refuse'),
    },
  };
  writeFileSync(join(EVIDENCE_OUT, 'evidence.json'), JSON.stringify(evidence, null, 2) + '\n');

  const refused = ev.entries.length - accepts.length;
  console.log(
    `composition-evidence: ✓ ${artifacts.length} ملف (ثلاثية + خريطة فروق لكل قبول) + evidence.json — ` +
      `${ev.entries.length} نداء (${accepts.length} قبول + ${refused} رفض أميناً مثبَّتاً) · engine ${ev.engineVersion} · عطلة v${ev.corpusManifestVersion}`,
  );
  console.log(`المخرجات: ${EVIDENCE_OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
