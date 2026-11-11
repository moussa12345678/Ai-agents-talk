// ═══════════════════════════════════════════════════════════════════════════
// العطلة الذهبية لمحرك التركيب المحروس — STAGE 05 · PHASE 13 (FR-T5-009 · صف 15)
//
// البنية: tests/fixtures/cleaning/composition-golden.json تحمل بصمات sha256
// فوق بايتات RGBA الخام للمرشح والمقبول (قانون P08: حاوية PNG لا تُثبَّت أبداً
// — الملف يُفكّ خسراً-بلا-خسارة ثم يُبصم فوق خامته) لنداءات العطلة الكاملة
// tests/fixtures/corpus/composition/ (16 حالة / 17 نداءً: 6 قبول + 11 رفضاً
// بكود واحد لكل كود)، مولَّدة بتمريرتين متطابقتين بتّياً
// (scripts/gen-composition-golden.mjs) عبر الباب الأمامي الحي
// runCompositionAccept(db, projectDir, artifactId, input, deps) فوق قاعدة
// مشروع حقيقية لكل حالة (src/main/db/schema.sql حرفياً) بدورة P05 الكاملة
// (insertCleanupJob → READY → RUNNING → storeCleanupArtifact → CANDIDATE →
// REVIEW_REQUIRED حيث تقتضي الحالة). هذه التشغيلة:
//
//  (1) تثبّت شكل العطلة والبيان: العدّ والتعداد (16/17/6/11) وترتيب الحالات
//      CP-01..CP-16 وترتيب النداءات (الحالة ثم نداء المتابعة) وتطابق
//      outcome/code مع توقع البيان حرفياً + دبابيس الإصدارات الحية (المحرك
//      والبيان وsharp/libvips) + كل بصمة سداسية 64 حرفاً.
//  (2) تثبّت سلسلة المجموعة: بصمات القرص = بصمات البيان (أساس/مرشح/متابعة/
//      قناع) قبل أي تشغيل وبعده.
//  (3) تعيد الحساب حياً فوق ثلاث حالات تمثيلية (قبول هندسي CP-01 + رفض
//      OUT_OF_SCOPE لCP-05 + متابعة CP-15 كاملة بنداءيها مع الإزاحة عند
//      (page,role) وpreviousAccepted برمز 'first') بنفس تأسيس المولّد حرفياً
//      (قاعدة لكل حالة + لقطة إرسال + دورة المتجر الكاملة) وتقارن حقلاً-
//      حقلاً (outcome/code/affectedPx/outsidePx/bandPx/maxChannelErr/
//      identityProven/recount/previousAccepted/بصمات RGBA للمقبول ≡ المرشح)
//      — والرفض مثبَّت من الطرفين: بصمة ملف القاعدة + شجرة ملفات المشروع
//      كاملة + بصمة ملف المرشح قبل النداء ≡ بعده (صفر كتابة).
//  (4) تثبيت التلاعب (لدغات بنمط المولّد): تحوير affectedPx لCP-01 (+1) ⇒
//      يشتعل؛ قلب بايت سداسي في بصمة المقبول (flipHexByte بنمط العائلة) ⇒
//      يشتعل؛ قلب outcome لقبول إلى refuse ⇒ يشتعل؛ قلب code لرفض ⇒ يشتعل.
//  (5) تثبّت استقرار الملف: قراءتان متطابقتان (JSON round-trip).
//
// إعادة العد داخل التشغيلة عبر التوأم القياسي tests/helpers/compositionZones.ts
// (twinBand/twinChangedPixels — مرآة هندسة النطاق والفرق البتّي) — فتثبّت
// اتساق المرايا (مولّد/توأم/محرك/ذهبي) فوق النتائج الحية.
// ═══════════════════════════════════════════════════════════════════════════
import { readFileSync, copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import sharp from 'sharp';
import type { BBox } from '@shared/domain/types';
import { COMPOSITION_ENGINE_VERSION } from '@shared/cleaning/composition';
import type { CompositionRefusalCode } from '@shared/cleaning/composition';
import { runCompositionAccept } from '@main/services/cleaning/composition';
import type { AcceptCompositionInput, CompositionHistorySeed } from '@main/services/cleaning/composition';
import {
  insertCleanupJob,
  insertMaskDocument,
  insertMaskVersion,
  setCleanupJobStatus,
  storeCleanupArtifact,
} from '@main/services/cleaning/cleanupStore';
import { twinBand, twinChangedPixels } from '../helpers/compositionZones';
import type { TwinChangedStats } from '../helpers/compositionZones';

// ── العطلة والبيان والذهبي ──
const CORPUS_DIR = join(process.cwd(), 'tests', 'fixtures', 'corpus', 'composition');
const GOLDEN_PATH = join(process.cwd(), 'tests', 'fixtures', 'cleaning', 'composition-golden.json');
const SCHEMA_PATH = join(process.cwd(), 'src', 'main', 'db', 'schema.sql');

// ── بنية البيان (tests/fixtures/corpus/composition/manifest.json) ──
interface CpRegionSpec {
  id: string;
  type: string;
  bbox: BBox;
  polygon: number[][] | null;
  locked?: number;
  ghost?: boolean;
  regionRowShiftPx?: number;
}

interface CpMaskDoc {
  kind: 'copy' | 'protect';
  file: string;
  width: number;
  height: number;
  sha256: string;
  paintedPx: number;
  softEdges: boolean;
}

interface CpExpect {
  outcome: 'accept' | 'refuse';
  code?: string;
  affectedPx?: number;
  outsidePx?: number;
  supersedesFirst?: boolean;
}

interface CpCallSpec {
  candidateFile: string;
  candidateW: number;
  candidateH: number;
  candidateSha256: string;
  region: CpRegionSpec;
  jobStatus: string;
  expect: CpExpect;
}

interface CpCase extends CpCallSpec {
  id: string;
  pageFile: string;
  pageW: number;
  pageH: number;
  pageSha256: string;
  maskDoc: CpMaskDoc | null;
  neighbor: CpRegionSpec | null;
  jobStatus: string;
  inputHashOverride: string | null;
  followUp?: CpCallSpec;
  candidateTruncated?: boolean;
  candidateShaTampered?: boolean;
}

interface CpManifest {
  version: number;
  caseCount: number;
  callCount: number;
  outcomeTally: { accept: number; refuse: number };
  codeTally: Record<string, number>;
  bounds: { maskAlphaThreshold: number; guardPx: number; maxNeighborsReported: number };
  engineVersion: number;
  cases: CpCase[];
}

// ── بنية الذهبي (tests/fixtures/cleaning/composition-golden.json) ──
interface GoldenCall {
  id: string;
  call: number;
  outcome: 'accept' | 'refuse';
  code: string | null;
  candidateFileSha256: string;
  candidateRgbaSha256: string | null;
  refusalPin: { dbUnchanged: boolean; treeUnchanged: boolean; candidateUnchanged: boolean } | null;
  reviewRowExists: boolean;
  historyRowExists: boolean;
  historyKind: string | null;
  affectedPx?: number | null;
  outsidePx?: number | null;
  bandPx?: number | null;
  maxChannelErr?: number | null;
  pageRgbaSha256?: string;
  acceptedRgbaSha256?: string;
  identityProven?: boolean | null;
  recount?: { affectedPx: number; outsidePx: number; bandPx: number; maxChannelErr: number };
  previousAcceptedArtifactId?: string | null;
  previousAcceptedVerified?: boolean;
  supersededBySecond?: boolean | null;
}

interface Golden {
  version: number;
  generatedAt: string;
  engineVersion: number;
  sharpVersion: string;
  vipsVersion: string;
  corpusManifestVersion: number;
  caseCount: number;
  callCount: number;
  outcomeTally: { accept: number; refuse: number };
  codeTally: Record<string, number>;
  note: string;
  calls: GoldenCall[];
}

const MANIFEST = JSON.parse(readFileSync(join(CORPUS_DIR, 'manifest.json'), 'utf8')) as CpManifest;
const GOLDEN = JSON.parse(readFileSync(GOLDEN_PATH, 'utf8')) as Golden;
const SCHEMA_SQL = readFileSync(SCHEMA_PATH, 'utf8');

/** الترتيب الحرفي المتوقع — مرآة المولّد (حماية من انزياح الترتيب). */
const EXPECTED_CASE_ORDER = [
  'CP-01', 'CP-02', 'CP-03', 'CP-04', 'CP-05', 'CP-06', 'CP-07', 'CP-08',
  'CP-09', 'CP-10', 'CP-11', 'CP-12', 'CP-13', 'CP-14', 'CP-15', 'CP-16',
];

/** اتحاد أكواد الرفض السبعة عشر (المجمد — مرآة المولّد لتصنيف الرمي الحي). */
const REFUSAL_CODES: readonly CompositionRefusalCode[] = [
  'ARTIFACT_NOT_FOUND', 'JOB_NOT_IN_REVIEW', 'CANDIDATE_TAMPERED', 'COMPOSITION_DECODE_FAILED',
  'COMPOSITION_FORMAT_INVALID', 'COMPOSITION_DIMS_MISMATCH', 'ANCHOR_STALE', 'INPUT_EVOLVED',
  'REGION_NOT_FOUND', 'REGION_CHANGED_AT_ACCEPT', 'REGION_LOCKED', 'MASK_VERSION_NOT_FOUND',
  'MASK_DIMS_MISMATCH', 'PROTECTED_TOUCHED', 'NEIGHBOR_LOCKED', 'COMPOSITION_OUT_OF_SCOPE',
  'COMPOSITE_IDENTITY_BROKEN',
];

function sha256File(abs: string): string {
  return createHash('sha256').update(readFileSync(abs)).digest('hex');
}
function sha256Bytes(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/** فك PNG إلى RGBA خام — نفس مسار المولّد (sharp ensureAlpha raw). */
async function decodeRgba(bytes: Uint8Array): Promise<{ width: number; height: number; rgba: Uint8Array }> {
  const { data, info } = await sharp(Buffer.from(bytes)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  expect(info.channels).toBe(4);
  return { width: info.width, height: info.height, rgba: new Uint8Array(data) };
}

/** قناع النسخة/الحماية: RGB=255 والقيمة في ALPHA حصراً (مرآة maskToPng). */
async function decodeMaskAlpha(bytes: Uint8Array): Promise<Uint8Array> {
  const { rgba, width, height } = await decodeRgba(bytes);
  const out = new Uint8Array(width * height);
  for (let i = 0; i < out.length; i++) out[i] = rgba[i * 4 + 3]!;
  return out;
}

/** بصمة شجرة ملفات المشروع كاملة (مسارات + sha256 مرتبة) — مرآة المولّد. */
function treeFingerprint(rootDir: string): string {
  const entries: string[] = [];
  const walk = (rel: string): void => {
    const abs = join(rootDir, rel);
    for (const de of readdirSync(abs, { withFileTypes: true })) {
      const r = rel ? `${rel}/${de.name}` : de.name;
      if (de.isDirectory()) walk(r);
      else entries.push(`${r}:${sha256File(join(rootDir, r))}`);
    }
  };
  walk('');
  entries.sort();
  return entries.join('|');
}

/** تحوير بايت بنيّة في بصمة سداسية (مرآة المولّد والعائلة): تبقى سليمة الشكل
 *  (64 سداسية) وتتغير حتماً. */
function flipHexByte(hex: string): string {
  return (hex[0] === '0' ? '1' : '0') + hex.slice(1);
}

/** تصنيف رمز الرفض من رسالة الرمي الحية — أول كود من الاتحاد يظهر في النص. */
function codeFromRefusal(raw: string): CompositionRefusalCode | null {
  for (const code of REFUSAL_CODES) {
    if (raw.includes(code)) return code;
  }
  return null;
}

/** قائمة النداءات المتوقعة بترتيب البيان (الحالة ثم نداء المتابعة). */
function expectedCalls(m: CpManifest): Array<{ id: string; call: number; outcome: string; code: string | null }> {
  const out: Array<{ id: string; call: number; outcome: string; code: string | null }> = [];
  for (const c of m.cases) {
    out.push({ id: c.id, call: 1, outcome: c.expect.outcome, code: c.expect.code ?? null });
    if (c.followUp) {
      out.push({ id: c.id, call: 2, outcome: c.followUp.expect.outcome, code: c.followUp.expect.code ?? null });
    }
  }
  return out;
}

// ── إعادة الحساب الحية — مرآة تأسيس المولّد حرفياً (gen-composition-golden) ──

/**
 * إعادة بناء نداءات حالة كاملة عبر المحرك الحي: قاعدة مشروع حقيقية في دليل
 * مؤقت (schema.sql كما هو) + صف فصل وصفحة (بصمة الملف) + صفوف المناطق
 * (بأعلام البيان: ghost/regionRowShiftPx/locked/neighbor/followUp) + مستندات
 * الأقنعة إن لزمت، ثم لكل نداء: لقطة الإرسال (مرآة buildRequestSnapshot في
 * P12) + دورة المتجر الكاملة PENDING→READY→RUNNING→storeCleanupArtifact→
 * CANDIDATE→REVIEW_REQUIRED حيث تقتضي الحالة + التحوير إن أُمر (CP-14)، ثم
 * النداء الحي مع بصمات ما قبل/ما بعد (الرفض ثنائي الاتجاه) وإعادة العد عبر
 * التوأم (twinBand/twinChangedPixels). تُنظَّف القاعدة في finally كالمولّد.
 */
async function recomputeCaseCalls(c: CpCase): Promise<GoldenCall[]> {
  const pageId = `page-${c.id.toLowerCase()}`;
  const projDir = mkdtempSync(join(tmpdir(), 'cp-golden-live-'));
  mkdirSync(join(projDir, 'pages'), { recursive: true });
  const pageRel = `pages/${c.pageFile}`;
  copyFileSync(join(CORPUS_DIR, c.pageFile), join(projDir, pageRel));
  const dbPath = join(projDir, 'project.db');
  const db = new Database(dbPath);
  const records: GoldenCall[] = [];
  try {
    db.exec(SCHEMA_SQL);
    db.prepare(`INSERT INTO chapters (id, title, sort_order, mode) VALUES (?, ?, 0, NULL)`)
      .run('ch-cp', 'عطلة تركيب الصف 15');
    const pageHash = sha256File(join(projDir, pageRel));
    db.prepare(
      `INSERT INTO pages (id, chapter_id, sort_order, file_name, original_path, width, height, hash, mode, status) ` +
        `VALUES (?, 'ch-cp', 0, ?, ?, ?, ?, ?, NULL, 'imported')`,
    ).run(pageId, c.pageFile, pageRel, c.pageW, c.pageH, pageHash);

    // ══ صفوف المناطق: الهدف (بأعلامه) + الجار المقفل إن وجد + منطقة المتابعة ══
    const insRegion = db.prepare(
      `INSERT INTO regions (id, page_id, type, bbox, polygon, direction, script, orientation, language, bubble_id, confidence, locked, edit_status, proc_status) ` +
        `VALUES (?, ?, ?, ?, ?, 'rtl', 'arabic', 'horizontal', 'ar', NULL, 0.9, ?, 'new', 'pending')`,
    );
    const shift = c.region.regionRowShiftPx ?? 0;
    const rowBBox = shift
      ? { x: c.region.bbox.x + shift, y: c.region.bbox.y, w: c.region.bbox.w, h: c.region.bbox.h }
      : c.region.bbox;
    const rowPolygon = c.region.polygon
      ? (shift ? c.region.polygon.map((p) => [p[0]! + shift, p[1]!]) : c.region.polygon)
      : null;
    if (!c.region.ghost) {
      insRegion.run(
        c.region.id, pageId, c.region.type, JSON.stringify(rowBBox),
        rowPolygon ? JSON.stringify(rowPolygon) : null, c.region.locked ?? 0,
      );
    }
    if (c.neighbor) {
      insRegion.run(
        c.neighbor.id, pageId, c.neighbor.type, JSON.stringify(c.neighbor.bbox),
        JSON.stringify(c.neighbor.polygon), c.neighbor.locked ?? 0,
      );
    }
    if (c.followUp && !c.followUp.region.ghost) {
      insRegion.run(
        c.followUp.region.id, pageId, c.followUp.region.type, JSON.stringify(c.followUp.region.bbox),
        c.followUp.region.polygon ? JSON.stringify(c.followUp.region.polygon) : null,
        c.followUp.region.locked ?? 0,
      );
    }

    // ══ مستندات الأقنعة: نسخة (kind='clean') أو حماية (kind='protect') ══
    let copyMask: { docId: string; versionId: string; alpha: Uint8Array } | null = null;
    if (c.maskDoc && c.maskDoc.kind === 'copy') {
      const docId = `mdoc-${c.id.toLowerCase()}-copy`;
      const png = new Uint8Array(readFileSync(join(CORPUS_DIR, c.maskDoc.file)));
      insertMaskDocument(db, {
        id: docId, pageId, regionId: c.region.ghost ? null : c.region.id, kind: 'clean',
        imageHash: pageHash, width: c.pageW, height: c.pageH,
      });
      const ver = insertMaskVersion(db, projDir, {
        documentId: docId, version: 1, png,
        width: c.pageW, height: c.pageH,
        sourceImageHash: pageHash, sourceWidth: c.pageW, sourceHeight: c.pageH,
        strokes: [], paintedPx: c.maskDoc.paintedPx, author: 'user',
      });
      copyMask = { docId, versionId: ver.id, alpha: await decodeMaskAlpha(png) };
    }
    if (c.maskDoc && c.maskDoc.kind === 'protect') {
      const docId = `mdoc-${c.id.toLowerCase()}-protect`;
      const png = new Uint8Array(readFileSync(join(CORPUS_DIR, c.maskDoc.file)));
      insertMaskDocument(db, {
        id: docId, pageId, regionId: c.region.ghost ? null : c.region.id, kind: 'protect',
        imageHash: pageHash, width: c.pageW, height: c.pageH,
      });
      insertMaskVersion(db, projDir, {
        documentId: docId, version: 1, png,
        width: c.pageW, height: c.pageH,
        sourceImageHash: pageHash, sourceWidth: c.pageW, sourceHeight: c.pageH,
        strokes: [], paintedPx: c.maskDoc.paintedPx, author: 'user',
      });
    }

    // ══ النداءات: الأساسي ثم نداء المتابعة (CP-15) ══
    const callSpecs: CpCallSpec[] = c.followUp ? [c, c.followUp] : [c];
    let firstArtifactId: string | null = null;
    for (let callIdx = 0; callIdx < callSpecs.length; callIdx++) {
      const spec = callSpecs[callIdx]!;
      const call = callIdx + 1;
      const jobId = `job-${c.id.toLowerCase()}${c.followUp ? (call === 1 ? '-a' : '-b') : ''}`;
      // لقطة الإرسال (مرآة buildRequestSnapshot في P12) — هندسة البيان الأصلية
      const snapshot: Record<string, unknown> = {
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
      insertCleanupJob(db, {
        id: jobId, projectId: `prj-${c.id.toLowerCase()}`, pageId, scope: 'region',
        regionIds: [spec.region.id], intent: 'background-restoration', method: 'traditional',
        imageHash: pageHash, request: snapshot,
      });
      // الدورة القانونية الكاملة (آلة STATUS_TRANSITIONS المجمدة)
      setCleanupJobStatus(db, jobId, 'READY');
      setCleanupJobStatus(db, jobId, 'RUNNING');
      const candBytes = new Uint8Array(readFileSync(join(CORPUS_DIR, spec.candidateFile)));
      const art = storeCleanupArtifact(db, projDir, {
        jobId, pageId, regionId: spec.region.id, role: 'clean',
        png: candBytes, width: spec.candidateW, height: spec.candidateH,
        inputHash: c.inputHashOverride ?? pageHash,
        maskVersionId: copyMask && call === 1 ? copyMask.versionId : null,
        providerId: null,
      });
      setCleanupJobStatus(db, jobId, 'CANDIDATE');
      if (spec.jobStatus === 'REVIEW_REQUIRED') setCleanupJobStatus(db, jobId, 'REVIEW_REQUIRED');
      if (c.candidateShaTampered && call === 1) {
        db.prepare(`UPDATE cleanup_artifacts SET sha256 = ? WHERE id = ?`).run(flipHexByte(art.sha256), art.id);
      }

      // ══ بصمات ما قبل النداء + إعادة العد بالتوأم ══
      const candPath = join(projDir, 'assets', 'cleanup', 'candidates', jobId, `${pageId}.png`);
      const pageRgba = await decodeRgba(new Uint8Array(readFileSync(join(projDir, pageRel))));
      const pageRgbaSha256 = sha256Bytes(pageRgba.rgba);
      const candFileBytesBefore = new Uint8Array(readFileSync(candPath));
      const candFileShaBefore = sha256Bytes(candFileBytesBefore);
      let candRgbaBefore: { width: number; height: number; rgba: Uint8Array } | null = null;
      try {
        candRgbaBefore = await decodeRgba(candFileBytesBefore);
      } catch {
        candRgbaBefore = null; // المرشح المبتور (CP-13) لا يُفك — تثبيت الملف هو القابل للتطبيق
      }
      const maskAlpha = copyMask && call === 1 ? copyMask.alpha : null;
      const band = twinBand(c.pageW, c.pageH, {
        polygon: spec.region.polygon,
        bboxRect: spec.region.bbox,
        maskAlpha,
      });
      let bandPx = 0;
      for (let i = 0; i < band.length; i++) if (band[i] === 255) bandPx++;
      let stats: TwinChangedStats | null = null;
      if (candRgbaBefore !== null && candRgbaBefore.width === c.pageW && candRgbaBefore.height === c.pageH) {
        stats = twinChangedPixels(pageRgba.rgba, candRgbaBefore.rgba, c.pageW, c.pageH, band);
      }
      const dbShaBefore = sha256File(dbPath);
      const treeBefore = treeFingerprint(projDir);

      // ══ النداء الحي — الرفض يُصنَّف من رسالة الرمي ══
      let historyOrdinal = 0;
      const writeHistory = (dbHandle: Database.Database, entry: CompositionHistorySeed): number => {
        const id = `hist-${pageId}-c${call}-${historyOrdinal}`;
        dbHandle.prepare(
          `INSERT INTO history (id, page_id, kind, payload, inverse, label, actor, provider_id, ts, revision) ` +
            `VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
        ).run(
          id, pageId, entry.kind, JSON.stringify(entry.payload), JSON.stringify(entry.inverse),
          entry.label, entry.actor, entry.ts, entry.revision,
        );
        historyOrdinal++;
        return historyOrdinal;
      };
      const input: AcceptCompositionInput = {
        reviewer: 'user',
        reason: 'composition-golden',
        issues: [{ kind: 'edge-artifact', severity: 'info', note: 'composition-golden' }],
      };
      let outcome: 'accept' | 'refuse' = 'accept';
      let code: CompositionRefusalCode | null = null;
      let result: ReturnType<typeof runCompositionAccept> | null = null;
      try {
        result = runCompositionAccept(db, projDir, art.id, input, { writeHistory });
      } catch (err) {
        outcome = 'refuse';
        code = codeFromRefusal(err instanceof Error ? err.message : String(err));
      }

      // ══ بصمات ما بعد النداء ══
      const dbShaAfter = sha256File(dbPath);
      const treeAfter = treeFingerprint(projDir);
      const candFileShaAfter = sha256Bytes(new Uint8Array(readFileSync(candPath)));
      let candRgbaShaAfter: string | null = null;
      try {
        candRgbaShaAfter = sha256Bytes((await decodeRgba(new Uint8Array(readFileSync(candPath)))).rgba);
      } catch {
        candRgbaShaAfter = null;
      }

      const record: GoldenCall = {
        id: c.id,
        call,
        outcome,
        code: outcome === 'refuse' ? code : null,
        candidateFileSha256: candFileShaAfter,
        candidateRgbaSha256: candRgbaShaAfter,
        refusalPin: outcome === 'refuse'
          ? {
              dbUnchanged: dbShaAfter === dbShaBefore,
              treeUnchanged: treeAfter === treeBefore,
              candidateUnchanged: candFileShaAfter === candFileShaBefore,
            }
          : null,
        reviewRowExists: false,
        historyRowExists: false,
        historyKind: null,
      };
      if (outcome === 'accept' && result !== null) {
        const acceptedPath = join(projDir, 'assets', 'cleanup', 'accepted', pageId, `${art.id}.png`);
        const acceptedRgba = await decodeRgba(new Uint8Array(readFileSync(acceptedPath)));
        const reviewRows = db
          .prepare(`SELECT decision FROM cleanup_reviews WHERE artifact_id = ?`)
          .all(art.id) as Array<{ decision: string }>;
        const histRows = db
          .prepare(`SELECT kind FROM history WHERE page_id = ?`)
          .all(pageId) as Array<{ kind: string }>;
        const acceptHist = histRows.filter((r) => r.kind === 'cleanup:accept');
        record.affectedPx = result.report.affectedPx;
        record.outsidePx = result.report.outsidePx;
        record.bandPx = result.report.bandPx;
        record.maxChannelErr = result.report.maxChannelErr;
        record.pageRgbaSha256 = pageRgbaSha256;
        record.acceptedRgbaSha256 = sha256Bytes(acceptedRgba.rgba);
        record.identityProven = result.report.identityProven;
        if (stats !== null) {
          record.recount = {
            affectedPx: stats.count,
            outsidePx: stats.outsideCount,
            bandPx,
            maxChannelErr: stats.maxChannelErr,
          };
        }
        const prev = result.previousAcceptedArtifactId;
        if (spec.expect.supersedesFirst && firstArtifactId !== null) {
          const firstRow = db
            .prepare(`SELECT superseded_by FROM cleanup_artifacts WHERE id = ?`)
            .get(firstArtifactId) as { superseded_by: string | null };
          record.previousAcceptedArtifactId = prev === firstArtifactId ? 'first' : 'MISMATCH';
          record.previousAcceptedVerified = prev === firstArtifactId;
          record.supersededBySecond = firstRow.superseded_by === art.id;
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
      records.push(record);
    }
  } finally {
    db.close();
    rmSync(projDir, { recursive: true, force: true });
  }
  return records;
}

/** الحالات الثلاث التمثيلية — تُعاد مرة واحدة وتُخزَّن (حتمية بتّياً). */
let RECOMPUTED_CACHE: Map<string, GoldenCall[]> | null = null;
async function recomputeOnce(): Promise<Map<string, GoldenCall[]>> {
  if (RECOMPUTED_CACHE !== null) return RECOMPUTED_CACHE;
  const map = new Map<string, GoldenCall[]>();
  for (const id of ['CP-01', 'CP-05', 'CP-15']) {
    const c = MANIFEST.cases.find((x) => x.id === id)!;
    map.set(id, await recomputeCaseCalls(c));
  }
  RECOMPUTED_CACHE = map;
  return map;
}

/**
 * جامع الانحرافات: يقارن عطلةً (أو نسخة محرَّفة منها) ضد إعادة الحساب الحية
 * — يفحص نداءات العطلة الموجودة في إعادة الحساب (جرد العدّ الكامل وتطابق
 * البيان تسنده بوابة الشكل أعلاه). حقلاً-حقلاً: الاتجاه والرمز والبصمات
 * وثنائي الرفض والعدادات والتقرير وpreviousAccepted والإزاحة.
 */
function collectMismatches(
  goldenLike: Golden,
  recomputed: Map<string, GoldenCall[]>,
): string[] {
  const out: string[] = [];
  for (const g of goldenLike.calls) {
    const key = `${g.id}#${g.call}`;
    const caseRecords = recomputed.get(g.id);
    if (caseRecords === undefined) continue; // خارج مجموعة إعادة الحساب الثلاثية
    const r = caseRecords.find((x) => x.call === g.call);
    if (r === undefined) {
      out.push(`${key}: مفقودة من إعادة الحساب`);
      continue;
    }
    const tag = key;
    const fields: Array<readonly [string, unknown, unknown]> = [
      ['outcome', r.outcome, g.outcome],
      ['code', r.code ?? null, g.code ?? null],
      ['candidateFileSha256', r.candidateFileSha256, g.candidateFileSha256],
      ['candidateRgbaSha256', r.candidateRgbaSha256 ?? null, g.candidateRgbaSha256 ?? null],
      ['reviewRowExists', r.reviewRowExists, g.reviewRowExists],
      ['historyRowExists', r.historyRowExists, g.historyRowExists],
      ['historyKind', r.historyKind, g.historyKind],
    ];
    for (const [name, live, pinned] of fields) {
      if (live !== pinned) out.push(`${tag}.${name}: live=${String(live)} ≠ pinned=${String(pinned)}`);
    }
    if (g.outcome === 'refuse' || r.outcome === 'refuse') {
      const pin = r.refusalPin;
      const gPin = g.refusalPin;
      const pinsEqual = pin !== null
        && gPin !== null
        && pin.dbUnchanged === gPin.dbUnchanged
        && pin.treeUnchanged === gPin.treeUnchanged
        && pin.candidateUnchanged === gPin.candidateUnchanged;
      if (!pinsEqual) {
        out.push(`${tag}.refusalPin: live=${JSON.stringify(pin)} ≠ pinned=${JSON.stringify(gPin)}`);
      }
    }
    if (g.outcome === 'accept' && r.outcome === 'accept') {
      const acceptFields: Array<readonly [string, unknown, unknown]> = [
        ['affectedPx', r.affectedPx ?? null, g.affectedPx ?? null],
        ['outsidePx', r.outsidePx ?? null, g.outsidePx ?? null],
        ['bandPx', r.bandPx ?? null, g.bandPx ?? null],
        ['maxChannelErr', r.maxChannelErr ?? null, g.maxChannelErr ?? null],
        ['pageRgbaSha256', r.pageRgbaSha256 ?? null, g.pageRgbaSha256 ?? null],
        ['acceptedRgbaSha256', r.acceptedRgbaSha256 ?? null, g.acceptedRgbaSha256 ?? null],
        ['identityProven', r.identityProven ?? null, g.identityProven ?? null],
        ['previousAcceptedArtifactId', r.previousAcceptedArtifactId ?? null, g.previousAcceptedArtifactId ?? null],
        ['previousAcceptedVerified', r.previousAcceptedVerified ?? null, g.previousAcceptedVerified ?? null],
        ['supersededBySecond', r.supersededBySecond ?? null, g.supersededBySecond ?? null],
      ];
      for (const [name, live, pinned] of acceptFields) {
        if (live !== pinned) out.push(`${tag}.${name}: live=${String(live)} ≠ pinned=${String(pinned)}`);
      }
      const rc = r.recount;
      const grc = g.recount;
      const recountEqual = rc !== undefined
        && grc !== undefined
        && rc.affectedPx === grc.affectedPx
        && rc.outsidePx === grc.outsidePx
        && rc.bandPx === grc.bandPx
        && rc.maxChannelErr === grc.maxChannelErr;
      if (!recountEqual) {
        out.push(`${tag}.recount: live=${JSON.stringify(rc)} ≠ pinned=${JSON.stringify(grc)}`);
      }
    }
  }
  return out;
}

describe('التنظيف: عطلة التركيب المحروس الذهبية — بصمات خام + رفض ثنائي الاتجاه + متابعة CP-15 (FR-T5-009)', () => {
  it('fixture-shape-and-live-stamps: البنية والإصدارات الحية والعدّ والتعداد وترتيب النداءات وتطابق البيان حرفياً', () => {
    expect(GOLDEN.version).toBe(1);
    expect(GOLDEN.caseCount).toBe(16);
    expect(GOLDEN.callCount).toBe(17);
    expect(GOLDEN.outcomeTally).toEqual({ accept: 6, refuse: 11 });

    // دبابيس الإصدارات الحية — المحرك والعقد والبيان والمكتبات (tripwire)
    expect(GOLDEN.engineVersion).toBe(COMPOSITION_ENGINE_VERSION);
    expect(GOLDEN.engineVersion).toBe(1);
    expect(GOLDEN.corpusManifestVersion).toBe(MANIFEST.version);
    expect(GOLDEN.sharpVersion, 'sharp version drift — regenerate the golden (node scripts/gen-composition-golden.mjs)').toBe(sharp.versions.sharp);
    expect(GOLDEN.vipsVersion, 'libvips version drift — regenerate the golden (node scripts/gen-composition-golden.mjs)').toBe(sharp.versions.vips);
    expect(MANIFEST.caseCount).toBe(16);
    expect(MANIFEST.callCount).toBe(17);
    expect(MANIFEST.outcomeTally).toEqual({ accept: 6, refuse: 11 });
    expect(MANIFEST.engineVersion).toBe(COMPOSITION_ENGINE_VERSION);

    // حرّاس الترتيب: الحالات CP-01..CP-16 والنداءات (الحالة ثم المتابعة)
    expect(MANIFEST.cases.map((c) => c.id)).toEqual(EXPECTED_CASE_ORDER);
    const expected = expectedCalls(MANIFEST);
    expect(GOLDEN.calls).toHaveLength(17);
    expect(expected).toHaveLength(17);
    const codes: Record<string, number> = {};
    const tally = { accept: 0, refuse: 0 };
    for (let i = 0; i < expected.length; i++) {
      const g = GOLDEN.calls[i]!;
      const e = expected[i]!;
      expect(g.id, `نداء ${i}`).toBe(e.id);
      expect(g.call, `نداء ${i}`).toBe(e.call);
      expect(g.outcome, `${e.id}#${e.call} outcome`).toBe(e.outcome);
      expect(g.code ?? null, `${e.id}#${e.call} code`).toBe(e.code);
      tally[g.outcome] += 1;
      if (g.outcome === 'refuse') codes[g.code ?? 'UNKNOWN'] = (codes[g.code ?? 'UNKNOWN'] ?? 0) + 1;
    }
    expect(tally).toEqual({ accept: 6, refuse: 11 });
    expect(codes).toEqual(MANIFEST.codeTally); // كود واحد لكل كود رفض (11)

    // البصمات سداسية 64 حرفاً + أعلام القبول/الرفض
    for (const g of GOLDEN.calls) {
      expect(g.candidateFileSha256, `${g.id}#${g.call} candidateFileSha256`).toMatch(/^[0-9a-f]{64}$/);
      if (g.code === 'COMPOSITION_DECODE_FAILED') {
        // CP-13: المرشح المبتور لا يُفك — بصمة الملف (لا RGBA) هي القابل للتطبيق
        expect(g.candidateRgbaSha256).toBeNull();
      } else {
        expect(g.candidateRgbaSha256, `${g.id}#${g.call} candidateRgbaSha256`).toMatch(/^[0-9a-f]{64}$/);
      }
      if (g.outcome === 'accept') {
        expect(g.pageRgbaSha256, `${g.id}#${g.call} pageRgbaSha256`).toMatch(/^[0-9a-f]{64}$/);
        expect(g.acceptedRgbaSha256, `${g.id}#${g.call} acceptedRgbaSha256`).toMatch(/^[0-9a-f]{64}$/);
        expect(g.identityProven, `${g.id}#${g.call} identityProven`).toBe(true);
        expect(g.outsidePx, `${g.id}#${g.call} outsidePx`).toBe(0);
        // هوية المركّب: بصمة المقبول ≡ بصمة المرشح (backstop COMPOSITE_IDENTITY_BROKEN)
        expect(g.acceptedRgbaSha256).toBe(g.candidateRgbaSha256);
        expect(g.reviewRowExists).toBe(true);
        expect(g.historyRowExists).toBe(true);
        expect(g.historyKind).toBe('cleanup:accept');
      } else {
        expect(g.refusalPin, `${g.id}#${g.call} refusalPin`).not.toBeNull();
        expect(g.refusalPin!.dbUnchanged).toBe(true);
        expect(g.refusalPin!.treeUnchanged).toBe(true);
        expect(g.refusalPin!.candidateUnchanged).toBe(true);
        expect(g.reviewRowExists).toBe(false);
        expect(g.historyRowExists).toBe(false);
        expect(g.historyKind).toBeNull();
      }
    }
  }, 90000);

  it('corpus-integrity-chain: بصمات القرص = بصمات البيان حرفياً (أساس ومرشح ومتابعة وقناع لكل حالة)', () => {
    for (const c of MANIFEST.cases) {
      expect(sha256File(join(CORPUS_DIR, c.pageFile)), `${c.id} page`).toBe(c.pageSha256);
      expect(sha256File(join(CORPUS_DIR, c.candidateFile)), `${c.id} candidate`).toBe(c.candidateSha256);
      if (c.followUp) {
        expect(sha256File(join(CORPUS_DIR, c.followUp.candidateFile)), `${c.id} followUp candidate`).toBe(c.followUp.candidateSha256);
      }
      if (c.maskDoc) {
        expect(sha256File(join(CORPUS_DIR, c.maskDoc.file)), `${c.id} mask`).toBe(c.maskDoc.sha256);
      }
    }
  }, 90000);

  it('live-recompute-cp01-accept: القبول الهندسي CP-01 يعاد حسابه عبر المحرك الحي ⇒ كل الحقول مطابقة والعدّ التحليلي يطابق', async () => {
    const recomputed = await recomputeOnce();
    const cp01 = recomputed.get('CP-01')!;
    expect(cp01).toHaveLength(1);
    const live = cp01[0]!;
    expect(live.outcome).toBe('accept');
    expect(live.code).toBeNull();

    // تقاطع العطلة لCP-01 وحده — صفر انحراف عبر كل الحقول
    const slice: Golden = { ...GOLDEN, calls: GOLDEN.calls.filter((r) => r.id === 'CP-01') };
    expect(collectMismatches(slice, recomputed)).toEqual([]);

    // تثبيت مركّز (بالقيم المقفولة): 9600 بكسلاً داخل النطاق وصفر خارج
    const pinned = GOLDEN.calls.find((r) => r.id === 'CP-01' && r.call === 1)!;
    expect(live.affectedPx).toBe(pinned.affectedPx);
    expect(live.affectedPx).toBe(9600);
    expect(live.outsidePx).toBe(0);
    expect(live.bandPx).toBe(pinned.bandPx);
    expect(live.maxChannelErr).toBe(pinned.maxChannelErr);
    expect(live.identityProven).toBe(true);
    expect(live.previousAcceptedArtifactId).toBeNull();
    // بصمة المقبول ≡ بصمة المرشح (هوية المركّب — backstop المحرك)
    expect(live.acceptedRgbaSha256).toBe(live.candidateRgbaSha256);
    // إعادة العد بالتوأم = تقرير المحرك = الذهبي (المرايا الأربع)
    expect(live.recount).toEqual(pinned.recount);
    expect(live.recount!.affectedPx).toBe(live.affectedPx);
    expect(live.recount!.outsidePx).toBe(0);
  }, 300000);

  it('live-recompute-cp05-refuse: رفض OUT_OF_SCOPE لCP-05 يعاد حسابه ⇒ الرمز الحرفي وتثبيت ثنائي الاتجاه (صفر كتابة)', async () => {
    const recomputed = await recomputeOnce();
    const cp05 = recomputed.get('CP-05')!;
    expect(cp05).toHaveLength(1);
    const live = cp05[0]!;
    expect(live.outcome).toBe('refuse');
    expect(live.code).toBe('COMPOSITION_OUT_OF_SCOPE');

    // تقاطع العطلة لCP-05 — صفر انحراف
    const slice: Golden = { ...GOLDEN, calls: GOLDEN.calls.filter((r) => r.id === 'CP-05') };
    expect(collectMismatches(slice, recomputed)).toEqual([]);

    // الرفض ثنائي الاتجاه: قاعدة + شجرة ملفات + مرشح — قبل ≡ بعد (صفر كتابة)
    expect(live.refusalPin).not.toBeNull();
    expect(live.refusalPin!.dbUnchanged).toBe(true);
    expect(live.refusalPin!.treeUnchanged).toBe(true);
    expect(live.refusalPin!.candidateUnchanged).toBe(true);
    expect(live.reviewRowExists).toBe(false);
    expect(live.historyRowExists).toBe(false);
    expect(live.historyKind).toBeNull();
  }, 300000);

  it('live-recompute-cp15-followup: متابعة CP-15 كاملة بنداءيها ⇒ قبولان والإزاحة عند (page,role) وpreviousAccepted=first', async () => {
    const recomputed = await recomputeOnce();
    const cp15 = recomputed.get('CP-15')!;
    expect(cp15).toHaveLength(2); // النداءان: الأساسي ثم المتابعة

    // تقاطع العطلة لCP-15 (بنداءيه) — صفر انحراف
    const slice: Golden = { ...GOLDEN, calls: GOLDEN.calls.filter((r) => r.id === 'CP-15') };
    expect(collectMismatches(slice, recomputed)).toEqual([]);

    const first = cp15[0]!;
    const second = cp15[1]!;
    // النداء الأول: قبول بلا سابق حيّ — 9600 داخل النطاق
    expect(first.outcome).toBe('accept');
    expect(first.previousAcceptedArtifactId).toBeNull();
    expect(first.affectedPx).toBe(9600);
    expect(first.outsidePx).toBe(0);
    // النداء الثاني (المتابعة): قبول يزيح الأول — previousAccepted برمز 'first'
    expect(second.outcome).toBe('accept');
    expect(second.previousAcceptedArtifactId).toBe('first');
    expect(second.previousAcceptedVerified).toBe(true);
    expect(second.supersededBySecond).toBe(true); // صف الأول superseded_by = الثاني
    expect(second.affectedPx).toBe(6000);
    expect(second.outsidePx).toBe(0);
    expect(second.identityProven).toBe(true);
    // كلا المقبولين ≡ مرشحيهما (هوية المركّب)
    expect(first.acceptedRgbaSha256).toBe(first.candidateRgbaSha256);
    expect(second.acceptedRgbaSha256).toBe(second.candidateRgbaSha256);
    // الصفحة نفسها للنداءين — بصمة رأس واحدة (الأصل لم يتغير بين النداءين)
    expect(second.pageRgbaSha256).toBe(first.pageRgbaSha256);
  }, 300000);

  it('mutation-verification: النسخ المحرَّفة (affectedPx+1 · بصمة flipHexByte · قلب outcome · قلب code) تصطدم بإعادة الحساب الحية', async () => {
    const recomputed = await recomputeOnce();

    // (أ) تحوير affectedPx لCP-01 (+1) ⇒ بوابة العدّ التحليلي (مرآة لدغة المولّد)
    const biteAffected = structuredClone(GOLDEN);
    const r01 = biteAffected.calls.find((r) => r.id === 'CP-01' && r.call === 1)!;
    r01.affectedPx = (r01.affectedPx ?? 0) + 1;
    const mAffected = collectMismatches(biteAffected, recomputed);
    expect(mAffected.length).toBeGreaterThan(0);
    expect(mAffected.some((m) => m.includes('CP-01#1.affectedPx'))).toBe(true);

    // (ب) تحوير بايت سداسي واحد في بصمة المقبول لCP-01 (flipHexByte بنمط العائلة)
    const biteSha = structuredClone(GOLDEN);
    const s01 = biteSha.calls.find((r) => r.id === 'CP-01' && r.call === 1)!;
    s01.acceptedRgbaSha256 = flipHexByte(s01.acceptedRgbaSha256!);
    const mSha = collectMismatches(biteSha, recomputed);
    expect(mSha.length).toBeGreaterThan(0);
    expect(mSha.some((m) => m.includes('CP-01#1.acceptedRgbaSha256'))).toBe(true);

    // (ج) قلب outcome لقبول CP-01 إلى refuse ⇒ بوابة الاتجاه
    const biteOutcome = structuredClone(GOLDEN);
    const o01 = biteOutcome.calls.find((r) => r.id === 'CP-01' && r.call === 1)!;
    o01.outcome = 'refuse';
    o01.code = 'REGION_LOCKED';
    const mOutcome = collectMismatches(biteOutcome, recomputed);
    expect(mOutcome.length).toBeGreaterThan(0);
    expect(mOutcome.some((m) => m.includes('CP-01#1.outcome'))).toBe(true);

    // (د) قلب code لرفض CP-05 إلى REGION_LOCKED ⇒ بوابة الرمز الحرفي
    const biteCode = structuredClone(GOLDEN);
    const c05 = biteCode.calls.find((r) => r.id === 'CP-05' && r.call === 1)!;
    c05.code = 'REGION_LOCKED';
    const mCode = collectMismatches(biteCode, recomputed);
    expect(mCode.length).toBeGreaterThan(0);
    expect(mCode.some((m) => m.includes('CP-05#1.code'))).toBe(true);
  }, 300000);

  it('golden-stability-and-originals: قراءتان متطابقتان (JSON round-trip) وملفات العطلة لم تُمسّ بعد التشغيلة', () => {
    // قراءتان من القرص — تطابق تام (استقرار الملف)
    const first = JSON.parse(readFileSync(GOLDEN_PATH, 'utf8')) as Golden;
    const second = JSON.parse(readFileSync(GOLDEN_PATH, 'utf8')) as Golden;
    expect(first).toEqual(second);
    expect(first).toEqual(GOLDEN);
    // دورة JSON كاملة — لا فقدان ولا تحوّل
    expect(JSON.parse(JSON.stringify(GOLDEN))).toEqual(GOLDEN);

    // ملفات العطلة (أساس/مرشح/متابعة/قناع) لم تُمسّ بعد إعادة الحساب الحية كلها
    for (const c of MANIFEST.cases) {
      expect(sha256File(join(CORPUS_DIR, c.pageFile)), `${c.id} page untouched`).toBe(c.pageSha256);
      expect(sha256File(join(CORPUS_DIR, c.candidateFile)), `${c.id} candidate untouched`).toBe(c.candidateSha256);
      if (c.followUp) {
        expect(sha256File(join(CORPUS_DIR, c.followUp.candidateFile)), `${c.id} followUp untouched`).toBe(c.followUp.candidateSha256);
      }
      if (c.maskDoc) {
        expect(sha256File(join(CORPUS_DIR, c.maskDoc.file)), `${c.id} mask untouched`).toBe(c.maskDoc.sha256);
      }
    }
  }, 90000);
});
