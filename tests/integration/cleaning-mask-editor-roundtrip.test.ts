// محرر الأقنعة الإصداريّ — دورة تكامل كاملة على المحرك والمخزن الحقيقيين
// STAGE 05 · PHASE 07 (FR-T5-007) — عشرون اختباراً كثيفاً على maskEditor الحقيقي فوق
// cleanupStore/maskOps داخل مشروع فعلي في tmp: إنشاء مستند → ضربات/انعكاس/تمدد/تقلص/
// تنعيم/محو/دمج/استعادة → حفظ/إغلاق/إعادة فتح. الانضباط المقيس: الإصدارات write-once
// بسلسلة أبوهم متصلة، بصمة كل أصل على القرص = عمود mask_assets.sha256 حرفياً، الأصل
// لا يُمسّ أبداً (NFR-T5-001)، لا base64 في أي عمود نصي (نمط P05 الخام)، الرفض بصوت
// عالٍ بأكواد مصنَّفة دون كتابة، والخطّ النقطي حتميّ بالبايت لنفس جلسة العمليات.
import { describe, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join, relative } from 'node:path';
import { makeContext, makeProjectWithPages } from '../helpers/context';
import {
  applyMaskEdit,
  createMaskDocument,
  getMaskDocumentState,
  getMaskPreview,
  listMaskVersions,
} from '@main/services/cleaning/maskEditor';
import { insertMaskVersion } from '@main/services/cleaning/cleanupStore';
import { createMask, maskToPng, pngToRgba } from '@main/services/editor/maskOps';
import type { MaskStroke } from '@shared/editor/ballon';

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

/** ملف أصل الإصدار على القرص — مرآة maskAssetPath في المخزن */
function maskFile(projDir: string, documentId: string, version: number): string {
  return join(projDir, 'assets', 'masks', documentId, `v${version}.png`);
}

/** ضربة مستطيل مثبتة (radius حقل إلزامي في العقد ولا تستهلكه rect) */
function rectStroke(x: number, y: number, w: number, h: number): MaskStroke {
  return { tool: 'rect', points: [], radius: 1, box: { x, y, w, h } };
}

/** فكّ قناة ألفا من PNG مخزّن — قراءة من القرص حصراً (نفس عتبة المحرك ≥128 عند الحاجة) */
async function decodeAlpha(absPath: string): Promise<Uint8Array> {
  const { rgba } = await pngToRgba(new Uint8Array(readFileSync(absPath)));
  const alpha = new Uint8Array(rgba.length / 4);
  for (let i = 0; i < alpha.length; i++) alpha[i] = rgba[i * 4 + 3]!;
  return alpha;
}

function countAtLeast(alpha: Uint8Array, threshold: number): number {
  let n = 0;
  for (let i = 0; i < alpha.length; i++) if (alpha[i]! >= threshold) n++;
  return n;
}

/** صف منطقة خام (نمط p23-pipeline-regressions) — locked يحرّس مصفوفة رفض القفل */
function insertRegion(db: Database.Database, id: string, pageId: string, locked: 0 | 1): void {
  db.prepare(
    `INSERT INTO regions (id, page_id, type, bbox, polygon, direction, script, orientation, language, bubble_id, confidence, locked, edit_status, proc_status)
     VALUES (?, ?, 'dialogue', ?, NULL, 'rtl', 'arabic', 'horizontal', 'ar', NULL, 0.9, ?, 'new', 'pending')`,
  ).run(id, pageId, JSON.stringify({ x: 0, y: 0, w: 8, h: 8 }), locked);
}

describe('التنظيف: محرر الأقنعة الإصداريّ على المحرك والمخزن الحقيقيين (FR-T5-007)', () => {
  it('mask-editor-full-session-roundtrip: جلسة تسع عمليات ثم حفظ/إغلاق/فتح — الأصول ببصماتها والسلسلة متصلة والمعاينة بالبايت والأصل لم يُمسّ', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1 });
    const projDir = meta.dirPath;
    const ids = { doc: '', second: '', page: '' };
    let originalSha = '';
    const opened = ctx.projects.openProject(meta.id);
    try {
      const page = ctx.projects.listPages(opened.db, chapterId)[0]!;
      ids.page = page.id;
      // (1) بصمة الأصل قبل أي كتابة (NFR-T5-001 — المرجع الأدق)
      originalSha = sha256File(page.originalPath);
      expect(originalSha).toMatch(/^[0-9a-f]{64}$/);

      // (2) مستند 8×8 kind=inpaint ببصمة الصفحة الحقيقية → v1 (create فارغة)
      const created = await createMaskDocument(opened.db, projDir, {
        pageId: page.id, regionId: null, kind: 'inpaint', imageHash: page.hash,
        width: 8, height: 8, actor: 'user',
      });
      ids.doc = created.document.id;
      expect(created.version.version).toBe(1);
      expect(created.version.paintedPx).toBe(0);
      expect(created.document.currentVersionId).toBe(created.version.id);

      // (3) الجلسة: ضربة → انعكاس → تمدد(1) → تقلص(1) → تنعيم(2) → محو → دمج → استعادة(2)
      await applyMaskEdit(opened.db, projDir, ids.doc, { change: 'stroke', params: { strokes: [rectStroke(1, 1, 4, 4)], combine: 'merge' } }, { actor: 'user' }); // v2: 16px
      await applyMaskEdit(opened.db, projDir, ids.doc, { change: 'invert', params: {} }, { actor: 'user' }); // v3: 48px
      await applyMaskEdit(opened.db, projDir, ids.doc, { change: 'expand', params: { radius: 1 } }, { actor: 'user' }); // v4: 60px
      await applyMaskEdit(opened.db, projDir, ids.doc, { change: 'shrink', params: { radius: 1 } }, { actor: 'user' }); // v5: 48px
      await applyMaskEdit(opened.db, projDir, ids.doc, { change: 'feather', params: { radius: 2 } }, { actor: 'user' }); // v6: 48px بعرض α≥128
      await applyMaskEdit(opened.db, projDir, ids.doc, { change: 'erase', params: { strokes: [rectStroke(5, 5, 2, 2)] } }, { actor: 'user' }); // v7: 44px
      // مستند ثانٍ بنفس الصفحة/المرساة + ضربة داخل الثقب الحالي ⇒ الدمج يضيف 4px فعلاً
      const second = await createMaskDocument(opened.db, projDir, {
        pageId: page.id, regionId: null, kind: 'inpaint', imageHash: page.hash,
        width: 8, height: 8, actor: 'user',
      });
      ids.second = second.document.id;
      await applyMaskEdit(opened.db, projDir, ids.second, { change: 'stroke', params: { strokes: [rectStroke(1, 1, 2, 2)], combine: 'merge' } }, { actor: 'agent' }); // v2 للمصدر: 4px
      await applyMaskEdit(opened.db, projDir, ids.doc, { change: 'merge', params: { sourceDocumentId: ids.second } }, { actor: 'user' }); // v8: 48px
      const restored = await applyMaskEdit(opened.db, projDir, ids.doc, { change: 'restore', params: { restoreFrom: 2 } }, { actor: 'user' }); // v9: تفرّع بايتي عن v2

      // (4) ثوابت ما قبل الإغلاق: تسلسل paintedPx صحيحاً حرفياً + أبو restore = النسخة النشطة قبله
      const before = listMaskVersions(opened.db, ids.doc);
      expect(before.map((v) => v.paintedPx)).toEqual([0, 16, 48, 60, 48, 48, 44, 48, 16]);
      expect(restored.paintedPx).toBe(16);
      expect(restored.parentVersionId).toBe(before[7]!.id);
      // الأصل لم يُمسّ خلال بناء الجلسة كلها
      expect(sha256File(page.originalPath)).toBe(originalSha);
    } finally {
      opened.db.close();
    }

    // (5) الحفظ ثم إعادة الفتح فعلياً
    ctx.projects.saveProject(meta.id);
    const reopened = ctx.projects.openProject(meta.id);
    try {
      // (أ) كل ملف أصل إصدار موجود وبصمته = عمود mask_assets.sha256 (المستندان معاً = 11 إصداراً)
      for (const docId of [ids.doc, ids.second]) {
        const rows = reopened.db.prepare(
          `SELECT v.version AS version, a.file_path AS filePath, a.sha256 AS sha
           FROM mask_versions v JOIN mask_assets a ON a.id = v.asset_id
           WHERE v.document_id = ? ORDER BY v.version ASC`,
        ).all(docId) as Array<{ version: number; filePath: string; sha: string }>;
        expect(rows.length).toBeGreaterThan(0);
        for (const r of rows) {
          const abs = join(projDir, r.filePath);
          expect(existsSync(abs), `v${r.version}`).toBe(true);
          expect(existsSync(`${abs}.tmp`), `v${r.version} tmp`).toBe(false); // الكتابة الواحدة أزالت المؤقت
          expect(sha256File(abs)).toBe(r.sha);
        }
      }

      // (ب) السلسلة 1..9 متصاعدة متجاورة وأبو كل نسخة = الصف السابق (استعادة مشمولة)
      const chain = reopened.db.prepare(
        `SELECT id, version, parent_version_id AS parent FROM mask_versions
         WHERE document_id = ? ORDER BY version ASC`,
      ).all(ids.doc) as Array<{ id: string; version: number; parent: string | null }>;
      expect(chain.map((r) => r.version)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      expect(chain[0]!.parent).toBeNull();
      for (let i = 1; i < chain.length; i++) {
        expect(chain[i]!.parent).toBe(chain[i - 1]!.id); // restore.parent = v8 (النشطة قبل الاستعادة)
      }

      // (ج) رأس المستند يشير إلى نسخة الاستعادة والحالة صادقة
      const head = reopened.db
        .prepare(`SELECT current_version_id AS cur FROM mask_documents WHERE id = ?`)
        .get(ids.doc) as { cur: string };
      expect(head.cur).toBe(chain[8]!.id);
      const state = getMaskDocumentState(reopened.db, ids.doc);
      expect(state!.activeVersionId).toBe(chain[8]!.id);
      expect(state!.versionCount).toBe(9);

      // (د) listMaskVersions يفكّ التغييرات بصدق (create..restore) والبيانات باقية
      const list = listMaskVersions(reopened.db, ids.doc);
      expect(list.map((v) => v.change)).toEqual([
        'create', 'stroke', 'invert', 'expand', 'shrink', 'feather', 'erase', 'merge', 'restore',
      ]);
      expect(list.map((v) => v.paintedPx)).toEqual([0, 16, 48, 60, 48, 48, 44, 48, 16]);

      // (هـ) معاينة النسخة النشطة = بايتات ملفها بالبايت والبصمة مطابقة
      const preview = await getMaskPreview(reopened.db, projDir, ids.doc);
      expect(preview).not.toBeNull();
      const activeAbs = maskFile(projDir, ids.doc, 9);
      expect(Buffer.from(preview!.png).equals(readFileSync(activeAbs))).toBe(true);
      expect(preview!.contentHash).toBe(sha256File(activeAbs));
      expect(preview!.version).toBe(9);
      expect(preview!.width).toBe(8);
      expect(preview!.height).toBe(8);

      // (و) paintedPx للاستعادة = صف نسخة v2 نفسها (البيانات تتفرّع مع البايتات)
      expect(list[8]!.paintedPx).toBe(list[1]!.paintedPx);

      // (ز) NFR-T5-001: ملف الأصل لم يتغير عبر الإغلاق/الفتح
      const pageAfter = ctx.projects.listPages(reopened.db, chapterId)[0]!;
      expect(pageAfter.id).toBe(ids.page);
      expect(sha256File(pageAfter.originalPath)).toBe(originalSha);
    } finally {
      reopened.db.close();
    }

    // (ح) ثابت عدم-base64: اتصال خام على zenith.db — لا عمود نصي يحمل بيانات ضخمة (نمط P05)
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
        if (table.startsWith('mask_')) expect(rows.length, table).toBeGreaterThan(0); // الفحص على صفوف فعلية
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

  it('op-b-sees-op-a-pixels: ضربتان متتاليتان بمستطيلين منفصلين — v3 تحمل كليهما (خلل «قناع جديد لكل عملية» ميّت)', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1 });
    const projDir = meta.dirPath;
    const opened = ctx.projects.openProject(meta.id);
    try {
      const page = ctx.projects.listPages(opened.db, chapterId)[0]!;
      const doc = await createMaskDocument(opened.db, projDir, {
        pageId: page.id, regionId: null, kind: 'inpaint', imageHash: page.hash,
        width: 8, height: 8, actor: 'user',
      });
      // (1) ضربة A (3×3) ثم ضربة B (2×2) منفصلة عنها — كل واحدة عملية مستقلة
      await applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'stroke', params: { strokes: [rectStroke(1, 1, 3, 3)], combine: 'merge' } }, { actor: 'user' });
      const v3 = await applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'stroke', params: { strokes: [rectStroke(5, 5, 2, 2)], combine: 'merge' } }, { actor: 'user' });
      // (2) v3 تحمل المستطيلين معاً: 9+4=13 بكسلاً بالضبط
      expect(v3.version).toBe(3);
      expect(v3.paintedPx).toBe(13);
      // (3) فكّ الأصل المخزّن: بكسلات A وبكسلات B مرسومة معاً (لو بدأ المحرك من قناع فارغ لبقيت 4 فقط)
      const alpha = await decodeAlpha(maskFile(projDir, doc.document.id, 3));
      expect(alpha.length).toBe(64);
      for (const [x, y] of [[1, 1], [3, 3], [5, 5], [6, 6]] as const) {
        expect(alpha[y * 8 + x]!, `(${x},${y})`).toBe(255);
      }
      for (const [x, y] of [[0, 0], [4, 4], [7, 0]] as const) {
        expect(alpha[y * 8 + x]!, `(${x},${y})`).toBe(0);
      }
      expect(countAtLeast(alpha, 128)).toBe(13);
    } finally {
      opened.db.close();
    }
  });

  it('restore-byte-fork-old-immutable: الاستعادة تتفرّع بايتياً — أصل النسخة القديمة غير قابل للتغيير والجديدة نسخة بايتية مطابقة', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1 });
    const projDir = meta.dirPath;
    const opened = ctx.projects.openProject(meta.id);
    try {
      const page = ctx.projects.listPages(opened.db, chapterId)[0]!;
      const doc = await createMaskDocument(opened.db, projDir, {
        pageId: page.id, regionId: null, kind: 'inpaint', imageHash: page.hash,
        width: 8, height: 8, actor: 'user',
      });
      // (1) v2: مستطيل 3×3 (9px) ثم v3: مستطيل منفصل (13px إجمالاً)
      await applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'stroke', params: { strokes: [rectStroke(2, 2, 3, 3)], combine: 'merge' } }, { actor: 'user' });
      await applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'stroke', params: { strokes: [rectStroke(5, 5, 2, 2)], combine: 'merge' } }, { actor: 'user' });
      expect(listMaskVersions(opened.db, doc.document.id)).toHaveLength(3);
      // (2) لقطة بايتات أصل v2 قبل الاستعادة
      const v2Abs = maskFile(projDir, doc.document.id, 2);
      const v2BytesBefore = readFileSync(v2Abs);
      const v2ShaBefore = sha256File(v2Abs);
      // (3) استعادة(2): عدد الإصدارات +1 والبيانات من صف v2 كما هي
      const v4 = await applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'restore', params: { restoreFrom: 2 } }, { actor: 'user' });
      expect(v4.version).toBe(4);
      expect(v4.paintedPx).toBe(9);
      expect(listMaskVersions(opened.db, doc.document.id)).toHaveLength(4);
      // (4) القديمة غير قابلة للتغيير والجديدة نسخة بايتية مطابقة لها
      expect(sha256File(v2Abs)).toBe(v2ShaBefore);
      expect(readFileSync(maskFile(projDir, doc.document.id, 4)).equals(v2BytesBefore)).toBe(true);
    } finally {
      opened.db.close();
    }
  });

  it('protect-clip-zero-px-in-stored-asset: قناع الحماية يُطرح قبل التخزين — الأصل المخزّن صفر بكسل مرسوم في المنطقة المحمية', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1 });
    const projDir = meta.dirPath;
    const opened = ctx.projects.openProject(meta.id);
    try {
      const page = ctx.projects.listPages(opened.db, chapterId)[0]!;
      // (1) مستند حماية مرسوم بالكامل (64px) — kind=clean كي لا يستلزم بوابة المبرر (خاصة بـ protect)
      const protect = await createMaskDocument(opened.db, projDir, {
        pageId: page.id, regionId: null, kind: 'clean', imageHash: page.hash,
        width: 8, height: 8, actor: 'user',
      });
      const pv2 = await applyMaskEdit(opened.db, projDir, protect.document.id, { change: 'stroke', params: { strokes: [rectStroke(0, 0, 8, 8)], combine: 'merge' } }, { actor: 'user' });
      expect(pv2.paintedPx).toBe(64);
      // (2) مستند هدف: نفس المستطيل الكامل مع protectDocumentId
      const target = await createMaskDocument(opened.db, projDir, {
        pageId: page.id, regionId: null, kind: 'inpaint', imageHash: page.hash,
        width: 8, height: 8, actor: 'user',
      });
      const v2 = await applyMaskEdit(opened.db, projDir, target.document.id, { change: 'stroke', params: { strokes: [rectStroke(0, 0, 8, 8)], combine: 'merge' } }, { actor: 'user', protectDocumentId: protect.document.id });
      // (3) القصّ حدث قبل الكتابة: paintedPx=0 والأصل المخزّن بلا أي بكسل — حتى α>0 معدومة
      expect(v2.paintedPx).toBe(0);
      const alpha = await decodeAlpha(maskFile(projDir, target.document.id, 2));
      expect(countAtLeast(alpha, 128)).toBe(0);
      expect(countAtLeast(alpha, 1)).toBe(0);
    } finally {
      opened.db.close();
    }
  });

  it('locked-region-rejection-matrix: قفل المنطقة — الضربة تُرفض والتجاوز يمضي والانعكاس يُرفض حتى مع التجاوز والاستعادة تعمل والقفل مسجّل', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1 });
    const projDir = meta.dirPath;
    const opened = ctx.projects.openProject(meta.id);
    try {
      const page = ctx.projects.listPages(opened.db, chapterId)[0]!;
      // (1) منطقة مقفلة + مستند مرتبط بها
      insertRegion(opened.db, 'rgn-locked', page.id, 1);
      const doc = await createMaskDocument(opened.db, projDir, {
        pageId: page.id, regionId: 'rgn-locked', kind: 'inpaint', imageHash: page.hash,
        width: 8, height: 8, actor: 'user',
      });
      // (2) ضربة بلا تجاوز ⇒ رفض صريح ولا إصدار مكتوب
      await expect(
        applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'stroke', params: { strokes: [rectStroke(1, 1, 3, 3)], combine: 'merge' } }, { actor: 'user' }),
      ).rejects.toThrow(/MASK_REGION_LOCKED/);
      expect(listMaskVersions(opened.db, doc.document.id)).toHaveLength(1);
      // (3) تجاوز صريح ⇒ الضربة تمضي
      const v2 = await applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'stroke', params: { strokes: [rectStroke(1, 1, 3, 3)], combine: 'merge' } }, { actor: 'user', overrideLocked: true });
      expect(v2.version).toBe(2);
      expect(v2.paintedPx).toBe(9);
      // (4) الانعكاس يُرفض حتى مع التجاوز الصريح
      await expect(
        applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'invert', params: {} }, { actor: 'user', overrideLocked: true }),
      ).rejects.toThrow(/MASK_REGION_LOCKED/);
      // (5) الاستعادة تعمل والقفل قائم
      const v3 = await applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'restore', params: { restoreFrom: 1 } }, { actor: 'user' });
      expect(v3.version).toBe(3);
      expect(v3.paintedPx).toBe(0); // v1 فارغة
      // (6) الحالة تكشف القفل وتسلسل التغييرات صادق
      const state = getMaskDocumentState(opened.db, doc.document.id);
      expect(state!.regionLocked).toBe(true);
      expect(listMaskVersions(opened.db, doc.document.id).map((v) => v.change)).toEqual(['create', 'stroke', 'restore']);
    } finally {
      opened.db.close();
    }
  });

  it('merge-guards: دمج مصدر من صفحة أخرى/بأبعاد مرساة مختلفة/مفقود ⇒ أوجه رفض مصنّفة ولا كتابة على الهدف', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 2 });
    const projDir = meta.dirPath;
    const opened = ctx.projects.openProject(meta.id);
    try {
      const pages = ctx.projects.listPages(opened.db, chapterId);
      const p1 = pages[0]!;
      const p2 = pages[1]!;
      // (1) هدف على p1 + مصدر على p2 (نفس الأبعاد) ⇒ عدم تطابق الصفحة
      const target = await createMaskDocument(opened.db, projDir, {
        pageId: p1.id, regionId: null, kind: 'inpaint', imageHash: p1.hash,
        width: 8, height: 8, actor: 'user',
      });
      const srcPage = await createMaskDocument(opened.db, projDir, {
        pageId: p2.id, regionId: null, kind: 'inpaint', imageHash: p2.hash,
        width: 8, height: 8, actor: 'user',
      });
      await expect(
        applyMaskEdit(opened.db, projDir, target.document.id, { change: 'merge', params: { sourceDocumentId: srcPage.document.id } }, { actor: 'user' }),
      ).rejects.toThrow(/MASK_SOURCE_PAGE_MISMATCH/);
      // (2) مصدر على p1 نفسها بأبعاد مرساة 6×6 ⇒ أبعاد غير صالحة (القياس على مرساة الهدف)
      const srcDims = await createMaskDocument(opened.db, projDir, {
        pageId: p1.id, regionId: null, kind: 'inpaint', imageHash: p1.hash,
        width: 6, height: 6, actor: 'user',
      });
      await expect(
        applyMaskEdit(opened.db, projDir, target.document.id, { change: 'merge', params: { sourceDocumentId: srcDims.document.id } }, { actor: 'user' }),
      ).rejects.toThrow(/IMAGE_DIMS_INVALID/);
      // (3) مصدر مفقود ⇒ مستند غير موجود
      await expect(
        applyMaskEdit(opened.db, projDir, target.document.id, { change: 'merge', params: { sourceDocumentId: 'mdoc:nonexistent' } }, { actor: 'user' }),
      ).rejects.toThrow(/MASK_DOCUMENT_NOT_FOUND/);
      // (4) لا شيء كُتب على الهدف من أي رفض
      expect(listMaskVersions(opened.db, target.document.id)).toHaveLength(1);
      expect(getMaskDocumentState(opened.db, target.document.id)!.versionCount).toBe(1);
    } finally {
      opened.db.close();
    }
  });

  it('write-once-collision: إعادة إدراج خام لنفس رقم الإصدار بعد applyMaskEdit ⇒ تصادم write-once قبل لمس القرص', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1 });
    const projDir = meta.dirPath;
    const opened = ctx.projects.openProject(meta.id);
    try {
      const page = ctx.projects.listPages(opened.db, chapterId)[0]!;
      const doc = await createMaskDocument(opened.db, projDir, {
        pageId: page.id, regionId: null, kind: 'inpaint', imageHash: page.hash,
        width: 8, height: 8, actor: 'user',
      });
      // (1) المحرك كتب v2 بنجاح
      const v2 = await applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'stroke', params: { strokes: [rectStroke(2, 2, 4, 4)], combine: 'merge' } }, { actor: 'user' });
      expect(v2.version).toBe(2);
      // (2) إعادة إدراج خام لنفس الرقم ⇒ رفض write-once (الملف قائم فيُرفض قبل الكتابة)
      const emptyPng = await maskToPng(createMask(8, 8));
      expect(() =>
        insertMaskVersion(opened.db, projDir, {
          documentId: doc.document.id, version: 2, png: emptyPng,
          width: 8, height: 8, sourceImageHash: page.hash, sourceWidth: 8, sourceHeight: 8,
          strokes: [], paintedPx: 0, author: 'user',
        }),
      ).toThrow(/MASK_VERSION_EXISTS/);
      // (3) السلسلة لم تتقدم والملف لم يُمسّ (ولا مؤقت .tmp خلفه)
      expect(listMaskVersions(opened.db, doc.document.id)).toHaveLength(2);
      const abs = maskFile(projDir, doc.document.id, 2);
      expect(existsSync(`${abs}.tmp`)).toBe(false);
      const row = opened.db
        .prepare(`SELECT a.sha256 AS sha FROM mask_versions v JOIN mask_assets a ON a.id = v.asset_id WHERE v.document_id = ? AND v.version = 2`)
        .get(doc.document.id) as { sha: string };
      expect(sha256File(abs)).toBe(row.sha);
    } finally {
      opened.db.close();
    }
  });

  it('wand-floods-anchored-original: العصا السحرية تقرأ أصل الصفحة المرشاة — فيضان فعلي ثم أصل مفقود ⇒ رفض مصنّف', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1 });
    const projDir = meta.dirPath;
    const opened = ctx.projects.openProject(meta.id);
    try {
      const page = ctx.projects.listPages(opened.db, chapterId)[0]!;
      // (1) صفحة ثانية عبر واجهة المخزن نفسها: original_path نسبي يشير إلى ملف الأصل الحقيقي نفسه.
      // (ملاحظة موثّقة: الاستيراد الحقيقي يخزّن original_path مطلقاً بينما محرك العصا يقرأه بضمّ
      // projectDir إليه — فالمسار النسبي هو العقد الفعلي الذي يصله المحرك دون بادئة مزدوجة)
      const rel = relative(projDir, page.originalPath);
      expect(existsSync(join(projDir, rel))).toBe(true);
      const wandPage = ctx.projects.insertPage(opened.db, {
        chapterId, order: 99, fileName: 'wand-page.png', originalPath: rel,
        width: page.width, height: page.height, hash: page.hash,
      });
      // (2) مستند مرساه أبعاد الصفحة نفسها (العصا تكتب بإحداثيات الأصل وإطاره)
      const doc = await createMaskDocument(opened.db, projDir, {
        pageId: wandPage.id, regionId: null, kind: 'inpaint', imageHash: page.hash,
        width: page.width, height: page.height, actor: 'user',
      });
      // (3) ضربة wand ببذرة داخل الأصل ⇒ فيضان فعلي > 0 بكسل على القناع الفارغ
      const wandStroke: MaskStroke = { tool: 'wand', points: [], radius: 1, seed: { x: 2, y: 2 }, tolerance: 10 };
      const v2 = await applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'stroke', params: { strokes: [wandStroke], combine: 'merge' } }, { actor: 'user' });
      expect(v2.version).toBe(2);
      expect(v2.paintedPx!).toBeGreaterThan(0);
      // (4) حذف ملف الأصل ⇒ نفس الضربة تُرفض بـ MASK_ORIGINAL_NOT_FOUND والسلسلة لم تتقدم
      rmSync(page.originalPath);
      await expect(
        applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'stroke', params: { strokes: [wandStroke], combine: 'merge' } }, { actor: 'user' }),
      ).rejects.toThrow(/MASK_ORIGINAL_NOT_FOUND/);
      expect(listMaskVersions(opened.db, doc.document.id)).toHaveLength(2);
      // (5) المعاينة تبقى صالحة — تقرأ أصل القناع المخزّن لا ملف الصفحة
      const preview = await getMaskPreview(opened.db, projDir, doc.document.id);
      expect(preview!.version).toBe(2);
      expect(preview!.width).toBe(page.width);
      expect(preview!.height).toBe(page.height);
    } finally {
      opened.db.close();
    }
  });

  it('erase-tool-guard + radius bounds: أداة المحو داخل erase مرفوضة ونصف القطر 0/1.5/101 مرفوض — والمستند يبقى صالحاً', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1 });
    const projDir = meta.dirPath;
    const opened = ctx.projects.openProject(meta.id);
    try {
      const page = ctx.projects.listPages(opened.db, chapterId)[0]!;
      const doc = await createMaskDocument(opened.db, projDir, {
        pageId: page.id, regionId: null, kind: 'inpaint', imageHash: page.hash,
        width: 8, height: 8, actor: 'user',
      });
      // (1) erase متضمّنة أداة eraser ⇒ رفض مصنّف
      await expect(
        applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'erase', params: { strokes: [{ tool: 'eraser', points: [{ x: 2, y: 2 }], radius: 1 }] } }, { actor: 'user' }),
      ).rejects.toThrow(/MASK_ERASE_TOOL_INVALID/);
      // (2) نصف قطر خارج 1..100: صفر / كسري / فوق السقف
      for (const radius of [0, 1.5, 101]) {
        await expect(
          applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'expand', params: { radius } }, { actor: 'user' }),
        ).rejects.toThrow(/MASK_RADIUS_INVALID/);
      }
      // (3) الرفوض لم يقدّم السلسلة إطلاقاً
      expect(listMaskVersions(opened.db, doc.document.id)).toHaveLength(1);
      // (4) المستند يبقى قابلاً للتحرير بنصف قطر صالح — تمدد قناع فارغ يبقى فارغاً
      const v2 = await applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'expand', params: { radius: 1 } }, { actor: 'user' });
      expect(v2.version).toBe(2);
      expect(v2.paintedPx).toBe(0);
    } finally {
      opened.db.close();
    }
  });

  it('restore-noop: استعادة النسخة النشطة/صفر/مستقبلية ⇒ MASK_RESTORE_NOOP دون أي كتابة', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1 });
    const projDir = meta.dirPath;
    const opened = ctx.projects.openProject(meta.id);
    try {
      const page = ctx.projects.listPages(opened.db, chapterId)[0]!;
      const doc = await createMaskDocument(opened.db, projDir, {
        pageId: page.id, regionId: null, kind: 'inpaint', imageHash: page.hash,
        width: 8, height: 8, actor: 'user',
      });
      // (1) النسخة النشطة نفسها (v1) ⇒ لا معنى للاستعادة
      await expect(
        applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'restore', params: { restoreFrom: 1 } }, { actor: 'user' }),
      ).rejects.toThrow(/MASK_RESTORE_NOOP/);
      // (2) صفر — تحت النطاق
      await expect(
        applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'restore', params: { restoreFrom: 0 } }, { actor: 'user' }),
      ).rejects.toThrow(/MASK_RESTORE_NOOP/);
      // (3) active+5 — فوق النطاق
      await expect(
        applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'restore', params: { restoreFrom: 6 } }, { actor: 'user' }),
      ).rejects.toThrow(/MASK_RESTORE_NOOP/);
      // (4) لا كتابة إطلاقاً
      expect(listMaskVersions(opened.db, doc.document.id)).toHaveLength(1);
    } finally {
      opened.db.close();
    }
  });

  it('protect-rationale-gate: تحرير مستند kind=protect بلا مبرر ⇒ رفض دون كتابة؛ بمبرر صريح ⇒ يمضي', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1 });
    const projDir = meta.dirPath;
    const opened = ctx.projects.openProject(meta.id);
    try {
      const page = ctx.projects.listPages(opened.db, chapterId)[0]!;
      const doc = await createMaskDocument(opened.db, projDir, {
        pageId: page.id, regionId: null, kind: 'protect', imageHash: page.hash,
        width: 8, height: 8, actor: 'user',
      });
      // (1) ضربة مباشرة بلا مبرر ⇒ رفض ولا إصدار
      await expect(
        applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'stroke', params: { strokes: [rectStroke(1, 1, 4, 4)], combine: 'merge' } }, { actor: 'user' }),
      ).rejects.toThrow(/MASK_PROTECT_RATIONALE_REQUIRED/);
      expect(listMaskVersions(opened.db, doc.document.id)).toHaveLength(1);
      // (2) بمبرر صريح ⇒ يمضي بالبكسل الصحيح
      const v2 = await applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'stroke', params: { strokes: [rectStroke(1, 1, 4, 4)], combine: 'merge' } }, { actor: 'user', rationale: 'تصحيح موثّق لحدود قناع الحماية بعد مراجعة بشرية' });
      expect(v2.version).toBe(2);
      expect(v2.paintedPx).toBe(16);
    } finally {
      opened.db.close();
    }
  });

  it('throw-path-db-reopenable: رفض منتصف الخطّة (قفل منطقة) يترك القاعدة سليمة — عملية ناجحة تالية ثم إغلاق/فتح نظيف بلا SQLITE_BUSY', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1 });
    const projDir = meta.dirPath;
    let docA = '';
    let docB = '';
    const opened = ctx.projects.openProject(meta.id);
    try {
      const page = ctx.projects.listPages(opened.db, chapterId)[0]!;
      insertRegion(opened.db, 'rgn-throw', page.id, 1);
      // (1) مستندان: مقفول المنطقة + حرّ — الأول سيرفض منتصف الخطّة
      const a = await createMaskDocument(opened.db, projDir, {
        pageId: page.id, regionId: 'rgn-throw', kind: 'inpaint', imageHash: page.hash,
        width: 8, height: 8, actor: 'user',
      });
      docA = a.document.id;
      const b = await createMaskDocument(opened.db, projDir, {
        pageId: page.id, regionId: null, kind: 'inpaint', imageHash: page.hash,
        width: 8, height: 8, actor: 'user',
      });
      docB = b.document.id;
      await expect(
        applyMaskEdit(opened.db, projDir, docA, { change: 'stroke', params: { strokes: [rectStroke(1, 1, 3, 3)], combine: 'merge' } }, { actor: 'user' }),
      ).rejects.toThrow(/MASK_REGION_LOCKED/);
      // (2) عملية ناجحة على B على نفس الاتصال مباشرة بعد الرفض
      const v2 = await applyMaskEdit(opened.db, projDir, docB, { change: 'stroke', params: { strokes: [rectStroke(2, 2, 4, 4)], combine: 'merge' } }, { actor: 'user' });
      expect(v2.paintedPx).toBe(16);
    } finally {
      opened.db.close();
    }
    // (3) حفظ ثم فتح نظيف (نجاح الفتح نفسه ينفي SQLITE_BUSY) والعملية تمضي بعده
    ctx.projects.saveProject(meta.id);
    const reopened = ctx.projects.openProject(meta.id);
    try {
      const v3 = await applyMaskEdit(reopened.db, projDir, docB, { change: 'invert', params: {} }, { actor: 'user' });
      expect(v3.paintedPx).toBe(48);
      expect(getMaskDocumentState(reopened.db, docB)!.versionCount).toBe(3);
      expect(getMaskDocumentState(reopened.db, docA)!.versionCount).toBe(1); // الرفض لم يكتب شيئاً
    } finally {
      reopened.db.close();
    }
  });

  it('feather-soft-asset-next-op-threshold: التنعيم يخزّن منحدراً رمادياً فعلياً بين 0 و255 والعملية التالية تستهلك العتبة الثنائية', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1 });
    const projDir = meta.dirPath;
    const opened = ctx.projects.openProject(meta.id);
    try {
      const page = ctx.projects.listPages(opened.db, chapterId)[0]!;
      const doc = await createMaskDocument(opened.db, projDir, {
        pageId: page.id, regionId: null, kind: 'inpaint', imageHash: page.hash,
        width: 8, height: 8, actor: 'user',
      });
      // (1) مستطيل 4×4 معروف ثم تنعيم(2)
      await applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'stroke', params: { strokes: [rectStroke(2, 2, 4, 4)], combine: 'merge' } }, { actor: 'user' });
      const v3 = await applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'feather', params: { radius: 2 } }, { actor: 'user' });
      // (2) الأصل المخزّن يحمل القيم الرمادية الأربع حرفياً بالتوزيع الهندسي المحسوب (منحدر α=25+round(205·(s+2)/4))
      const alpha = await decodeAlpha(maskFile(projDir, doc.document.id, 3));
      const counts = new Map<number, number>();
      for (const a of alpha) counts.set(a, (counts.get(a) ?? 0) + 1);
      expect([...counts.keys()].sort((x, y) => x - y)).toEqual([25, 76, 128, 179]);
      expect(counts.get(25)).toBe(28);
      expect(counts.get(76)).toBe(20);
      expect(counts.get(128)).toBe(12);
      expect(counts.get(179)).toBe(4);
      for (const a of alpha) {
        expect(a).toBeGreaterThan(0);
        expect(a).toBeLessThan(255);
      }
      // (3) paintedPx بعرض α≥128 = 16 (المستطيل الأصلي نفسه)
      expect(v3.paintedPx).toBe(16);
      // (4) تقلص(1) تالٍ يستهلك العتبة الثنائية: 4 ≤ 16 والفكّ المطابق
      const v4 = await applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'shrink', params: { radius: 1 } }, { actor: 'user' });
      expect(v4.paintedPx!).toBeLessThanOrEqual(16);
      expect(v4.paintedPx).toBe(4);
      expect(countAtLeast(await decodeAlpha(maskFile(projDir, doc.document.id, 4)), 128)).toBe(4);
    } finally {
      opened.db.close();
    }
  });

  it('op-after-restore-reads-restored-base: العملية بعد الاستعادة تقرأ نقطية المستعادة (v2) لا رأس ما قبلها — بالعدّ الفاصل 48 مقابل 44', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1 });
    const projDir = meta.dirPath;
    const opened = ctx.projects.openProject(meta.id);
    try {
      const page = ctx.projects.listPages(opened.db, chapterId)[0]!;
      const doc = await createMaskDocument(opened.db, projDir, {
        pageId: page.id, regionId: null, kind: 'inpaint', imageHash: page.hash,
        width: 8, height: 8, actor: 'user',
      });
      // (1) v2 مستطيل 4×4 (16px) ثم v3 مستطيل منفصل (20px إجمالاً) ثم استعادة(2)
      await applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'stroke', params: { strokes: [rectStroke(1, 1, 4, 4)], combine: 'merge' } }, { actor: 'user' });
      const v3 = await applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'stroke', params: { strokes: [rectStroke(5, 5, 2, 2)], combine: 'merge' } }, { actor: 'user' });
      expect(v3.paintedPx).toBe(20);
      const v4 = await applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'restore', params: { restoreFrom: 2 } }, { actor: 'user' });
      expect(v4.paintedPx).toBe(16);
      // (2) انعكاس بعد الاستعادة: 64−16=48 (لو قرأ الرأس القديم لكان 64−20=44)
      const v5 = await applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'invert', params: {} }, { actor: 'user' });
      expect(v5.paintedPx).toBe(48);
      expect(countAtLeast(await decodeAlpha(maskFile(projDir, doc.document.id, 5)), 128)).toBe(48);
    } finally {
      opened.db.close();
    }
  });

  it('preview-read-only: المعاينة مرتين متتاليتين لا تمسّ صفوف الإصدارات/الأصول ولا بايتات الملف', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1 });
    const projDir = meta.dirPath;
    const opened = ctx.projects.openProject(meta.id);
    try {
      const page = ctx.projects.listPages(opened.db, chapterId)[0]!;
      const doc = await createMaskDocument(opened.db, projDir, {
        pageId: page.id, regionId: null, kind: 'inpaint', imageHash: page.hash,
        width: 8, height: 8, actor: 'user',
      });
      await applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'stroke', params: { strokes: [rectStroke(2, 2, 4, 4)], combine: 'merge' } }, { actor: 'user' });
      const versionsBefore = (opened.db
        .prepare(`SELECT COUNT(*) AS n FROM mask_versions WHERE document_id = ?`)
        .get(doc.document.id) as { n: number }).n;
      const assetsBefore = (opened.db
        .prepare(`SELECT COUNT(*) AS n FROM mask_assets WHERE page_id = ?`)
        .get(page.id) as { n: number }).n;
      // (1) معاينتان متتاليتان — نفس البايتات والبصمة والنسخة
      const p1 = await getMaskPreview(opened.db, projDir, doc.document.id);
      const p2 = await getMaskPreview(opened.db, projDir, doc.document.id);
      expect(p1).not.toBeNull();
      expect(Buffer.from(p2!.png).equals(Buffer.from(p1!.png))).toBe(true);
      expect(p2!.contentHash).toBe(p1!.contentHash);
      expect(p1!.version).toBe(2);
      expect(p1!.paintedPx).toBe(16);
      // (2) الصفوف لم تتغير (قراءة صافية)
      const versionsAfter = (opened.db
        .prepare(`SELECT COUNT(*) AS n FROM mask_versions WHERE document_id = ?`)
        .get(doc.document.id) as { n: number }).n;
      const assetsAfter = (opened.db
        .prepare(`SELECT COUNT(*) AS n FROM mask_assets WHERE page_id = ?`)
        .get(page.id) as { n: number }).n;
      expect(versionsAfter).toBe(versionsBefore);
      expect(assetsAfter).toBe(assetsBefore);
      // (3) البصمة تطابق الملف على القرص
      expect(p1!.contentHash).toBe(sha256File(maskFile(projDir, doc.document.id, 2)));
    } finally {
      opened.db.close();
    }
  });

  it('paintedpx-pixel-count: مستطيل 4×4 بالضبط ⇒ paintedPx=16 بكسلاً (لا بايتات PNG)', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1 });
    const projDir = meta.dirPath;
    const opened = ctx.projects.openProject(meta.id);
    try {
      const page = ctx.projects.listPages(opened.db, chapterId)[0]!;
      const doc = await createMaskDocument(opened.db, projDir, {
        pageId: page.id, regionId: null, kind: 'inpaint', imageHash: page.hash,
        width: 8, height: 8, actor: 'user',
      });
      // (1) ضربة واحدة 4×4 ⇒ العدّ 16 بكسلاً بالضبط
      const v2 = await applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'stroke', params: { strokes: [rectStroke(2, 3, 4, 4)], combine: 'merge' } }, { actor: 'user' });
      expect(v2.paintedPx).toBe(16);
      expect(countAtLeast(await decodeAlpha(maskFile(projDir, doc.document.id, 2)), 128)).toBe(16);
      // (2) ملف PNG أكبر من 16 بايتاً بكثير — paintedPx يعدّ البكسلات لا البايتات
      expect(v2.assetId).not.toBe('');
      expect(readFileSync(maskFile(projDir, doc.document.id, 2)).byteLength).toBeGreaterThan(16);
    } finally {
      opened.db.close();
    }
  });

  it('structured-clone-safety: مخرجات listMaskVersions تنجو من structuredClone ودورة JSON كاملتين', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1 });
    const projDir = meta.dirPath;
    const opened = ctx.projects.openProject(meta.id);
    try {
      const page = ctx.projects.listPages(opened.db, chapterId)[0]!;
      const doc = await createMaskDocument(opened.db, projDir, {
        pageId: page.id, regionId: null, kind: 'inpaint', imageHash: page.hash,
        width: 8, height: 8, actor: 'user',
      });
      await applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'stroke', params: { strokes: [rectStroke(1, 1, 3, 3)], combine: 'merge' } }, { actor: 'user' });
      await applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'invert', params: {} }, { actor: 'user' });
      // (1) الاستنساخ البنيوي ثم JSON ذهاباً وإياباً — التساوي العميق الكامل
      const list = listMaskVersions(opened.db, doc.document.id);
      expect(list).toHaveLength(3);
      const cloned = structuredClone(list);
      const round = JSON.parse(JSON.stringify(cloned)) as typeof list;
      expect(round).toEqual(list);
      // (2) المحتوى المقروء سليم بعد الدورتين
      expect(round.map((v) => v.change)).toEqual(['create', 'stroke', 'invert']);
      expect(round.map((v) => v.paintedPx)).toEqual([0, 9, 55]);
    } finally {
      opened.db.close();
    }
  });

  it('missing-doc-guards: معرّف غائب — applyMaskEdit يرفض بصوت عالٍ والمعاينة/الحالة تعيدان null (عقد المحرك الفعلي)', async () => {
    const ctx = makeContext();
    const { meta } = await makeProjectWithPages(ctx, { count: 1 });
    const projDir = meta.dirPath;
    const opened = ctx.projects.openProject(meta.id);
    try {
      // (1) عملية على مستند غائب ⇒ رفض مصنّف
      await expect(
        applyMaskEdit(opened.db, projDir, 'mdoc:missing', { change: 'invert', params: {} }, { actor: 'user' }),
      ).rejects.toThrow(/MASK_DOCUMENT_NOT_FOUND/);
      // (2) العقد الفعلي للقراءة: null لا رمي
      expect(await getMaskPreview(opened.db, projDir, 'mdoc:missing')).toBeNull();
      expect(getMaskDocumentState(opened.db, 'mdoc:missing')).toBeNull();
    } finally {
      opened.db.close();
    }
  });

  it('multi-region-isolation: مستندان بمنطقتين مختلفتين على نفس الصفحة — تحرير A لا يمسّ أصول/إصدارات B بالبايت', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1 });
    const projDir = meta.dirPath;
    const opened = ctx.projects.openProject(meta.id);
    try {
      const page = ctx.projects.listPages(opened.db, chapterId)[0]!;
      // (1) منطقتان مفتوحتان + مستند لكل واحدة
      insertRegion(opened.db, 'rgn-iso-a', page.id, 0);
      insertRegion(opened.db, 'rgn-iso-b', page.id, 0);
      const docA = await createMaskDocument(opened.db, projDir, {
        pageId: page.id, regionId: 'rgn-iso-a', kind: 'inpaint', imageHash: page.hash,
        width: 8, height: 8, actor: 'user',
      });
      const docB = await createMaskDocument(opened.db, projDir, {
        pageId: page.id, regionId: 'rgn-iso-b', kind: 'inpaint', imageHash: page.hash,
        width: 8, height: 8, actor: 'user',
      });
      const bBytesBefore = readFileSync(maskFile(projDir, docB.document.id, 1));
      const bStateBefore = getMaskDocumentState(opened.db, docB.document.id);
      // (2) ثلاث عمليات على A — الضربة والانعكاس بعددين صحيحين
      const v2 = await applyMaskEdit(opened.db, projDir, docA.document.id, { change: 'stroke', params: { strokes: [rectStroke(1, 1, 3, 3)], combine: 'merge' } }, { actor: 'user' });
      expect(v2.paintedPx).toBe(9);
      const v3 = await applyMaskEdit(opened.db, projDir, docA.document.id, { change: 'invert', params: {} }, { actor: 'user' });
      expect(v3.paintedPx).toBe(55);
      await applyMaskEdit(opened.db, projDir, docA.document.id, { change: 'feather', params: { radius: 2 } }, { actor: 'user' });
      expect(getMaskDocumentState(opened.db, docA.document.id)!.versionCount).toBe(4);
      // (3) B لم يتغير بالبايت ولا بالصفوف ولا بالرأس
      expect(readFileSync(maskFile(projDir, docB.document.id, 1)).equals(bBytesBefore)).toBe(true);
      const bStateAfter = getMaskDocumentState(opened.db, docB.document.id);
      expect(bStateAfter!.versionCount).toBe(1);
      expect(bStateAfter!.activeVersionId).toBe(bStateBefore!.activeVersionId);
      expect(listMaskVersions(opened.db, docB.document.id).map((v) => v.change)).toEqual(['create']);
    } finally {
      opened.db.close();
    }
  });

  it('full-determinism: نفس جلسة الست عمليات على مستندين جديدين ⇒ تسلسلا بصمات أصول متطابقان بالبايت', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1 });
    const projDir = meta.dirPath;
    const opened = ctx.projects.openProject(meta.id);
    try {
      const page = ctx.projects.listPages(opened.db, chapterId)[0]!;
      // (1) نفس الجلسة المجمدة حرفياً على مستندين جديدين منفصلين
      const runSession = async (): Promise<{ shas: string[]; painted: Array<number | null> }> => {
        const doc = await createMaskDocument(opened.db, projDir, {
          pageId: page.id, regionId: null, kind: 'inpaint', imageHash: page.hash,
          width: 8, height: 8, actor: 'user',
        });
        await applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'stroke', params: { strokes: [rectStroke(1, 1, 4, 4)], combine: 'merge' } }, { actor: 'user' });
        await applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'invert', params: {} }, { actor: 'user' });
        await applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'expand', params: { radius: 1 } }, { actor: 'user' });
        await applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'shrink', params: { radius: 1 } }, { actor: 'user' });
        await applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'feather', params: { radius: 2 } }, { actor: 'user' });
        await applyMaskEdit(opened.db, projDir, doc.document.id, { change: 'erase', params: { strokes: [rectStroke(5, 5, 2, 2)] } }, { actor: 'user' });
        const rows = opened.db.prepare(
          `SELECT v.version AS version, a.file_path AS filePath, a.sha256 AS sha
           FROM mask_versions v JOIN mask_assets a ON a.id = v.asset_id
           WHERE v.document_id = ? ORDER BY v.version ASC`,
        ).all(doc.document.id) as Array<{ version: number; filePath: string; sha: string }>;
        const shas = rows.map((r) => sha256File(join(projDir, r.filePath)));
        for (const r of rows) expect(shas[r.version - 1]!).toBe(r.sha); // البصمة الفعلية = العمود المسجل
        const painted = listMaskVersions(opened.db, doc.document.id).map((v) => v.paintedPx);
        return { shas, painted };
      };
      const first = await runSession();
      const second = await runSession();
      // (2) تسلسل البصمات متطابق حرفياً (7 إصدارات: create + ست عمليات)
      expect(first.shas).toHaveLength(7);
      expect(second.shas).toEqual(first.shas);
      // (3) البيانات المشتقة متطابقة كذلك (createdAt وحده خارج الحتمية — غير مقارن هنا)
      expect(second.painted).toEqual(first.painted);
      expect(first.painted).toEqual([0, 16, 48, 60, 48, 48, 44]);
    } finally {
      opened.db.close();
    }
  });
});
