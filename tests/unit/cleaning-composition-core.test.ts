// ═══════════════════════════════════════════════════════════════════════════
// محرك التركيب — القلب الحي فوق مشاريع حقيقية — STAGE 05 · PHASE 13 (FR-T5-009 · صف 15)
//
// runCompositionAccept / verifyCompositionCandidate
// (src/main/services/cleaning/composition.ts) يُختبَران هنا من الباب الأمامي فوق
// قواعد مشاريع حقيقية مؤقتة (نمط تجهيز الذهب gen-composition-golden.mjs حرفياً):
// قاعدة schema.sql حرفياً في mkdtemp + صفحة (pages/<file> مع hash=sha256(الملف))
// + صف regions من بيان المجموعة (بأعلامه: ghost/regionRowShiftPx/locked/neighbor)
// + مستندات الأقنعة عبر insertMaskDocument/insertMaskVersion عند الاقتضاء
// + المهمة بدورتها القانونية الكاملة (insertCleanupJob → READY → RUNNING →
// storeCleanupArtifact → CANDIDATE → REVIEW_REQUIRED حيث تقتضي الحالة) وطلبها
// يحمل لقطة الإرسال (مرآة buildRequestSnapshot). التحويرات المطلوبة تُطبَّق قبل
// النداء (قلب بايت بالمرشح/تحديث أعمدة/تحوير الصفحة/حذف صف النسخة).
//
// المغطى (كل بوابة بكودها الحرفي وتفاصيلها — الأرقام كلها من بيان المجموعة
// tests/fixtures/corpus/composition/manifest.json أو مقيسة من ملفاتها):
//   ARTIFACT_NOT_FOUND / JOB_NOT_IN_REVIEW (CANDIDATE) / CANDIDATE_TAMPERED
//   (قلب بايت بالمرشح بعد التخزين) / COMPOSITION_DECODE_FAILED (CP-13 المبتور)
//   / COMPOSITION_FORMAT_INVALID (mime='image/jpeg') / COMPOSITION_DIMS_MISMATCH
//   (الاتجاهان: مفكوك≠مسجل بتحديث عمودي width→319×240 ⇒ 320x240vs319x240؛
//   ومسجل≠صفحة بCP-06 الصادق 319×240 ⇒ 319x240vs320x240) / ANCHOR_STALE (تحوير
//   ملف الصفحة) / INPUT_EVOLVED (CP-12 override) / REGION_NOT_FOUND (ghost)
//   / REGION_CHANGED_AT_ACCEPT (+7px) / REGION_LOCKED / MASK_VERSION_NOT_FOUND
//   (حذف صف النسخة) / MASK_DIMS_MISMATCH (نسخة بأبعاد 319×240) / PROTECTED_TOUCHED
//   (4800 مقيسة) / NEIGHBOR_LOCKED (rg-cp-11-n:2400 مقيسة) / COMPOSITION_OUT_OF_SCOPE
//   (نقطة مفردة خارج النطاق — CP-05 خارجPx=1).
//
// الترتيب الملزم: حالة تكسر شرطين ⇒ الكود الأسبق يشتعل حصراً (مبتور+mime محرف
// ⇒ DECODE قبل FORMAT؛ dims+خارج-النطاق ⇒ DIMS أولاً).
// الرفض = صفر كتابة: بصمة ملف القاعدة + شجرة الملفات قبل ≡ بعد لكل رفض.
// القبول السليم: النتيجة {review, report, previousAcceptedArtifactId} — التقرير
// بالأعداد المقيسة، ملف المقبول ≡ بايتات المرشح، صفا المراجعة والتاريخ موجودان
// (kind='cleanup:accept' حرفياً، payload يحمل report، inverse يحمل
// previousAcceptedArtifactId)، والمرشح المطابق تماماً (CP-04) يُقبل بأثر صفري.
// verifyCompositionCandidate: قراءة فقط — نفس نتائج runCompositionAccept في
// الاتجاهين وبلا أي كتابة؛ ومدخل فاسد يرمي قبل أي لمس قاعدة.
// صفر شبكة: خنّاق fetch مسلَّح قبل أول it ومقفول التأكيد في afterAll.
// ═══════════════════════════════════════════════════════════════════════════
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import Database from 'better-sqlite3';
import { runCompositionAccept, verifyCompositionCandidate } from '@main/services/cleaning/composition';
import type { AcceptCompositionDeps, AcceptCompositionInput } from '@main/services/cleaning/composition';
import * as STORE_ from '@main/services/cleaning/cleanupStore';

// ---------- الخنّاق: مسلَّح قبل أول it، مقفول التأكيد بعد آخرها ----------

beforeAll(() => {
  vi.stubGlobal('fetch', () => {
    throw new Error('ZERO-NETWORK: composition engine never hits the network');
  });
});

afterAll(() => {
  expect(() => globalThis.fetch('https://never.example/zenith')).toThrow(
    /ZERO-NETWORK: composition engine never hits the network/,
  );
  vi.unstubAllGlobals();
});

// ---------- العطلة والبيان والمخطط ----------

const CORPUS_DIR = join(process.cwd(), 'tests', 'fixtures', 'corpus', 'composition');
const SCHEMA_SQL = readFileSync(join(process.cwd(), 'src', 'main', 'db', 'schema.sql'), 'utf8');

interface CorpusRegion {
  id: string;
  type: string;
  bbox: { x: number; y: number; w: number; h: number };
  polygon: number[][] | null;
  locked?: number;
  ghost?: boolean;
  regionRowShiftPx?: number;
}

interface CorpusMaskDoc {
  kind: 'copy' | 'protect';
  file: string;
  width: number;
  height: number;
  sha256: string;
  paintedPx: number;
  softEdges: boolean;
}

interface CorpusExpect {
  outcome: 'accept' | 'refuse';
  affectedPx?: number;
  outsidePx?: number;
  code?: string;
  supersedesFirst?: boolean;
}

interface CorpusFollowUp {
  candidateFile: string;
  candidateW: number;
  candidateH: number;
  candidateSha256: string;
  region: CorpusRegion;
  jobStatus: string;
  expect: CorpusExpect;
}

interface CorpusCase {
  id: string;
  pageFile: string;
  pageW: number;
  pageH: number;
  pageSha256: string;
  candidateFile: string;
  candidateW: number;
  candidateH: number;
  candidateSha256: string;
  region: CorpusRegion;
  neighbor: CorpusRegion | null;
  maskDoc: CorpusMaskDoc | null;
  followUp: CorpusFollowUp | null;
  jobStatus: string;
  inputHashOverride: string | null;
  expect: CorpusExpect;
}

/** الشكل الخام كما يسقطه JSON (المفاتيح الغائبة undefined لا null). */
interface CorpusCaseRaw extends Omit<CorpusCase, 'neighbor' | 'maskDoc' | 'followUp'> {
  neighbor?: CorpusRegion | null;
  maskDoc?: CorpusMaskDoc | null;
  followUp?: CorpusFollowUp | null;
}

interface CorpusManifestRaw {
  cases: CorpusCaseRaw[];
  bounds: { maskAlphaThreshold: number; guardPx: number; maxNeighborsReported: number };
  engineVersion: number;
}

interface CorpusManifest {
  cases: CorpusCase[];
  bounds: { maskAlphaThreshold: number; guardPx: number; maxNeighborsReported: number };
  engineVersion: number;
}

const MANIFEST: CorpusManifest = (() => {
  const raw = JSON.parse(readFileSync(join(CORPUS_DIR, 'manifest.json'), 'utf8')) as CorpusManifestRaw;
  return {
    ...raw,
    cases: raw.cases.map((c) => ({
      ...c,
      neighbor: c.neighbor ?? null,
      maskDoc: c.maskDoc ?? null,
      followUp: c.followUp ?? null,
    })),
  };
})();

function manifestCase(caseId: string): CorpusCase {
  const c = MANIFEST.cases.find((x) => x.id === caseId);
  if (c === undefined) throw new Error(`case ${caseId} not found in the composition corpus manifest`);
  return c;
}

function sha256Hex(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

// ---------- العطالة: مشروع حقيقي مؤقت لكل حالة (نمط تجهيز الذهب) ----------

interface Fixture {
  caseId: string;
  db: Database.Database;
  projDir: string;
  dbPath: string;
  pageId: string;
  pageAbs: string;
  jobId: string;
  artifactId: string;
  maskVersionId: string | null;
  candidateAbs: string;
  acceptedAbs: string;
}

interface Overrides {
  ghostRegion?: boolean;            // default: manifest region.ghost === true
  shiftRowPx?: number;              // default: manifest region.regionRowShiftPx ?? 0
  rowLocked?: number;               // default: manifest region.locked ?? 0
  candidateFile?: string;           // default: manifest candidateFile
  recordW?: number;                 // default: manifest candidateW
  recordH?: number;                 // default: manifest candidateH
  inputHash?: string;               // default: manifest inputHashOverride ?? pageHash
  promoteReview?: boolean;          // default: spec.jobStatus === 'REVIEW_REQUIRED'
  copyMask?: { file: string; width: number; height: number; paintedPx?: number | null };
  attachCopyMask?: boolean;         // default: manifest maskDoc?.kind === 'copy'
  attachProtectDoc?: boolean;       // default: manifest maskDoc?.kind === 'protect'
  insertNeighbor?: boolean;         // default: manifest neighbor !== null
  tamperCandidate?: boolean;        // قلب بايت بالمرشح على القرص بعد التخزين
  tamperPage?: boolean;             // تحوير ملف الصفحة بعد المرساة
  updateArtifact?: { mime?: string; width?: number; height?: number };
  deleteMaskVersionRow?: boolean;   // حذف صف النسخة بعد التخزين
}

const teardowns: Array<() => void> = [];
afterEach(() => {
  while (teardowns.length > 0) teardowns.pop()!();
});

function regionRowValues(r: CorpusRegion, shift: number): { bbox: string; polygon: string | null } {
  const bbox = shift ? { ...r.bbox, x: r.bbox.x + shift } : r.bbox;
  const poly = r.polygon === null ? null : (shift ? r.polygon.map((p) => [p[0]! + shift, p[1]!]) : r.polygon);
  return { bbox: JSON.stringify(bbox), polygon: poly === null ? null : JSON.stringify(poly) };
}

function setupCase(caseId: string, over: Overrides = {}): Fixture {
  const c = manifestCase(caseId);
  const projDir = mkdtempSync(join(tmpdir(), 'cp-core-'));
  mkdirSync(join(projDir, 'pages'), { recursive: true });
  const pageRel = `pages/${c.pageFile}`;
  copyFileSync(join(CORPUS_DIR, c.pageFile), join(projDir, pageRel));
  const dbPath = join(projDir, 'project.db');
  const db = new Database(dbPath);
  db.exec(SCHEMA_SQL);
  db.prepare('INSERT INTO chapters (id, title, sort_order, mode) VALUES (?, ?, 0, NULL)')
    .run('ch-cp', 'عطلة تركيب الصف 15');
  const pageHash = sha256Hex(readFileSync(join(projDir, pageRel)));
  // tripwire: بصمة الصفحة من البيان — انحراف المجموعة يُصطاد هنا لا في الأرقام.
  expect(pageHash, `corpus tripwire: ${caseId} page bytes drifted from the manifest sha`).toBe(c.pageSha256);
  const pageId = `page-${caseId.toLowerCase()}`;
  db.prepare(
    'INSERT INTO pages (id, chapter_id, sort_order, file_name, original_path, width, height, hash, mode, status) ' +
      'VALUES (?, ?, 0, ?, ?, ?, ?, ?, NULL, ?)',
  ).run(pageId, 'ch-cp', c.pageFile, pageRel, c.pageW, c.pageH, pageHash, 'imported');

  // ══ صفوف المناطق: الهدف (بأعلامه) + الجار المقفل إن وجد + منطقة المتابعة ══
  const insRegion = db.prepare(
    'INSERT INTO regions (id, page_id, type, bbox, polygon, direction, script, orientation, language, bubble_id, confidence, locked, edit_status, proc_status) ' +
      "VALUES (?, ?, ?, ?, ?, 'rtl', 'arabic', 'horizontal', 'ar', NULL, 0.9, ?, 'new', 'pending')",
  );
  const ghost = over.ghostRegion ?? c.region.ghost === true;
  const shift = over.shiftRowPx ?? c.region.regionRowShiftPx ?? 0;
  const rowLocked = over.rowLocked ?? c.region.locked ?? 0;
  if (!ghost) {
    const { bbox, polygon } = regionRowValues(c.region, shift);
    insRegion.run(c.region.id, pageId, c.region.type, bbox, polygon, rowLocked);
  }
  if ((over.insertNeighbor ?? true) && c.neighbor !== null) {
    const nb = regionRowValues(c.neighbor, 0);
    insRegion.run(c.neighbor.id, pageId, c.neighbor.type, nb.bbox, nb.polygon, c.neighbor.locked ?? 0);
  }
  if (c.followUp !== null) {
    const fu = regionRowValues(c.followUp.region, 0);
    insRegion.run(c.followUp.region.id, pageId, c.followUp.region.type, fu.bbox, fu.polygon, c.followUp.region.locked ?? 0);
  }

  // ══ مستندات الأقنعة: نسخة (kind='clean') أو حماية (kind='protect') ══
  let copyMaskVersionId: string | null = null;
  const wantCopy = over.attachCopyMask ?? c.maskDoc?.kind === 'copy';
  if (wantCopy && c.maskDoc !== null) {
    const docId = `mdoc-${caseId.toLowerCase()}-copy`;
    STORE_.insertMaskDocument(db, {
      id: docId, pageId, regionId: ghost ? null : c.region.id, kind: 'clean',
      imageHash: pageHash, width: c.pageW, height: c.pageH,
    });
    const file = over.copyMask?.file ?? c.maskDoc.file;
    const w = over.copyMask?.width ?? c.maskDoc.width;
    const h = over.copyMask?.height ?? c.maskDoc.height;
    const painted = over.copyMask?.paintedPx !== undefined ? over.copyMask.paintedPx : c.maskDoc.paintedPx;
    const ver = STORE_.insertMaskVersion(db, projDir, {
      documentId: docId, version: 1, png: new Uint8Array(readFileSync(join(CORPUS_DIR, file))),
      width: w, height: h,
      sourceImageHash: pageHash, sourceWidth: c.pageW, sourceHeight: c.pageH,
      strokes: [], paintedPx: painted, author: 'user',
    });
    copyMaskVersionId = ver.id;
  }
  const wantProtect = over.attachProtectDoc ?? c.maskDoc?.kind === 'protect';
  if (wantProtect && c.maskDoc !== null) {
    const docId = `mdoc-${caseId.toLowerCase()}-protect`;
    STORE_.insertMaskDocument(db, {
      id: docId, pageId, regionId: ghost ? null : c.region.id, kind: 'protect',
      imageHash: pageHash, width: c.pageW, height: c.pageH,
    });
    STORE_.insertMaskVersion(db, projDir, {
      documentId: docId, version: 1, png: new Uint8Array(readFileSync(join(CORPUS_DIR, c.maskDoc.file))),
      width: c.maskDoc.width, height: c.maskDoc.height,
      sourceImageHash: pageHash, sourceWidth: c.pageW, sourceHeight: c.pageH,
      strokes: [], paintedPx: c.maskDoc.paintedPx, author: 'user',
    });
  }

  // ══ المهمة بدورتها القانونية الكاملة + المصنوع عبر المتجر ══
  const jobId = `job-${caseId.toLowerCase()}`;
  const snapshot: Record<string, unknown> = {
    zone: 'region',
    regionId: c.region.id,
    regionType: c.region.type,
    bbox: c.region.bbox,
    polygon: c.region.polygon,
    locked: (c.region.locked ?? 0) === 1,
    maskDocumentId: copyMaskVersionId !== null ? `mdoc-${caseId.toLowerCase()}-copy` : null,
    maskVersion: copyMaskVersionId !== null ? 1 : null,
    bounds: { ...MANIFEST.bounds },
    engineVersion: MANIFEST.engineVersion,
    method: 'traditional',
  };
  STORE_.insertCleanupJob(db, {
    id: jobId, projectId: `prj-${caseId.toLowerCase()}`, pageId, scope: 'region',
    regionIds: [c.region.id], intent: 'background-restoration', method: 'traditional',
    imageHash: pageHash, request: snapshot,
  });
  STORE_.setCleanupJobStatus(db, jobId, 'READY');
  STORE_.setCleanupJobStatus(db, jobId, 'RUNNING');
  const candidateFile = over.candidateFile ?? c.candidateFile;
  const candBytes = new Uint8Array(readFileSync(join(CORPUS_DIR, candidateFile)));
  const art = STORE_.storeCleanupArtifact(db, projDir, {
    jobId, pageId, regionId: c.region.id, role: 'clean', // المصنوع يشير إلى المنطقة دائماً (البيان: ghost يعني غياب الصف لا غياب الإحالة)
    png: candBytes, width: over.recordW ?? c.candidateW, height: over.recordH ?? c.candidateH,
    inputHash: over.inputHash ?? c.inputHashOverride ?? pageHash,
    maskVersionId: copyMaskVersionId, providerId: null,
  });
  STORE_.setCleanupJobStatus(db, jobId, 'CANDIDATE');
  if (over.promoteReview ?? c.jobStatus === 'REVIEW_REQUIRED') {
    STORE_.setCleanupJobStatus(db, jobId, 'REVIEW_REQUIRED');
  }

  // ══ التحويرات بعد التخزين وقبل النداء ══
  const candidateAbs = join(projDir, 'assets', 'cleanup', 'candidates', jobId, `${pageId}.png`);
  if (over.deleteMaskVersionRow && art.maskVersionId !== null) {
    db.prepare('DELETE FROM mask_versions WHERE id = ?').run(art.maskVersionId);
  }
  if (over.updateArtifact) {
    if (over.updateArtifact.mime !== undefined) {
      db.prepare('UPDATE cleanup_artifacts SET mime = ? WHERE id = ?').run(over.updateArtifact.mime, art.id);
    }
    if (over.updateArtifact.width !== undefined) {
      db.prepare('UPDATE cleanup_artifacts SET width = ? WHERE id = ?').run(over.updateArtifact.width, art.id);
    }
    if (over.updateArtifact.height !== undefined) {
      db.prepare('UPDATE cleanup_artifacts SET height = ? WHERE id = ?').run(over.updateArtifact.height, art.id);
    }
  }
  if (over.tamperCandidate) {
    const bytes = readFileSync(candidateAbs);
    bytes[bytes.length - 1] = (bytes[bytes.length - 1]! ^ 0x5a) & 0xff; // قلب بايت دون تغيير الطول
    writeFileSync(candidateAbs, bytes);
  }
  if (over.tamperPage) {
    const pb = readFileSync(join(projDir, pageRel));
    pb[pb.length - 1] = (pb[pb.length - 1]! ^ 0x5a) & 0xff; // تحوير المرساة — يبقى فك الأساس بعيد المنال
    writeFileSync(join(projDir, pageRel), pb);
  }

  teardowns.push(() => {
    db.close();
    rmSync(projDir, { recursive: true, force: true });
  });
  return {
    caseId, db, projDir, dbPath, pageId,
    pageAbs: join(projDir, pageRel),
    jobId, artifactId: art.id,
    maskVersionId: art.maskVersionId,
    candidateAbs,
    acceptedAbs: join(projDir, 'assets', 'cleanup', 'accepted', pageId, `${art.id}.png`),
  };
}

/** نداء المتابعة (CP-15 الثاني) على نفس المشروع — مرآة callSpecs في المولّد. */
function addFollowUpCall(f: Fixture): Fixture {
  const c = manifestCase(f.caseId);
  if (c.followUp === null) throw new Error(`case ${f.caseId} has no followUp call`);
  const fu = c.followUp;
  const jobId = `job-${f.caseId.toLowerCase()}-b`;
  const snapshot: Record<string, unknown> = {
    zone: 'region',
    regionId: fu.region.id,
    regionType: fu.region.type,
    bbox: fu.region.bbox,
    polygon: fu.region.polygon,
    locked: (fu.region.locked ?? 0) === 1,
    maskDocumentId: null,
    maskVersion: null,
    bounds: { ...MANIFEST.bounds },
    engineVersion: MANIFEST.engineVersion,
    method: 'traditional',
  };
  STORE_.insertCleanupJob(f.db, {
    id: jobId, projectId: `prj-${f.caseId.toLowerCase()}`, pageId: f.pageId, scope: 'region',
    regionIds: [fu.region.id], intent: 'background-restoration', method: 'traditional',
    imageHash: sha256Hex(readFileSync(f.pageAbs)), request: snapshot,
  });
  STORE_.setCleanupJobStatus(f.db, jobId, 'READY');
  STORE_.setCleanupJobStatus(f.db, jobId, 'RUNNING');
  const pageHash = sha256Hex(readFileSync(f.pageAbs));
  const art = STORE_.storeCleanupArtifact(f.db, f.projDir, {
    jobId, pageId: f.pageId, regionId: fu.region.id, role: 'clean',
    png: new Uint8Array(readFileSync(join(CORPUS_DIR, fu.candidateFile))),
    width: fu.candidateW, height: fu.candidateH,
    inputHash: pageHash, maskVersionId: null, providerId: null,
  });
  STORE_.setCleanupJobStatus(f.db, jobId, 'CANDIDATE');
  if (fu.jobStatus === 'REVIEW_REQUIRED') STORE_.setCleanupJobStatus(f.db, jobId, 'REVIEW_REQUIRED');
  return {
    ...f, jobId, artifactId: art.id, maskVersionId: art.maskVersionId,
    candidateAbs: join(f.projDir, 'assets', 'cleanup', 'candidates', jobId, `${f.pageId}.png`),
    acceptedAbs: join(f.projDir, 'assets', 'cleanup', 'accepted', f.pageId, `${art.id}.png`),
  };
}

// ---------- بصمات صفر-الكتابة (بصمة ملف القاعدة + شجرة الملفات) ----------

function fingerprint(f: Fixture): string {
  const entries: string[] = [];
  const walk = (rel: string): void => {
    for (const de of readdirSync(join(f.projDir, rel), { withFileTypes: true })) {
      const r = rel ? `${rel}/${de.name}` : de.name;
      if (de.isDirectory()) walk(r);
      else entries.push(`${r}:${sha256Hex(readFileSync(join(f.projDir, r)))}`);
    }
  };
  walk('');
  entries.sort();
  return `db:${sha256Hex(readFileSync(f.dbPath))}|tree:${entries.join('|')}`;
}

// ---------- مدخل القبول القياسي + كاتب التاريخ ----------

const STD_INPUT: AcceptCompositionInput = {
  reviewer: 'user',
  reason: 'composition-core',
  issues: [{ kind: 'edge-artifact', severity: 'info', note: 'composition-core' }],
};

/** كاتب تاريخ حقيقي إلى جدول history — مرآة المولّد؛ يُشارَك بين نداءات الاختبار الواحد. */
function historyWriterFor(): AcceptCompositionDeps['writeHistory'] {
  let n = 0;
  return (dbHandle, entry) => {
    n++;
    dbHandle.prepare(
      'INSERT INTO history (id, page_id, kind, payload, inverse, label, actor, provider_id, ts, revision) ' +
        'VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)',
    ).run(
      `hist-${entry.pageId}-${n}`, entry.pageId, entry.kind,
      JSON.stringify(entry.payload), JSON.stringify(entry.inverse),
      entry.label, entry.actor, entry.ts, entry.revision,
    );
    return n;
  };
}

/** رفض متوقع بصفر كتابة مثبَّت: يرمي الرسالة الحرفية ويُبقي البصمة قبل≡بعد. */
function expectRefusal(f: Fixture, exact: string): void {
  const before = fingerprint(f);
  let message = '<no-throw>';
  try {
    runCompositionAccept(f.db, f.projDir, f.artifactId, STD_INPUT, { writeHistory: historyWriterFor() });
  } catch (err) {
    message = err instanceof Error ? err.message : String(err);
  }
  expect(message, 'the refusal must carry the exact classified message').toBe(exact);
  expect(fingerprint(f), 'refusal must write NOTHING — db file + full tree before ≡ after').toBe(before);
}

// ---------- قارئات ما بعد النداء ----------

function jobStatusOf(f: Fixture): string {
  return (f.db.prepare('SELECT status FROM cleanup_jobs WHERE id = ?').get(f.jobId) as { status: string }).status;
}

function artifactRowOf(f: Fixture): { status: string; supersededBy: string | null; acceptedAt: string | null } {
  const r = f.db
    .prepare('SELECT status, superseded_by, accepted_at FROM cleanup_artifacts WHERE id = ?')
    .get(f.artifactId) as { status: string; superseded_by: string | null; accepted_at: string | null };
  return { status: r.status, supersededBy: r.superseded_by, acceptedAt: r.accepted_at };
}

interface HistoryRow { kind: string; payload: string; inverse: string; actor: string }

function historyRowsOf(f: Fixture): HistoryRow[] {
  return f.db
    .prepare('SELECT kind, payload, inverse, actor FROM history WHERE page_id = ? ORDER BY revision ASC')
    .all(f.pageId) as HistoryRow[];
}

// ═══════════════ البوابات 1..3 ═══════════════

describe('قلب محرك التركيب: البوابات الثلاث الأولى', () => {
  it('artifact-not-found: مصنوع معدوم ⇒ ARTIFACT_NOT_FOUND — رفض صفر-كتابة', () => {
    const f = setupCase('CP-01');
    const ghostId = 'cart-does-not-exist';
    // البصمة تُقاس حول نداء بمُعرَّف معدوم (لا مسّ لأي صف):
    const before = fingerprint(f);
    expect(() => runCompositionAccept(f.db, f.projDir, ghostId, STD_INPUT, { writeHistory: historyWriterFor() }))
      .toThrowError(/^ARTIFACT_NOT_FOUND:cart-does-not-exist$/);
    expect(fingerprint(f)).toBe(before);
  });

  it('job-not-in-review: المهمة CANDIDATE ⇒ JOB_NOT_IN_REVIEW:<job>:CANDIDATE — لا قبول تلقائي', () => {
    const f = setupCase('CP-16'); // بيان المجموعة: jobStatus CANDIDATE — بلا ترقية
    expectRefusal(f, 'JOB_NOT_IN_REVIEW:job-cp-16:CANDIDATE');
  });

  it('candidate-tampered: قلب بايت بالمرشح بعد التخزين ⇒ CANDIDATE_TAMPERED', () => {
    const f = setupCase('CP-01', { tamperCandidate: true });
    expectRefusal(f, `CANDIDATE_TAMPERED:${f.artifactId}`);
  });
});

// ═══════════════ بوابات الفك والصيغة والأبعاد ═══════════════

describe('قلب محرك التركيب: الفك والصيغة والأبعاد', () => {
  it('decode-and-format: المرشح المبتور ⇒ COMPOSITION_DECODE_FAILED؛ وmime المحرف ⇒ COMPOSITION_FORMAT_INVALID:image/jpeg', () => {
    // CP-13: بيان المجموعة يقدّم المرشح مبتوراً — المتجر يبصمه كما هو (البوابة 3
    // تجتاز) فيفشل الفك عند البوابة 4 (مفك المحرك المتزامن لا sharp):
    const f13 = setupCase('CP-13');
    expectRefusal(f13, `COMPOSITION_DECODE_FAILED:${f13.artifactId}`);
    // تحديث عمود mime في صف المصنوع — ترويسة المحرك: التفصيل هو قيمة mime نفسها:
    const fMime = setupCase('CP-01', { updateArtifact: { mime: 'image/jpeg' } });
    expectRefusal(fMime, 'COMPOSITION_FORMAT_INVALID:image/jpeg');
  });

  it('dims-mismatch-both-directions: مفكوك≠مسجل (تحديث عمودي width→319) ⇒ 320x240vs319x240؛ ومسجل≠صفحة (CP-06 الصادق) ⇒ 319x240vs320x240', () => {
    // الاتجاه الأول (البوابة 6-أ): مرشح 320×240 حقيقي بقيود صفّية تقول 319×240 —
    // بتحديث عمودي width/height في صف المصنوع بعد التخزين:
    const fA = setupCase('CP-01', { updateArtifact: { width: 319 } });
    expectRefusal(fA, 'COMPOSITION_DIMS_MISMATCH:320x240vs319x240');
    // الاتجاه الثاني (البوابة 6-ب): مرشح CP-06 بيانياً 319×240 يُخزَّن صادقاً —
    // المفكوك=المسجل يجتاز 6-أ ثم يشعل 6-ب (المسجل 319×240 ≠ الصفحة 320×240):
    const fB = setupCase('CP-06');
    expectRefusal(fB, 'COMPOSITION_DIMS_MISMATCH:319x240vs320x240');
  });
});

// ═══════════════ المرساة والدخل والمنطقة ═══════════════

describe('قلب محرك التركيب: المرساة والدخل والمنطقة', () => {
  it('anchor-stale: تحوير ملف الصفحة بعد المرساة ⇒ ANCHOR_STALE', () => {
    const f = setupCase('CP-01', { tamperPage: true });
    expectRefusal(f, 'ANCHOR_STALE:page-cp-01');
  });

  it('input-evolved: بصمة دخل مختلفة (بيان CP-12) ⇒ INPUT_EVOLVED', () => {
    const f = setupCase('CP-12'); // inputHashOverride من بيان المجموعة حرفياً
    expectRefusal(f, 'INPUT_EVOLVED:page-cp-12');
  });

  it('region-trio: ghost ⇒ REGION_NOT_FOUND؛ إزاحة +7px ⇒ REGION_CHANGED_AT_ACCEPT؛ قفل ⇒ REGION_LOCKED', () => {
    // CP-07: بيان المجموعة لا يدرج صف المنطقة (ghost) والمرشح يشير إليه:
    const fGhost = setupCase('CP-07');
    expectRefusal(fGhost, 'REGION_NOT_FOUND:rg-cp-07');
    // CP-08: الصف الحي مزاح +7px في x عن لقطة الإرسال (regionRowShiftPx من البيان):
    const fShift = setupCase('CP-08');
    expectRefusal(fShift, 'REGION_CHANGED_AT_ACCEPT:rg-cp-08');
    // CP-09: اللقطة تقول مقفلة والصف مقفل — الهندسة مطابقة فيشتعل القفل الحي:
    const fLock = setupCase('CP-09');
    expectRefusal(fLock, 'REGION_LOCKED:rg-cp-09');
  });
});

// ═══════════════ قناع النسخة ═══════════════

describe('قلب محرك التركيب: قناع النسخة', () => {
  it('mask-version-gates: حذف صف النسخة ⇒ MASK_VERSION_NOT_FOUND؛ ونسخة بأبعاد 319×240 ⇒ MASK_DIMS_MISMATCH:319x240vs320x240', () => {
    // حذف صف النسخة بعد التخزين (البوابة 10-أ — الوجود فقط):
    const fDel = setupCase('CP-03', { deleteMaskVersionRow: true });
    expect(fDel.maskVersionId).not.toBeNull();
    expectRefusal(fDel, `MASK_VERSION_NOT_FOUND:${fDel.maskVersionId}`);
    // نسخة قناع أصلها cp-06.clean.png الحقيقي (319×240 ≠ الصفحة 320×240):
    const fDims = setupCase('CP-03', {
      copyMask: { file: 'cp-06.clean.png', width: 319, height: 240, paintedPx: null },
    });
    expectRefusal(fDims, 'MASK_DIMS_MISMATCH:319x240vs320x240');
  });
});

// ═══════════════ الحماية والجيران والنطاق ═══════════════

describe('قلب محرك التركيب: الحماية والجيران والنطاق', () => {
  it('protected-touched: قناع حماية حياً يلامس الفروق (CP-10) ⇒ PROTECTED_TOUCHED:4800', () => {
    // 4800 مقيسة من المجموعة: تقاطع الفروق (9600 بكسلاً داخل bbox القصة) مع
    // ثنينة alpha≥128 لقناع الحماية cp-10.protect.png — رفض صارم بلا override:
    const f = setupCase('CP-10');
    expectRefusal(f, 'PROTECTED_TOUCHED:4800');
  });

  it('neighbor-locked: جار مقفل متداخل (CP-11) ⇒ NEIGHBOR_LOCKED:rg-cp-11-n:2400', () => {
    // 2400 مقيسة: تداخل هندسة الجار (bbox 100,70,80,60) مع الفروق = 60×40:
    const f = setupCase('CP-11');
    expectRefusal(f, 'NEIGHBOR_LOCKED:rg-cp-11-n:2400');
  });

  it('out-of-scope: نقطة مفردة خارج النطاق (CP-05) ⇒ COMPOSITION_OUT_OF_SCOPE:1', () => {
    // مرشح CP-05 يختلف عن الصفحة عند بكسل واحد (10,10) خارج النطاق كلياً —
    // الفروق داخل النطاق معدومة (بتّية 4 قنوات؛ guardPx=0):
    const f = setupCase('CP-05');
    expectRefusal(f, 'COMPOSITION_OUT_OF_SCOPE:1');
  });
});

// ═══════════════ ترتيب البوابات الملزم ═══════════════

describe('قلب محرك التركيب: ترتيب البوابات الملزم', () => {
  it('earlier-gate-wins: مبتور+mime محرف ⇒ DECODE قبل FORMAT؛ وdims+خارج-النطاق ⇒ DIMS أولاً', () => {
    // مرشح مبتور (CP-13) مع عمود mime محرف: البوابة 4 (الفك) تسبق البوابة 5:
    const fDF = setupCase('CP-13', { updateArtifact: { mime: 'image/jpeg' } });
    const before = fingerprint(fDF);
    let msg = '<no-throw>';
    try {
      runCompositionAccept(fDF.db, fDF.projDir, fDF.artifactId, STD_INPUT, { writeHistory: historyWriterFor() });
    } catch (err) {
      msg = err instanceof Error ? err.message : String(err);
    }
    expect(msg).toMatch(/^COMPOSITION_DECODE_FAILED:cart_/);
    expect(msg).not.toMatch(/FORMAT/); // FORMAT لم يُبلغ — الأسبق حصراً
    expect(fingerprint(fDF)).toBe(before);
    // مرشح خارج-النطاق (CP-05) مع قيد صفّي 319×240: البوابة 6 تسبق البوابة 14:
    const fDO = setupCase('CP-05', { updateArtifact: { width: 319 } });
    const before2 = fingerprint(fDO);
    let msg2 = '<no-throw>';
    try {
      runCompositionAccept(fDO.db, fDO.projDir, fDO.artifactId, STD_INPUT, { writeHistory: historyWriterFor() });
    } catch (err) {
      msg2 = err instanceof Error ? err.message : String(err);
    }
    expect(msg2).toBe('COMPOSITION_DIMS_MISMATCH:320x240vs319x240');
    expect(msg2).not.toMatch(/OUT_OF_SCOPE/); // الخروج من النطاق لم يُبلغ — الأسبق حصراً
    expect(fingerprint(fDO)).toBe(before2);
  });
});

// ═══════════════ القبول السليم ═══════════════

describe('قلب محرك التركيب: القبول السليم', () => {
  it('clean-accept: CP-01 — التقرير بالأعداد المقيسة، والمقبول ≡ المرشح، وصفا المراجعة والتاريخ', () => {
    const f = setupCase('CP-01');
    const out = runCompositionAccept(f.db, f.projDir, f.artifactId, STD_INPUT, { writeHistory: historyWriterFor() });
    // النتيجة الثلاثية:
    expect(out.previousAcceptedArtifactId).toBeNull(); // أول مقبول حيّ لهذه (الصفحة، الدور)
    // التقرير — كل الأعداد مقيسة من المجموعة (bandPx=9600=120×80، maxChannelErr=100
    // من فرق 140−40 بالأحمر، والغلاف {40,30,120,80}):
    expect(out.report.engineVersion).toBe(1);
    expect(out.report.artifactId).toBe(f.artifactId);
    expect(out.report.jobId).toBe(f.jobId);
    expect(out.report.pageId).toBe(f.pageId);
    expect(out.report.regionId).toBe('rg-cp-01');
    expect(out.report.bandPx).toBe(9600);
    expect(out.report.affectedPx).toBe(9600);
    expect(out.report.outsidePx).toBe(0);
    expect(out.report.maxChannelErr).toBe(100);
    expect(out.report.changedBbox).toEqual({ x: 40, y: 30, w: 120, h: 80 });
    expect(out.report.protectOverlapPx).toBe(0);
    expect(out.report.neighborOverlap).toEqual([]);
    expect(out.report.identityProven).toBe(true);
    // ملف المقبول ≡ بايتات المرشح (نسخة المتجر الحرفية):
    expect(bytesEqual(readFileSync(f.acceptedAbs), readFileSync(f.candidateAbs))).toBe(true);
    // صف المراجعة موجود بقرار القبول:
    expect(out.review.decision).toBe('ACCEPTED');
    expect(out.review.artifactId).toBe(f.artifactId);
    expect(out.review.reviewer).toBe('user');
    // صف التاريخ: kind='cleanup:accept' حرفياً، payload يحمل report، inverse يحمل
    // previousAcceptedArtifactId (معدوماً هنا — أول قبول):
    const rows = historyRowsOf(f);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.kind).toBe('cleanup:accept');
    expect(rows[0]!.actor).toBe('user');
    const payload = JSON.parse(rows[0]!.payload) as { kind: string; jobId: string; artifactId: string; report: { affectedPx: number } };
    expect(payload.kind).toBe('cleanup:accept');
    expect(payload.jobId).toBe(f.jobId);
    expect(payload.artifactId).toBe(f.artifactId);
    expect(payload.report.affectedPx).toBe(9600); // report تحت مفتاح report حرفياً
    const inverse = JSON.parse(rows[0]!.inverse) as { kind: string; jobId: string; previousAcceptedArtifactId: string | null };
    expect(inverse.previousAcceptedArtifactId).toBeNull();
    // حالة المصنوع والمهمة بعد القبول:
    const art = artifactRowOf(f);
    expect(art.status).toBe('ACCEPTED');
    expect(art.supersededBy).toBeNull();
    expect(art.acceptedAt).not.toBeNull();
    expect(jobStatusOf(f)).toBe('ACCEPTED');
  });

  it('vacuous-accept: مرشح مطابق تماماً (CP-04) ⇒ قبول بأثر صفري مسجَّل', () => {
    const f = setupCase('CP-04');
    const out = runCompositionAccept(f.db, f.projDir, f.artifactId, STD_INPUT, { writeHistory: historyWriterFor() });
    expect(out.report.affectedPx).toBe(0); // مسموح ومسجَّل — لا رفض
    expect(out.report.outsidePx).toBe(0);
    expect(out.report.changedBbox).toBeNull();
    expect(out.report.maxChannelErr).toBe(0);
    expect(out.report.identityProven).toBe(true); // هوية الوهمي السليم
    expect(out.previousAcceptedArtifactId).toBeNull();
    expect(bytesEqual(readFileSync(f.acceptedAbs), readFileSync(f.candidateAbs))).toBe(true);
    expect(jobStatusOf(f)).toBe('ACCEPTED');
    expect(historyRowsOf(f)).toHaveLength(1);
  });

  it('sequential-accepts: CP-15 نداءان — الثاني يحمل previousAcceptedArtifactId=الأول ويُزيحه', () => {
    const fa = setupCase('CP-15');
    const fb = addFollowUpCall(fa);
    const deps = { writeHistory: historyWriterFor() }; // كاتب واحد للنداءين — معرفات تاريخ بلا تصادم
    const outA = runCompositionAccept(fa.db, fa.projDir, fa.artifactId, STD_INPUT, deps);
    const outB = runCompositionAccept(fb.db, fb.projDir, fb.artifactId, STD_INPUT, deps);
    // النداء الأول: القصة rg-cp-15-a (40,30,120,80) — affectedPx=9600 من البيان:
    expect(outA.report.affectedPx).toBe(9600);
    expect(outA.report.bandPx).toBe(9600);
    expect(outA.previousAcceptedArtifactId).toBeNull();
    // النداء الثاني: القصة rg-cp-15-b (180,140,100,60) — affectedPx=6000 من البيان:
    expect(outB.report.affectedPx).toBe(6000);
    expect(outB.report.bandPx).toBe(6000);
    expect(outB.report.changedBbox).toEqual({ x: 180, y: 140, w: 100, h: 60 });
    expect(outB.previousAcceptedArtifactId).toBe(fa.artifactId); // إزاحة المقبول الحيّ السابق
    // صف الأول أُزيح نحو الثاني (superseded_by) وملف المقبولين موجودان:
    const artA = artifactRowOf(fa);
    expect(artA.status).toBe('ACCEPTED');
    expect(artA.supersededBy).toBe(fb.artifactId);
    expect(bytesEqual(readFileSync(fa.acceptedAbs), readFileSync(fa.candidateAbs))).toBe(true);
    expect(bytesEqual(readFileSync(fb.acceptedAbs), readFileSync(fb.candidateAbs))).toBe(true);
    // سطرا تاريخ: الثاني يحمل previousAcceptedArtifactId=الأول في inverse:
    const rows = historyRowsOf(fa);
    expect(rows).toHaveLength(2);
    const inverseB = JSON.parse(rows[1]!.inverse) as { previousAcceptedArtifactId: string | null };
    expect(inverseB.previousAcceptedArtifactId).toBe(fa.artifactId);
    expect(jobStatusOf(fa)).toBe('ACCEPTED');
    expect(jobStatusOf(fb)).toBe('ACCEPTED');
  });
});

// ═══════════════ التحقق القراءة-فقط والمدخل الفاسد ═══════════════

describe('قلب محرك التركيب: التحقق القراءة-فقط والمدخل الفاسد', () => {
  it('verify-parity-readonly: نفس نتائج runCompositionAccept في الاتجاهين وبلا أي كتابة', () => {
    // اتجاه الرفض — فوق عطلة CP-09 (المنطقة مقفلة):
    const fR = setupCase('CP-09');
    const beforeR = fingerprint(fR);
    const vR = verifyCompositionCandidate(fR.db, fR.projDir, fR.artifactId);
    expect(vR).toEqual({ ok: false, code: 'REGION_LOCKED', detail: 'rg-cp-09' });
    expect(fingerprint(fR), 'verifyCompositionCandidate writes NOTHING on refusal').toBe(beforeR);
    expectRefusal(fR, 'REGION_LOCKED:rg-cp-09'); // نفس الحكم عبر باب القبول
    // اتجاه القبول — فوق عطلة CP-01 (قبل القبول نفسه):
    const fA = setupCase('CP-01');
    const beforeA = fingerprint(fA);
    const vA = verifyCompositionCandidate(fA.db, fA.projDir, fA.artifactId);
    if (vA.ok !== true) throw new Error(`expected ok:true but got ${vA.code}:${vA.detail}`);
    expect(fingerprint(fA), 'verifyCompositionCandidate writes NOTHING on success').toBe(beforeA);
    const out = runCompositionAccept(fA.db, fA.projDir, fA.artifactId, STD_INPUT, { writeHistory: historyWriterFor() });
    expect(vA.report).toEqual(out.report); // نفس التقرير بتّياً
  });

  it('composition-invalid: مدخل فاسد يرمي قبل أي لمس قاعدة — reviewer=x وreason بطول 2001', () => {
    const f = setupCase('CP-01');
    const before = fingerprint(f);
    const badReviewer = { ...STD_INPUT, reviewer: 'x' } as unknown as AcceptCompositionInput;
    expect(() => runCompositionAccept(f.db, f.projDir, f.artifactId, badReviewer, { writeHistory: historyWriterFor() }))
      .toThrowError(/^COMPOSITION_INVALID:REVIEWER_INVALID@reviewer$/);
    const longReason = { ...STD_INPUT, reason: 'x'.repeat(2001) };
    expect(() => runCompositionAccept(f.db, f.projDir, f.artifactId, longReason, { writeHistory: historyWriterFor() }))
      .toThrowError(/^COMPOSITION_INVALID:REASON_INVALID@reason$/);
    // لم يُلمس شيء: البصمة كما هي، المهمة ما تزال REVIEW_REQUIRED، ولا سطور تاريخ:
    expect(fingerprint(f)).toBe(before);
    expect(jobStatusOf(f)).toBe('REVIEW_REQUIRED');
    expect(historyRowsOf(f)).toHaveLength(0);
  });
});
