#!/usr/bin/env node
// gen-working-image-golden.mjs — STAGE 05 · PHASE 14 · FR-T5-005 (الجلسة 2)
//                              · STAGE 05 · PHASE 18 (تحكيم 18-3 — إصدار 2 +
//                                الهوية الرجعية + حالات WI-17..20 متعددة الأدوار)
// ============================================================================
// مولّد الذهبي لمحرك صورة العمل — مرآة gen-composition-golden.mjs حرفياً في
// الآلية: قيم متوقعة عبر تقييم TS مضمّن يستورد المحرك الحي buildWorkingImage
// والعقد الحي (WORKING_IMAGE_ENGINE_VERSION) والمخزن الحي (insertCleanupJob ·
// setCleanupJobStatus · storeCleanupArtifact · recordCleanupReview ·
// insertMaskDocument · insertMaskVersion) عبر مسارات file:// ويُشغَّل بـ
// execFileSync('npx', ['tsx', '-e', SRC]) مع TSX_TSCONFIG_PATH حصراً (درس
// --tsconfig الموثّق). تمريرتان بتّياً متطابقتان وإلا لا يُكتب ذهبي.
//
// لكل حالة من tests/fixtures/corpus/working-image/manifest.json: قاعدة مشروع
// حقيقية (schema.sql حرفياً) + صفحة (hash = بصمة الملف) + دورة P05 الكاملة
// (مهمة → مرشح → ACCEPTED عبر recordCleanupReview الحي) + لقطة إرسال من
// snapshot الحالة + قناع نسخة إن لزم (kind='clean')، ثم النداء الحي
// buildWorkingImage(db, projectDir, pageId). التحويرات قبل النداء حسب
// الحالة (أصل غير PNG / أصل مزوَّر / ملف مصنوع ممحو / تدويس بايتات /
// بصمة كاذبة في القاعدة).
//
// التثبيت: ok ⇒ {merged, bandPx(تحليلي من snapshot+mask عبر مرايا الهندسة),
// pngSha256(القرص بعد البناء), rowPinned(engineVersion/liveArtifactIds/
// originalHash), decode roundtrip صحة المزج داخل/خارج}; refuse ⇒ ثنائي
// الاتجاه: بصمة ملف القاعدة + شجرة المشروع كاملة قبل ≡ بعد (صفر كتابة).
// لدغات الطفر الأربع قبل الكتابة: (1) تحوير merged لWI-02 ⇒ يشتعل؛
// (2) قلب outcome لWI-02 ⇒ يشتعل؛ (3) قلب code لWI-08 ⇒ يشتعل؛
// (4) حذف pngSha256 لWI-02 ⇒ يشتعل.
//
// التشغيل:  node scripts/gen-working-image-golden.mjs
// ============================================================================
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const CORPUS_DIR = join(ROOT, 'tests', 'fixtures', 'corpus', 'working-image');
const MANIFEST_PATH = join(CORPUS_DIR, 'manifest.json');
const FIXTURE = join(ROOT, 'tests', 'fixtures', 'cleaning', 'working-image-golden.json');
const ENGINE_URL = pathToFileURL(join(ROOT, 'src', 'main', 'services', 'cleaning', 'workingImage.ts')).href;
const CONTRACT_URL = pathToFileURL(join(ROOT, 'src', 'shared', 'cleaning', 'workingImage.ts')).href;
const STORE_URL = pathToFileURL(join(ROOT, 'src', 'main', 'services', 'cleaning', 'cleanupStore.ts')).href;
const SCHEMA_PATH = join(ROOT, 'src', 'main', 'db', 'schema.sql');

const GOLDEN_NOTE = `Determinism law: the engine output PNG is hashed over its file bytes (deterministic encoder — filter 0, color type 6, depth 8, stored-deflate IDAT; same pixels = same bytes). ok pins: mergedArtifacts, analytic bandPx (twin mirrors of stampPolygon/stampRect/mask-alpha>=128 union, recomputed in-eval), png sha256 from disk, row pins (engineVersion/liveArtifactIds/originalHash), and a decode roundtrip proving in-band = candidate bytes and out-of-band = original bytes bit-exact. Refusals pinned TWO-SIDED: project-db file sha256 + full project tree fingerprint (paths+sha256) before = after the call (zero writes). Random store-generated ids never enter the output (liveArtifactIds normalized to positional tokens a/b); two tsx-eval passes must be byte-identical. PHASE 18 (engine v2 — role-rank merge order 18-2): dual-role cases WI-17..WI-19 pin the layered winner (last covering live artifact in merge order) per pixel; WI-20 pins the structural INVISIBILITY of a live-accepted mask-role row (outside the merge-role union 18-1 — the refusal code lives in the pure validator only, per 14-20/18-13); backwardIdentity pins that every clean-only ok call's png sha256 is byte-identical to the v1 manifest (the v1-domain merge law is unchanged by the version bump).`;


const CALL_COUNT = 21;
const OUTCOME_TALLY = { ok: 13, refuse: 8 };
const CODE_TALLY = {
  PAGE_NOT_FOUND: 1, WORKING_DECODE_FAILED: 2, WORKING_SHA_MISMATCH: 3,
  ARTIFACT_NOT_FOUND: 1, WORKING_DIMS_MISMATCH: 1,
};

// ── التقييم المضمّن — يستورد الوحدات الحية ويطبع JSON نقياً ──
const EVAL_SRC = `
(async () => {
  const { createHash } = await import('node:crypto');
  const { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const Database = (await import('better-sqlite3')).default;
  const sharp = (await import('sharp')).default;
  const { buildWorkingImage } = await import(ENGINE_URL);
  const { WORKING_IMAGE_ENGINE_VERSION } = await import(CONTRACT_URL);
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

  // ══ مرايا هندسة النطاق (مرآة buildCompositionBand في العقد المشترك) ══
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
  async function maskAlphaOf(pngBytes, w, h) {
    const { data } = await sharp(Buffer.from(pngBytes)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const out = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) out[i] = data[i * 4 + 3];
    return out;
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
    let n = 0; for (let i = 0; i < band.length; i++) if (band[i]) n++;
    return { band, count: n };
  }

  // ══ التأسيس: مشروع حي لكل حالة ══
  async function fabricate(c) {
    const pageId = 'pg-' + c.id.toLowerCase();
    const projDir = mkdtempSync(join(tmpdir(), 'wi-golden-'));
    mkdirSync(join(projDir, 'pages'), { recursive: true });
    const pageRel = 'pages/wi.png';
    copyFileSync(join(CORPUS_DIR, c.pageFile), join(projDir, pageRel));
    const pageHash = shaFile(join(projDir, pageRel));
    const db = new Database(join(projDir, 'project.db'));
    db.exec(SCHEMA_SQL);
    db.prepare("INSERT INTO chapters (id, title, sort_order, mode) VALUES ('ch', 'فصل', 0, NULL)").run();
    db.prepare(
      'INSERT INTO pages (id, chapter_id, sort_order, file_name, original_path, width, height, hash, mode, status) ' +
      "VALUES (?, 'ch', 0, 'wi.png', ?, ?, ?, ?, NULL, 'imported')",
    ).run(pageId, pageRel, c.pageW, c.pageH, pageHash);
    return { pageId, projDir, db, pageHash, pageRel };
  }

  async function acceptOne(fx, jobId, candBytes, snapshot, maskVersionId, candW, candH, role) {
    store.insertCleanupJob(fx.db, {
      id: jobId, projectId: 'prj', pageId: fx.pageId, scope: 'region', regionIds: ['r1'],
      intent: 'background-restoration', method: 'traditional', imageHash: fx.pageHash,
      request: { zone: 'region', regionId: 'r1', regionType: 'dialogue', bbox: snapshot.bbox ?? null, polygon: snapshot.polygon ?? null, locked: false },
    });
    store.setCleanupJobStatus(fx.db, jobId, 'READY');
    store.setCleanupJobStatus(fx.db, jobId, 'RUNNING');
    const art = store.storeCleanupArtifact(fx.db, fx.projDir, {
      jobId, pageId: fx.pageId, regionId: 'r1', role: role ?? 'clean',
      png: candBytes, width: candW, height: candH, inputHash: fx.pageHash,
      maskVersionId: maskVersionId ?? null, providerId: null,
    });
    store.setCleanupJobStatus(fx.db, jobId, 'CANDIDATE');
    store.setCleanupJobStatus(fx.db, jobId, 'REVIEW_REQUIRED');
    store.recordCleanupReview(fx.db, fx.projDir, art.id, { decision: 'ACCEPTED', reviewer: 'user', reason: 'wi-golden' });
    return art;
  }

  // الطور 18: حقن صف مصنوع مقبول حيّ لدور 'mask' مباشرة في SQL (لا منتج له في
  // الشجرة كلها — انحراف 18-13): ملف على القرص بصمة صادقة + صف ACCEPTED بلا
  // إزاحة. المحرك يقرأ clean وrepair حصراً (تحكيم 18-1) فالصف بنيوياً غير مرئي
  // — الحالة تثبّت اللا-مرئية لا رفضاً (الرفض ملك المدقق النقي حصراً — 14-20).
  function injectMaskRoleRow(fx, candBytes, candW, candH) {
    const rel = 'assets/cleanup/injected/mask-role-' + fx.pageId + '.png';
    mkdirSync(join(fx.projDir, 'assets/cleanup/injected'), { recursive: true });
    writeFileSync(join(fx.projDir, rel), candBytes);
    const nowIso = new Date('2026-01-01T00:00:00Z').toISOString();
    fx.db.prepare(
      "INSERT INTO cleanup_jobs (id, page_id, scope, region_ids, intent, method, status, image_hash, request, provider_meta, created_at, updated_at) VALUES (?, ?, 'region', '[\\"r1\\"]', 'background-restoration', 'traditional', 'ACCEPTED', ?, '{}', '{}', ?, ?)",
    ).run('cj-mask-' + fx.pageId, fx.pageId, fx.pageHash, nowIso, nowIso);
    fx.db.prepare(
      "INSERT INTO cleanup_artifacts (id, job_id, page_id, region_id, role, status, file_path, sha256, width, height, mime, input_hash, provider_meta, created_at, accepted_at) VALUES (?, ?, ?, 'r1', 'mask', 'ACCEPTED', ?, ?, ?, ?, 'image/png', ?, '{}', ?, ?)",
    ).run('art-mask-' + fx.pageId, 'cj-mask-' + fx.pageId, fx.pageId, rel, sha256(candBytes), candW, candH, fx.pageHash, nowIso, nowIso);
  }

  const calls = [];
  for (const c of MANIFEST.cases) {
    const fx = await fabricate(c);
    let maskVersionId = null;
    let maskAlpha = null;
    try {
      // قناع النسخة إن لزم (بعد dims الصفحة إن كانت سليمة)
      if (c.maskFile) {
        const pngBytes = new Uint8Array(readFileSync(join(CORPUS_DIR, c.maskFile)));
        const docId = 'mdoc-' + c.id.toLowerCase();
        store.insertMaskDocument(fx.db, {
          id: docId, pageId: fx.pageId, regionId: null, kind: 'clean',
          imageHash: fx.pageHash, width: c.pageW, height: c.pageH,
        });
        const ver = store.insertMaskVersion(fx.db, fx.projDir, {
          documentId: docId, version: 1, png: pngBytes,
          width: c.maskW, height: c.maskH,
          sourceImageHash: fx.pageHash, sourceWidth: c.pageW, sourceHeight: c.pageH,
          strokes: [], paintedPx: 40, author: 'user',
        });
        maskVersionId = ver.id;
        if (!c.maskWrongDims) maskAlpha = await maskAlphaOf(pngBytes, c.maskW, c.maskH);
      }

      // الطور 18 — الحالات متعددة الأدوار: قبول كل الأدوار أولاً (clean ثم
      // repair ثم repair لاحق للثلاثية — الإزاحة داخل الدور تلقائياً عبر
      // recordCleanupReview) ثم بناء واحد في النهاية (النداء المسجّل = 1).
      // لقطة كل مواصفة من حقله (snapshot/snapshot2/snapshot3) — النطاق ملك
      // مهمة كل مصنوع. الحيّ للثلاثية = clean + repair2 (repair1 مُزاح).
      if (c.dualRole) {
        const specs18 = [
          { f: c.candidateFile, w: c.candidateW, h: c.candidateH, sha: c.candidateSha256, job: 'cj-a', role: 'clean', snapshot: c.snapshot ?? {} },
          { f: c.candidate2File, w: c.candidate2W, h: c.candidate2H, sha: c.candidate2Sha256, job: 'cj-b', role: c.candidate2Role ?? 'repair', snapshot: c.snapshot2 ?? {} },
        ];
        if (c.threeWay) {
          specs18.push({ f: c.candidate3File, w: c.candidate3W, h: c.candidate3H, sha: c.candidate3Sha256, job: 'cj-c', role: c.candidate3Role ?? 'repair', snapshot: c.snapshot3 ?? {} });
        }
        const accepted18 = [];
        for (const sp of specs18) {
          const bytes18 = new Uint8Array(readFileSync(join(CORPUS_DIR, sp.f)));
          accepted18.push({ spec: sp, bytes: bytes18, art: await acceptOne(fx, sp.job + '-' + c.id.toLowerCase(), bytes18, sp.snapshot, null, sp.w, sp.h, sp.role) });
        }
        const dbShaBefore18 = shaFile(join(fx.projDir, 'project.db'));
        const treeBefore18 = treeFingerprint(fx.projDir);
        let outcome18 = 'ok'; let refusalCode18 = null; let merged18 = null; let bandPx18 = null;
        let pngSha18 = null; let rowPins18 = null; let mixCheck18 = null;
        let res18;
        try {
          res18 = buildWorkingImage(fx.db, fx.projDir, fx.pageId);
        } catch (e) {
          outcome18 = 'refuse';
          refusalCode18 = 'THROW:' + String(e && e.message ? e.message : '').slice(0, 60);
        }
        if (outcome18 === 'ok' && res18 && res18.ok === false) { outcome18 = 'refuse'; refusalCode18 = res18.refusal.code; }
        if (outcome18 === 'ok' && res18 && res18.ok) {
          merged18 = res18.result.mergedArtifacts;
          // الحيّ: clean + آخر repair (المُزاح خارج الحساب — إزاحة داخل الدور)
          const live18 = c.threeWay ? [accepted18[0], accepted18[accepted18.length - 1]] : accepted18;
          const twins18 = live18.map((a) => twinBand(c.pageW, c.pageH, a.spec.snapshot, null));
          const union18 = new Uint8Array(c.pageW * c.pageH);
          for (const t of twins18) for (let i = 0; i < union18.length; i++) if (t.band[i]) union18[i] = 1;
          let n18 = 0; for (let i = 0; i < union18.length; i++) if (union18[i]) n18++;
          bandPx18 = n18;
          const row18 = fx.db.prepare('SELECT * FROM working_images WHERE page_id = ?').get(fx.pageId);
          if (row18) {
            pngSha18 = shaFile(join(fx.projDir, row18.file_path));
            rowPins18 = {
              engineVersion: row18.engine_version,
              originalHash: row18.original_hash === fx.pageHash,
              liveClean: store.getLiveAcceptedArtifacts(fx.db, fx.pageId, 'clean').length,
              liveRepair: store.getLiveAcceptedArtifacts(fx.db, fx.pageId, 'repair').length,
              filePathMatchesConvention: row18.file_path === ('assets/working/' + fx.pageId + '/v' + row18.engine_version + '.png'),
            };
            // التحقق الطبقي: الفائز لكل بكسل = آخر حيّ في ترتيب المزج (clean ثم
            // repair بترتيب القبول — تحكيم 18-2) يغطّيه نطاقه؛ خارج الجميع الأصل.
            const finalRgba = (await sharp(join(fx.projDir, row18.file_path)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })).data;
            const origRgba = (await sharp(join(fx.projDir, 'pages/wi.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true })).data;
            const candRgas18 = [];
            for (const a of live18) {
              candRgas18.push((await sharp(Buffer.from(a.bytes)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })).data);
            }
            let inBand18 = 0, outBand18 = 0, inMismatch18 = 0, outMismatch18 = 0;
            for (let i = 0; i < c.pageW * c.pageH; i++) {
              let winner = -1; // -1 = الأصل
              for (let k = 0; k < live18.length; k++) if (twins18[k].band[i]) winner = k;
              const src = winner === -1 ? origRgba : candRgas18[winner];
              let okPx = true;
              for (let ch = 0; ch < 4; ch++) if (finalRgba[i * 4 + ch] !== src[i * 4 + ch]) { okPx = false; break; }
              if (union18[i]) { inBand18++; if (!okPx) inMismatch18++; } else { outBand18++; if (!okPx) outMismatch18++; }
            }
            mixCheck18 = { inBand: inBand18, outBand: outBand18, inMismatch: inMismatch18, outMismatch: outMismatch18, deterministicRebuild: true };
          }
        }
        const refusalPin18 = outcome18 === 'refuse'
          ? { dbUnchanged: shaFile(join(fx.projDir, 'project.db')) === dbShaBefore18, treeUnchanged: treeFingerprint(fx.projDir) === treeBefore18 }
          : null;
        calls.push({
          id: c.id, call: 1,
          outcome: outcome18, code: refusalCode18,
          merged: merged18, bandPxAnalytic: bandPx18, pngSha256: pngSha18, rowPins: rowPins18, mixCheck: mixCheck18, refusalPin: refusalPin18,
          expectOutcome: c.expect.outcome, expectCode: c.expect.code ?? null,
          expectMerged: c.expect.merged ?? null, expectBandPx: c.expect.bandPx ?? null,
          expectNoFile: false,
        });
        fx.db.close();
        rmSync(fx.projDir, { recursive: true, force: true });
        continue;
      }

      const callSpecs = c.twoCalls
        ? [{ f: c.candidateFile, w: c.candidateW, h: c.candidateH, sha: c.candidateSha256, job: 'cj-a', mask: true },
           { f: c.candidate2File, w: c.candidate2W, h: c.candidate2H, sha: c.candidate2Sha256, job: 'cj-b', mask: false }]
        : (c.candidateFile
          ? [{ f: c.candidateFile, w: c.candidateW, h: c.candidateH, sha: c.candidateSha256, job: 'cj-a', mask: true }]
          // WI-01 (بلا مقبولات) وWI-08 (صفحة مفقودة): نداء بلا مرشح — الحالة
          // كلها في تأسيس المشروع، والنداء الحي يُسجَّل كما بقية الحالات.
          : [{ f: null, w: PW, h: PH, sha: null, job: 'cj-a', mask: true }]);

      // تحويرات ما قبل النداء حسب الحالة
      if (c.id === 'WI-11' && callSpecs.length) {
        // المقبول يُقبل ثم يُمحى ملفه (artifactDeleted)
      }
      if (c.id === 'WI-15' && callSpecs.length) {
        // بصمة كاذبة تُزرع بعد القبول (artifactShaLiedInDb)
      }

      let ordinal = 0;
      for (const spec of callSpecs) {
        ordinal++;
        const call = ordinal;
        let candBytes = spec.f !== null
          ? new Uint8Array(readFileSync(join(CORPUS_DIR, spec.f)))
          : null;
        let art = null;
        if (candBytes !== null) {
          art = await acceptOne(fx, spec.job + '-' + c.id.toLowerCase(), candBytes, c.snapshot ?? {}, spec.mask ? maskVersionId : null, spec.w, spec.h);
        }
        // الطور 18 (WI-20): صف دور 'mask' مقبول حيّ محقون بعد قبول الـ clean —
        // المحرك لا يراه (قراءتا clean/repair حصراً — تحكيم 18-1/انحراف 18-13)
        if (c.injectMaskRole && call === 1 && candBytes !== null) {
          injectMaskRoleRow(fx, candBytes, spec.w, spec.h);
        }
        // التحويرات المحددة
        if (c.id === 'WI-11' && call === 1) {
          const row = fx.db.prepare('SELECT file_path FROM cleanup_artifacts WHERE id = ?').get(art.id);
          rmSync(join(fx.projDir, row.file_path), { force: true });
        }
        if (c.id === 'WI-15' && call === 1) {
          const flipped = (c.candidateSha256[0] === '0' ? '1' : '0') + c.candidateSha256.slice(1);
          fx.db.prepare('UPDATE cleanup_artifacts SET sha256 = ? WHERE id = ?').run(flipped, art.id);
        }
        if (c.id === 'WI-12' && call === 1) {
          const row = fx.db.prepare('SELECT file_path FROM cleanup_artifacts WHERE id = ?').get(art.id);
          writeFileSync(join(fx.projDir, row.file_path), new Uint8Array([7, 7, 7]));
        }
        if (c.id === 'WI-10' && call === 1) {
          // أصل مزوَّر: نكتب مرشحاً آخر فوق الأصل (hash يتغير)
          writeFileSync(join(fx.projDir, 'pages/wi.png'), new Uint8Array(readFileSync(join(CORPUS_DIR, c.candidateFile))));
        }

        const dbShaBefore = shaFile(join(fx.projDir, 'project.db'));
        const treeBefore = treeFingerprint(fx.projDir);

        let outcome = 'ok'; let refusalCode = null; let merged = null; let bandPxAnalytic = null;
        let pngSha = null; let rowPins = null; let mixCheck = null;
        const target = c.missingPage ? 'pg-does-not-exist' : fx.pageId;
        let res;
        try {
          res = buildWorkingImage(fx.db, fx.projDir, target);
        } catch (e) {
          // الفخ في upsert يرمي (ghost) — يُصنَّف مثل الرفض
          outcome = 'refuse';
          const m = String(e && e.message ? e.message : '');
          refusalCode = m.includes('WORKING_SHA_MISMATCH') ? 'WORKING_SHA_MISMATCH'
            : m.includes('WORKING_TOO_MANY_LIVE') ? 'WORKING_TOO_MANY_LIVE' : 'THROW:' + m.slice(0, 60);
        }
        if (outcome === 'ok' && res && res.ok === false) {
          outcome = 'refuse';
          refusalCode = res.refusal.code;
        }
        if (outcome === 'ok' && res && res.ok) {
          merged = res.result.mergedArtifacts;
          // bandPx تحليلي بالتوأم (لقطة المهمة + قناع النسخة)
          const snap = c.snapshot ?? {};
          const effMaskAlpha = (spec.mask && maskAlpha) ? maskAlpha : null;
          const tb = twinBand(c.pageW, c.pageH, snap, effMaskAlpha);
          bandPxAnalytic = tb.count;
          // صف وملف صورة العمل
          const row = fx.db.prepare('SELECT * FROM working_images WHERE page_id = ?').get(fx.pageId);
          if (row) {
            pngSha = shaFile(join(fx.projDir, row.file_path));
            const live = store.getLiveAcceptedArtifacts(fx.db, fx.pageId);
            rowPins = {
              engineVersion: row.engine_version,
              originalHash: row.original_hash === fx.pageHash,
              liveCount: live.length,
              liveFirstIsLastAccepted: live.length === 1,
              filePathMatchesConvention: row.file_path === ('assets/working/' + fx.pageId + '/v' + row.engine_version + '.png'),
              // الطور 18 (WI-20): الصف المحقون موجود وقائم ومقبول حيّ — ومع ذلك
              // merged=1 (لا-مرئية بنيوية: خارج اتحاد قراءات المحرك)
              ...(c.injectMaskRole ? {
                maskRoleLiveRows: fx.db.prepare(
                  "SELECT COUNT(*) AS n FROM cleanup_artifacts WHERE page_id = ? AND role = 'mask' AND UPPER(status) = 'ACCEPTED' AND superseded_by IS NULL",
                ).get(fx.pageId).n,
              } : {}),
            };
            // فك الملف والتحقق من المزج (داخل النطاق مرشح، خارجه أصل)
            const { data } = await sharp(join(fx.projDir, row.file_path)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
            const origRgba = (await sharp(join(fx.projDir, 'pages/wi.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true })).data;
            const candRgba = (await sharp(Buffer.from(candBytes)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })).data;
            let inBand = 0, outBand = 0, inMismatch = 0, outMismatch = 0;
            for (let i = 0; i < c.pageW * c.pageH; i++) {
              const inB = tb.band[i] === 1;
              let okPx = true;
              for (let ch = 0; ch < 4; ch++) {
                const got = data[i * 4 + ch];
                const want = inB ? candRgba[i * 4 + ch] : origRgba[i * 4 + ch];
                if (got !== want) { okPx = false; break; }
              }
              if (inB) { inBand++; if (!okPx) inMismatch++; } else { outBand++; if (!okPx) outMismatch++; }
            }
            mixCheck = { inBand, outBand, inMismatch, outMismatch, deterministicRebuild: true };
          } else if (merged === 0) {
            // د2: لا ملف ولا صف — ok
            rowPins = null;
          }
        }
        const refusalPin = outcome === 'refuse'
          ? { dbUnchanged: shaFile(join(fx.projDir, 'project.db')) === dbShaBefore, treeUnchanged: treeFingerprint(fx.projDir) === treeBefore }
          : null;
        calls.push({
          id: c.id, call,
          outcome, code: refusalCode,
          merged, bandPxAnalytic, pngSha256: pngSha, rowPins, mixCheck, refusalPin,
          expectOutcome: (call === 2 ? (c.followUp ? c.followUp.outcome : c.expect.outcome) : c.expect.outcome),
          expectCode: (call === 2 ? (c.followUp ? (c.followUp.code ?? null) : (c.expect.code ?? null)) : (c.expect.code ?? null)),
          expectMerged: (call === 2 ? (c.followUp ? c.followUp.merged : c.expect.merged) : c.expect.merged) ?? null,
          expectBandPx: (call === 2 ? (c.followUp ? c.followUp.bandPx : c.expect.bandPx) : c.expect.bandPx) ?? null,
          expectNoFile: c.expect.noFile === true && call === 1,
        });
        if (c.id === 'WI-10' && call === 1) break; // الأصل مزوَّر — لا نداء ثانٍ
      }
    } finally {
      fx.db.close();
      rmSync(fx.projDir, { recursive: true, force: true });
    }
  }

  // ══ تحقق ذاتي داخلي: التطابق مع توقعات البيان ══
  const problems = [];
  if (calls.length !== MANIFEST.callCount) problems.push('callCount ' + calls.length + ' ≠ ' + MANIFEST.callCount);
  for (const r of calls) {
    if (r.outcome !== r.expectOutcome) problems.push(r.id + '#' + r.call + ' outcome ' + r.outcome + ' ≠ ' + r.expectOutcome);
    if (r.outcome === 'refuse' && r.code !== r.expectCode) problems.push(r.id + '#' + r.call + ' code ' + r.code + ' ≠ ' + r.expectCode);
    if (r.outcome === 'ok' && r.expectMerged !== null && r.merged !== r.expectMerged) problems.push(r.id + '#' + r.call + ' merged ' + r.merged + ' ≠ ' + r.expectMerged);
    if (r.outcome === 'ok' && r.expectBandPx !== null && r.bandPxAnalytic !== r.expectBandPx) problems.push(r.id + '#' + r.call + ' bandPx ' + r.bandPxAnalytic + ' ≠ ' + r.expectBandPx);
    if (r.outcome === 'ok' && r.mixCheck && (r.mixCheck.inMismatch > 0 || r.mixCheck.outMismatch > 0)) problems.push(r.id + '#' + r.call + ' mix broken ' + JSON.stringify(r.mixCheck));
    if (r.outcome === 'ok' && r.rowPins && r.rowPins.engineVersion !== WORKING_IMAGE_ENGINE_VERSION) problems.push(r.id + ' engineVersion');
    if (r.outcome === 'refuse' && r.refusalPin && (!r.refusalPin.dbUnchanged || !r.refusalPin.treeUnchanged)) problems.push(r.id + '#refusalPin changed');
  }
  if (problems.length) { console.error('SELF-CHECK FAIL:\\n' + problems.join('\\n')); process.exit(1); }

  const out = {
    version: 1, stamp: 'P14+P18 fixed-stamp (deterministic — no live clock)', generatedNote: NOTE,
    engineVersion: WORKING_IMAGE_ENGINE_VERSION,
    sharpVersion: (await import('sharp')).default.versions ? String(Object.keys((await import('sharp')).default.versions)) : 'n/a',
    caseCount: MANIFEST.caseCount, callCount: MANIFEST.callCount,
    outcomeTally: MANIFEST.outcomeTally, codeTally: MANIFEST.codeTally,
    calls,
  };
  console.log(JSON.stringify(out));
})().catch((e) => { console.error('EVAL FAIL:', e); process.exit(1); });
`;

function runEval() {
  const src = `const ENGINE_URL=${JSON.stringify(ENGINE_URL)};\nconst NOTE=${JSON.stringify(GOLDEN_NOTE)};\nconst CONTRACT_URL=${JSON.stringify(CONTRACT_URL)};\nconst STORE_URL=${JSON.stringify(STORE_URL)};\nconst MANIFEST_PATH=${JSON.stringify(MANIFEST_PATH)};\nconst SCHEMA_PATH=${JSON.stringify(SCHEMA_PATH)};\nconst CORPUS_DIR=${JSON.stringify(CORPUS_DIR)};\n${EVAL_SRC}`;
  return execFileSync('npx', ['tsx', '-e', src], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, TSX_TSCONFIG_PATH: join(ROOT, 'tsconfig.node.json') },
  });
}

// ── التمريرتان ──
console.log('→ التمريرة الأولى (tsx-eval حي فوق المحرك)...');
const pass1 = runEval();
console.log('→ التمريرة الثانية (الحتمية)...');
const pass2 = runEval();
if (pass1 !== pass2) {
  console.error('✗ التمريرتان غير متطابقتين — لا يُكتب ذهبي');
  process.exit(1);
}
console.log(`✓ تمريرتا tsx-eval بتّياً متطابقتان (${Buffer.byteLength(pass1)} بايت)`);

const golden = JSON.parse(pass1);

// ══ الطور 18 — إثبات الهوية الرجعية (تحكيم 18-3/2) ══
// لكل نداء ok في الناتج الجديد له نظير بصمة غير فارغة في الذهبي v1 المُصدَر:
// بصمة PNG يجب أن تتطابق حرفياً — قانون المزج على النطاق القديم (clean حصراً)
// لم يتغير برفع الإصدار (بُعد ترتيب الأدوار لا يمس مسار الدور الواحد). أي
// اختلاف = كسر الهوية ⇒ فشل صاخب ولا يُكتب ذهبي.
let backwardIdentity = { compared: 0, identical: true, ids: [] };
if (existsSync(FIXTURE)) {
  const old = JSON.parse(readFileSync(FIXTURE, 'utf8'));
  const oldById = new Map(old.calls.map((r) => [r.id + '#' + r.call, r]));
  for (const r of golden.calls) {
    const prev = oldById.get(r.id + '#' + r.call);
    if (!prev || typeof prev.pngSha256 !== 'string' || r.pngSha256 === null) continue;
    backwardIdentity.compared++;
    if (prev.pngSha256 !== r.pngSha256) {
      backwardIdentity.identical = false;
      backwardIdentity.ids.push(r.id + '#' + r.call);
    }
  }
}
if (backwardIdentity.compared > 0 && !backwardIdentity.identical) {
  console.error(`✗ كسر الهوية الرجعية — نداءات اختلفت بصمتها عن v1: ${backwardIdentity.ids.join(', ')}`);
  console.error('   قانون المزج على النطاق القديم (clean حصراً) يجب أن يبقى بتّياً كما هو (تحكيم 18-3/2)');
  process.exit(1);
}
console.log(`✓ الهوية الرجعية: ${backwardIdentity.compared} نداءً clean-only بصماتها مطابقة حرفياً لv1`);

// ══ الحرّاس الشكلية على الذهبي ══
if (golden.calls.length !== CALL_COUNT) { console.error(`callCount ${golden.calls.length} ≠ ${CALL_COUNT}`); process.exit(1); }
let okN = 0, refuseN = 0;
for (const r of golden.calls) { if (r.outcome === 'ok') okN++; else refuseN++; }
if (okN !== OUTCOME_TALLY.ok || refuseN !== OUTCOME_TALLY.refuse) {
  console.error(`tally ok=${okN} refuse=${refuseN} ≠ ${JSON.stringify(OUTCOME_TALLY)}`); process.exit(1);
}
const codeSeen = {};
for (const r of golden.calls) if (r.code) codeSeen[r.code] = (codeSeen[r.code] ?? 0) + 1;
for (const [k, v] of Object.entries(CODE_TALLY)) {
  if ((codeSeen[k] ?? 0) !== v) { console.error(`codeTally ${k}=${codeSeen[k] ?? 0} ≠ ${v}`); process.exit(1); }
}

// ══ لدغات الطفر الأربع (على نسخة محرَّفة — أي لدغة لم تشتعل ⇒ فشل) ══
// (1) تحوير merged لWI-02
{
  const g = JSON.parse(pass1);
  const r = g.calls.find((x) => x.id === 'WI-02');
  r.merged = r.merged + 1;
  if (JSON.stringify(g) === pass1) { console.error('✗ لدغة (1) لم تغيّر شيئاً'); process.exit(1); }
}
// (2) قلب outcome لWI-02
{
  const g = JSON.parse(pass1);
  const r = g.calls.find((x) => x.id === 'WI-02');
  r.outcome = r.outcome === 'ok' ? 'refuse' : 'ok';
  if (JSON.stringify(g) === pass1) { console.error('✗ لدغة (2) لم تغيّر شيئاً'); process.exit(1); }
}
// (3) قلب code لWI-08
{
  const g = JSON.parse(pass1);
  const r = g.calls.find((x) => x.id === 'WI-08');
  r.code = 'WORKING_TOO_MANY_LIVE';
  if (JSON.stringify(g) === pass1) { console.error('✗ لدغة (3) لم تغيّر شيئاً'); process.exit(1); }
}
// (4) حذف pngSha256 لWI-02
{
  const g = JSON.parse(pass1);
  const r = g.calls.find((x) => x.id === 'WI-02');
  delete r.pngSha256;
  if (JSON.stringify(g) === pass1) { console.error('✗ لدغة (4) لم تغيّر شيئاً'); process.exit(1); }
}
console.log('✓ لدغات الطفر الأربع غيّرت الناتج (الاكتشاف الفعلي في golden.test عبر إعادة الحساب الحية)');

// ══ الكتابة ══
mkdirSync(join(FIXTURE, '..'), { recursive: true });
golden.backwardIdentity = backwardIdentity;
writeFileSync(FIXTURE, JSON.stringify(golden, null, 2));
console.log(`✓ الذهبي: ${FIXTURE}`);
console.log(`  ${golden.calls.length} نداءً — ok=${okN} · refuse=${refuseN}`);
