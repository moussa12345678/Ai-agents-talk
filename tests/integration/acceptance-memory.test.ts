// STAGE 06 · PHASE 15-16 — FR-T6-018/019/020 · صف المصفوفة 26 · اختبارات القبول 16-19: الذاكرة المعلَّمة
// ─────────────────────────────────────────────────────────────────────────────
// T16 (FR-T6-018): سجل قرارات الذاكرة append-only داخل معاملة القبول/الرفض/
//   التراجع نفسها — قبول⇒رفض⇒تراجع كل واحدة يعطي صفاً بمراجع صحيحة عبر الأبواب
//   الحقيقية حصراً (handleCleanupReview/runCleanupUndo/runCleanupRedo)،
//   + حاقن انهيار (Trigger SQLite RAISE(ABORT) على صف الذاكرة) يبرهن أن فشل
//   الإدخال يتراجع بالقرار معاً: لا مصنوع مقبول بلا صف سجل.
// T17 (FR-T6-019): المتواليات الحتمية — 3قبول⇒نشط · قبول-واحد⇒خامل ·
//   رفض⇒خامل · تراجع يخفض، وrankPaths حتمي كلياً.
// T18 (FR-T6-019): تناقض واحد ⇒ تخفيض فوري + هستيريسيس إعادة الترقية (تسلسل
//   كامل من جديد) · التثبيت الصريح يغلب الإحصاء والأحدث يفوز · لكل تفضيل أساسه
//   حرفياً (decisionIds/count/pins).
// T19 (FR-T6-020 · L11): عزل مشروعين (قاعدة المشروع حصراً) + صفر egress
//   (مصدر المحرك بلا سطح شبكة بنيوياً + تدقيق payload حي على طلب مزود حقيقي:
//   صفر محتوى ذاكرة) + حذف المشروع يمحو الذاكرة مع الملف.
// فوق schema.sql حرفياً بلا vimock ولا استبدال محركات (روح FR-T6-022).
// ─────────────────────────────────────────────────────────────────────────────
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import sharp from 'sharp';
import {
  runCleanupRedo,
  runCleanupUndo,
} from '@main/services/cleaning/cleanupUndo';
import { handleCleanupReview } from '@main/services/cleaning/cleanupIpc';
import {
  insertCleanupJob,
  setCleanupJobStatus,
  storeCleanupArtifact,
} from '@main/services/cleaning/cleanupStore';
import {
  MEMORY_PROMOTION_STREAK,
  appendMemoryDecision,
  deriveMemoryPreferences,
  pinMemoryPreference,
  rankPaths,
  readMemoryDecisions,
} from '@main/services/memory/memoryEngine';
import { openAppDb } from '@main/db/database';
import { AiGateway, InMemoryUsageStore } from '@main/services/ai/gateway';
import { ProviderRegistry } from '@main/services/ai/providerRegistry';
import { MemoryVault } from '@main/services/ai/secureStore';
import { createMockProvider } from '@main/services/ai/providers/mock';
import type { ContextRequest, ContextResponse } from '@shared/contracts/ai';
import { makeContext } from '../helpers/context';

const SCHEMA_SQL = readFileSync(join(process.cwd(), 'src', 'main', 'db', 'schema.sql'), 'utf8');
const ENGINE_SRC = readFileSync(join(process.cwd(), 'src', 'main', 'services', 'memory', 'memoryEngine.ts'), 'utf8');

function sha256Bytes(b: Uint8Array): string {
  return createHash('sha256').update(b).digest('hex');
}

// ── لوحة ثابتة 24×18 (نمط undo-redo-store-path — لا RNG ولا ساعة خارجية) ──
const PW = 24;
const PH = 18;
type Rgba = [number, number, number, number];
const BLUE: Rgba = [30, 60, 220, 255];

async function encodePng(rgba: Uint8Array, w: number, h: number): Promise<Uint8Array> {
  return new Uint8Array(
    await sharp(Buffer.from(rgba), { raw: { width: w, height: h, channels: 4 } }).png().toBuffer(),
  );
}

function originalRgba(): Uint8Array {
  const d = new Uint8Array(PW * PH * 4);
  for (let i = 0; i < PW * PH; i++) {
    const c: Rgba = [200, 30, 30, 255];
    d[i * 4] = c[0]!; d[i * 4 + 1] = c[1]!; d[i * 4 + 2] = c[2]!; d[i * 4 + 3] = c[3]!;
  }
  return d;
}

/** شريط لوني بسيط داخل نطاق — يمر بوابات P13 (تغيير داخل النطاق حصراً). */
function candRgba(zone: { x: number; y: number; w: number; h: number }, color: Rgba): Uint8Array {
  const d = originalRgba();
  for (let y = zone.y; y < zone.y + zone.h; y++) {
    for (let x = zone.x; x < zone.x + zone.w; x++) {
      const o = (y * PW + x) * 4;
      d[o] = color[0]!; d[o + 1] = color[1]!; d[o + 2] = color[2]!; d[o + 3] = color[3]!;
    }
  }
  return d;
}

const ZONE = { x: 4, y: 3, w: 6, h: 6 };

interface Fixture {
  db: Database.Database;
  projDir: string;
  pageId: string;
  pageHash: string;
  cleanup: () => void;
}

async function makeFixture(tag: string): Promise<Fixture> {
  const projDir = mkdtempSync(join(tmpdir(), `mem-${tag}-`));
  mkdirSync(join(projDir, 'pages'), { recursive: true });
  const pageRel = 'pages/wi.png';
  const png = await encodePng(originalRgba(), PW, PH);
  writeFileSync(join(projDir, pageRel), png);
  const pageHash = sha256Bytes(new Uint8Array(readFileSync(join(projDir, pageRel))));
  const db = new Database(join(projDir, 'project.db'));
  db.exec(SCHEMA_SQL);
  db.prepare(`INSERT INTO chapters (id, title, sort_order, mode) VALUES ('ch-mem', 'فصل الذاكرة', 0, NULL)`).run();
  const pageId = `pg-mem-${tag}`;
  db.prepare(
    `INSERT INTO pages (id, chapter_id, sort_order, file_name, original_path, width, height, hash, mode, status) ` +
    `VALUES (?, 'ch-mem', 0, 'wi.png', ?, ?, ?, ?, NULL, 'imported')`,
  ).run(pageId, pageRel, PW, PH, pageHash);
  db.prepare(
    `INSERT INTO regions (id, page_id, type, bbox, polygon, direction, script, orientation, language, bubble_id, confidence, locked, edit_status, proc_status)
     VALUES (?, ?, 'dialogue', ?, NULL, 'rtl', 'arabic', 'horizontal', 'ar', NULL, 0.9, 0, 'new', 'pending')`,
  ).run(`reg-mem-${tag}`, pageId, JSON.stringify(ZONE));
  return {
    db, projDir, pageId, pageHash,
    cleanup: () => { db.close(); rmSync(projDir, { recursive: true, force: true }); },
  };
}

/** دورة القبول الكاملة عبر الباب الأمامي الحقيقي (مطابقة acceptCandidate الأصلية). */
interface CycleInput {
  jobId: string;
  regionId: string;
  providerId: string | null;
}

async function makeCandidate(fx: Fixture, cyc: CycleInput): Promise<string> {
  insertCleanupJob(fx.db, {
    id: cyc.jobId, projectId: `prj-${fx.pageId}`, pageId: fx.pageId, scope: 'region',
    regionIds: [cyc.regionId], intent: 'background-restoration', method: 'traditional',
    imageHash: fx.pageHash,
    request: { zone: 'region', regionId: cyc.regionId, regionType: 'dialogue', bbox: ZONE, polygon: null, locked: false },
  });
  setCleanupJobStatus(fx.db, cyc.jobId, 'READY');
  setCleanupJobStatus(fx.db, cyc.jobId, 'RUNNING');
  const png = await encodePng(candRgba(ZONE, BLUE), PW, PH);
  const art = storeCleanupArtifact(fx.db, fx.projDir, {
    jobId: cyc.jobId, pageId: fx.pageId, regionId: cyc.regionId, role: 'clean',
    png, width: PW, height: PH, inputHash: fx.pageHash, maskVersionId: null, providerId: cyc.providerId,
  });
  setCleanupJobStatus(fx.db, cyc.jobId, 'CANDIDATE');
  setCleanupJobStatus(fx.db, cyc.jobId, 'REVIEW_REQUIRED');
  return art.id;
}

function decide(
  fx: Fixture,
  artifactId: string,
  decision: 'ACCEPTED' | 'REJECTED',
): void {
  handleCleanupReview(fx.db, fx.projDir, {
    projectId: `prj-${fx.pageId}`, pageId: fx.pageId, artifactId,
    decision, reviewer: 'user', reason: 'acceptance-memory',
  });
}

function memoryCount(db: Database.Database): number {
  return (db.prepare(`SELECT COUNT(*) AS c FROM memory_decisions`).get() as { c: number }).c;
}

interface MemRaw { id: string; family: string; engine: string; path: string; outcome: string; refs: string; reviewer: string; created_at: string }
function memRows(db: Database.Database): MemRaw[] {
  return db.prepare(`SELECT * FROM memory_decisions ORDER BY created_at ASC, id ASC`).all() as MemRaw[];
}

describe('PHASE 15-16 · اختبار قبول 16 — سجل القرارات append-only داخل المعاملة (FR-T6-018)', () => {
  it('T16/1 قبول⇒رفض⇒تراجع⇒إعادة كل يعطي صفاً بمراجع صحيحة وعائلة/محرك/مسار معكوسين من الواجب', async () => {
    const fx = await makeFixture('f16');
    try {
      const cycA: CycleInput = { jobId: 'j-mem-a', regionId: 'reg-mem-f16', providerId: 'prov-a' };
      const artA = await makeCandidate(fx, cycA);
      decide(fx, artA, 'ACCEPTED');

      const cycB: CycleInput = { jobId: 'j-mem-b', regionId: 'reg-mem-f16', providerId: null };
      const artB = await makeCandidate(fx, cycB);
      decide(fx, artB, 'ACCEPTED');

      const cycR: CycleInput = { jobId: 'j-mem-r', regionId: 'reg-mem-f16', providerId: null };
      const artR = await makeCandidate(fx, cycR);
      decide(fx, artR, 'REJECTED');

      const undoOut = runCleanupUndo(fx.db, fx.projDir, fx.pageId);
      expect(undoOut.ok).toBe(true);
      const redoOut = runCleanupRedo(fx.db, fx.projDir, fx.pageId);
      expect(redoOut.ok).toBe(true);

      const rows = memRows(fx.db).map((r) => ({
        family: r.family, engine: r.engine, path: r.path, outcome: r.outcome, refs: JSON.parse(r.refs) as Record<string, unknown>,
      }));
      expect(rows).toHaveLength(5); // قَبولA + قَبولB + رفضR + تراجع + إعادة
      expect(rows[0]).toMatchObject({ family: 'background-restoration', engine: 'traditional', path: 'prov-a', outcome: 'ACCEPTED' });
      expect((rows[0]!.refs as { artifactId?: string }).artifactId).toBe(artA);
      expect((rows[0]!.refs as { jobId?: string }).jobId).toBe('j-mem-a');
      expect(typeof (rows[0]!.refs as { reviewId?: string }).reviewId).toBe('string');
      expect(rows[1]).toMatchObject({ family: 'background-restoration', engine: 'traditional', path: 'local-engine', outcome: 'ACCEPTED' });
      expect((rows[1]!.refs as { artifactId?: string }).artifactId).toBe(artB);
      expect(rows[2]).toMatchObject({ family: 'background-restoration', engine: 'traditional', path: 'local-engine', outcome: 'REJECTED' });
      expect((rows[2]!.refs as { artifactId?: string }).artifactId).toBe(artR);
      expect(rows[3]).toMatchObject({ family: 'background-restoration', engine: 'traditional', path: 'local-engine', outcome: 'UNDO' });
      expect((rows[3]!.refs as { undoOf?: string }).undoOf).toBe(artB);
      expect((rows[3]!.refs as { restoredArtifactId?: string }).restoredArtifactId).toBe(artA);
      expect(rows[4]).toMatchObject({ family: 'background-restoration', engine: 'traditional', path: 'local-engine', outcome: 'ACCEPTED' });
      expect((rows[4]!.refs as { artifactId?: string }).artifactId).toBe(artB);
      expect((rows[4]!.refs as { redo?: boolean }).redo).toBe(true);
      // المراجع كلها مفاتيح وصفية فقط — لا محتوى مستند (L11)
      const allowedKeys = ['jobId', 'artifactId', 'reviewId', 'pageId', 'regionId', 'role', 'undoOf', 'restoredArtifactId', 'redoOf', 'redo', 'seq'];
      for (const r of memRows(fx.db)) {
        for (const k of Object.keys(JSON.parse(r.refs) as Record<string, unknown>)) {
          expect(allowedKeys.includes(k)).toBe(true);
        }
      }
    } finally { fx.cleanup(); }
  });

  it('T16/2 حاقن انهيار: RAISE(ABORT) على صف الذاكرة يتراجع بالقبول كاملاً — لا مصنوع مقبول بلا صف سجل', async () => {
    const fx = await makeFixture('f16b');
    try {
      const cyc: CycleInput = { jobId: 'j-mem-c', regionId: 'reg-mem-f16b', providerId: 'prov-c' };
      const artId = await makeCandidate(fx, cyc);
      const beforeMem = memoryCount(fx.db);
      const beforeReviews = (fx.db.prepare(`SELECT COUNT(*) AS c FROM cleanup_reviews`).get() as { c: number }).c;
      fx.db.exec(`CREATE TRIGGER mem_crash BEFORE INSERT ON memory_decisions
        BEGIN SELECT RAISE(ABORT, 'MEMORY_CRASH'); END;`);
      expect(() =>
        decide(fx, artId, 'ACCEPTED'),
      ).toThrow(/MEMORY_CRASH/);
      fx.db.exec('DROP TRIGGER mem_crash');
      // تراجع كامل للحالة المقبولة-المرشحة: لا مراجعة، لا صف ذاكرة، لا قبول
      expect(memoryCount(fx.db)).toBe(beforeMem);
      expect((fx.db.prepare(`SELECT COUNT(*) AS c FROM cleanup_reviews`).get() as { c: number }).c).toBe(beforeReviews);
      const art = fx.db.prepare(`SELECT status, superseded_by FROM cleanup_artifacts WHERE id = ?`).get(artId) as { status: string; superseded_by: string | null };
      expect(art.status.toUpperCase()).toBe('CANDIDATE');
      expect(art.superseded_by).toBeNull();
      const job = fx.db.prepare(`SELECT status FROM cleanup_jobs WHERE id = ?`).get(cyc.jobId) as { status: string };
      expect(job.status).toBe('REVIEW_REQUIRED');
      // بعد نزع الحاقن القبول نفسه ينجح ويكتب الصف (لا مجرد تجاوز صامت)
      decide(fx, artId, 'ACCEPTED');
      expect(memoryCount(fx.db)).toBe(beforeMem + 1);
      const acc = fx.db.prepare(`SELECT status FROM cleanup_artifacts WHERE id = ?`).get(artId) as { status: string };
      expect(acc.status.toUpperCase()).toBe('ACCEPTED');
    } finally { fx.cleanup(); }
  });

  it('T16/3 المحرك إدخال-فقط بنيوياً: لا UPDATE/DELETE/OR REPLACE على جدولي الذاكرة في المصدر', () => {
    expect(ENGINE_SRC.includes('UPDATE memory')).toBe(false);
    expect(ENGINE_SRC.includes('DELETE FROM memory')).toBe(false);
    expect(ENGINE_SRC.includes('REPLACE INTO memory')).toBe(false);
    expect(ENGINE_SRC.includes('INSERT OR REPLACE')).toBe(false);
  });
});

// ── جهاز حتمي للمستوى-المحرك: صفوف بلا بنية مشروع؛ التسلسل بختم صريح ──
interface EngRig {
  db: Database.Database;
  dir: string;
  cleanup: () => void;
}

function makeEngineRig(): EngRig {
  const dir = mkdtempSync(join(tmpdir(), 'mem-eng-'));
  const db = new Database(join(dir, 'p.db'));
  db.exec(SCHEMA_SQL);
  return { db, dir, cleanup: () => { db.close(); rmSync(dir, { recursive: true, force: true }); } };
}

function events(rig: EngRig, key: { family: string; engine: string; path: string }, seq: Array<'ACCEPTED' | 'REJECTED' | 'UNDO'>, startSec = 1): void {
  rig.db.transaction(() => {
    seq.forEach((outcome, i) => {
      appendMemoryDecision(rig.db, {
        ...key, outcome,
        refs: { seq: String(i) },
        reviewer: 'user',
        createdAt: new Date(Date.UTC(2030, 0, 1, 0, 0, startSec + i)).toISOString(),
      });
    });
  })();
}

describe('PHASE 15-16 · اختبار قبول 17 — متواليات الترقية الحتمية وترتيب المسارات (FR-T6-019)', () => {
  it('T17/1 3قبول⇒نشط · قبول-واحد⇒خامل · رفض⇒خامل · تراجع يخفض النشط فوراً', () => {
    const rig = makeEngineRig();
    try {
      events(rig, { family: 'text-removal', engine: 'traditional', path: 'p3' }, ['ACCEPTED', 'ACCEPTED', 'ACCEPTED']);
      events(rig, { family: 'text-removal', engine: 'traditional', path: 'p1' }, ['ACCEPTED']);
      events(rig, { family: 'text-removal', engine: 'traditional', path: 'p2' }, ['ACCEPTED', 'REJECTED']);
      events(rig, { family: 'text-removal', engine: 'traditional', path: 'p4' }, ['ACCEPTED', 'ACCEPTED', 'ACCEPTED', 'UNDO']);
      type MemoryPref = ReturnType<typeof deriveMemoryPreferences>[number];
      const prefs = deriveMemoryPreferences(rig.db, 'text-removal');
      const by = (p: string): MemoryPref => prefs.find((x) => x.path === p)!;
      expect(by('p3').active).toBe(true);
      expect(by('p1').active).toBe(false);
      expect(by('p2').active).toBe(false);
      expect(by('p4').active).toBe(false); // تراجع يخفض فوراً
      expect(by('p3').streak).toBe(3);
      expect(by('p4').streak).toBe(0);
      expect(MEMORY_PROMOTION_STREAK).toBe(3);
    } finally { rig.cleanup(); }
  });

  it('T17/2 rankPaths حتمي: تثبيتprefer⇒نشط⇒قبولات نازلة⇒رفضات صاعدة⇒مفتاح حرفياً', () => {
    const rig = makeEngineRig();
    try {
      events(rig, { family: 'text-removal', engine: 'traditional', path: 'a-low' }, ['ACCEPTED']);
      events(rig, { family: 'text-removal', engine: 'traditional', path: 'b-streak' }, ['ACCEPTED', 'ACCEPTED', 'ACCEPTED']);
      events(rig, { family: 'text-removal', engine: 'traditional', path: 'c-pinned' }, ['REJECTED']);
      events(rig, { family: 'text-removal', engine: 'traditional', path: 'd-avoid' }, ['ACCEPTED', 'ACCEPTED', 'ACCEPTED']);
      events(rig, { family: 'text-removal', engine: 'traditional', path: 'e-rejected' }, ['ACCEPTED', 'ACCEPTED', 'ACCEPTED', 'ACCEPTED', 'REJECTED']);
      rig.db.transaction(() => {
        pinMemoryPreference(rig.db, {
          family: 'text-removal', engine: 'traditional', path: 'c-pinned',
          pin: 'prefer', reason: 'حسم يدوي', pinnedBy: 'user',
          createdAt: new Date(Date.UTC(2030, 0, 1, 0, 0, 30)).toISOString(),
        });
        pinMemoryPreference(rig.db, {
          family: 'text-removal', engine: 'traditional', path: 'd-avoid',
          pin: 'avoid', reason: 'حسم يدوي سلبي', pinnedBy: 'user',
          createdAt: new Date(Date.UTC(2030, 0, 1, 0, 0, 31)).toISOString(),
        });
      })();
      const ranked = rankPaths(rig.db, 'text-removal');
      expect(ranked.map((p) => p.path)).toEqual([
        'c-pinned',   // تثبيت prefer أولاً
        'b-streak',   // نشط إحصائياً
        'e-rejected', // قبولات نازلة (4) قبل
        'a-low',      // قبول واحد
        'd-avoid',    // avoid تثبيت أخيراً رغم تسلسله
      ]);
    } finally { rig.cleanup(); }
  });
});

describe('PHASE 15-16 · اختبار قبول 18 — التناقض الفوري + الهستيريسيس + التثبيت يغلب + الأساس الحرفي (FR-T6-019)', () => {
  it('T18/1 تناقض واحد يخفض النشط فوراً وإعادة الترقية تتطلب تسلسلاً كاملاً من جديد', () => {
    const rig = makeEngineRig();
    try {
      events(rig, { family: 'text-removal', engine: 'traditional', path: 'h' }, ['ACCEPTED', 'ACCEPTED', 'ACCEPTED', 'REJECTED']);
      let pref = deriveMemoryPreferences(rig.db, 'text-removal').find((p) => p.path === 'h')!;
      expect(pref.active).toBe(false); // تخفيض فوري
      expect(pref.streak).toBe(0);
      events(rig, { family: 'text-removal', engine: 'traditional', path: 'h' }, ['ACCEPTED', 'ACCEPTED'], 10);
      pref = deriveMemoryPreferences(rig.db, 'text-removal').find((p) => p.path === 'h')!;
      expect(pref.active).toBe(false); // هستيريسيس: تسلسل 2 لم يكفِ
      expect(pref.streak).toBe(2);
      events(rig, { family: 'text-removal', engine: 'traditional', path: 'h' }, ['ACCEPTED'], 20);
      pref = deriveMemoryPreferences(rig.db, 'text-removal').find((p) => p.path === 'h')!;
      expect(pref.active).toBe(true); // التسلسل الثالث فقط
    } finally { rig.cleanup(); }
  });

  it('T18/2 التثبيت يغلب الإحصاء والأحدث يفوز (avoid ثم prefer) والأساس حرفياً (N قرارات/تثبيت)', () => {
    const rig = makeEngineRig();
    try {
      events(rig, { family: 'text-removal', engine: 'traditional', path: 'k' }, ['ACCEPTED', 'ACCEPTED', 'ACCEPTED', 'REJECTED']);
      rig.db.transaction(() => {
        pinMemoryPreference(rig.db, {
          family: 'text-removal', engine: 'traditional', path: 'k',
          pin: 'avoid', pinnedBy: 'user',
          createdAt: new Date(Date.UTC(2030, 0, 1, 0, 0, 40)).toISOString(),
        });
      })();
      let pref = deriveMemoryPreferences(rig.db, 'text-removal').find((p) => p.path === 'k')!;
      expect(pref.pinned).toBe('avoid');
      expect(pref.active).toBe(false); // avoid يغلب حتى لو كانت الإحصاء قادراً
      rig.db.transaction(() => {
        pinMemoryPreference(rig.db, {
          family: 'text-removal', engine: 'traditional', path: 'k',
          pin: 'prefer', reason: 'تثبيت متأخر', pinnedBy: 'user',
          createdAt: new Date(Date.UTC(2030, 0, 1, 0, 0, 41)).toISOString(),
        });
      })();
      pref = deriveMemoryPreferences(rig.db, 'text-removal').find((p) => p.path === 'k')!;
      expect(pref.pinned).toBe('prefer'); // الأحدث يفوز
      expect(pref.active).toBe(true); // تثبيت prefer يغلب الإحصاء
      expect(pref.basis.decisionCount).toBe(4);
      expect(pref.basis.decisionIds).toHaveLength(4);
      expect(pref.basis.pins).toBe(2);
      expect(pref.streak).toBe(0);
      expect(pref.accepts).toBe(3);
      expect(pref.rejects).toBe(1);
    } finally { rig.cleanup(); }
  });
});

// ── T19: عزل وأمانة الذاكرة (FR-T6-020 · L11) ──

describe('PHASE 15-16 · اختبار قبول 19 — عزل مشروعين + صفر egress + الحذف يمحو (FR-T6-020)', () => {
  it('T19/1 مشروعان معزولان: ما في قاعدة A لا ينظر إليه B — القاعدة ملف المشروع حصراً', async () => {
    const a = await makeFixture('a19');
    const b = await makeFixture('b19');
    try {
      events(rigOf(a), { family: 'text-removal', engine: 'traditional', path: 'prov-a' }, ['ACCEPTED', 'ACCEPTED', 'ACCEPTED']);
      expect(deriveMemoryPreferences(a.db).length).toBeGreaterThan(0);
      expect(deriveMemoryPreferences(b.db)).toEqual([]);
      expect(readMemoryDecisions(b.db)).toEqual([]);
    } finally { a.cleanup(); b.cleanup(); }
  });

  it('T19/2 جداول الذاكرة في قاعدة المشروع حصراً — قاعدة التطبيق خالية تماماً وسطاً', () => {
    const appDir = mkdtempSync(join(tmpdir(), 'mem-app-'));
    try {
      const appDb = openAppDb(join(appDir, 'app.db'));
      try {
        const tables = (appDb.prepare(
          `SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`,
        ).all() as Array<{ name: string }>).map((r) => r.name);
        expect(tables.includes('memory_decisions')).toBe(false);
        expect(tables.includes('memory_pins')).toBe(false);
      } finally { appDb.close(); }
    } finally { rmSync(appDir, { recursive: true, force: true }); }
  });

  it('T19/3 حذف المشروع يمحو الذاكرة مع الملف — لا أثر خارج القاعدة', async () => {
    let fx: Fixture | null = await makeFixture('c19');
    const projDir = fx!.projDir;
    const dbFile = join(projDir, 'project.db');
    try {
      events(rigOf(fx), { family: 'text-removal', engine: 'traditional', path: 'prov-c' }, ['ACCEPTED']);
      expect(memoryCount(fx.db)).toBeGreaterThan(0);
      expect(existsSync(dbFile)).toBe(true);
      fx!.cleanup();
      fx = null;
      expect(existsSync(dbFile)).toBe(false); // الذاكرة مع الملف — صفر بقايا
    } finally {
      if (fx !== null) fx!.cleanup();
    }
  });

  it('T19/4 صفر egress بنيوياً + طلب مزود حي خالٍ من أي محتوى ذاكرة (تدقيق payload)', async () => {
    // (أ) سطح الشبكة: مصدر المحرك بنيوياً بلا fetch/URL/بوابة
    expect(ENGINE_SRC.includes('fetch(')).toBe(false);
    expect(ENGINE_SRC.includes('http://')).toBe(false);
    expect(ENGINE_SRC.includes('https://')).toBe(false);
    expect(ENGINE_SRC.includes("from '../ai/gateway'")).toBe(false);
    expect(ENGINE_SRC.includes('AiGateway')).toBe(false);
    expect(ENGINE_SRC.includes('createMockProvider')).toBe(false);
    // (ب) الحي: طلب مزود حقيقي (مزود سخرية موسوم) صفر محتوى ذاكرة
    const ctx = makeContext();
    const registry = new ProviderRegistry(ctx.appDb, new MemoryVault());
    let lastPayload = '';
    registry.registerKind('mem-audit', (cfg) => {
      const mock = createMockProvider(cfg);
      return {
        ...mock,
        async analyze(req: ContextRequest): Promise<ContextResponse> {
          lastPayload = JSON.stringify(req);
          return { summary: 'سخرة موسومة', characters: [], keywords: [], providerId: cfg.id };
        },
      };
    });
    await registry.upsert({
      id: 'mem-audit', label: 'تدقيق الذاكرة (اختبار موسوم)', kind: 'mem-audit',
      capabilities: ['context'], production: true, enabled: true, baseUrl: null, model: null,
    });
    const gateway = new AiGateway(registry, new InMemoryUsageStore(), {
      timeoutMs: 5000, maxAttempts: 1, budgetUsd: null, maxRequestsPerRun: null,
    });
    const fx = await makeFixture('e19');
    try {
      events(rigOf(fx), { family: 'text-removal', engine: 'traditional', path: 'prov-e' }, ['ACCEPTED', 'ACCEPTED', 'ACCEPTED']);
      const decisionIds = memRows(fx.db).map((r) => r.id);
      expect(decisionIds.length).toBe(3);
      await gateway.call(
        'context',
        { chapterTexts: [{ id: 'ch-mem', title: 'فصل الذاكرة', text: 'نص فصل تجريبي' }] } as never,
        { runId: 'mem-audit-run' },
      );
      expect(lastPayload.length).toBeGreaterThan(0);
      expect(lastPayload.includes('memory_decisions')).toBe(false);
      expect(lastPayload.includes('memory_pins')).toBe(false);
      for (const id of decisionIds) expect(lastPayload.includes(id)).toBe(false);
      // مفاتيح ذاكرة لا تجري في طلبه — لا استنتاج LLM فوق الذاكرة (L11)
      expect(lastPayload.includes('background-restoration')).toBe(false);
    } finally { fx.cleanup(); }
  });
});

/** جسر تصنيفي: قاعدة الاختبار كجهاز محرك — للاستدعاءات engine-only. */
function rigOf(fx: Fixture): EngRig {
  return { db: fx.db, dir: fx.projDir, cleanup: () => undefined };
}
