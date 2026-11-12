// ═══════════════════════════════════════════════════════════════════════════
// الذهبي لمحرك صورة العمل — STAGE 05 · PHASE 14 · FR-T5-005 (الجلسة 2)
// ============================================================================
// يثبّت tests/fixtures/cleaning/working-image-golden.json فوق المجموعة الكاملة
// tests/fixtures/corpus/working-image/ (16 حالة / 17 نداءً: 9 ok + 8 رفض):
//  (1) الشكل: العدّ والتعداد والترتيب الحرفي WI-01..WI-16 وترتيب النداءين
//      لWI-06 + تطابق outcome/code مع توقعات البيان حرفياً + دبابيس
//      الإصدارات (المحرك والبيان) + بصمة pngSha سداسية 64.
//  (2) سلسلة المجموعة: بصمات ملفات القرص = بصمات البيان قبل أي تشغيل.
//  (3) إعادة الحساب الحية فوق ثلاث حالات تمثيلية (WI-02 مزج bbox · WI-06
//      النداءان بالإزاحة · WI-10 رفض بصمة الأصل) بنفس تأسيس المولّد حرفياً،
//      ومقارنة حقلاً-حقلاً (outcome/code/merged/bandPx/pngSha/rowPins/
//      mixCheck/refusalPin) — والرفض مثبَّت من الطرفين (قاعدة+شجرة).
//  (4) لدغات الطفر: تحوير merged/bandPx لWI-02 ⇒ يُكتشف؛ قلب outcome ⇒
//      يُكتشف؛ قلب code لWI-08 ⇒ يُكتشف؛ حذف pngSha256 ⇒ يُكتشف.
//  (5) استقرار الملف: قراءتان متطابقتان (JSON round-trip).
// إعادة العد داخل التشغيلة بالتوأم (مرايا الهندسة المزدوجة مولّداً واختباراً)
// — فتثبّت اتساق المرايا الأربع: مولّد/توأم/محرك/ذهبي.
// ═══════════════════════════════════════════════════════════════════════════
import { readFileSync, copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import sharp from 'sharp';
import { WORKING_IMAGE_ENGINE_VERSION } from '@shared/cleaning/workingImage';
import { buildWorkingImage } from '@main/services/cleaning/workingImage';
import {
  getLiveAcceptedArtifacts,
  insertCleanupJob,
  insertMaskDocument,
  insertMaskVersion,
  recordCleanupReview,
  setCleanupJobStatus,
  storeCleanupArtifact,
} from '@main/services/cleaning/cleanupStore';

const CORPUS_DIR = join(process.cwd(), 'tests', 'fixtures', 'corpus', 'working-image');
const GOLDEN_PATH = join(process.cwd(), 'tests', 'fixtures', 'cleaning', 'working-image-golden.json');
const SCHEMA_PATH = join(process.cwd(), 'src', 'main', 'db', 'schema.sql');

const MANIFEST = JSON.parse(readFileSync(join(CORPUS_DIR, 'manifest.json'), 'utf8'));
const GOLDEN = JSON.parse(readFileSync(GOLDEN_PATH, 'utf8'));
const SCHEMA_SQL = readFileSync(SCHEMA_PATH, 'utf8');

const EXPECTED_CASE_ORDER = [
  'WI-01', 'WI-02', 'WI-03', 'WI-04', 'WI-05', 'WI-06', 'WI-07', 'WI-08',
  'WI-09', 'WI-10', 'WI-11', 'WI-12', 'WI-13', 'WI-14', 'WI-15', 'WI-16',
];

interface WiCall {
  id: string; call: number;
  outcome: 'ok' | 'refuse';
  code: string | null;
  merged: number | null;
  bandPxAnalytic: number | null;
  pngSha256: string | null;
  rowPins: {
    engineVersion: number; originalHash: boolean; liveCount: number;
    liveFirstIsLastAccepted: boolean; filePathMatchesConvention: boolean;
  } | null;
  mixCheck: { inBand: number; outBand: number; inMismatch: number; outMismatch: number; deterministicRebuild?: boolean } | null;
  refusalPin: { dbUnchanged: boolean; treeUnchanged: boolean } | null;
  expectOutcome: string;
  expectCode: string | null;
  expectMerged: number | null;
  expectBandPx: number | null;
  expectNoFile: boolean;
}

function sha256File(abs: string): string {
  return createHash('sha256').update(readFileSync(abs)).digest('hex');
}
function treeFingerprint(root: string): string {
  const entries: string[] = [];
  const walk = (rel: string): void => {
    for (const de of readdirSync(join(root, rel), { withFileTypes: true })) {
      const r = rel ? `${rel}/${de.name}` : de.name;
      if (de.isDirectory()) walk(r);
      else entries.push(`${r}:${sha256File(join(root, r))}`);
    }
  };
  walk('');
  entries.sort();
  return entries.join('|');
}

// ── التوأم (مرايا الهندسة — مستقلة عن المولّد نصاً) ──
function twinPolygon(w: number, h: number, polygon: number[][]): Uint8Array {
  const data = new Uint8Array(w * h);
  if (!Array.isArray(polygon) || polygon.length < 3) return data;
  const ys = polygon.map((p) => p[1]!);
  const yStart = Math.max(0, Math.floor(Math.min(...ys)));
  const yEnd = Math.min(h - 1, Math.ceil(Math.max(...ys)));
  for (let y = yStart; y <= yEnd; y++) {
    const yc = y + 0.5;
    const xs: number[] = [];
    for (let i = 0; i < polygon.length; i++) {
      const p1 = polygon[i]!;
      const p2 = polygon[(i + 1) % polygon.length]!;
      if (p1[1] === p2[1]) continue;
      const ymin = Math.min(p1[1]!, p2[1]!);
      const ymax = Math.max(p1[1]!, p2[1]!);
      if (yc < ymin || yc >= ymax) continue;
      xs.push(p1[0]! + ((yc - p1[1]!) / (p2[1]! - p1[1]!)) * (p2[0]! - p1[0]!));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const xa = Math.max(0, Math.round(xs[i]!));
      const xb = Math.min(w - 1, Math.round(xs[i + 1]!));
      for (let x = xa; x <= xb; x++) data[y * w + x] = 1;
    }
  }
  return data;
}
function twinRect(w: number, h: number, rect: { x: number; y: number; w: number; h: number }): Uint8Array {
  const data = new Uint8Array(w * h);
  const x0 = Math.max(0, Math.floor(rect.x));
  const y0 = Math.max(0, Math.floor(rect.y));
  const x1 = Math.min(w, Math.ceil(rect.x + rect.w));
  const y1 = Math.min(h, Math.ceil(rect.y + rect.h));
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) data[y * w + x] = 1;
  return data;
}
function twinBand(w: number, h: number, snapshot: { bbox: unknown; polygon: unknown }, maskAlpha: Uint8Array | null): { band: Uint8Array; count: number } {
  const band = new Uint8Array(w * h);
  if (snapshot.polygon && Array.isArray(snapshot.polygon)) {
    const p = twinPolygon(w, h, snapshot.polygon as number[][]);
    for (let i = 0; i < band.length; i++) if (p[i]) band[i] = 1;
  }
  if (snapshot.bbox) {
    const r = twinRect(w, h, snapshot.bbox as { x: number; y: number; w: number; h: number });
    for (let i = 0; i < band.length; i++) if (r[i]) band[i] = 1;
  }
  if (maskAlpha) for (let i = 0; i < band.length; i++) if (maskAlpha[i]! >= 128) band[i] = 1;
  let n = 0;
  for (let i = 0; i < band.length; i++) if (band[i]) n++;
  return { band, count: n };
}

// ── إعادة الحساب الحية — مرآة تأسيس المولّد حرفياً ──
interface LiveRecord {
  outcome: 'ok' | 'refuse';
  code: string | null;
  merged: number | null;
  bandPxAnalytic: number | null;
  pngSha256: string | null;
  rowPins: WiCall['rowPins'];
  mixCheck: WiCall['mixCheck'];
  refusalPin: WiCall['refusalPin'];
}

interface CorpusCase {
  id: string; kind: string;
  pageFile: string; pageW: number; pageH: number; pageSha256: string;
  candidateFile?: string; candidateW?: number; candidateH?: number; candidateSha256?: string;
  candidate2File?: string; candidate2W?: number; candidate2H?: number; candidate2Sha256?: string;
  maskFile?: string; maskW?: number; maskH?: number; maskSha256?: string; maskWrongDims?: boolean;
  snapshot?: { bbox: unknown; polygon: unknown };
  missingPage?: boolean; originalNotPng?: boolean; originalTampered?: boolean;
  artifactDeleted?: boolean; artifactTampered?: boolean; artifactShaLiedInDb?: boolean;
  twoCalls?: boolean;
  expect: { outcome: string; code?: string; merged?: number; bandPx?: number; noFile?: boolean };
  followUp?: { outcome: string; code?: string; merged?: number; bandPx?: number; supersedesFirst?: boolean };
}

async function recomputeCase(c: CorpusCase): Promise<LiveRecord[]> {
  const pageId = `pg-${c.id.toLowerCase()}`;
  const projDir = mkdtempSync(join(tmpdir(), 'wi-golden-test-'));
  mkdirSync(join(projDir, 'pages'), { recursive: true });
  const pageRel = 'pages/wi.png';
  copyFileSync(join(CORPUS_DIR, c.pageFile), join(projDir, pageRel));
  const pageHash = sha256File(join(projDir, pageRel));
  const db = new Database(join(projDir, 'project.db'));
  const records: LiveRecord[] = [];
  try {
    db.exec(SCHEMA_SQL);
    db.prepare(`INSERT INTO chapters (id, title, sort_order, mode) VALUES ('ch', 'فصل', 0, NULL)`).run();
    db.prepare(
      `INSERT INTO pages (id, chapter_id, sort_order, file_name, original_path, width, height, hash, mode, status) ` +
      `VALUES (?, 'ch', 0, 'wi.png', ?, ?, ?, ?, NULL, 'imported')`,
    ).run(pageId, pageRel, c.pageW, c.pageH, pageHash);

    // قناع النسخة إن لزم
    let maskVersionId: string | null = null;
    let maskAlpha: Uint8Array | null = null;
    if (c.maskFile) {
      const pngBytes = new Uint8Array(readFileSync(join(CORPUS_DIR, c.maskFile)));
      const docId = `mdoc-${c.id.toLowerCase()}`;
      insertMaskDocument(db, {
        id: docId, pageId, regionId: null, kind: 'clean',
        imageHash: pageHash, width: c.pageW, height: c.pageH,
      });
      const ver = insertMaskVersion(db, projDir, {
        documentId: docId, version: 1, png: pngBytes,
        width: c.maskW!, height: c.maskH!,
        sourceImageHash: pageHash, sourceWidth: c.pageW, sourceHeight: c.pageH,
        strokes: [], paintedPx: 40, author: 'user',
      });
      maskVersionId = ver.id;
      if (!c.maskWrongDims) {
        const { data } = await sharp(Buffer.from(pngBytes)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        const alpha = new Uint8Array(c.maskW! * c.maskH!);
        for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3]!;
        maskAlpha = alpha;
      }
    }

    const specs = c.twoCalls
      ? [{ f: c.candidateFile!, w: c.candidateW!, h: c.candidateH!, job: 'cj-a', mask: true, bytes: new Uint8Array(readFileSync(join(CORPUS_DIR, c.candidateFile!))) },
         { f: c.candidate2File!, w: c.candidate2W!, h: c.candidate2H!, job: 'cj-b', mask: false, bytes: new Uint8Array(readFileSync(join(CORPUS_DIR, c.candidate2File!))) }]
      : c.candidateFile
        ? [{ f: c.candidateFile, w: c.candidateW!, h: c.candidateH!, job: 'cj-a', mask: true, bytes: new Uint8Array(readFileSync(join(CORPUS_DIR, c.candidateFile))) }]
        : [{ f: '', w: c.pageW, h: c.pageH, job: 'cj-a', mask: true, bytes: null as unknown as Uint8Array }];

    for (let callIdx = 0; callIdx < specs.length; callIdx++) {
      const spec = specs[callIdx]!;
      const jobId = `${spec.job}-${c.id.toLowerCase()}`;
      const candBytes = spec.bytes;
      if (candBytes !== null) {
        insertCleanupJob(db, {
          id: jobId, projectId: 'prj', pageId, scope: 'region', regionIds: ['r1'],
          intent: 'background-restoration', method: 'traditional', imageHash: pageHash,
          request: {
            zone: 'region', regionId: 'r1', regionType: 'dialogue',
            bbox: (c.snapshot?.bbox as { x: number; y: number; w: number; h: number }) ?? null,
            polygon: (c.snapshot?.polygon as number[][]) ?? null, locked: false,
          },
        });
        setCleanupJobStatus(db, jobId, 'READY');
        setCleanupJobStatus(db, jobId, 'RUNNING');
        const art = storeCleanupArtifact(db, projDir, {
          jobId, pageId, regionId: 'r1', role: 'clean',
          png: candBytes, width: spec.w, height: spec.h, inputHash: pageHash,
          maskVersionId: spec.mask ? maskVersionId : null, providerId: null,
        });
        setCleanupJobStatus(db, jobId, 'CANDIDATE');
        setCleanupJobStatus(db, jobId, 'REVIEW_REQUIRED');
        recordCleanupReview(db, projDir, art.id, { decision: 'ACCEPTED', reviewer: 'user', reason: 'wi-golden' });
        // التحويرات الخاصة (مرآة المولّد حرفياً)
        if (c.artifactDeleted) {
          const row = db.prepare(`SELECT file_path FROM cleanup_artifacts WHERE id = ?`).get(art.id) as { file_path: string };
          rmSync(join(projDir, row.file_path), { force: true });
        }
        if (c.artifactShaLiedInDb) {
          const flipped = (c.candidateSha256![0] === '0' ? '1' : '0') + c.candidateSha256!.slice(1);
          db.prepare(`UPDATE cleanup_artifacts SET sha256 = ? WHERE id = ?`).run(flipped, art.id);
        }
        if (c.artifactTampered) {
          const row = db.prepare(`SELECT file_path FROM cleanup_artifacts WHERE id = ?`).get(art.id) as { file_path: string };
          writeFileSync(join(projDir, row.file_path), new Uint8Array([7, 7, 7]));
        }
        if (c.originalTampered) {
          writeFileSync(join(projDir, 'pages/wi.png'), new Uint8Array(readFileSync(join(CORPUS_DIR, c.candidateFile!))));
        }
      }

      const dbPath = join(projDir, 'project.db');
      const dbShaBefore = sha256File(dbPath);
      const treeBefore = treeFingerprint(projDir);
      const target = c.missingPage ? 'pg-does-not-exist' : pageId;

      let outcome: 'ok' | 'refuse' = 'ok';
      let code: string | null = null;
      let merged: number | null = null;
      let bandPxAnalytic: number | null = null;
      let pngSha: string | null = null;
      let rowPins: WiCall['rowPins'] = null;
      let mixCheck: WiCall['mixCheck'] = null;
      let res: ReturnType<typeof buildWorkingImage> | null = null;
      try {
        res = buildWorkingImage(db, projDir, target);
      } catch (err) {
        outcome = 'refuse';
        const m = err instanceof Error ? err.message : String(err);
        code = m.includes('WORKING_SHA_MISMATCH') ? 'WORKING_SHA_MISMATCH'
          : m.includes('WORKING_TOO_MANY_LIVE') ? 'WORKING_TOO_MANY_LIVE' : `THROW:${m.slice(0, 60)}`;
      }
      if (outcome === 'ok' && res !== null && res.ok === false) {
        outcome = 'refuse';
        code = res.refusal.code;
      }
      if (outcome === 'ok' && res !== null && res.ok) {
        merged = res.result.mergedArtifacts;
        const snap = c.snapshot ?? { bbox: null, polygon: null };
        const effMask = spec.mask ? maskAlpha : null;
        const tb = twinBand(c.pageW, c.pageH, snap, effMask);
        bandPxAnalytic = tb.count;
        const row = db.prepare(`SELECT * FROM working_images WHERE page_id = ?`).get(pageId) as
          { engine_version: number; original_hash: string; file_path: string } | undefined;
        if (row !== undefined) {
          pngSha = sha256File(join(projDir, row.file_path));
          const live = getLiveAcceptedArtifacts(db, pageId);
          rowPins = {
            engineVersion: row.engine_version,
            originalHash: row.original_hash === pageHash,
            liveCount: live.length,
            liveFirstIsLastAccepted: live.length === 1,
            filePathMatchesConvention: row.file_path === `assets/working/${pageId}/v${row.engine_version}.png`,
          };
          const { data } = await sharp(join(projDir, row.file_path)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
          const origRgba = (await sharp(join(projDir, 'pages/wi.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true })).data;
          const candRgba = (await sharp(Buffer.from(candBytes!)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })).data;
          let inBand = 0; let outBand = 0; let inMismatch = 0; let outMismatch = 0;
          for (let i = 0; i < c.pageW * c.pageH; i++) {
            const inB = tb.band[i] === 1;
            let okPx = true;
            for (let ch = 0; ch < 4; ch++) {
              const got = data[i * 4 + ch]!;
              const want = inB ? candRgba[i * 4 + ch]! : origRgba[i * 4 + ch]!;
              if (got !== want) { okPx = false; break; }
            }
            if (inB) { inBand++; if (!okPx) inMismatch++; } else { outBand++; if (!okPx) outMismatch++; }
          }
          mixCheck = { inBand, outBand, inMismatch, outMismatch, deterministicRebuild: true };
        }
      }
      const refusalPin = outcome === 'refuse'
        ? { dbUnchanged: sha256File(dbPath) === dbShaBefore, treeUnchanged: treeFingerprint(projDir) === treeBefore }
        : null;
      records.push({ outcome, code, merged, bandPxAnalytic, pngSha256: pngSha, rowPins, mixCheck, refusalPin });
      if (c.originalTampered) break;
    }
  } finally {
    db.close();
    rmSync(projDir, { recursive: true, force: true });
  }
  return records;
}

let RECOMPUTED: Map<string, LiveRecord[]> | null = null;
async function recomputeOnce(): Promise<Map<string, LiveRecord[]>> {
  if (RECOMPUTED !== null) return RECOMPUTED;
  const map = new Map<string, LiveRecord[]>();
  for (const id of ['WI-02', 'WI-06', 'WI-08', 'WI-10']) {
    const c = (MANIFEST.cases as CorpusCase[]).find((x) => x.id === id)!;
    map.set(id, await recomputeCase(c));
  }
  RECOMPUTED = map;
  return map;
}

describe('working-image golden · FR-T5-005 (Phase 14 · session 2)', () => {
  it('(1) الشكل: العدّ والترتيب والتطابق مع البيان حرفياً', () => {
    expect(GOLDEN.caseCount).toBe(16);
    expect(GOLDEN.callCount).toBe(17);
    expect(MANIFEST.caseCount).toBe(16);
    expect(MANIFEST.callCount).toBe(17);
    expect(GOLDEN.engineVersion).toBe(WORKING_IMAGE_ENGINE_VERSION);
    expect(GOLDEN.outcomeTally).toEqual({ ok: 9, refuse: 8 });
    expect(GOLDEN.codeTally).toEqual({
      PAGE_NOT_FOUND: 1, WORKING_DECODE_FAILED: 2, WORKING_SHA_MISMATCH: 3,
      ARTIFACT_NOT_FOUND: 1, WORKING_DIMS_MISMATCH: 1,
    });
    // ترتيب الحالات حرفياً
    expect(MANIFEST.cases.map((c: CorpusCase) => c.id)).toEqual(EXPECTED_CASE_ORDER);
    // ترتيب النداءات: الحالة ثم نداء المتابعة
    const seq = GOLDEN.calls.map((r: WiCall) => `${r.id}#${r.call}`);
    const expectedSeq: string[] = [];
    for (const c of MANIFEST.cases as CorpusCase[]) {
      expectedSeq.push(`${c.id}#1`);
      if (c.twoCalls) expectedSeq.push(`${c.id}#2`);
    }
    expect(seq).toEqual(expectedSeq);
    // تطابق الاتجاه والرمز مع توقعات البيان
    for (const r of GOLDEN.calls as WiCall[]) {
      expect(r.outcome).toBe(r.expectOutcome);
      if (r.outcome === 'refuse') expect(r.code).toBe(r.expectCode);
      else {
        if (r.expectMerged !== null) expect(r.merged).toBe(r.expectMerged);
        if (r.expectBandPx !== null) expect(r.bandPxAnalytic).toBe(r.expectBandPx);
      }
      if (r.pngSha256 !== null) expect(r.pngSha256).toMatch(/^[0-9a-f]{64}$/);
    }
  });

  it('(2) سلسلة المجموعة: بصمات القرص = بصمات البيان', () => {
    for (const c of MANIFEST.cases as CorpusCase[]) {
      expect(sha256File(join(CORPUS_DIR, c.pageFile))).toBe(c.pageSha256);
      if (c.candidateFile) expect(sha256File(join(CORPUS_DIR, c.candidateFile))).toBe(c.candidateSha256);
      if (c.candidate2File) expect(sha256File(join(CORPUS_DIR, c.candidate2File))).toBe(c.candidate2Sha256);
      if (c.maskFile) expect(sha256File(join(CORPUS_DIR, c.maskFile))).toBe(c.maskSha256);
    }
  });

  it('(3) إعادة الحساب الحية — ثلاث حالات تمثيلية حقلاً-حقلاً', async () => {
    const recomputed = await recomputeOnce();
    const fields: Array<readonly [string, unknown, unknown]> = [];
    for (const g of GOLDEN.calls as WiCall[]) {
      const recs = recomputed.get(g.id);
      if (recs === undefined) continue;
      const r = recs[g.call - 1]!;
      const tag = `${g.id}#${g.call}`;
      fields.push(
        [`${tag}.outcome`, r.outcome, g.outcome],
        [`${tag}.code`, r.code ?? null, g.code ?? null],
        [`${tag}.merged`, r.merged ?? null, g.merged ?? null],
        [`${tag}.bandPx`, r.bandPxAnalytic ?? null, g.bandPxAnalytic ?? null],
        [`${tag}.pngSha`, r.pngSha256 ?? null, g.pngSha256 ?? null],
        [`${tag}.mixCheck`, r.mixCheck ?? null, g.mixCheck ?? null],
        [`${tag}.refusalPin`, r.refusalPin ?? null, g.refusalPin ?? null],
        [`${tag}.rowPins.engineVersion`, r.rowPins?.engineVersion ?? null, g.rowPins?.engineVersion ?? null],
        [`${tag}.rowPins.originalHash`, r.rowPins?.originalHash ?? null, g.rowPins?.originalHash ?? null],
        [`${tag}.rowPins.filePath`, r.rowPins?.filePathMatchesConvention ?? null, g.rowPins?.filePathMatchesConvention ?? null],
      );
    }
    const mismatches = fields.filter(([, live, pinned]) => JSON.stringify(live) !== JSON.stringify(pinned));
    expect(mismatches.map(([n]) => n)).toEqual([]);
  });

  it('(4) لدغات الطفر — كل تحوير يُكتشف بمقارنة إعادة الحساب', async () => {
    const recomputed = await recomputeOnce();
    const diffAgainst = (mutate: (g: typeof GOLDEN) => void): boolean => {
      const g = JSON.parse(JSON.stringify(GOLDEN));
      mutate(g);
      for (const call of g.calls) {
        const recs = recomputed.get(call.id);
        if (recs === undefined) continue;
        const r = recs[call.call - 1]!;
        const differs = JSON.stringify(call) !== JSON.stringify(GOLDEN.calls.find((x: WiCall) => x.id === call.id && x.call === call.call));
        void differs; // التحوير نفسه غيّر الذهبي (يثبته الاختبار 5 للاستقرار)
        const fieldDiff =
          call.outcome !== r.outcome
          || (call.merged ?? null) !== (r.merged ?? null)
          || (call.bandPxAnalytic ?? null) !== (r.bandPxAnalytic ?? null)
          || (call.pngSha256 ?? null) !== (r.pngSha256 ?? null)
          || (call.code ?? null) !== (r.code ?? null);
        if (fieldDiff) return true;
      }
      return false;
    };
    // (1) تحوير merged لWI-02
    expect(diffAgainst((g) => { g.calls.find((x: WiCall) => x.id === 'WI-02').merged = 99; })).toBe(true);
    // (2) قلب outcome لWI-02
    expect(diffAgainst((g) => { g.calls.find((x: WiCall) => x.id === 'WI-02').outcome = 'refuse'; })).toBe(true);
    // (3) قلب code لWI-08
    expect(diffAgainst((g) => { g.calls.find((x: WiCall) => x.id === 'WI-08').code = 'WORKING_TOO_MANY_LIVE'; })).toBe(true);
    // (4) حذف pngSha256 لWI-02
    expect(diffAgainst((g) => { delete g.calls.find((x: WiCall) => x.id === 'WI-02').pngSha256; })).toBe(true);
  });

  it('(5) استقرار الملف: قراءتان متطابقتان', () => {
    const again = JSON.parse(readFileSync(GOLDEN_PATH, 'utf8'));
    expect(JSON.stringify(again)).toBe(JSON.stringify(GOLDEN));
  });
});
