// ═══════════════════════════════════════════════════════════════════════════
// STAGE 05 · PHASE 13 (FR-T5-009 · صف 15 من مصفوفة القبول) · gen-composition-golden.mjs
// مولّد العطلة الذهبية لمحرك التركيب غير الإتلافي — بصمات sha256 فوق بايتات
// RGBA الخام للمرشح والمقبول (قانون P08: حاوية PNG لا تُثبَّت أبداً).
//
// الآلية (مرآة gen-background-restoration-golden.mjs حرفياً): القيم المتوقعة
// يحسبها تقييم TS مضمّن يستورد المحرك الحي src/main/services/cleaning/
// composition.ts (runCompositionAccept — الباب الأمامي للقبول) والعقد الحي
// (COMPOSITION_ENGINE_VERSION من src/shared/cleaning/composition.ts) ومخزن
// P05 الحي (src/main/services/cleaning/cleanupStore.ts: insertCleanupJob ·
// setCleanupJobStatus · storeCleanupArtifact · insertMaskDocument ·
// insertMaskVersion) عبر مسارات file:// ويُشغَّل بـ
// execFileSync('npx', ['tsx', '-e', SRC]). التحقق المزدوج: التقييم كله
// يُشغَّل مرتين ويُطالب بتطابق stdout بتّياً — أي انزياح يُرمى ولا يُكتب ذهبي.
//
// ⚠ درس البنية المحروق (موثّق في gen-text-removal-golden.mjs:15-18): علم
// --tsconfig CLI يشنّق في هذه البيئة بينما متغير البيئة TSX_TSCONFIG_PATH
// يعمل — نستخدمه حصراً ولا نمرر العلم إطلاقاً.
//
// دورة الحياة الكاملة لا القلب: لكل حالة من حالات tests/fixtures/corpus/
// composition/manifest.json يُقلَب قاعدة مشروع حقيقي في دليل مؤقت (مخطط
// المستودع الحي src/main/db/schema.sql حرفياً عبر better-sqlite3): نسخ صفحة
// الأساس إلى pages/<page>، صف pages {width, height, hash: sha256(الملف)}،
// صف regions من البيان (بأعلامه: ghost/regionRowShiftPx/locked/neighbor)،
// مستند القناع إن لزم (insertMaskDocument + insertMaskVersion — قناع النسخة
// kind='clean' وقناع الحماية kind='protect'، مرآة loadProtectMasks)، ثم
// المهمة بدورة كاملة (insertCleanupJob→RUNNING→storeCleanupArtifact→
// CANDIDATE→REVIEW_REQUIRED حيث تقتضي الحالة) وطلبها يحمل لقطة الإرسال
// {zone:'region', regionId, regionType, bbox, polygon, locked,
//  maskDocumentId, maskVersion, bounds, engineVersion, method} (مرآة
// buildRequestSnapshot في P12). التحوير المطلوب يُطبَّق قبل النداء:
// CP-14 بقلب أول خانة سداسية من sha256 صف المصنوع (candidateShaTampered).
//
// النداء: runCompositionAccept(db, projectDir, artifactId, input, deps) —
// الرفض يُصنَّف من ناتج المحرك بأي شكل قدمه (قيمة مرجعة ok:false برمز، أو
// رمي برسالة مصنَّفة): أول رمز من اتحاد الـ17 يظهر في النص هو الحكم.
//
// التثبيت ثنائي الاتجاه للرفض (صفر كتابة): بصمة ملف قاعدة البيانات + شجرة
// ملفات المشروع كاملة (قائمة مسارات + بصمات) + بصمة RGBA الخام للمرشح —
// قبل النداء ≡ بعده حرفياً، وإلا فشل البوابة ولا يُكتب ذهبي. القبول يُثبَّت
// من الطرفين كذلك: affectedPx من تقرير المحرك == العدّ التحليلي في بيان
// المجموعة (المرآة الرباعية: مولّد/عقد/محرك/توأم) == إعادة العد داخل التقييم
// (نسخة رياضيات النطاق المترجمة هنا)، وbandPx/maxChannelErr كذلك، و
// identityProven == true (بوابة الهوية اجتازت: compositeBand ≡ المرشح بتّياً —
// دلالة العقد الحي)، وبصمة المقبول من القرص ==
// بصمة المرشح (هوية المركّب — backstop COMPOSITE_IDENTITY_BROKEN)، و
// previousAcceptedArtifactId للنداء الثاني لCP-15 == معرف القبول الأول
// (يُطبع كرمز 'first' — المعرفات المولدة عشوائياً لا تدخل الناتج قطعاً
// لئلا تنكسر التمريرتان) مع توثيق الإزاحة عند (page,role): صف الأول
// superseded_by == معرف الثاني.
//
// لدغات الطفر الأربع قبل أي كتابة (إشعال البوابات عمداً فوق نتائج حقيقية —
// أي لدغة لم تُشعل ⇒ فشل ذاتي والخروج 1؛ ذهبي ببوابة خرقاء لا يُكتب):
// (1) تحوير affectedPx لCP-01 (+1) ⇒ بوابة العدّ التحليلي.
// (2) قلب outcome لCP-01 إلى refuse ⇒ بوابة الاتجاه.
// (3) قلب code لCP-05 إلى REGION_LOCKED ⇒ بوابة الرمز الحرفي.
// (4) حذف identityProven من CP-04 ⇒ بوابة الهوية (identityProven===true وجوباً).
//
// إصدارات مقفلة في الملف: engine (العقد الحي) + sharp + vips + بيان المجموعة.
//
// التشغيل من جذر المستودع بعد هبوط المحرك:  node scripts/gen-composition-golden.mjs
// ═══════════════════════════════════════════════════════════════════════════
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const CORPUS_DIR = join(ROOT, 'tests', 'fixtures', 'corpus', 'composition');
const MANIFEST_PATH = join(CORPUS_DIR, 'manifest.json');
const FIXTURE = join(ROOT, 'tests', 'fixtures', 'cleaning', 'composition-golden.json');
const ENGINE_URL = pathToFileURL(join(ROOT, 'src', 'main', 'services', 'cleaning', 'composition.ts')).href;
const CONTRACT_URL = pathToFileURL(join(ROOT, 'src', 'shared', 'cleaning', 'composition.ts')).href;
const STORE_URL = pathToFileURL(join(ROOT, 'src', 'main', 'services', 'cleaning', 'cleanupStore.ts')).href;
const SCHEMA_PATH = join(ROOT, 'src', 'main', 'db', 'schema.sql');

const STAMP = 'P13 fixed-stamp (deterministic — no live clock)';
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
const NOTE =
  'raw-RGBA law: sha256 over raw RGBA bytes only — the stored candidate/accepted PNGs are decoded back ' +
  '(lossless) and hashed over their raw bytes; the PNG container never enters the hash (P08 law). ' +
  'Coverage: the full tests/fixtures/corpus/composition/ corpus (16 cases / 17 calls) through the LIVE ' +
  'front door runCompositionAccept(db, projectDir, artifactId, input, deps) on a real per-case project DB ' +
  '(src/main/db/schema.sql verbatim) with the full P05 store lifecycle (insertCleanupJob → RUNNING → ' +
  'storeCleanupArtifact → CANDIDATE → REVIEW_REQUIRED where required). Refusals are TWO-SIDED pinned: ' +
  'db-file sha256 + full project file-tree fingerprint (paths+sha256) + candidate file-bytes sha256 before ' +
  'the call ≡ after it (zero writes). Accepts are pinned against the corpus manifest analytic counts ' +
  '(four-way mirror: corpus-generator/pure-node/engine/TS-twin) AND an in-eval recount, with ' +
  'acceptedRgba == candidateRgba (composite identity backstop) and identityProven === true for every ' +
  'accept (the engine proves compositeBand == candidate bit-exact; CP-04 the vacuous identity accept lands with affectedPx=0). ' +
  'Random generated ids (artifact/version ids, live timestamps) never enter the output — deterministic ' +
  'tokens only (previousAcceptedArtifactId: "first"), so the two tsx-eval passes compare bit-exact.';

// ── تقييم TS مضمّن: يستورد المحرك والعقد والمخزن الحية ويطبع JSON نقياً ──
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

  // ══ مرايا هندسة النطاق (مرآة tests/helpers/compositionZones.ts + مولّد المجموعة —
  // ══ معاد تنفيذها: التقييم ذاتي الاحتواء — القانون 5).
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
  function diffStats(base, cand, w, h, band) {
    let count = 0, outsideCount = 0, maxChannelErr = 0;
    for (let p = 0; p < w * h; p++) {
      const o = p * 4;
      const dr = Math.abs(base[o] - cand[o]);
      const dg = Math.abs(base[o + 1] - cand[o + 1]);
      const db = Math.abs(base[o + 2] - cand[o + 2]);
      const da = Math.abs(base[o + 3] - cand[o + 3]);
      if (dr === 0 && dg === 0 && db === 0 && da === 0) continue;
      count++;
      const err = Math.max(dr, dg, db, da);
      if (err > maxChannelErr) maxChannelErr = err;
      if (band && band[p] !== 255) outsideCount++;
    }
    return { count, outsideCount, maxChannelErr };
  }
  async function decodeRgba(bytes) {
    const { data, info } = await sharp(Buffer.from(bytes)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    if (info.channels !== 4) throw new Error('golden.decodeRgba: القنوات ' + info.channels + ' ≠ 4');
    return { width: info.width, height: info.height, rgba: new Uint8Array(data) };
  }
  async function decodeMaskAlpha(bytes) {
    // قناع النسخة/الحماية: RGB=255 والقيمة في ALPHA حصراً (مرآة maskToPng)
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
  function hexOk(v) { return typeof v === 'string' && /^[0-9a-f]{64}$/.test(v); }

  const calls = [];
  for (const c of MANIFEST.cases) {
    const pageId = 'page-' + c.id.toLowerCase();
    const projDir = mkdtempSync(join(tmpdir(), 'cp-golden-'));
    mkdirSync(join(projDir, 'pages'), { recursive: true });
    const pageRel = 'pages/' + c.pageFile;
    copyFileSync(join(CORPUS_DIR, c.pageFile), join(projDir, pageRel));
    const dbPath = join(projDir, 'project.db');
    const db = new Database(dbPath);
    db.exec(SCHEMA_SQL);
    db.prepare('INSERT INTO chapters (id, title, sort_order, mode) VALUES (?, ?, 0, NULL)')
      .run('ch-cp', 'عطلة تركيب الصف 15');
    const pageHash = sha256(readFileSync(join(projDir, pageRel)));
    db.prepare(
      'INSERT INTO pages (id, chapter_id, sort_order, file_name, original_path, width, height, hash, mode, status) ' +
      "VALUES (?, 'ch-cp', 0, ?, ?, ?, ?, ?, NULL, 'imported')",
    ).run(pageId, c.pageFile, pageRel, c.pageW, c.pageH, pageHash);

    // ══ صفوف المناطق: الهدف (بأعلامه) + الجار المقفل إن وجد ══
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
    // منطقة نداء المتابعة (CP-15 الثاني) — بدونه يرفض النداء الثاني REGION_NOT_FOUND
    // (اصطياد التشغيل الأول للذهب بعد إلحاق followUp بالبيان).
    if (c.followUp && !c.followUp.region.ghost) {
      insRegion.run(c.followUp.region.id, pageId, c.followUp.region.type,
        JSON.stringify(c.followUp.region.bbox),
        c.followUp.region.polygon ? JSON.stringify(c.followUp.region.polygon) : null,
        c.followUp.region.locked ?? 0);
    }

    // ══ مستندات الأقنعة: نسخة (kind='clean') أو حماية (kind='protect') ══
    let copyMask = null; // { docId, versionId, png, alpha, paintedPx }
    if (c.maskDoc && c.maskDoc.kind === 'copy') {
      const docId = 'mdoc-' + c.id.toLowerCase() + '-copy';
      const png = readFileSync(join(CORPUS_DIR, c.maskDoc.file));
      STORE.insertMaskDocument(db, {
        id: docId, pageId, regionId: c.region.ghost ? null : c.region.id, kind: 'clean',
        imageHash: pageHash, width: c.pageW, height: c.pageH,
      });
      const ver = STORE.insertMaskVersion(db, projDir, {
        documentId: docId, version: 1, png,
        width: c.pageW, height: c.pageH,
        sourceImageHash: pageHash, sourceWidth: c.pageW, sourceHeight: c.pageH,
        strokes: [], paintedPx: c.maskDoc.paintedPx, author: 'user',
      });
      copyMask = { docId, versionId: ver.id, png, alpha: await decodeMaskAlpha(png) };
    }
    if (c.maskDoc && c.maskDoc.kind === 'protect') {
      const docId = 'mdoc-' + c.id.toLowerCase() + '-protect';
      const png = readFileSync(join(CORPUS_DIR, c.maskDoc.file));
      STORE.insertMaskDocument(db, {
        id: docId, pageId, regionId: c.region.ghost ? null : c.region.id, kind: 'protect',
        imageHash: pageHash, width: c.pageW, height: c.pageH,
      });
      STORE.insertMaskVersion(db, projDir, {
        documentId: docId, version: 1, png,
        width: c.pageW, height: c.pageH,
        sourceImageHash: pageHash, sourceWidth: c.pageW, sourceHeight: c.pageH,
        strokes: [], paintedPx: c.maskDoc.paintedPx, author: 'user',
      });
    }

    // ══ النداءات: الأساسي ثم نداء المتابعة (CP-15) ══
    const callSpecs = c.followUp
      ? [{ spec: c, call: 1, jobId: 'job-' + c.id.toLowerCase() + '-a' },
         { spec: c.followUp, call: 2, jobId: 'job-' + c.id.toLowerCase() + '-b' }]
      : [{ spec: c, call: 1, jobId: 'job-' + c.id.toLowerCase() }];
    let firstArtifactId = null;
    try {
      for (const { spec, call, jobId } of callSpecs) {
        // لقطة الإرسال (مرآة buildRequestSnapshot في P12) — هندسة البيان الأصلية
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
        // الدورة القانونية الكاملة (آلة STATUS_TRANSITIONS المجمدة: PENDING→READY→RUNNING
        // — القفز PENDING>RUNNING كانت ترميها الآلة في التشغيل الأول للذهبي).
        STORE.setCleanupJobStatus(db, jobId, 'READY');
        STORE.setCleanupJobStatus(db, jobId, 'RUNNING');
        const candBytes = readFileSync(join(CORPUS_DIR, spec.candidateFile));
        const art = STORE.storeCleanupArtifact(db, projDir, {
          jobId, pageId, regionId: spec.region.id, role: 'clean',
          png: candBytes, width: spec.candidateW, height: spec.candidateH,
          inputHash: c.inputHashOverride ?? pageHash,
          maskVersionId: copyMask && call === 1 ? copyMask.versionId : null,
          providerId: null,
        });
        STORE.setCleanupJobStatus(db, jobId, 'CANDIDATE');
        if (spec.jobStatus === 'REVIEW_REQUIRED') STORE.setCleanupJobStatus(db, jobId, 'REVIEW_REQUIRED');
        if (spec.candidateShaTampered) {
          db.prepare('UPDATE cleanup_artifacts SET sha256 = ? WHERE id = ?').run(flipHexByte(art.sha256), art.id);
        }

        // ══ بصمات ما قبل النداء + إعادة العد بمرايا التقييم ══
        const candPath = join(projDir, 'assets', 'cleanup', 'candidates', jobId, pageId + '.png');
        const pageRgba = await decodeRgba(readFileSync(join(projDir, pageRel)));
        const pageRgbaSha256 = sha256(pageRgba.rgba);
        // CP-13: المرشح المبتور لا يُفك — تثبيت بصمة الملف (لا فك) هو القابل للتطبيق;
        // CP-06: يُفك بأبعاد 319×240 — إعادة العد تُتخطى لاختلاف الأبعاد (العيب نفسه هو الحالة).
        const candFileBytesBefore = readFileSync(candPath);
        const candFileShaBefore = sha256(candFileBytesBefore);
        let candRgbaBefore = null;
        try { candRgbaBefore = await decodeRgba(candFileBytesBefore); } catch (e) { candRgbaBefore = null; }
        const maskAlpha = copyMask && call === 1 ? copyMask.alpha : null;
        const band = unionBand(c.pageW, c.pageH, {
          polygon: spec.region.polygon, bbox: spec.region.bbox, maskAlpha,
        });
        let bandPx = 0;
        for (let i = 0; i < band.length; i++) if (band[i] === 255) bandPx++;
        let stats = null;
        if (candRgbaBefore && candRgbaBefore.width === c.pageW && candRgbaBefore.height === c.pageH) {
          stats = diffStats(pageRgba.rgba, candRgbaBefore.rgba, c.pageW, c.pageH, band);
        }
        const dbShaBefore = sha256(readFileSync(dbPath));
        const treeBefore = treeFingerprint(projDir);

        // ══ النداء الحي — الرفض يُصنَّف من أي شكل قدّمه المحرك ══
        let historyOrdinal = 0;
        const writeHistory = (dbHandle, entry) => {
          const e = entry && typeof entry === 'object' ? entry : {};
          // المعرّف يميَّز بالنداء — تصفير historyOrdinal لكل نداء كان يولّد نفس
          // معرّف نداء الأول فيصطدم بقيد PRIMARY KEY (اصطياد التشغيل الأول).
          const id = typeof e.id === 'string' ? e.id : 'hist-' + pageId + '-c' + call + '-' + historyOrdinal;
          const kind = typeof e.kind === 'string' ? e.kind : 'cleanup:accept';
          const actor = typeof e.actor === 'string' ? e.actor : 'user';
          const label = typeof e.label === 'string' ? e.label : 'composition:' + kind;
          const payload = e.payload !== undefined ? JSON.stringify(e.payload) : JSON.stringify({ source: 'composition-golden' });
          const inverse = e.inverse !== undefined ? JSON.stringify(e.inverse) : JSON.stringify({ source: 'composition-golden' });
          const ts = typeof e.ts === 'number' ? e.ts : 0;
          const revision = typeof e.revision === 'number' ? e.revision : historyOrdinal;
          dbHandle.prepare(
            'INSERT INTO history (id, page_id, kind, payload, inverse, label, actor, provider_id, ts, revision) ' +
            'VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)',
          ).run(id, pageId, kind, payload, inverse, label, actor, ts, revision);
          historyOrdinal++;
          return historyOrdinal;
        };
        const input = {
          reviewer: 'user', reason: 'composition-golden',
          issues: [{ kind: 'edge-artifact', severity: 'info', note: 'composition-golden' }],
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

        // ══ بصمات ما بعد النداء ══
        const dbShaAfter = sha256(readFileSync(dbPath));
        const treeAfter = treeFingerprint(projDir);
        const candFileShaAfter = sha256(readFileSync(candPath));
        let candRgbaShaAfter = null;
        try { candRgbaShaAfter = sha256((await decodeRgba(readFileSync(candPath))).rgba); } catch (e) { candRgbaShaAfter = null; }

        const record = {
          id: c.id,
          call,
          outcome,
          code: outcome === 'refuse' ? code : null,
          candidateFileSha256: candFileShaAfter,
          candidateRgbaSha256: candRgbaShaAfter,
          refusalPin: outcome === 'refuse' ? {
            dbUnchanged: dbShaAfter === dbShaBefore,
            treeUnchanged: treeAfter === treeBefore,
            candidateUnchanged: candFileShaAfter === candFileShaBefore,
          } : null,
          reviewRowExists: false,
          historyRowExists: false,
          historyKind: null,
        };
        if (outcome === 'accept') {
          const report = result && typeof result === 'object' && result.report ? result.report : null;
          const acceptedPath = join(projDir, 'assets', 'cleanup', 'accepted', pageId, art.id + '.png');
          const acceptedRgba = await decodeRgba(readFileSync(acceptedPath));
          const reviewRows = db.prepare('SELECT decision FROM cleanup_reviews WHERE artifact_id = ?').all(art.id);
          const histRows = db.prepare('SELECT kind FROM history WHERE page_id = ?').all(pageId);
          const acceptHist = histRows.filter((r) => r.kind === 'cleanup:accept');
          record.affectedPx = report ? report.affectedPx ?? null : null;
          record.outsidePx = report ? report.outsidePx ?? null : null;
          record.bandPx = report ? report.bandPx ?? null : null;
          record.maxChannelErr = report ? report.maxChannelErr ?? null : null;
          record.pageRgbaSha256 = pageRgbaSha256;
          record.acceptedRgbaSha256 = sha256(acceptedRgba.rgba);
          record.identityProven = report ? report.identityProven ?? null : null;
          record.recount = {
            affectedPx: stats.count, outsidePx: stats.outsideCount,
            bandPx, maxChannelErr: stats.maxChannelErr,
          };
          const prev = result && typeof result === 'object' && 'previousAcceptedArtifactId' in result
            ? result.previousAcceptedArtifactId ?? null
            : null;
          if (spec.expect.supersedesFirst && firstArtifactId !== null) {
            const firstRow = db.prepare('SELECT superseded_by FROM cleanup_artifacts WHERE id = ?').get(firstArtifactId);
            record.previousAcceptedArtifactId = prev === firstArtifactId ? 'first' : 'MISMATCH';
            record.previousAcceptedVerified = prev === firstArtifactId;
            record.supersededBySecond = Boolean(firstRow && firstRow.superseded_by === art.id);
          } else {
            record.previousAcceptedArtifactId = prev === null ? null : 'MISMATCH';
            record.previousAcceptedVerified = prev === null;
            record.supersededBySecond = null;
          }
          record.reviewRowExists = reviewRows.length > 0;
          record.historyRowExists = acceptHist.length > 0;
          record.historyKind = acceptHist.length > 0 ? 'cleanup:accept' : null;
          if (firstArtifactId === null) firstArtifactId = art.id;
        }
        calls.push(record);
      }
    } finally {
      db.close();
      rmSync(projDir, { recursive: true, force: true });
    }
  }
  console.log(JSON.stringify({
    engineVersion: COMPOSITION_ENGINE_VERSION,
    sharpVersion: sharp.versions.sharp,
    vipsVersion: sharp.versions.vips,
    corpusManifestVersion: MANIFEST.version,
    calls,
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

/**
 * تمريرة تقييم واحدة — مرآة gen-background-restoration-golden.mjs:302-314 حرفياً:
 * TSX_TSCONFIG_PATH (متغير بيئة) بدل علم --tsconfig (الذي يشنّق هنا) — المحرك
 * أول وحدة تُحمّل عبر eval يمتد فيها استيراد اسمي (@shared/*).
 */
function runEvalPass() {
  return execFileSync('npx', ['tsx', '-e', EVAL_SRC], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    env: { ...process.env, TSX_TSCONFIG_PATH: join(ROOT, 'tsconfig.node.json') },
  });
}

const sha256File = (abs) => createHash('sha256').update(readFileSync(abs)).digest('hex');

/** تحقق سلسلة المجموعة: بصمات القرص = بصمات البيان حرفياً (أساس/مرشح/قناع). */
function verifyCorpusIntegrity(manifest) {
  const problems = [];
  for (const c of manifest.cases) {
    if (sha256File(join(CORPUS_DIR, c.pageFile)) !== c.pageSha256) {
      problems.push(`${c.id}: بصمة الأساس على القرص تخالف البيان (${c.pageFile})`);
    }
    if (sha256File(join(CORPUS_DIR, c.candidateFile)) !== c.candidateSha256) {
      problems.push(`${c.id}: بصمة المرشح على القرص تخالف البيان (${c.candidateFile})`);
    }
    if (c.followUp && sha256File(join(CORPUS_DIR, c.followUp.candidateFile)) !== c.followUp.candidateSha256) {
      problems.push(`${c.id}: بصمة نداء المتابعة على القرص تخالف البيان`);
    }
    if (c.maskDoc && sha256File(join(CORPUS_DIR, c.maskDoc.file)) !== c.maskDoc.sha256) {
      problems.push(`${c.id}: بصمة القناع على القرص تخالف البيان (${c.maskDoc.file})`);
    }
  }
  return problems;
}

/** حرّاس الترتيب/العدد/التعداد المجمد — مرآة مولّد المجموعة. */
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
    problems.push(`outcomeTally=${JSON.stringify(manifest.outcomeTally)} ≠ المجمد ${JSON.stringify(OUTCOME_TALLY)}`);
  }
  for (const [code, count] of Object.entries(CODE_TALLY)) {
    if ((manifest.codeTally?.[code] ?? 0) !== count) {
      problems.push(`codeTally.${code}=${manifest.codeTally?.[code] ?? 0} ≠ ${count} (المجمد)`);
    }
  }
  return problems;
}

/** قائمة النداءات المتوقعة بترتيب البيان (الحالة ثم نداء المتابعة) —
 *  حقول التوقع مفكّكة في العنصر نفسه (outcome/code/affectedPx/...) — كان
 *  التداخل {id,call,exp} يترك exp.outcome معدوماً في كل المقارنات (اصطياد
 *  التشغيل الأول). */
function expectedCalls(manifest) {
  const out = [];
  for (const c of manifest.cases) {
    out.push({ id: c.id, call: 1, ...c.expect });
    if (c.followUp) out.push({ id: c.id, call: 2, ...c.followUp.expect });
  }
  return out;
}

/**
 * بوابة النزاهة — كل شرط رفض موثّق (لا يُكتب ذهبي عند أي خرق ولا تُضعَّف بوابة):
 * - القبول: affectedPx من تقرير المحرك == العدّ التحليلي في البيان (المرآة
 *   الرباعية) == إعادة العد داخل التقييم؛ outsidePx===0 من الطرفين؛ bandPx/
 *   maxChannelErr == إعادة العد؛ بصمات سداسية سليمة؛ المقبول ≡ المرشح
 *   (هوية المركّب)؛ identityProven === true (بوابة الهوية: compositeBand ≡ المرشح)؛ previousAccepted
 *   حرفياً (null | 'first' مع تحقق المعرف)؛ الإزاحة عند (page,role) موثقة
 *   (superseded_by)؛ صفوف المراجعة/التاريخ لازمة وkind='cleanup:accept'.
 * - الرفض: الرمز حرفياً من البيان + تثبيت ثنائي الاتجاه (قاعدة بيانات + شجرة
 *   ملفات + بصمة المرشح قبل ≡ بعد) + صفر مراجعة/تاريخ.
 */
function integrityGate(ev, manifest) {
  const failures = [];
  if (ev.calls.length !== CALL_COUNT) {
    failures.push(`عدد نداءات التقييم ${ev.calls.length} ≠ ${CALL_COUNT}`);
    return failures;
  }
  const expected = expectedCalls(manifest);
  const tally = { accept: 0, refuse: 0 };
  const codes = {};
  for (let i = 0; i < ev.calls.length; i++) {
    const rec = ev.calls[i];
    const exp = expected[i];
    if (!rec || !exp || rec.id !== exp.id || rec.call !== exp.call) {
      failures.push(`ترتيب النداءات انحرف عند ${i}: ${rec ? rec.id + '#' + rec.call : 'معدوم'} ≠ ${exp ? exp.id + '#' + exp.call : 'مفقود'}`);
      continue;
    }
    const tag = `${rec.id}#${rec.call}`;
    tally[rec.outcome] = (tally[rec.outcome] ?? 0) + 1;
    if (rec.outcome === 'refuse') codes[rec.code ?? 'UNKNOWN'] = (codes[rec.code ?? 'UNKNOWN'] ?? 0) + 1;
    if (rec.outcome !== exp.outcome) {
      failures.push(`${tag}: الاتجاه ${rec.outcome} ≠ المتوقع ${exp.outcome}`);
      continue;
    }
    if (!hex64(rec.candidateFileSha256)) {
      failures.push(`${tag}: بصمة ملف المرشح غير سداسية سليمة`);
      continue;
    }
    if (exp.code === 'COMPOSITION_DECODE_FAILED') {
      // CP-13: البتور هو الحالة — المرشح يجب أن يبقى غير قابل للفك (تثبيت إضافي)
      if (rec.candidateRgbaSha256 !== null) {
        failures.push(`${tag}: المرشح المبتور يُفك بعد النداء — والبتور هو الحالة`);
      }
    } else if (!hex64(rec.candidateRgbaSha256)) {
      failures.push(`${tag}: بصمة المرشح RGBA غير سداسية سليمة`);
      continue;
    }
    if (rec.outcome === 'refuse') {
      if (rec.code !== exp.code) {
        failures.push(`${tag}: رمز فعلي ${rec.code} ≠ المتوقع ${exp.code} — انحراف الرمز يُرفض`);
        continue;
      }
      if (rec.code === null || rec.code === undefined) {
        failures.push(`${tag}: رفض بلا رمز مصنَّف`);
        continue;
      }
      const pin = rec.refusalPin ?? {};
      if (pin.dbUnchanged !== true) failures.push(`${tag}: الرفض كتب في قاعدة البيانات (بصمة الملف تغيرت)`);
      if (pin.treeUnchanged !== true) failures.push(`${tag}: الرفض غيّر شجرة ملفات المشروع`);
      if (pin.candidateUnchanged !== true) failures.push(`${tag}: الرفض غيّر المرشح على القرص`);
      if (rec.reviewRowExists !== false) failures.push(`${tag}: الرفض سجّل مراجعة`);
      if (rec.historyRowExists !== false) failures.push(`${tag}: الرفض سجّل تاريخاً`);
      continue;
    }
    // ---- قبول ----
    if (rec.affectedPx !== exp.affectedPx) {
      failures.push(`${tag}: affectedPx فعلي ${rec.affectedPx} ≠ العدّ التحليلي ${exp.affectedPx} (المرآة الرباعية)`);
    }
    if (rec.outsidePx !== exp.outsidePx) {
      failures.push(`${tag}: outsidePx فعلي ${rec.outsidePx} ≠ المتوقع ${exp.outsidePx}`);
    }
    const rc = rec.recount;
    if (!rc || typeof rc.affectedPx !== 'number') {
      failures.push(`${tag}: إعادة العد مفقودة`);
    } else {
      if (rec.affectedPx !== rc.affectedPx) failures.push(`${tag}: affectedPx ≠ إعادة العد ${rc.affectedPx}`);
      if (rec.outsidePx !== rc.outsidePx) failures.push(`${tag}: outsidePx ≠ إعادة العد ${rc.outsidePx}`);
      if (rec.bandPx !== rc.bandPx) failures.push(`${tag}: bandPx=${rec.bandPx} ≠ إعادة العد ${rc.bandPx}`);
      if (rec.maxChannelErr !== rc.maxChannelErr) {
        failures.push(`${tag}: maxChannelErr=${rec.maxChannelErr} ≠ إعادة العد ${rc.maxChannelErr}`);
      }
    }
    if (!hex64(rec.pageRgbaSha256)) failures.push(`${tag}: بصمة الصفحة غير سداسية سليمة`);
    if (!hex64(rec.acceptedRgbaSha256)) failures.push(`${tag}: بصمة المقبول غير سداسية سليمة`);
    if (rec.acceptedRgbaSha256 !== rec.candidateRgbaSha256) {
      failures.push(`${tag}: المقبول ≠ المرشح — هوية المركّب مكسورة (backstop)`);
    }
    if (rec.identityProven !== true) {
      failures.push(`${tag}: identityProven=${JSON.stringify(rec.identityProven)} ≠ true — بوابة الهوية (compositeBand ≡ المرشح) غير مثبتة`);
    }
    const prevToken = exp.supersedesFirst ? 'first' : null;
    if (rec.previousAcceptedArtifactId !== prevToken) {
      failures.push(`${tag}: previousAccepted=${JSON.stringify(rec.previousAcceptedArtifactId)} ≠ ${JSON.stringify(prevToken)}`);
    }
    if (exp.supersedesFirst) {
      if (rec.previousAcceptedVerified !== true) {
        failures.push(`${tag}: المحرك لم يُعد معرف القبول الأول — الإزاحة غير موثقة`);
      }
      if (rec.supersededBySecond !== true) {
        failures.push(`${tag}: صف الأول لم يُزَح عند (page,role) — supersede مكسور`);
      }
    }
    if (rec.reviewRowExists !== true) failures.push(`${tag}: لا صف مراجعة بعد القبول`);
    if (rec.historyRowExists !== true) failures.push(`${tag}: لا صف تاريخ بعد القبول`);
    if (rec.historyKind !== 'cleanup:accept') {
      failures.push(`${tag}: kind التاريخ ${JSON.stringify(rec.historyKind)} ≠ 'cleanup:accept'`);
    }
  }
  for (const [k, v] of Object.entries(OUTCOME_TALLY)) {
    if ((tally[k] ?? 0) !== v) failures.push(`تعداد الاتجاه ${k}=${tally[k] ?? 0} ≠ ${v} (المجمد)`);
  }
  for (const [k, v] of Object.entries(CODE_TALLY)) {
    if ((codes[k] ?? 0) !== v) failures.push(`تعداد الرمز ${k}=${codes[k] ?? 0} ≠ ${v} (المجمد)`);
  }
  return failures;
}

function hex64(v) {
  return typeof v === 'string' && /^[0-9a-f]{64}$/.test(v);
}

/**
 * لدغات الطفر الأربع — إشعال البوابات عمداً فوق نتائج حقيقية (البوابات
 * خضراء ثبتت أولاً): كل لدغة تُشعل بوابتها وجوباً وإلا فشل ذاتي.
 * اللدغات فوق نسخ عميقة (structuredClone) — الأصل لا يُمسّ.
 */
function mutationBites(ev, manifest) {
  const selfFailures = [];
  const bite1 = structuredClone(ev);
  const r01 = bite1.calls.find((r) => r.id === 'CP-01' && r.call === 1);
  if (!r01) {
    selfFailures.push('لدغة affectedPx: CP-01#1 مفقودة — مستحيل بعد حرّاس الترتيب');
  } else {
    r01.affectedPx = (r01.affectedPx ?? 0) + 1;
    if (integrityGate(bite1, manifest).length === 0) {
      selfFailures.push('لدغة تحوير affectedPx لCP-01 (+1) لم تُشعل بوابة العدّ التحليلي');
    }
  }
  const bite2 = structuredClone(ev);
  const r02 = bite2.calls.find((r) => r.id === 'CP-01' && r.call === 1);
  if (!r02) {
    selfFailures.push('لدغة outcome: CP-01#1 مفقودة');
  } else {
    r02.outcome = 'refuse';
    r02.code = 'REGION_LOCKED';
    if (integrityGate(bite2, manifest).length === 0) {
      selfFailures.push('لدغة قلب outcome لCP-01 إلى refuse لم تُشعل بوابة الاتجاه');
    }
  }
  const bite3 = structuredClone(ev);
  const r05 = bite3.calls.find((r) => r.id === 'CP-05');
  if (!r05) {
    selfFailures.push('لدغة code: CP-05 مفقودة');
  } else {
    r05.code = 'REGION_LOCKED';
    if (integrityGate(bite3, manifest).length === 0) {
      selfFailures.push('لدغة قلب code لCP-05 إلى REGION_LOCKED لم تُشعل بوابة الرمز الحرفي');
    }
  }
  const bite4 = structuredClone(ev);
  const r04 = bite4.calls.find((r) => r.id === 'CP-04');
  if (!r04) {
    selfFailures.push('لدغة identityProven: CP-04 مفقودة');
  } else {
    delete r04.identityProven;
    if (integrityGate(bite4, manifest).length === 0) {
      selfFailures.push('لدغة حذف identityProven من CP-04 لم تُشعل بوابة الهوية (identityProven===true)');
    }
  }
  return selfFailures;
}

/** تقرير لكل نداء — يُطبع دائماً (قبولاً أو رفضاً). */
function printReport(ev) {
  console.log('id#call    | outcome | code                       | affectedPx | outsidePx | bandPx | maxErr | identity | prev    | rev | hist | pin');
  for (const r of ev.calls) {
    const code = r.code ?? '—';
    const prev = r.previousAcceptedArtifactId ?? '—';
    const pin = r.refusalPin
      ? (r.refusalPin.dbUnchanged && r.refusalPin.treeUnchanged && r.refusalPin.candidateUnchanged ? '✓0w' : '✗WRITE')
      : '—';
    console.log(
      `${(r.id + '#' + r.call).padEnd(10)} | ${r.outcome.padEnd(7)} | ${code.padEnd(26)} | ` +
        `${String(r.affectedPx ?? '—').padStart(10)} | ${String(r.outsidePx ?? '—').padStart(9)} | ` +
        `${String(r.bandPx ?? '—').padStart(6)} | ${String(r.maxChannelErr ?? '—').padStart(6)} | ` +
        `${String(r.identityProven ?? '—').padStart(8)} | ${prev.padEnd(7)} | ` +
        `${r.reviewRowExists ? '✓' : '✗'}   | ${r.historyRowExists ? '✓' : '✗'}   | ${pin}`,
    );
  }
}

function main() {
  const manifest = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
  const orderProblems = verifyOrderGuards(manifest);
  if (orderProblems.length > 0) {
    console.error('gen-composition-golden: رفض — حرّاس الترتيب/العدد انكسروا:');
    for (const p of orderProblems) console.error(`  ✗ ${p}`);
    process.exit(1);
  }
  const corpusProblems = verifyCorpusIntegrity(manifest);
  if (corpusProblems.length > 0) {
    console.error('gen-composition-golden: رفض — سلسلة المجموعة مكسورة (القرص ≠ البيان):');
    for (const p of corpusProblems) console.error(`  ✗ ${p}`);
    process.exit(1);
  }

  // قانون التمريرتين: التقييم كله مرتين بتطابق بتّي — أي انزياح يُرمى بلا ذهبي
  const pass1 = runEvalPass();
  const pass2 = runEvalPass();
  if (pass1 !== pass2) {
    console.error('gen-composition-golden: رفض — التمريرتان غير متطابقتين بتّياً (لا يُكتب ذهبي)');
    process.exit(1);
  }
  const ev = JSON.parse(pass1);

  const failures = integrityGate(ev, manifest);
  printReport(ev);
  if (failures.length > 0) {
    console.error(`gen-composition-golden: رفض — ${failures.length} خرق في بوابة النزاهة (لم يُكتب أي ملف):`);
    for (const f of failures) console.error(`  ✗ ${f}`);
    process.exit(1);
  }

  // لدغات الطفر: البوابات خضراء فوق الحقيقة — نتأكد أنها تعضّ فعلاً قبل الكتابة
  const bites = mutationBites(ev, manifest);
  if (bites.length > 0) {
    console.error(`gen-composition-golden: فشل ذاتي — ${bites.length} لدغة طفر لم تُشعل بوابتها (بوابة خرقاء لا تُكتب):`);
    for (const b of bites) console.error(`  ✗ ${b}`);
    process.exit(1);
  }

  const accepts = ev.calls.filter((r) => r.outcome === 'accept').length;
  const fixture = {
    version: 1,
    generatedAt: STAMP,
    engineVersion: ev.engineVersion,
    sharpVersion: ev.sharpVersion,
    vipsVersion: ev.vipsVersion,
    corpusManifestVersion: ev.corpusManifestVersion,
    caseCount: CASE_COUNT,
    callCount: CALL_COUNT,
    outcomeTally: { accept: accepts, refuse: CALL_COUNT - accepts },
    codeTally: CODE_TALLY,
    note: NOTE,
    calls: ev.calls,
  };
  mkdirSync(dirname(FIXTURE), { recursive: true });
  writeFileSync(FIXTURE, JSON.stringify(fixture, null, 2) + '\n');
  console.log(`✓ تمريرتا tsx-eval بتّياً متطابقتان (${Buffer.byteLength(pass1)} بايت لكل تمريرة)`);
  console.log('✓ لدغات الطفر الأربع اشتعلت (تحوير affectedPx · قلب outcome · قلب code · حذف identityProven)');
  console.log(
    `✓ كُتب ${FIXTURE} — ${CASE_COUNT} حالة / ${CALL_COUNT} نداء (${accepts} قبول + ${CALL_COUNT - accepts} رفض ثنائي الاتجاه)`,
  );
  console.log(
    `✓ الإصدارات من الوحدات الحية: engine=${ev.engineVersion} · corpus=v${ev.corpusManifestVersion} · ` +
      `sharp=${ev.sharpVersion} · vips=${ev.vipsVersion}`,
  );
}

main();
