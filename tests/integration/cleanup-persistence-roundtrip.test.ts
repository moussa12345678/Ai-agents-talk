// دورة استمرارية التنظيف الكاملة — دليل قبول المصفوفة (الصف 4)
// STAGE 05 · PHASE 05 (FR-T5-005/006) — خدمات حقيقية على مشروع فعلي في tmp: مهمة →
// قناع حقيقي (maskOps) → مرشّح → مراجعة قبول → إغلاق/حفظ/إعادة فتح: كل شيء باقٍ
// بالبايت. الأصول الأصلية لا تُمسّ (NFR-T5-001)، ولا base64 في أي عمود نصي
// (FR-T5-005)، والانتقال غير القانوني والتصادم يُرفضان بصوت عالٍ، والإزاحة
// (supersede) تحرس «مقبول حيّ واحد لكل (صفحة، دور)».
import { describe, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeContext, makeProjectWithPages } from '../helpers/context';
import { createMask, stampRect, maskToPng } from '@main/services/editor/maskOps';
import {
  getCleanupJob,
  insertCleanupJob,
  insertMaskDocument,
  insertMaskVersion,
  listCleanupArtifacts,
  readCleanupState,
  recordCleanupReview,
  setCleanupJobStatus,
  storeCleanupArtifact,
} from '@main/services/cleaning/cleanupStore';
import type { BBox } from '@shared/domain/types';

const SIX_TABLES = [
  'mask_documents',
  'mask_assets',
  'mask_versions',
  'cleanup_jobs',
  'cleanup_artifacts',
  'cleanup_reviews',
] as const;

function sha256File(abs: string): string {
  return createHash('sha256').update(readFileSync(abs)).digest('hex');
}

function sha256Bytes(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/** PNG قناع حقيقي بأبعاد الصفحة — مستطيل واحد مثبت */
async function maskPngWithRect(w: number, h: number, rect: BBox): Promise<Uint8Array> {
  const m = createMask(w, h);
  stampRect(m, rect, true);
  return maskToPng(m);
}

describe('التنظيف: دورة الاستمرارية الكاملة (صف قبول المصفوفة #4)', () => {
  it('cleanup-persistence-roundtrip: مهمة → قناع → مرشّح → قبول → إغلاق/حفظ/فتح: الحالة بالبايت والملفات كالأصل والرفض بصوت عالٍ', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1 });
    const projDir = meta.dirPath;
    // معرفات تُلتقط عبر حدود الإغلاق/الفتح
    const ids = { page: '', job: '', doc: '', artifact: '' };
    let snapshotJson = '';
    let originalShaAtStart = '';

    // ---- المرحلة الأولى: بناء حالة التنظيف كاملة على اتصال الخدمة ----
    const opened = ctx.projects.openProject(meta.id);
    try {
      const page = ctx.projects.listPages(opened.db, chapterId)[0]!;
      ids.page = page.id;
      // بصمة الأصل قبل أي كتابة تنظيفية (NFR-T5-001 — المرجع الأدق)
      originalShaAtStart = sha256File(page.originalPath);
      expect(originalShaAtStart).toMatch(/^[0-9a-f]{64}$/);

      // (1) المهمة: إدراج بسلسلة الحالات الكاملة حتى المراجعة
      const job = insertCleanupJob(opened.db, {
        projectId: meta.id,
        pageId: page.id,
        scope: 'region',
        regionIds: [`${page.id}:r1`],
        intent: 'text-removal',
        method: 'cloud-inpainting',
        imageHash: page.hash,
      });
      ids.job = job.id;
      expect(job.status).toBe('PENDING');
      for (const s of ['READY', 'RUNNING', 'CANDIDATE', 'REVIEW_REQUIRED'] as const) {
        setCleanupJobStatus(opened.db, job.id, s);
        expect(getCleanupJob(opened.db, job.id, meta.id)?.status).toBe(s);
      }
      expect(getCleanupJob(opened.db, job.id, meta.id)?.startedAt).not.toBeNull(); // RUNNING ختم البدء

      // (2) مستند قناع + نسخة قناع بنقطية قناع حقيقية بأبعاد الصفحة
      const maskPng = await maskPngWithRect(page.width, page.height, { x: 20, y: 30, w: 200, h: 150 });
      const doc = insertMaskDocument(opened.db, {
        pageId: page.id,
        regionId: null,
        kind: 'clean',
        imageHash: page.hash,
        width: page.width,
        height: page.height,
      });
      ids.doc = doc.id;
      const ver = insertMaskVersion(opened.db, projDir, {
        documentId: doc.id,
        version: 1,
        png: maskPng,
        width: page.width,
        height: page.height,
        sourceImageHash: page.hash,
        sourceWidth: page.width,
        sourceHeight: page.height,
        strokes: [{ tool: 'rect', box: { x: 20, y: 30, w: 200, h: 150 } }],
        paintedPx: 200 * 150,
        author: 'user',
      });
      expect(ver.assetId).not.toBeNull();
      const maskFile = join(projDir, 'assets', 'masks', doc.id, 'v1.png');
      expect(existsSync(maskFile)).toBe(true); // نقطية القناع على القرص
      expect(existsSync(`${maskFile}.tmp`)).toBe(false); // الكتابة الواحدة أزالت المؤقت

      // (3) المرشّح: بايتات مستقلة عن القناع — مسار POSIX نسبي تحت المشروع
      const artifactPng = await maskPngWithRect(page.width, page.height, { x: 40, y: 60, w: 300, h: 220 });
      const art = storeCleanupArtifact(opened.db, projDir, {
        jobId: job.id,
        pageId: page.id,
        role: 'clean',
        png: artifactPng,
        width: page.width,
        height: page.height,
        inputHash: page.hash,
        maskVersionId: ver.id,
      });
      ids.artifact = art.id;
      expect(art.filePath).toBe(`assets/cleanup/candidates/${job.id}/${page.id}.png`);
      expect(art.status).toBe('CANDIDATE');
      expect(art.sha256).toBe(sha256Bytes(artifactPng));
      expect(existsSync(join(projDir, art.filePath))).toBe(true);

      // (4) المراجعة: قبول بشري → المهمة مقبولة + نسخة قرص مستقلة تحت accepted/
      const review = recordCleanupReview(opened.db, projDir, art.id, {
        decision: 'ACCEPTED',
        reviewer: 'user',
        reason: 'نظيف',
        issues: [],
      });
      expect(review.decision).toBe('ACCEPTED');
      expect(getCleanupJob(opened.db, job.id, meta.id)?.status).toBe('ACCEPTED');
      expect(getCleanupJob(opened.db, job.id, meta.id)?.endedAt).not.toBeNull();
      const acceptedFile = join(projDir, 'assets', 'cleanup', 'accepted', page.id, `${art.id}.png`);
      expect(existsSync(acceptedFile)).toBe(true);
      expect(readFileSync(acceptedFile).equals(readFileSync(join(projDir, art.filePath)))).toBe(true);
      const artRow = listCleanupArtifacts(opened.db, page.id, meta.id).find((a) => a.id === art.id);
      expect(artRow?.status).toBe('ACCEPTED');
      expect(artRow?.acceptedAt).not.toBeNull();

      // (5) لقطة الحالة + بصمة الأصل قبل الإغلاق (المقارنة المرجعية)
      const snapshot = readCleanupState(opened.db, page.id, meta.id);
      expect(snapshot.jobs).toHaveLength(1);
      expect(snapshot.maskDocuments).toHaveLength(1);
      expect(snapshot.maskAssets).toHaveLength(1);
      expect(snapshot.maskVersions).toHaveLength(1);
      expect(snapshot.artifacts).toHaveLength(1);
      expect(snapshot.reviews).toHaveLength(1);
      snapshotJson = JSON.stringify(snapshot);
      // الأصل لم يُمسّ خلال مرحلة البناء كلها
      expect(sha256File(page.originalPath)).toBe(originalShaAtStart);
    } finally {
      opened.db.close();
    }

    // ---- الإغلاق ثم الحفظ ثم إعادة الفتح (عملية جديدة فعلياً) ----
    ctx.projects.saveProject(meta.id);
    const reopened = ctx.projects.openProject(meta.id);
    try {
      const page = ctx.projects.listPages(reopened.db, chapterId)[0]!;
      expect(page.id).toBe(ids.page);

      // الحالة كاملة بالبايت — JSON متطابق حرفياً قبل/بعد
      const stateAfter = readCleanupState(reopened.db, ids.page, meta.id);
      expect(JSON.stringify(stateAfter)).toBe(snapshotJson);

      // الملفات كلها باقية على القرص
      expect(existsSync(join(projDir, 'assets', 'masks', ids.doc, 'v1.png'))).toBe(true);
      const candidateFile = join(projDir, 'assets', 'cleanup', 'candidates', ids.job, `${ids.page}.png`);
      expect(existsSync(candidateFile)).toBe(true);
      const acceptedFile = join(projDir, 'assets', 'cleanup', 'accepted', ids.page, `${ids.artifact}.png`);
      expect(existsSync(acceptedFile)).toBe(true);

      // بايتات المقبول مطابقة لبصمة الصف المخزنة
      const artRow = stateAfter.artifacts.find((a) => a.id === ids.artifact);
      expect(artRow).toBeDefined();
      expect(sha256File(acceptedFile)).toBe(artRow!.sha256);

      // NFR-T5-001: الأصل لم يُمسّ عبر الدورة كلها
      expect(sha256File(page.originalPath)).toBe(originalShaAtStart);

      // ---- السالب 1: انتقال غير قانوني على مهمة قبلت (محطة نهائية) ----
      expect(() => setCleanupJobStatus(reopened.db, ids.job, 'RUNNING')).toThrow(/ILLEGAL_TRANSITION/);

      // ---- السالب 2: مرشّح ثانٍ لنفس (المهمة، الصفحة) يُرفض والبايتات لم تُمسّ ----
      const candidateBytesBefore = readFileSync(candidateFile);
      const rivalPng = await maskPngWithRect(page.width, page.height, { x: 5, y: 5, w: 50, h: 40 });
      expect(() =>
        storeCleanupArtifact(reopened.db, projDir, {
          jobId: ids.job,
          pageId: ids.page,
          role: 'clean',
          png: rivalPng,
          width: page.width,
          height: page.height,
          inputHash: page.hash,
        }),
      ).toThrow(/CANDIDATE_EXISTS/);
      expect(readFileSync(candidateFile).equals(candidateBytesBefore)).toBe(true);

      // ---- الإزاحة: مهمة ومرشّح ثانٍ يُقبلان ⇒ الأول يشير إلى الوافد الجديد ----
      const job2 = insertCleanupJob(reopened.db, {
        projectId: meta.id,
        pageId: ids.page,
        scope: 'page',
        regionIds: [],
        intent: 'bubble-cleanup',
        method: 'traditional',
        imageHash: page.hash,
      });
      for (const s of ['READY', 'RUNNING', 'CANDIDATE', 'REVIEW_REQUIRED'] as const) {
        setCleanupJobStatus(reopened.db, job2.id, s);
      }
      const art2 = storeCleanupArtifact(reopened.db, projDir, {
        jobId: job2.id,
        pageId: ids.page,
        role: 'clean',
        png: rivalPng,
        width: page.width,
        height: page.height,
        inputHash: page.hash,
      });
      recordCleanupReview(reopened.db, projDir, art2.id, { decision: 'ACCEPTED', reviewer: 'user' });
      const arts = listCleanupArtifacts(reopened.db, ids.page, meta.id);
      expect(arts.find((a) => a.id === ids.artifact)?.supersededBy).toBe(art2.id); // الأول مُزاح
      expect(arts.find((a) => a.id === art2.id)?.supersededBy).toBeNull(); // الثاني هو الحيّ
      expect(existsSync(join(projDir, 'assets', 'cleanup', 'accepted', ids.page, `${art2.id}.png`))).toBe(true);
    } finally {
      reopened.db.close();
    }

    // ---- ثابت عدم-base64: اتصال خام على zenith.db — لا عمود نصي يحمل بيانات ضخمة ----
    const BASE64_RUN = /[A-Za-z0-9+/]{512,}={0,2}/;
    const DATA_URI = /data:image\//i;
    // الضابط الموجب: الأنماط تعمل فعلاً (وإلا فالفحص أعلاه فارغ بلا معنى)
    expect(BASE64_RUN.test('A'.repeat(600))).toBe(true);
    expect(BASE64_RUN.test('A'.repeat(511))).toBe(false);
    expect(DATA_URI.test('data:image/png;base64,iVBORw0KGgo')).toBe(true);

    const raw = new Database(join(projDir, 'zenith.db'));
    try {
      const violations: string[] = [];
      for (const table of SIX_TABLES) {
        const rows = raw.prepare(`SELECT * FROM ${table}`).all() as Array<Record<string, unknown>>;
        expect(rows.length, table).toBeGreaterThan(0); // الفحص على صفوف فعلية لا على فراغ
        for (const row of rows) {
          for (const [column, value] of Object.entries(row)) {
            if (typeof value !== 'string') continue;
            if (BASE64_RUN.test(value)) violations.push(`${table}.${column} يحمل شريط base64 طويلاً`);
            if (DATA_URI.test(value)) violations.push(`${table}.${column} يحمل data: URI`);
          }
        }
      }
      expect(violations).toEqual([]);
    } finally {
      raw.close();
    }
  });
});
