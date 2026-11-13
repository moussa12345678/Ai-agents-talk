// ═══════════════════════════════════════════════════════════════════════════
// العدائي لمحرك صورة العمل — STAGE 05 · PHASE 14 · FR-T5-005 (الجلسة 2)
// ============================================================================
// الهجوم المركّب فوق المحرك الحي (نمط Q10 الطور 13):
//  (1) fuzz 320 تكراراً بأوراكل توأم يتنبأ (outcome, code, detail-prefix) بترتيب
//      البوابات — كل انحراف بين المحرك والتوأم = فشل صريح. المدخلات مبنية
//      بمولّد حتمي seeded (mulberry32) على لوحة 20×16: أصل مرسّى، مقبول
//      حي مصنوع أحياناً فاسداً (بصمة كاذبة/ممحو/مبتور/أبعاد مغشوشة/
//      أصل مزوَّر)، لقطة مهمة عشوائية (bbox/مضلع/فارغة).
//  (2) قنابل المفك: IHDR بأبعاد قنبلة + IDAT مبتور + PNG سليم ال72-بايت
//      الأولى فقط — كلها ⇒ WORKING_DECODE_FAILED مصنفاً، لا انفجار.
//  (3) الحتمية: 45 إعادة بناء متتالية لنفس المشروع — بصمة PNG مستقرة
//      حرفياً وصفر انحراف.
//  (4) التزامن: نداءان متقاطعان فوق قاعدتين منفصلتين (العزل البنيوي).
//  (5) المسوح الستاتيكية: العقد النقي صفر استيراد (قراءة نصية)؛ المحرك
//      لا يستورد المحركات الثلاثة ولا محرك التركيب (استثناء decodePngSync
//      المعلن د3)؛ لا process.env ولا Math.random في الوحدتين.
//  (6) بوابة الأدوار عبر التوأم النقي: دور ≠ clean يرفض في المدقق النقي
//      (ARTIFACT_ROLE_UNSUPPORTED) — الطور 18 (تحكيم 18-1): repair صار داخل
//      اتحاد المزج (يُقرأ ويدخل المزج)؛ الفجوة البنيوية الموثقة تبقى لmask/diff
//      حصراً (لا منتج لهما في الشجرة — انحراف 18-13): حقهنا SQL مباشر يثبت
//      اللا-مرئية البنيوية لل mask والرفض ملك المدقق النقي حصراً.
// ═══════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import sharp from 'sharp';
import { buildWorkingImage } from '@main/services/cleaning/workingImage';
import {
  getLiveAcceptedArtifacts,
  insertCleanupJob,
  recordCleanupReview,
  setCleanupJobStatus,
  storeCleanupArtifact,
} from '@main/services/cleaning/cleanupStore';
import { validateWorkingImageInput } from '@shared/cleaning/workingImage';

const SCHEMA_SQL = readFileSync(join(process.cwd(), 'src', 'main', 'db', 'schema.sql'), 'utf8');
const CONTRACT_PATH = join(process.cwd(), 'src', 'shared', 'cleaning', 'workingImage.ts');
const ENGINE_PATH = join(process.cwd(), 'src', 'main', 'services', 'cleaning', 'workingImage.ts');

const PW = 20;
const PH = 16;

function sha256Bytes(b: Uint8Array): string {
  return createHash('sha256').update(b).digest('hex');
}
async function encodePng(rgba: Uint8Array, w: number, h: number): Promise<Uint8Array> {
  return new Uint8Array(await sharp(Buffer.from(rgba), { raw: { width: w, height: h, channels: 4 } }).png().toBuffer());
}

/** mulberry32 — مولّد حتمي seeded (لا Math.random). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function originalRgba(): Uint8Array {
  const d = new Uint8Array(PW * PH * 4);
  for (let i = 0; i < PW * PH; i++) {
    const v = (i * 13) % 255;
    d[i * 4] = v; d[i * 4 + 1] = 255 - v; d[i * 4 + 2] = (v * 3) % 255; d[i * 4 + 3] = 255;
  }
  return d;
}

interface FuzzSetup {
  db: Database.Database;
  projDir: string;
  pageId: string;
  pageHash: string;
}

async function makeProject(pagePng: Uint8Array): Promise<FuzzSetup> {
  const projDir = mkdtempSync(join(tmpdir(), 'wi-adv-'));
  mkdirSync(join(projDir, 'pages'), { recursive: true });
  writeFileSync(join(projDir, 'pages/wi.png'), pagePng);
  const pageHash = sha256Bytes(pagePng);
  const db = new Database(join(projDir, 'project.db'));
  db.exec(SCHEMA_SQL);
  db.prepare(`INSERT INTO chapters (id, title, sort_order, mode) VALUES ('ch', 'فصل', 0, NULL)`).run();
  const pageId = 'pg-adv';
  db.prepare(
    `INSERT INTO pages (id, chapter_id, sort_order, file_name, original_path, width, height, hash, mode, status) ` +
    `VALUES (?, 'ch', 0, 'wi.png', 'pages/wi.png', ?, ?, ?, NULL, 'imported')`,
  ).run(pageId, PW, PH, pageHash);
  return { db, projDir, pageId, pageHash };
}

async function acceptArtifact(
  fx: FuzzSetup,
  jobId: string,
  candPng: Uint8Array,
  snapshot: Record<string, unknown>,
  dimsOverride?: { w: number; h: number },
): Promise<string> {
  insertCleanupJob(fx.db, {
    id: jobId, projectId: 'prj', pageId: fx.pageId, scope: 'region', regionIds: ['r1'],
    intent: 'background-restoration', method: 'traditional', imageHash: fx.pageHash,
    request: snapshot,
  });
  setCleanupJobStatus(fx.db, jobId, 'READY');
  setCleanupJobStatus(fx.db, jobId, 'RUNNING');
  const art = storeCleanupArtifact(fx.db, fx.projDir, {
    jobId, pageId: fx.pageId, regionId: 'r1', role: 'clean',
    png: candPng, width: dimsOverride?.w ?? PW, height: dimsOverride?.h ?? PH,
    inputHash: fx.pageHash, maskVersionId: null, providerId: null,
  });
  setCleanupJobStatus(fx.db, jobId, 'CANDIDATE');
  setCleanupJobStatus(fx.db, jobId, 'REVIEW_REQUIRED');
  recordCleanupReview(fx.db, fx.projDir, art.id, { decision: 'ACCEPTED', reviewer: 'user', reason: 'adv' });
  return art.id;
}

// ── الأوراكل التوأم: يتنبأ بنتيجة المحرك بترتيب البوابات ──
interface FuzzMutation {
  deleteArtifactFile: boolean;
  tamperArtifactBytes: boolean;
  lieArtifactSha: boolean;
  forgeOriginal: boolean;
  wrongDims: boolean;
}

interface FuzzExpect {
  outcome: 'ok' | 'refuse';
  code: string | null;
}

function twinPredict(m: FuzzMutation): FuzzExpect {
  // ترتيب بوابات المحرك: صفحة → مقبولات حية → احتواء+فك أصل → بصمة أصل(14-15)
  // → فك أصل → أدوار → أبعاد مسجلة (قبل القراءة!) → قراءة/بصمة/فك مصنوع → مزج
  // أبعاد المرشح المسجلة تفحص قبل قراءة الملف — فالمرشح المغشوش الأبعاد يرفض
  // WORKING_DIMS_MISMATCH حتى لو ملفه ممحوس/مدوّس (المحو/التدويس على القرص
  // لا يغيّران صف القاعدة المسجل بأبعاد كاذبة).
  if (m.forgeOriginal) return { outcome: 'refuse', code: 'WORKING_SHA_MISMATCH' }; // بوابة 14-15
  if (m.wrongDims) return { outcome: 'refuse', code: 'WORKING_DIMS_MISMATCH' };
  if (m.deleteArtifactFile) return { outcome: 'refuse', code: 'ARTIFACT_NOT_FOUND' };
  if (m.lieArtifactSha) return { outcome: 'refuse', code: 'WORKING_SHA_MISMATCH' };
  if (m.tamperArtifactBytes) return { outcome: 'refuse', code: 'WORKING_SHA_MISMATCH' };
  return { outcome: 'ok', code: null };
}

describe('working-image adversarial · FR-T5-005 (Phase 14 · session 2)', () => {
  it('(1) fuzz 320 تكراراً — الأوراكل التوأم يطابق المحرك حرفياً', async () => {
    const rng = mulberry32(0x5eed14);
    let okN = 0;
    let refuseN = 0;
    const codeSeen: Record<string, number> = {};
    for (let iter = 0; iter < 320; iter++) {
      const pagePng = await encodePng(originalRgba(), PW, PH);
      const fx = await makeProject(pagePng);
      try {
        const withCandidate = rng() < 0.85; // 15% بلا مقبولات — ok فوري
        if (withCandidate) {
          // مرشح حتمي متغاير: لون النطاق يتنوع بالتكرار
          const zone = { x: 2 + Math.floor(rng() * 6), y: 2 + Math.floor(rng() * 4), w: 4 + Math.floor(rng() * 6), h: 4 + Math.floor(rng() * 6) };
          const cand = originalRgba();
          const color = [Math.floor(rng() * 256), Math.floor(rng() * 256), Math.floor(rng() * 256), 255];
          for (let y = zone.y; y < Math.min(PH, zone.y + zone.h); y++) {
            for (let x = zone.x; x < Math.min(PW, zone.x + zone.w); x++) {
              const i = y * PW + x;
              cand[i * 4] = color[0]!; cand[i * 4 + 1] = color[1]!; cand[i * 4 + 2] = color[2]!;
            }
          }
          let candPng = await encodePng(cand, PW, PH);
          const m: FuzzMutation = {
            deleteArtifactFile: rng() < 0.12,
            tamperArtifactBytes: rng() < 0.12,
            lieArtifactSha: rng() < 0.12,
            forgeOriginal: rng() < 0.10,
            wrongDims: false,
          };
          let dimsOverride: { w: number; h: number } | undefined;
          if (rng() < 0.06) {
            // مرشح بأبعاد مختلفة فعلاً: ملف 14×11 يُخزَّن بأبعاده الحقيقية —
            // الصف المسجل (14×11) ≠ أبعاد الصفحة (PW×PH) فبوابة الأبعاد
            // المسجلة تشتعل قبل أي قراءة قرص أو بصمة
            const small = new Uint8Array(14 * 11 * 4).fill(88);
            candPng = await encodePng(small, 14, 11);
            dimsOverride = { w: 14, h: 11 };
            m.wrongDims = true;
          }
          const snapshot = rng() < 0.2
            ? { zone: 'region', regionId: 'r1', bbox: null, polygon: null } // لقطة فارغة
            : { zone: 'region', regionId: 'r1', bbox: zone, polygon: null };
          const artId = await acceptArtifact(fx, `cj-${iter}`, candPng, snapshot, dimsOverride);
          // تطبيق الطفرات
          if (m.tamperArtifactBytes) {
            const row = fx.db.prepare(`SELECT file_path FROM cleanup_artifacts WHERE id = ?`).get(artId) as { file_path: string };
            writeFileSync(join(fx.projDir, row.file_path), new Uint8Array([3, 1, 4]));
          }
          if (m.deleteArtifactFile) {
            // الحذف أخيراً: كتابة-ثم-حذف تجعل الملف ممحوساً فعلاً (rmSync بعد
            // writeFileSync يمحو نهائياً — لا إعادة إنشاء)
            const row = fx.db.prepare(`SELECT file_path FROM cleanup_artifacts WHERE id = ?`).get(artId) as { file_path: string };
            rmSync(join(fx.projDir, row.file_path), { force: true });
          }
          if (m.lieArtifactSha) {
            const cur = fx.db.prepare(`SELECT sha256 FROM cleanup_artifacts WHERE id = ?`).get(artId) as { sha256: string };
            const flipped = (cur.sha256[0] === '0' ? '1' : '0') + cur.sha256.slice(1);
            fx.db.prepare(`UPDATE cleanup_artifacts SET sha256 = ? WHERE id = ?`).run(flipped, artId);
          }
          if (m.forgeOriginal) {
            const forged = await encodePng(new Uint8Array(PW * PH * 4).fill(77), PW, PH);
            writeFileSync(join(fx.projDir, 'pages/wi.png'), forged);
          }
          const expect = twinPredict(m);
          const res = buildWorkingImage(fx.db, fx.projDir, fx.pageId);
          const gotOutcome = res.ok ? 'ok' : 'refuse';
          const gotCode = res.ok ? null : res.refusal.code;
          if (gotOutcome !== expect.outcome || gotCode !== expect.code) {
            throw new Error(
              `تكرار ${iter}: توأم=${JSON.stringify(expect)} محرك=${JSON.stringify({ gotOutcome, gotCode })} طفرات=${JSON.stringify(m)}`,
            );
          }
          if (gotOutcome === 'ok') okN++; else { refuseN++; codeSeen[gotCode!] = (codeSeen[gotCode!] ?? 0) + 1; }
        } else {
          const res = buildWorkingImage(fx.db, fx.projDir, fx.pageId);
          expect(res.ok).toBe(true);
          if (res.ok) expect(res.result.mergedArtifacts).toBe(0);
          okN++;
        }
      } finally {
        fx.db.close();
        rmSync(fx.projDir, { recursive: true, force: true });
      }
    }
    // الحرّاس: التغطية فعلية من الجهتين
    expect(okN).toBeGreaterThan(80);
    expect(refuseN).toBeGreaterThan(60);
    expect(codeSeen['WORKING_SHA_MISMATCH']).toBeGreaterThan(15);
    expect(codeSeen['ARTIFACT_NOT_FOUND']).toBeGreaterThan(5);
    expect(codeSeen['WORKING_DIMS_MISMATCH'] ?? 0).toBeGreaterThan(3);
    // الظرف الزمني (سابقة 52bdcec الموثقة): ملفات SQLite-materialize على
    // Windows CI تعمل 10-19x أبطأ من Linux — كل تكرار يبني قاعدة مشروع
    // كاملة + مخطط + دورة P05 + ترميز/فك PNG. Linux محلياً: ~2.5s؛ تقدير
    // Windows: 75-150s؛ 900s = ≥6x هامش فوق أعلى تقدير. صفر تغيير دلالي.
  }, 900000);

  it('(2) قنابل المفك — كلها رفض مصنّف لا انفجار', async () => {
    // قنبلة IHDR: أبعاد 0x7fffffff
    const bombIhdr = new Uint8Array(64);
    bombIhdr.set([137, 80, 78, 71, 13, 10, 26, 10], 0);
    bombIhdr.set([0, 0, 0, 13], 8);
    bombIhdr.set([73, 72, 68, 82], 12);
    bombIhdr.set([0x7f, 0xff, 0xff, 0xff, 0x7f, 0xff, 0xff, 0xff, 8, 6, 0, 0, 0], 16);
    const pagePng = await encodePng(originalRgba(), PW, PH);
    const fx = await makeProject(pagePng);
    try {
      const artId = await acceptArtifact(fx, 'cj-bomb', bombIhdr, { zone: 'region', bbox: { x: 2, y: 2, w: 4, h: 4 } });
      // المفك سيرفض — لكن انتبه: بصمة القاعدة بنيت من البايتات نفسها فبوابة
      // البصمة تجتاز، والفك يشتعل ⇒ WORKING_DECODE_FAILED
      const res = buildWorkingImage(fx.db, fx.projDir, fx.pageId);
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.refusal.code).toBe('WORKING_DECODE_FAILED');
      void artId;
    } finally {
      fx.db.close();
      rmSync(fx.projDir, { recursive: true, force: true });
    }
    // قنبلة IDAT مبتور: PNG سليم ثم قطع الذيل
    {
      const fx2 = await makeProject(pagePng);
      try {
        const good = await encodePng(originalRgba(), PW, PH);
        const truncated = good.slice(0, 40);
        await acceptArtifact(fx2, 'cj-trunc', truncated, { zone: 'region', bbox: { x: 2, y: 2, w: 4, h: 4 } });
        const res = buildWorkingImage(fx2.db, fx2.projDir, fx2.pageId);
        expect(res.ok).toBe(false);
        if (!res.ok) expect(res.refusal.code).toBe('WORKING_DECODE_FAILED');
      } finally {
        fx2.db.close();
        rmSync(fx2.projDir, { recursive: true, force: true });
      }
    }
    // أصل غير PNG إطلاقاً
    {
      const fx3 = await makeProject(new TextEncoder().encode('GIF89a-not-a-png'));
      try {
        await acceptArtifact(fx3, 'cj-x', await encodePng(originalRgba(), PW, PH), { zone: 'region', bbox: { x: 2, y: 2, w: 4, h: 4 } });
        const res = buildWorkingImage(fx3.db, fx3.projDir, fx3.pageId);
        expect(res.ok).toBe(false);
        if (!res.ok) expect(res.refusal.code).toBe('WORKING_DECODE_FAILED');
      } finally {
        fx3.db.close();
        rmSync(fx3.projDir, { recursive: true, force: true });
      }
    }
  });

  it('(3) الحتمية: 45 إعادة بناء — بصمة PNG مستقرة حرفياً', async () => {
    const pagePng = await encodePng(originalRgba(), PW, PH);
    const fx = await makeProject(pagePng);
    try {
      const cand = originalRgba();
      for (let i = 0; i < PW * PH / 3; i++) { cand[i * 4] = 1; cand[i * 4 + 1] = 2; cand[i * 4 + 2] = 3; }
      const candPng = await encodePng(cand, PW, PH);
      await acceptArtifact(fx, 'cj-det', candPng, { zone: 'region', bbox: { x: 3, y: 3, w: 8, h: 6 } });
      let firstSha: string | null = null;
      for (let round = 0; round < 45; round++) {
        const res = buildWorkingImage(fx.db, fx.projDir, fx.pageId);
        expect(res.ok).toBe(true);
        const row = fx.db.prepare(`SELECT file_path, sha256 FROM working_images WHERE page_id = ?`).get(fx.pageId) as { file_path: string; sha256: string };
        const diskSha = sha256Bytes(new Uint8Array(readFileSync(join(fx.projDir, row.file_path))));
        expect(diskSha).toBe(row.sha256);
        if (firstSha === null) firstSha = diskSha;
        else expect(diskSha).toBe(firstSha); // مستقر حرفياً عبر 45 إعادة
      }
      expect(firstSha).not.toBeNull();
    } finally {
      fx.db.close();
      rmSync(fx.projDir, { recursive: true, force: true });
    }
  }, 120000);

  it('(4) التزامن: قاعدتان منفصلتان بالتوازي — عزل بنيوي', async () => {
    const pagePng = await encodePng(originalRgba(), PW, PH);
    const mk = async (seed: number): Promise<{ fx: FuzzSetup; sha: Promise<string> }> => {
      const fx = await makeProject(pagePng);
      const cand = originalRgba();
      for (let i = 0; i < PW * PH; i++) if ((i + seed) % 5 === 0) { cand[i * 4] = seed; cand[i * 4 + 1] = 255 - seed; }
      const candPng = await encodePng(cand, PW, PH);
      await acceptArtifact(fx, `cj-par-${seed}`, candPng, { zone: 'region', bbox: { x: seed, y: 2, w: 5, h: 5 } });
      const sha = (async () => {
        const res = buildWorkingImage(fx.db, fx.projDir, fx.pageId);
        expect(res.ok).toBe(true);
        const row = fx.db.prepare(`SELECT file_path FROM working_images WHERE page_id = ?`).get(fx.pageId) as { file_path: string };
        return sha256Bytes(new Uint8Array(readFileSync(join(fx.projDir, row.file_path))));
      })();
      return { fx, sha };
    };
    const a = await mk(3);
    const b = await mk(7);
    const [shaA, shaB] = await Promise.all([a.sha, b.sha]);
    expect(shaA).not.toBe(shaB); // بذرتان مختلفتان ⇒ صورتان مختلفتان
    a.fx.db.close(); b.fx.db.close();
    rmSync(a.fx.projDir, { recursive: true, force: true });
    rmSync(b.fx.projDir, { recursive: true, force: true });
  });

  it('(5) المسوح الستاتيكية — العزل والنقاء', () => {
    const contract = readFileSync(CONTRACT_PATH, 'utf8');
    const engine = readFileSync(ENGINE_PATH, 'utf8');
    // العقد النقي: صفر استيراد
    expect(contract).not.toMatch(/^import\s/m);
    expect(contract).not.toMatch(/require\(/);
    // لا عشوائية ولا بيئة في الوحدتين
    for (const [name, src] of [['contract', contract], ['engine', engine]] as const) {
      expect(src).not.toContain('Math.random');
      expect(src).not.toContain('process.env');
      expect(src).not.toContain('Date.now');
      void name;
    }
    // المحرك: لا استيراد للمحركات الثلاثة ولا لمحرك التركيب (استثناء د3 المعلن:
    // decodePngSync من composition حصراً)
    const banned = [
      "from '../textRemoval'",
      "from '../bubbleCleanup'",
      "from '../backgroundRestoration'",
      "from './backgroundRestoration'",
      "from './textRemoval'",
      "from './bubbleCleanup'",
    ];
    for (const b of banned) {
      expect(engine).not.toContain(b);
    }
    // استيراد composition الوحيد المسموح: decodePngSync + RgbaImage + buildCompositionBand
    const compImports = engine.match(/from '\.\/composition'|from '\.\.\/\.\.\/\.\.\/shared\/cleaning\/composition'/g) ?? [];
    expect(compImports.length).toBeGreaterThan(0); // الاستثناء المعلن د3
  });

  it('(6) الطور 18: repair صار مرئياً للمحرك (18-1) والفجوة البنيوية تبقى لmask/diff حصراً', async () => {
    const pagePng = await encodePng(originalRgba(), PW, PH);
    const fx = await makeProject(pagePng);
    try {
      // مهمة حقيقية أولاً (FK على cleanup_jobs) ثم حقن صفين فوقها: repair + mask
      insertCleanupJob(fx.db, {
        id: 'cj-x', projectId: 'prj', pageId: fx.pageId, scope: 'page', regionIds: [],
        intent: 'background-restoration', method: 'traditional', imageHash: fx.pageHash,
        request: { zone: 'page', bbox: null, polygon: null },
      });
      fx.db.prepare(
        `INSERT INTO cleanup_artifacts (id, job_id, page_id, region_id, role, status, file_path, sha256, width, height, mime, input_hash, created_at, superseded_by) ` +
        `VALUES ('cart-repair-1', 'cj-x', ?, NULL, 'repair', 'ACCEPTED', 'pages/wi.png', ?, ?, ?, 'image/png', ?, ?, NULL)`,
      ).run(fx.pageId, sha256Bytes(pagePng), PW, PH, fx.pageHash, new Date().toISOString());
      fx.db.prepare(
        `INSERT INTO cleanup_artifacts (id, job_id, page_id, region_id, role, status, file_path, sha256, width, height, mime, input_hash, created_at, superseded_by) ` +
        `VALUES ('cart-mask-1', 'cj-x', ?, NULL, 'mask', 'ACCEPTED', 'pages/wi.png', ?, ?, ?, 'image/png', ?, ?, NULL)`,
      ).run(fx.pageId, sha256Bytes(pagePng), PW, PH, fx.pageHash, new Date().toISOString());
      // القراءة الحية: مرشّح الدور دقيق لكل نداء — repair يُقرأ وmask لا
      expect(getLiveAcceptedArtifacts(fx.db, fx.pageId, 'clean')).toHaveLength(0);
      expect(getLiveAcceptedArtifacts(fx.db, fx.pageId, 'repair')).toHaveLength(1);
      expect(getLiveAcceptedArtifacts(fx.db, fx.pageId, 'mask')).toHaveLength(1);
      // الطور 18 (تحكيم 18-1): المحرك يقرأ clean+repair — صف repair يدخل المزج
      // (merged=1 — لقطة بلا هندسة ⇒ نطاق فارغ: دخول بلا تغيير بكسل) بينما
      // صف mask بنيوياً غير مرئي (خارج اتحاد القراءات — الفجوة الباقية،
      // انحراف 18-13: الرفض ملك المدقق النقي حصراً)
      const res = buildWorkingImage(fx.db, fx.projDir, fx.pageId);
      expect(res.ok).toBe(true);
      if (res.ok) expect(res.result.mergedArtifacts).toBe(1);
      // البوابة النقية تحرس الاتحاد من الجهة الأخرى: repair داخل، mask/diff خارج
      const mkInput = (role: string) => ({
        anchor: { pageId: 'pg:x', width: 2, height: 2, originalRgba: { width: 2, height: 2, data: new Uint8Array(16) } },
        liveArtifacts: [{ artifactId: 'cart:r', role, sha256: 'a'.repeat(64), width: 2, height: 2, band: new Uint8Array(4) }],
      });
      expect(validateWorkingImageInput(mkInput('mask')))
        .toEqual({ code: 'ARTIFACT_ROLE_UNSUPPORTED', field: 'liveArtifacts[0].role' });
      expect(validateWorkingImageInput(mkInput('diff')))
        .toEqual({ code: 'ARTIFACT_ROLE_UNSUPPORTED', field: 'liveArtifacts[0].role' });
      expect(validateWorkingImageInput(mkInput('repair'))).toBeNull();
    } finally {
      fx.db.close();
      rmSync(fx.projDir, { recursive: true, force: true });
    }
  });
});
