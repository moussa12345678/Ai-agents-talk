// ═══════════════════════════════════════════════════════════════════════════
// مسار المتجر لمحرك صورة العمل — STAGE 05 · PHASE 14 · FR-T5-005 (الجلسة 2)
// ============================================================================
// الدورة الحية الكاملة فوق قاعدة مشروع حقيقية (schema.sql حرفياً): فصل+صفحة
// (pages.hash = بصمة الملف) + دورة P05 كاملة للمهمة والمصنوع (insertCleanupJob
// → READY → RUNNING → storeCleanupArtifact → CANDIDATE → recordCleanupReview
// ACCEPTED — الباب الأمامي للمقبولات الحيّة) ثم buildWorkingImage الحي.
// يثبّت: بلا مقبولات حيّة ⇒ ok/merged=0 وبلا ملف (د2)؛ القبول الحي الواحد ⇒
// مزج بتّي بصمة القاعدة/الشجرة قبل-بعد؛ الإزاحة عند (page,role) (زوج WI-06 —
// الاستبدال المشروع بعد تحكيم 14-16)؛ فخ الأشباح يشتعل على بايتات دخيلة
// وتتجاوزه إعادة البناء الحتمية؛ الرفض ثنائي الاتجاه (قاعدة+شجرة+الأصل)؛
// وبوابة بصمة الأصل الجديدة (تحكيم 14-15).
// ═══════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import sharp from 'sharp';
import { buildWorkingImage } from '@main/services/cleaning/workingImage';
import {
  getLiveAcceptedArtifacts,
  getWorkingImage,
  insertCleanupJob,
  recordCleanupReview,
  setCleanupJobStatus,
  storeCleanupArtifact,
} from '@main/services/cleaning/cleanupStore';

const SCHEMA_SQL = readFileSync(join(process.cwd(), 'src', 'main', 'db', 'schema.sql'), 'utf8');

function sha256Bytes(b: Uint8Array): string {
  return createHash('sha256').update(b).digest('hex');
}
function sha256File(p: string): string {
  return sha256Bytes(new Uint8Array(readFileSync(p)));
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

// ── اللوحة: 24×18 RGBA مرمّز PNG عبر sharp (الترميز الحي — مرآة العائلة) ──
const PW = 24;
const PH = 18;

async function encodePng(rgba: Uint8Array, w: number, h: number): Promise<Uint8Array> {
  return new Uint8Array(await sharp(Buffer.from(rgba), { raw: { width: w, height: h, channels: 4 } }).png().toBuffer());
}

/** أصل حتمي: شطرنج بلونين داخل/خارج نطاق مستقبلي [4,10)×[3,9). */
function originalRgba(): Uint8Array {
  const d = new Uint8Array(PW * PH * 4);
  for (let i = 0; i < PW * PH; i++) {
    const x = i % PW;
    const y = Math.floor(i / PW);
    const inZone = x >= 4 && x < 10 && y >= 3 && y < 9;
    const v = inZone ? [200, 30, 30, 255] : [240, 240, 240, 255];
    d[i * 4] = v[0]!; d[i * 4 + 1] = v[1]!; d[i * 4 + 2] = v[2]!; d[i * 4 + 3] = v[3]!;
  }
  return d;
}

/** مرشح: الأصل لكن نطاق [4,10)×[3,9) صار أزرق — تغيير داخل النطاق حصراً. */
function candidateRgba(): Uint8Array {
  const d = originalRgba();
  for (let y = 3; y < 9; y++) {
    for (let x = 4; x < 10; x++) {
      const i = y * PW + x;
      d[i * 4] = 30; d[i * 4 + 1] = 60; d[i * 4 + 2] = 220; d[i * 4 + 3] = 255;
    }
  }
  return d;
}

/** مرشح ثانٍ (للإزاحة): النطاق صار أخضر — يختلف حتماً عن الأزرق. */
function candidate2Rgba(): Uint8Array {
  const d = originalRgba();
  for (let y = 3; y < 9; y++) {
    for (let x = 4; x < 10; x++) {
      const i = y * PW + x;
      d[i * 4] = 30; d[i * 4 + 1] = 200; d[i * 4 + 2] = 60; d[i * 4 + 3] = 255;
    }
  }
  return d;
}

interface Fixture {
  db: Database.Database;
  projDir: string;
  pageId: string;
  pageHash: string;
  cleanup: () => void;
}

/** تأسيس مشروع حي: فصل + صفحة (hash = بصمة الملف) — مرآة المولّد. */
async function makeFixture(): Promise<Fixture> {
  const projDir = mkdtempSync(join(tmpdir(), 'wi-store-'));
  mkdirSync(join(projDir, 'pages'), { recursive: true });
  const pageRel = 'pages/wi-page.png';
  const png = await encodePng(originalRgba(), PW, PH);
  writeFileSync(join(projDir, pageRel), png);
  const pageHash = sha256File(join(projDir, pageRel));
  const db = new Database(join(projDir, 'project.db'));
  db.exec(SCHEMA_SQL);
  db.prepare(`INSERT INTO chapters (id, title, sort_order, mode) VALUES ('ch-wi', 'فصل صورة العمل', 0, NULL)`).run();
  const pageId = 'pg-wi-01';
  db.prepare(
    `INSERT INTO pages (id, chapter_id, sort_order, file_name, original_path, width, height, hash, mode, status) ` +
    `VALUES (?, 'ch-wi', 0, 'wi-page.png', ?, ?, ?, ?, NULL, 'imported')`,
  ).run(pageId, pageRel, PW, PH, pageHash);
  return {
    db, projDir, pageId, pageHash,
    cleanup: () => { db.close(); rmSync(projDir, { recursive: true, force: true }); },
  };
}

/** دورة القبول الكاملة عبر الباب الأمامي: مهمة → مرشح → ACCEPTED حي. */
async function acceptCandidate(
  fx: Fixture,
  jobId: string,
  rgba: Uint8Array,
  bbox: { x: number; y: number; w: number; h: number },
): Promise<string> {
  insertCleanupJob(fx.db, {
    id: jobId, projectId: 'prj-wi', pageId: fx.pageId, scope: 'region', regionIds: ['r-wi'],
    intent: 'background-restoration', method: 'traditional', imageHash: fx.pageHash,
    request: { zone: 'region', regionId: 'r-wi', regionType: 'dialogue', bbox, polygon: null, locked: false },
  });
  setCleanupJobStatus(fx.db, jobId, 'READY');
  setCleanupJobStatus(fx.db, jobId, 'RUNNING');
  const png = await encodePng(rgba, PW, PH);
  const art = storeCleanupArtifact(fx.db, fx.projDir, {
    jobId, pageId: fx.pageId, regionId: 'r-wi', role: 'clean',
    png, width: PW, height: PH, inputHash: fx.pageHash, maskVersionId: null, providerId: null,
  });
  setCleanupJobStatus(fx.db, jobId, 'CANDIDATE');
  setCleanupJobStatus(fx.db, jobId, 'REVIEW_REQUIRED');
  recordCleanupReview(fx.db, fx.projDir, art.id, { decision: 'ACCEPTED', reviewer: 'user', reason: 'wi-store-path' });
  return art.id;
}

const ZONE = { x: 4, y: 3, w: 6, h: 6 }; // 36 بكسل

describe('working-image store-path · FR-T5-005 (Phase 14 · session 2)', () => {
  it('بلا مقبولات حيّة ⇒ ok مع merged=0 وبلا ملف وبلا صف (د2)', async () => {
    const fx = await makeFixture();
    try {
      const treeBefore = treeFingerprint(fx.projDir);
      const out = buildWorkingImage(fx.db, fx.projDir, fx.pageId);
      expect(out.ok).toBe(true);
      if (out.ok) {
        expect(out.result.mergedArtifacts).toBe(0);
        expect(out.result.data.length).toBe(0); // لا بايتات — المنادى يقرأ الأصل
      }
      // صفر كتابة: الشجرة لم تتغير (لا ملف، لا صف)
      expect(treeFingerprint(fx.projDir)).toBe(treeBefore);
      expect(getWorkingImage(fx.db, fx.pageId)).toBeNull();
    } finally {
      fx.cleanup();
    }
  });

  it('الصفحة المفقودة ⇒ PAGE_NOT_FOUND', async () => {
    const fx = await makeFixture();
    try {
      const out = buildWorkingImage(fx.db, fx.projDir, 'pg-nope');
      expect(out).toEqual({ ok: false, refusal: { code: 'PAGE_NOT_FOUND', detail: 'pg-nope' } });
    } finally {
      fx.cleanup();
    }
  });

  it('قبول حي واحد ⇒ مزج بتّي: داخل النطاق مرشح، خارجه أصل، وصف working_images مخوم', async () => {
    const fx = await makeFixture();
    try {
      await acceptCandidate(fx, 'cj-wi-1', candidateRgba(), ZONE);
      const live = getLiveAcceptedArtifacts(fx.db, fx.pageId);
      expect(live.length).toBe(1);
      const originalSha = sha256File(join(fx.projDir, 'pages/wi-page.png'));
      const out = buildWorkingImage(fx.db, fx.projDir, fx.pageId);
      expect(out.ok).toBe(true);
      if (!out.ok) throw new Error(out.refusal.code);
      expect(out.result.mergedArtifacts).toBe(1);
      // الملف مخوم: بصمة القرص = بصمة الصف، والترميز قابل للفك (شامل alpha)
      const row = getWorkingImage(fx.db, fx.pageId);
      expect(row).not.toBeNull();
      expect(row!.liveArtifactIds).toEqual([live[0]!.id]);
      // الطور 18 (تحكيم 18-3): إصدار المحرك 2 — بُعد ترتيب الأدوار في قانون
      // المزج؛ على مدخلات clean-only البايتات مطابقة لv1 (الهوية الرجعية
      // مثبتة في الذهب — backwardIdentity)
      expect(row!.engineVersion).toBe(2);
      const diskSha = sha256File(join(fx.projDir, row!.filePath));
      expect(diskSha).toBe(row!.sha256);
      // فك الملف المكتوب والتحقق من المزج البتّي عبر sharp (فك مستقل)
      const { data } = await sharp(join(fx.projDir, row!.filePath)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const orig = originalRgba();
      const cand = candidateRgba();
      let inside = 0;
      let outside = 0;
      for (let i = 0; i < PW * PH; i++) {
        const x = i % PW;
        const y = Math.floor(i / PW);
        const inZone = x >= ZONE.x && x < ZONE.x + ZONE.w && y >= ZONE.y && y < ZONE.y + ZONE.h;
        const expectCand = inZone; // bbox اللقطة يطابق النطاق
        for (let c = 0; c < 4; c++) {
          const got = data[i * 4 + c]!;
          const want = expectCand ? cand[i * 4 + c]! : orig[i * 4 + c]!;
          if (got !== want) throw new Error(`px ${i} ch ${c}: ${got} ≠ ${want}`);
        }
        if (inZone) inside++; else outside++;
      }
      expect(inside).toBe(36);
      expect(outside).toBe(PW * PH - 36);
      // الأصل لم يُمس
      expect(sha256File(join(fx.projDir, 'pages/wi-page.png'))).toBe(originalSha);
    } finally {
      fx.cleanup();
    }
  });

  it('الإزاحة عند (page,role): زوج WI-06 — الاستبدال المشروع بعد التحكيم 14-16', async () => {
    const fx = await makeFixture();
    try {
      const art1 = await acceptCandidate(fx, 'cj-wi-a', candidateRgba(), ZONE);
      const first = buildWorkingImage(fx.db, fx.projDir, fx.pageId);
      expect(first.ok).toBe(true);
      const row1 = getWorkingImage(fx.db, fx.pageId)!;
      // مقبول ثانٍ يزيح الأول (recordCleanupReview ينفّذ الإزاحة)
      const art2 = await acceptCandidate(fx, 'cj-wi-b', candidate2Rgba(), ZONE);
      const live = getLiveAcceptedArtifacts(fx.db, fx.pageId);
      expect(live.length).toBe(1); // الحي الواحد بنيوياً
      expect(live[0]!.id).toBe(art2);
      const firstRow = fx.db.prepare(`SELECT superseded_by FROM cleanup_artifacts WHERE id = ?`).get(art1) as { superseded_by: string };
      expect(firstRow.superseded_by).toBe(art2);
      // إعادة البناء: دهس الملف القائم ببصمة مختلفة مشروع الآن (لا stale-ghost)
      const second = buildWorkingImage(fx.db, fx.projDir, fx.pageId);
      expect(second.ok).toBe(true);
      const row2 = getWorkingImage(fx.db, fx.pageId)!;
      expect(row2.liveArtifactIds).toEqual([art2]);
      expect(row2.sha256).not.toBe(row1.sha256); // الأخضر يغلب الأزرق
      // والنتيجة فعلًا خضراء داخل النطاق
      const { data } = await sharp(join(fx.projDir, row2.filePath)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const i = (3 * PW + 4) * 4; // بكسل داخل النطاق
      expect(data[i]).toBe(30); expect(data[i + 1]).toBe(200); expect(data[i + 2]).toBe(60);
    } finally {
      fx.cleanup();
    }
  });

  it('فخ الأشباح: بايتات دخيلة على مسار صورة العمل ⇒ WORKING_SHA_MISMATCH صاخبة', async () => {
    const fx = await makeFixture();
    try {
      await acceptCandidate(fx, 'cj-wi-g', candidateRgba(), ZONE);
      const out = buildWorkingImage(fx.db, fx.projDir, fx.pageId);
      expect(out.ok).toBe(true);
      const row = getWorkingImage(fx.db, fx.pageId)!;
      // تسميم القرص ببايتات دخيلة (لا صف المسجل ولا بصمة الوافد)
      writeFileSync(join(fx.projDir, row.filePath), new Uint8Array([1, 2, 3]));
      // الفخ في upsert يرمي (ليس refuse) — تثبيت حرفي للرمي المصنّف
      let msg = '';
      try { buildWorkingImage(fx.db, fx.projDir, fx.pageId); } catch (e) { msg = e instanceof Error ? e.message : ''; }
      expect(msg).toContain('WORKING_SHA_MISMATCH');
      expect(msg).toContain('stale-ghost');
    } finally {
      fx.cleanup();
    }
  });

  it('إعادة البناء الحتمي: نفس المدخلات ⇒ نفس البايتات حرفياً (مرتين متتاليتين)', async () => {
    const fx = await makeFixture();
    try {
      await acceptCandidate(fx, 'cj-wi-d', candidateRgba(), ZONE);
      const a = buildWorkingImage(fx.db, fx.projDir, fx.pageId);
      const rowA = getWorkingImage(fx.db, fx.pageId)!;
      const bytesA = sha256File(join(fx.projDir, rowA.filePath));
      const b = buildWorkingImage(fx.db, fx.projDir, fx.pageId);
      const rowB = getWorkingImage(fx.db, fx.pageId)!;
      const bytesB = sha256File(join(fx.projDir, rowB.filePath));
      expect(a.ok && b.ok).toBe(true);
      expect(bytesA).toBe(bytesB); // إعادة البناء فوق نفس المسار = دهس حتمي متطابق
      expect(rowA.sha256).toBe(rowB.sha256);
    } finally {
      fx.cleanup();
    }
  });

  it('بوابة بصمة الأصل (تحكيم 14-15): الأصل المزوَّر على القرص ⇒ WORKING_SHA_MISMATCH', async () => {
    const fx = await makeFixture();
    try {
      await acceptCandidate(fx, 'cj-wi-t', candidateRgba(), ZONE);
      // تزوير الأصل على القرص: بايتات ≠ pages.hash (بعد بناء ناجح أول)
      buildWorkingImage(fx.db, fx.projDir, fx.pageId); // ختم أول سليم
      const forged = await encodePng(candidate2Rgba(), PW, PH);
      writeFileSync(join(fx.projDir, 'pages/wi-page.png'), forged);
      const out = buildWorkingImage(fx.db, fx.projDir, fx.pageId);
      expect(out.ok).toBe(false);
      if (!out.ok) {
        expect(out.refusal.code).toBe('WORKING_SHA_MISMATCH');
        expect(out.refusal.detail).toContain('original-anchor');
      }
    } finally {
      fx.cleanup();
    }
  });

  it('الرفض ثنائي الاتجاه: تسميم المصنوع المقبول ⇒ صفر كتابة (قاعدة+شجرة)', async () => {
    const fx = await makeFixture();
    try {
      await acceptCandidate(fx, 'cj-wi-r', candidateRgba(), ZONE);
      buildWorkingImage(fx.db, fx.projDir, fx.pageId); // بناء سليم أولاً (ملف+صف)
      // تسميم بايتات المصنوع المقبول على القرص (تدويس): بصمة ≠ المسجلة
      const live = getLiveAcceptedArtifacts(fx.db, fx.pageId);
      writeFileSync(join(fx.projDir, live[0]!.filePath), new Uint8Array([9, 9, 9]));
      const dbPath = join(fx.projDir, 'project.db');
      const dbBefore = sha256File(dbPath);
      const treeBefore = treeFingerprint(fx.projDir);
      const out = buildWorkingImage(fx.db, fx.projDir, fx.pageId);
      expect(out.ok).toBe(false);
      if (!out.ok) expect(out.refusal.code).toBe('WORKING_SHA_MISMATCH');
      // صفر كتابة: القاعدة والشجرة لم تتغيرا (رفض قبل أي ختم)
      expect(sha256File(dbPath)).toBe(dbBefore);
      expect(treeFingerprint(fx.projDir)).toBe(treeBefore);
    } finally {
      fx.cleanup();
    }
  });
});
