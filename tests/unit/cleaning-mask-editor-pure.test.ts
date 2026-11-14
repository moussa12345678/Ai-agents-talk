// القطع النقية محاطة بالمحرك بلا قاعدة بيانات ولا ملفات مشروع: هوية PNG الثنائية
// (PM-11: α≥128 شاملة) + بقاء القيم الرمادية بالبت (عقد feather) + الأبعاد المنحرفة
// + تجميد مصدر ipc.ts (المُصدِّق قبل المحرك، القناة الوحيدة) + سطح استيراد maskEditor
// ورموز الرمي الأحد عشر — STAGE 05 · PHASE 07 (FR-T5-007 · S5-011).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createMask, maskToPng, pngToRgba } from '@main/services/editor/maskOps';
import { MASK_STROKES_VERSION } from '@shared/cleaning/maskStrokes';

const IPC_SOURCE = join(process.cwd(), 'src', 'main', 'ipc.ts');
const ENGINE_SOURCE = join(process.cwd(), 'src', 'main', 'services', 'cleaning', 'maskEditor.ts');

/** قناة ألفا من raw RGBA — نفس الفهرس الذي يقرؤه المحرك (i*4+3). */
function alphasOf(rgba: Uint8Array, pixels: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < pixels; i++) out.push(rgba[i * 4 + 3]!);
  return out;
}

// ---------- تسلسل PNG: الهوية الثنائية وبقاء الرمادي ----------
describe('تسلسل PNG للأقنعة: الهوية الثنائية (PM-11)', () => {
  it('binary-png-roundtrip-identity: {0,127,128,255} تبقى بالبت ثم α≥128⇒255 ⇒ {0,0,255,255}', async () => {
    const m = createMask(4, 1);
    m.data.set([0, 127, 128, 255]);
    const out = await pngToRgba(await maskToPng(m));
    expect(out.width).toBe(4);
    expect(out.height).toBe(1);
    expect(out.rgba).toHaveLength(16); // 4 بكسل × 4 قنوات
    // PNG بلا فقد: الألفا تطابق القناع بالبت عبر التسلسل كاملاً:
    expect(alphasOf(out.rgba, 4)).toEqual([0, 127, 128, 255]);
    // RGB أبيض في كل بكسل (القناع يُرسم أبيض بألفا متغيرة — maskToPng):
    expect([out.rgba[0], out.rgba[1], out.rgba[2]]).toEqual([255, 255, 255]);
    // العتبة الشاملة الحرفية (مرآة maskEditor.ts:168 — rgba[i*4+3]! >= 128 ? 255 : 0):
    // 127 دون الحد، و128 داخله — الحد شامل لا حاجز:
    expect(alphasOf(out.rgba, 4).map((a) => (a >= 128 ? 255 : 0))).toEqual([0, 0, 255, 255]);
  });

  it('gray-values-survive-png: {25,76,128,179,230} تبقى بالبت — المنحدر الناعم يبقى ناعماً (عقد feather)', async () => {
    const m = createMask(5, 1);
    m.data.set([25, 76, 128, 179, 230]);
    const out = await pngToRgba(await maskToPng(m));
    // المحرك يكتب ألفا وسيطة عند feather (maskEditor يبني قناة ناعمة) — فبقاء القيم
    // الرمادية بالبت عبر maskToPng⇒pngToRgba هو ما يجعل التنعيم قابلاً للجولة:
    expect(alphasOf(out.rgba, 5)).toEqual([25, 76, 128, 179, 230]);
  });
});

// ---------- الأبعاد المنحرفة: السلوك الفعلي الموثق ----------
describe('أبعاد منحرفة في maskOps — السلوك الفعلي الموثق بصدق', () => {
  it('degenerate-dims: createMask(0,0) مخزن فارغ بلا رمي — وcreateMask(1e10,1e10) ترمي RangeError', () => {
    // maskOps لا يتحقق من الأبعاد بنفسه إطلاقاً: البوابة الحقيقية هي
    // validateMaskStrokesRequest (عدد صحيح ≤12000) في maskStrokes.ts قبل المحرك:
    const z = createMask(0, 0);
    expect(z.width).toBe(0);
    expect(z.height).toBe(0);
    expect(z.data).toHaveLength(0);
    // 1e10×1e10 ⇒ Uint8Array(1e20) ⇒ RangeError (Invalid typed array length):
    expect(() => createMask(1e10, 1e10)).toThrow(RangeError);
  });
});

// ---------- تجميد مصدر ipc.ts: المُصدِّق أولاً ----------
describe('تجميد مصدر ipc.ts: المُصدِّق قبل المحرك', () => {
  it('ipc-source-freeze-validator-first: الاستيراد موجود، والتحقق يسبق engines.applyMaskStrokes، والرمي الحرفي INVALID_INPUT:<code>@<field>', () => {
    const src = readFileSync(IPC_SOURCE, 'utf8');
    // (أ) سطر استيراد المدقق النقي موجود حرفياً:
    expect(src).toContain("import { validateMaskStrokesRequest } from '@shared/cleaning/maskStrokes'");
    // (ب) داخل معالج maskApplyStrokes حصراً: استدعاء المُصدِّق يسبق استدعاء الإرسال للمحرك:
    const hStart = src.indexOf('ipcMain.handle(IPC.maskApplyStrokes');
    expect(hStart).toBeGreaterThanOrEqual(0);
    const hEnd = src.indexOf('});', hStart); // نهاية المعالج — أول إغلاق }); بعده
    expect(hEnd).toBeGreaterThan(hStart);
    const handler = src.slice(hStart, hEnd);
    const iValidator = handler.indexOf('validateMaskStrokesRequest(req)');
    const iDispatch = handler.indexOf('engines.applyMaskStrokes(');
    expect(iValidator).toBeGreaterThanOrEqual(0);
    expect(iDispatch).toBeGreaterThan(0);
    expect(iValidator).toBeLessThan(iDispatch); // الرفض المصنَّف قبل لمس المحرك — لا العكس
    // (ج) صوت الرفض حرفياً INVALID_INPUT:${code}@${field} (تعليق المصدر: قبل لمس المحرك):
    expect(handler).toContain('INVALID_INPUT:${check.code}@${check.field}');
  });

  it('ipc-source-freeze-mask-channels: القنوات الست المجمدة حصراً — خمس P16 المعلنة فوق القناة التاريخية (تحكيم مركزي 16-11)', () => {
    const src = readFileSync(IPC_SOURCE, 'utf8');
    // PHASE 16 (S5-006): التجميد السابق كان «IPC.maskApplyStrokes وحدها»
    // لطبقة P07 (صفر توصيل) — وقد أُجِّل التوصيل صراحة إلى المرحلة 16 في
    // تثبيت الجلسة نفسها. الوصلة تمّت: التجميد الجديد هو الخمس المصرّحة
    // في عقود المرحلة (cleanupChannels.ts) فوق التاريخية — أي قناة قناع
    // سادسة خارج الاتحاد تكسر هذا التجميد.
    expect([...new Set(src.match(/IPC\.mask[A-Za-z]*/g) ?? [])].sort()).toEqual(
      ['IPC.maskApplyStrokes', 'IPC.maskCreate', 'IPC.maskEdit', 'IPC.maskPreview', 'IPC.maskState'],
    );
    // حرفيات القنوات الخمس حاضرة في سجل الأسماء المجمد (contracts/ipc.ts —
    // المصدر الوحيد للحرفيات؛ main/ipc.ts يستعمل المحدِّدات حصراً):
    const contractSrc = readFileSync(
      join(process.cwd(), 'src', 'shared', 'contracts', 'ipc.ts'), 'utf8',
    );
    for (const ch of Object.freeze(['mask:apply-strokes', 'mask:create', 'mask:edit', 'mask:preview', 'mask:state'] as const)) {
      expect(contractSrc.includes(ch), ch).toBe(true);
    }
    // سلبية موثقة: لا قناة قناع سادسة تُخترع:
    for (const ch of Object.freeze(['mask:versions', 'mask:delete', 'mask:restore'] as const)) {
      expect(src.includes(ch), ch).toBe(false);
    }
  });
});

// ---------- تجميد سطح استيراد maskEditor.ts ----------
describe('تجميد سطح استيراد maskEditor.ts', () => {
  it('engine-import-surface: كل المحدِّدات ضمن المجموعة المجمدة — لا sharp مباشر ولا electron', () => {
    const src = readFileSync(ENGINE_SOURCE, 'utf8');
    // جامع يتعامل مع الاستيرادات متعددة الأسطر (import { ... } from '...'):
    const specifiers: string[] = [];
    let inImport = false;
    for (const raw of src.split('\n')) {
      const l = raw.trim();
      if (!inImport && l.startsWith('import ')) inImport = true;
      if (inImport) {
        const m = /from\s+'([^']+)'/.exec(l);
        if (m?.[1]) { specifiers.push(m[1]); inImport = false; }
      }
    }
    // الحقيقة الموجودة فعلاً: 12 عبارة استيراد — better-sqlite3 (type-only — يُمحى وقت
    // التشغيل؛ صفوف القاعدة تأتي عبر cleanupStore المحقون)، node:crypto/fs/path،
    // أنواع ballon، maskStrokes (قيمة+نوع)، أنواع model، cleanupStore (قيمة+نوع)،
    // maskOps (قيمة+نوع — هو وحده من يستورد sharp ديناميكياً):
    const ALLOWED: readonly string[] = Object.freeze([
      'better-sqlite3', 'node:crypto', 'node:fs', 'node:path',
      '../../../shared/editor/ballon', '../../../shared/cleaning/maskStrokes',
      '../../../shared/cleaning/model', './cleanupStore', '../editor/maskOps',
    ]);
    expect(specifiers).toHaveLength(12);
    for (const spec of specifiers) {
      expect(ALLOWED.includes(spec), spec).toBe(true); // ⊆ المجموعة المجمدة
      expect(spec).not.toMatch(/sharp|electron|renderer/); // لا sharp مباشر ولا إلكترون ولا عارض
    }
    expect([...new Set(specifiers)].sort()).toEqual([...ALLOWED].sort()); // لا ناقص ولا زائد
  });

  it('engine-throws-codes-vocabulary: الرموز الأحد عشر الموثقة كلها موجودة في المصدر', () => {
    const src = readFileSync(ENGINE_SOURCE, 'utf8');
    const CODES: readonly string[] = Object.freeze([
      'MASK_DOCUMENT_NOT_FOUND',
      'MASK_VERSION_NOT_FOUND',
      'MASK_REGION_LOCKED',
      'MASK_RESTORE_NOOP',
      'MASK_SOURCE_PAGE_MISMATCH',
      'IMAGE_DIMS_INVALID',
      'MASK_PROTECT_RATIONALE_REQUIRED',
      'MASK_ORIGINAL_NOT_FOUND',
      'MASK_ERASE_TOOL_INVALID',
      'MASK_CHAIN_DIVERGED',
      'MASK_RADIUS_INVALID',
    ]);
    expect(CODES).toHaveLength(11); // المفردات المسجلة حرفياً — سطر لكل كود أدناه
    for (const code of CODES) {
      expect(src.includes(code), code).toBe(true); // existence — grep-style
    }
  });

  it('strokes-version-stamp: ختم إصدار الترميز "mstrokes:v1" حرفياً (نفس ختم الوحدة المشتركة)', () => {
    expect(MASK_STROKES_VERSION).toBe('mstrokes:v1');
  });
});
