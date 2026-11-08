// @vitest-environment jsdom
// ═══════════════════════════════════════════════════════════════════════════
// tests/unit/new16-regressions.test.ts — P16-G04 (لوحة G · تجسيد الاختبارات
// النهائية · المرحلة 16 · FR-T4-013): **اختبارات انحدار عثرات لوحة F
// المُصلحة برقعة P16-CP1** — بحيث لا تعود أبداً. كل حالة بأرقام الصيادين
// الحرفية + مرجع العيب (F-XX / NEW-16-F01-01) في اسم it.
//
// خريطة الحالات ⇐ عيوبها:
//   F02-a  (P1): نافذة الانهيار غير المحدودة أثناء الكتابة المتصلة (store.ts
//                schedulePersist كان تراجعياً صرفاً) — الإصلاح: max-wait عبر
//                persistFirstDirtyAt (store.ts:107-117). أرقام الصائد: 40 ضغطة
//                @160ms كانت صفر تدفق خلال 6.32s.
//   F01-a1 (P1): TypeError خام في caretRectAt عند فراغات الصدارة المبتلعة
//                (فرع swallowed يسقط li=−1) — الإصلاح: fallback li=0 + قصّ
//                effOff (hitTest.ts:204-214).
//   F01-a2 (P1): تعارض دلالة الاتجاه في extendByNav ('word' منطقي خام بينما
//                'char'/'line' بصريان) — الإصلاح: توحيد بصري + عكس الكلمي في
//                RTL عبر paragraphDir (selection.ts:206-217).
//   F01-a3 (P1): الأسطر الفارغة داخل التحديد بلا تمييز بصري (مستطيلان فقط عبر
//                أسطر فارغة متتالية) — الإصلاح: مستطيل بعرض الشريط عند توفر
//                boxOrigin (selection.ts:399-413).
//   F01-b  (P1 · توافقي NEW-16-F01-01): selectAll ثم selectionRects كان يرمي
//                SELECTION_OFFSET_NOT_COVERED مع فراغات الصدارة/الذيل — الجذر
//                القائم في المحرك (layout.ts:741-749/790-794 — مسجَّل
//                NEW-16-F01-01 ولا يُلمس) — الإصلاح التوافقي: قصّ المدى إلى
//                التغطية (selection.ts:376-388).
//   F03-a  (P1): TypeError خام بثلاثة مواقع لطلبات فاسدة البنية في قناة
//                text:layout — الإصلاح: حارسا مدخل isRecord + box
//                (computeTextLayout.ts:120-128/219-227).
//   F04-4  (P2): مستمع السحب يحبس zoom القديم في closure ⇒ تحديد فاسد بعد
//                setZoom وسط الجلسة — الإصلاح: قراءة zoom لحظة الحدث من
//                useStore.getState() (TextLayerEditable.tsx:295-310).
//   F06-3  (P2): لا حارس طول على سطح التحرير (10003 يدخل المتجر صامتاً) —
//                الإصلاح: رفض معلَن بtoast عند تجاوز TEXT_MAX_LENGTH في نقطة
//                الالتزام الموحدة commitText (TextLayerEditable.tsx:411-428).
//
// **تنويه بيئة/نوع**: الملف تحت jsdom (المتجر يحتاج window.zenith) لكنه
// يُدرَج في tsconfig.node.json (tests/unit/**/*.ts بلا DOM lib وبلا مسار
// @renderer) — لذلك: (١) استيراد المتجر بمسار نسبي؛ (٢) تصريحات محيطة
// دنيا لـwindow/document تجعل سلسلة الاستيراد تعبر typecheck تحت node دون
// لمس أي ملف آخر (مثبت بمسبار tsc مستقل قبل الكتابة). مستوى المكون
// (TextLayerEditable.tsx) غير قابل للاستيراد من هنا (‎.tsx بلا علم jsx في
// node config) — لذا F04-4/F06-3 مجسَّدان بمستوى المنطق الموثق أعلاه.
// ═══════════════════════════════════════════════════════════════════════════

// تصريحات محيطة دنيا (أنواع فقط — jsdom يوفر القيم في الزمن الحقيقي): تسمح
// لـ store.ts (المسحوب للمخطط عبر الاستيراد النسبي) بالعبور تحت lib ES2023.
declare global {
  interface Window {
    addEventListener(...args: unknown[]): void;
  }
  interface Document {
    addEventListener(...args: unknown[]): void;
    visibilityState: string;
    documentElement: { dir: string; lang: string };
  }
  var window: Window;
  var document: Document;
}

import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk } from '@main/services/typesetting/layout';
import { FontRegistry } from '@main/services/typesetting/fontRegistry';
import { computeTextLayout } from '@main/services/typesetting/computeTextLayout';
import type { TextLayoutRequest } from '@main/services/typesetting/computeTextLayout';
import { openAppDb } from '@main/db/database';
import { ProjectService } from '@main/services/projects/projectService';

import { hitTest, caretRectAt } from '@shared/editor/hitTest';
import type { HitBoxOrigin } from '@shared/editor/hitTest';
import {
  selectAll,
  selectionRects,
  extendByNav,
  updateFromDrag,
  logicalRange,
  collapseTo,
} from '@shared/editor/selection';
import type { HitResult } from '@shared/editor/selection';
import { TEXT_MAX_LENGTH } from '@shared/domain/validation';
import { t } from '@shared/i18n/index';
import { DEFAULT_TEXT_STYLE } from '@shared/domain/types';
import type { TextStyle, TextBlock, Layer, Page, ProjectMeta } from '@shared/domain/types';
import { graphemeBoundaries } from '@shared/domain/unicode';
import { ENGINE_VERSION } from '@shared/typesetting/model';
import type {
  LayoutOutcome,
  LineLayout,
  PositionedGlyph,
  TextLayoutResult,
  TypesetStyle,
} from '@shared/typesetting/model';

// المتجر بمسار نسبي (لا @renderer في tsconfig.node — انظر التنويه أعلاه)
import { useStore } from '../../src/renderer/state/store';

// ── المحرك (نمط hit-test.test.ts / selection.test.ts: ShapingService → Registry) ──
const FONTS_DIR = join(process.cwd(), 'resources', 'fonts');
const NASKH = join(FONTS_DIR, 'NotoNaskhArabic-VF.ttf');

let engine: TextLayoutEngine;
let shaper: Awaited<ReturnType<typeof ShapingService.create>>;
let fontRegistry: FontRegistry;
beforeAll(async () => {
  shaper = await ShapingService.create(NASKH);
  fontRegistry = FontRegistry.create(FONTS_DIR);
  engine = new TextLayoutEngine(shaper, NASKH, fontRegistry);
});

const r2 = (n: number) => Math.round(n * 100) / 100;
const eq2 = (a: number, b: number) => r2(a) === r2(b);

/** ناتج نجاح موسوم (عقد LayoutOutcome — منهج D02) */
const okLayout = (r: TextLayoutResult): LayoutOutcome => ({ ...r, kind: 'ok' });
/** نسخة النجاح من LayoutOutcome (لتضييق المرآة أدناه) */
type OkOutcome = { kind: 'ok' } & TextLayoutResult;

const STYLE: Partial<TypesetStyle> = {
  fontSize: 20,
  direction: 'rtl',
  align: 'start',
  autofit: false,
  lineHeight: 1.5,
};
const layoutOf = async (text: string, w = 600, h = 80, style: Partial<TypesetStyle> = {}) =>
  unwrapOk(await engine.layout(text, { w, h }, { ...STYLE, ...style }));

// ═══════════════════════════════════════════════════════════════════════════
// §F02-a — النافذة غير المحدودة أثناء الكتابة المتصلة (store.ts:107-117)
// أرقام الصائد F02/S3 الحرفية: 40 ضغطة بمهل 160ms كانت تنتج **صفر** تدفق
// خلال 6.32s (كل ضغطة تمحو المؤقت وتسلحه) — crash يفقد 100% الجريان من
// قناتَي pageUpdateState وhistoryPush معاً. العقد بعد الرقعة: نافذة انهيار
// ≤500ms (max-wait من أول-وقت وسخ) + خمول 500ms (تراجعي).
// ═══════════════════════════════════════════════════════════════════════════
describe('G04 · F02-a — نافذة الانهيار ≤500ms (max-wait) فوق التراجعي في schedulePersist', () => {
  const settings = {
    locale: 'ar' as const,
    autonomy: 'manual' as const,
    budgetUsd: null,
    maxRequestsPerRun: null,
    defaultMode: 'editing' as const,
    devMockProvider: true,
    digitPolicy: 'preserve' as const,
  };
  const pageUpdateCalls: { pageId: unknown; patch: unknown }[] = [];
  const historyPushCalls: Record<string, unknown>[] = [];
  const PROJECT: ProjectMeta = {
    id: 'p1', name: 'مشروع G04', dirPath: '/tmp/p1', createdAt: '', updatedAt: '',
    mode: 'editing', sourceLang: 'ja', targetLang: 'ar', autonomy: 'manual', revision: 0,
  };
  const PAGES: Page[] = [{
    id: 'pg1', chapterId: 'ch1', order: 0, fileName: 'p001.png',
    originalPath: '/tmp/p1/pages/p001.png', width: 1200, height: 1800, hash: 'h',
    mode: 'editing', status: 'imported',
  }];

  beforeAll(() => {
    (window as unknown as { zenith: unknown }).zenith = {
      settingsGet: async () => settings,
      projectsList: async () => [],
      pageUpdateState: async (pageId: unknown, patch: unknown) => { pageUpdateCalls.push({ pageId, patch }); },
      historyPush: async (entry: Record<string, unknown>) => { historyPushCalls.push(entry); },
      on: () => () => {},
    };
  });
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  function plant(text: string) {
    const layer: Layer = {
      id: 'L1', pageId: 'pg1', kind: 'text', name: 'نص 1', order: 10, visible: true,
      opacity: 1, origin: 'user', bbox: { x: 60, y: 60, w: 360, h: 140 },
    };
    const tb: TextBlock = {
      id: 'tb:L1', layerId: 'L1', regionId: null, text,
      style: { ...DEFAULT_TEXT_STYLE } as TextStyle, renderedAt: null,
    };
    useStore.setState({
      currentProject: PROJECT, pages: PAGES, currentPageId: 'pg1',
      layers: [layer], textBlocks: [tb], regions: [], masks: [],
      selectedLayerId: 'L1', editingTextBlockId: null, zoom: 1, tab: 'editor',
      locale: 'ar', historyLen: 0, redoLen: 0, toasts: [],
    });
  }
  async function fresh() {
    // init يعيد المكدس ويصفّي مؤقتات التأجيل ونافذة max-wait (عزل الاختبارات)
    await useStore.getState().init();
    pageUpdateCalls.length = 0;
    historyPushCalls.length = 0;
  }
  const type = (txt: string) => useStore.getState().updateTextBlock('tb:L1', { text: txt });

  it('F02-a · 40 ضغطة متصلة @160ms: عند الضغطة ذات الفهرس 4 (t=640ms من أول وسخ) تدفق واحد بالضبط — ثم 8 تدفقات خلال الجريان (كانت صفراً) والختم صف (×40)', async () => {
    await fresh();
    plant('');
    let txt = '';
    let atPress4 = -1; // لحظة الضغطة ذات الفهرس 4 (الخامسة عدّاً من 1) — t=640ms
    for (let i = 0; i < 40; i++) {
      txt += 'س';
      type(txt);
      if (i === 4) atPress4 = pageUpdateCalls.length;
      await vi.advanceTimersByTimeAsync(160);
    }
    // جوهر الانحدار (أرقام الصائد): عند t=640ms من أول وسخ يجب أن يكون قد حدث
    // **تدفق واحد** (max-wait) — قبل الرقعة كان صفر تدفق طوال 6.32s:
    expect(atPress4).toBe(1);
    // التدفق عند أول ضغطة بعد ≥500ms من أول-وقت النافذة ⇒ الفهارس 4,9,14,…,39:
    expect(pageUpdateCalls.length).toBe(8);
    // التدفق لا يختم الجريان — صفر صفوف خلال الجريان وعمق واحد مدموج (×40):
    expect(historyPushCalls.length).toBe(0);
    expect(useStore.getState().historyLen).toBe(1);
    // آخر تدفق (الفهرس 39) حمل النص الكامل — نافذة الانهيار تحمي الأحدث:
    const last = (pageUpdateCalls[7]!.patch as { textBlocks: TextBlock[] }).textBlocks;
    expect(last.find((x) => x.id === 'tb:L1')!.text).toBe('س'.repeat(40));
    // الختم النهائي: صف واحد (×40) + تدفق الختم (التاسع):
    useStore.getState().closeEditRun();
    expect(historyPushCalls.length).toBe(1);
    expect(String(historyPushCalls[0]!.label)).toContain('(×40)');
    expect(pageUpdateCalls.length).toBe(9);
  });

  it('F02-a · السيناريو الأدنى (t=0..640ms): تدفق max-wait واحد عند الضغطة 4 ثم الختم النهائي تدفق ثانٍ فقط — لا صفر تدفق أبداً', async () => {
    await fresh();
    plant('');
    for (let i = 0; i <= 4; i++) {
      type('س'.repeat(i + 1));
      await vi.advanceTimersByTimeAsync(160); // الضغطة ذات الفهرس 4 تقع عند t=640ms
    }
    // تدفق واحد بالضبط حتى الآن (حدث لحظة الضغطة 4 — لا انتظار خمول 500ms):
    expect(pageUpdateCalls.length).toBe(1);
    // الختم النهائي: تدفق ثانٍ فقط (لا ثالث) + صف الجريان (×5):
    useStore.getState().closeEditRun();
    expect(pageUpdateCalls.length).toBe(2);
    expect(historyPushCalls.length).toBe(1);
    expect(String(historyPushCalls[0]!.label)).toContain('(×5)');
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// §F01-a1 — فراغات الصدارة المبتلعة: hitTest بتثبيت رأسي فوق/تحت الأسطر ثم
// caretRectAt على إزاحات الفجوة — قبل الرقعة: TypeError خام
// «Cannot read properties of undefined (reading 'logicalStart')» من lines[−1]
// (hitTest.ts:204-214 — fallback li=0 + قصّ effOff إلى lineStart).
// الجذر القائم: المحرك يقفز وحدات الصدارة عديمة الحبر (layout.ts:741-743).
// ═══════════════════════════════════════════════════════════════════════════
describe('G04 · F01-a1 — فراغات الصدارة المبتلعة في hitTest/caretRectAt («␠␠␠مقدمة␠هنا»)', () => {
  it('F01-a1 · y فوق كل الأسطر ⇒ {off:0,line:0} وy تحتها ⇒ {off:12,line:0} — ولا رمي في caretRectAt عليهما (fallback li=0 يرتكز عند x=600)', async () => {
    const res = await layoutOf('   مقدمة هنا', 600, 80);
    // أرضية NEW-16-F01-01: المحرك يبتلع وحدات الصدارة الثلاث — السطر يبدأ عند 3:
    expect(res.lines[0]!.logicalStart).toBe(3);
    expect(res.lines[0]!.logicalStart + res.lines[0]!.text.length).toBe(12); // totalLen
    const lay = okLayout(res);

    // (١) التثبيت الرأسي فوق كل الأسطر — إزاحة مصنّفة لا رمي:
    const above = hitTest(lay, 300, -999);
    expect(above).toMatchObject({ offset: 0, line: 0, affinity: 'downstream', boundary: 'leading' });
    // (٢) التثبيت الرأسي تحت كل الأسطر:
    const below = hitTest(lay, 300, 999);
    expect(below).toMatchObject({ offset: 12, line: 0, affinity: 'upstream', boundary: 'trailing' });

    // (٣) جوهر الانحدار: caretRectAt على إزاحتَي الفجوة (0 فوق و12) لا يرمي —
    // قبل الرقعة كانت الإزاحة 0 تسقط li=−1 فتقرأ lines[−1].logicalStart:
    const ref = caretRectAt(lay, 3, 'downstream'); // المرساة المغطاة عند بداية السطر
    expect(eq2(ref.x, 600)).toBe(true); // رقم الصائد الحرفي (verify: x=600.00)
    expect(eq2(ref.y, 6.38)).toBe(true); // lineH=30: baseline 21.38 − 15
    expect(ref.w).toBe(1);
    expect(eq2(ref.h, 30)).toBe(true);
    const c0 = caretRectAt(lay, 0, 'downstream'); // إزاحة الفجوة (فوق)
    expect(eq2(c0.x, 600)).toBe(true); // fallback li=0 + effOff=lineStart=3
    expect(eq2(c0.y, 6.38)).toBe(true);
    expect(c0.w).toBe(1);
    expect(eq2(c0.h, 30)).toBe(true);
    for (const off of [1, 2]) {
      const c = caretRectAt(lay, off, 'downstream');
      expect(eq2(c.x, 600)).toBe(true);
    }
    const c12 = caretRectAt(lay, 12, 'upstream'); // نهاية السطر (تحت) — مرساة ختامية
    expect(eq2(c12.x, 531)).toBe(true); // حافة الحبر اليسرى لـ«هنا» (trailingAnchor)
    expect(eq2(c12.y, 6.38)).toBe(true);
    expect(c12.w).toBe(1);
    expect(eq2(c12.h, 30)).toBe(true);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// §F01-a2 — تعارض دلالة الاتجاه في extendByNav: قبل الرقعة كان 'word' منطقياً
// خاماً ('right' ⇒ أول حد > off) بينما 'char' بصري — في فقرة RTL كان المفتاح
// الواحد 'right' يعني حركتين متعاكستين (قياس الصائد على «سلام␠مرحبا␠دليل»:
// الحرفي 6→5 والكلمي 6→10). القرار الموثق (CP1): توحيد الدلالة **بصرياً**
// مع عكس الكلمي في RTL عبر opts.paragraphDir (افتراض rtl — أساس التحرير
// العربي)؛ فيكون يمينٌ بصرياً = منطقياً للخلف، ويسارٌ بصرياً = منطقياً
// للأمام. النصان أدناه بنفس ترتيب الصائد.
// ═══════════════════════════════════════════════════════════════════════════
describe('G04 · F01-a2 — الدلالتان متمايزتان وموحدتان بصرياً في extendByNav (word/char)', () => {
  const ID = 'tb:g04';

  it('F01-a2 · «راجع example.com للمزيد» (rtl): word-right 6⇒5 (بداية example.com) بينما char-right 6⇒7 (داخل الجزيرة اللاتينية) — وword-left 6⇒16 (منطقي أمام=بصري يسار)', async () => {
    const text = 'راجع example.com للمزيد';
    const res = await layoutOf(text, 600, 80);
    expect(res.lines.length).toBe(1);

    // الحرفي (بصري): يمين بصري داخل الجزيرة اللاتينية = أمام منطقياً (وحدة واحدة):
    const chR = extendByNav(res, collapseTo(ID, 6), 'right', 'char');
    expect(chR.extent.offset).toBe(7);
    const chL = extendByNav(res, collapseTo(ID, 6), 'left', 'char');
    expect(chL.extent.offset).toBe(5);

    // الكلمي (بصري بعد الرقعة): يمين بصري في RTL = منطقياً للخلف ⇒ حد الكلمة
    // الأصغر من 6 وهو 5 (بداية example.com) — قبل الرقعة كان 'right' الخام
    // يذهب منطقياً للأمام إلى 16 (نفس المفتاح بدلالة معاكسة):
    const wR = extendByNav(res, collapseTo(ID, 6), 'right', 'word', { text });
    expect(wR.extent.offset).toBe(5);
    expect(wR.extent.affinity).toBe('upstream'); // الوصول من جهة يسار الحد المنطقي
    expect(wR.granularity).toBe('word');
    // يسار بصري = منطقياً للأمام ⇒ نهاية example.com عند 16:
    const wL = extendByNav(res, collapseTo(ID, 6), 'left', 'word', { text });
    expect(wL.extent.offset).toBe(16);
    expect(wL.extent.affinity).toBe('downstream');
    // التمايز المطلوب: الكلمي ≠ الحرفي على المفتاح نفسه (حد كلمة مقابل وحدة جرافيم):
    expect(wR.extent.offset).not.toBe(chR.extent.offset);
    expect(wL.extent.offset).not.toBe(chL.extent.offset);
    // قفل الانحدار: 'right' الكلمي لا يعود منطقياً للأمام (كان 16 قبل الرقعة):
    expect(wR.extent.offset).toBeLessThan(6);
  });

  it('F01-a2 · أرقام الصائد الحرفية على «سلام مرحبا دليل»: char-right 6⇒5 (بصري يمين) وword-left 6⇒10 (منطقي أمام=بصري يسار) — word-right 6⇒5 لا 10', async () => {
    const text = 'سلام مرحبا دليل';
    const res = await layoutOf(text, 600, 80);
    expect(res.lines.length).toBe(1);
    // الحرفي بصري يميناً (منطقياً للخلف وحدة): 6→5 — الرقم الحرفي للصائد:
    const chR = extendByNav(res, collapseTo(ID, 6), 'right', 'char');
    expect(chR.extent.offset).toBe(5);
    const chL = extendByNav(res, collapseTo(ID, 6), 'left', 'char');
    expect(chL.extent.offset).toBe(7);
    // الكلمي بعد التوحيد البصري: يمين ⇒ 5 (بداية «مرحبا») · يسار ⇒ 10 (نهايتها):
    const wR = extendByNav(res, collapseTo(ID, 6), 'right', 'word', { text });
    expect(wR.extent.offset).toBe(5);
    const wL = extendByNav(res, collapseTo(ID, 6), 'left', 'word', { text });
    expect(wL.extent.offset).toBe(10);
    // قفل الانحدار الحرفي: قبل الرقعة كان word-right من 6 ⇒ 10 (منطقي أمام)
    // معاكساً char-right ⇒ 5 بالمفتاح نفسه — الآن الاثنان بصريان (كلاهما ≤/≥ 6):
    expect(wR.extent.offset).toBeLessThan(6);
    expect(chR.extent.offset).toBeLessThan(6);
    expect(wL.extent.offset).toBeGreaterThan(6);
  });

  it('F01-a2 · قرار paragraphDir الموثق: فقرة ltr ⇒ word-right من 6 ⇒ 16 («راجع…») و⇒ 10 («سلام…») — المنطقي=البصري هناك', async () => {
    const t23 = 'راجع example.com للمزيد';
    const r23 = await layoutOf(t23, 600, 80);
    const w23 = extendByNav(r23, collapseTo(ID, 6), 'right', 'word', { text: t23, paragraphDir: 'ltr' });
    expect(w23.extent.offset).toBe(16); // في LTR: يمين بصري = أمام منطقي (حد 16)
    const tsalam = 'سلام مرحبا دليل';
    const rs = await layoutOf(tsalam, 600, 80);
    const ws = extendByNav(rs, collapseTo(ID, 6), 'right', 'word', { text: tsalam, paragraphDir: 'ltr' });
    expect(ws.extent.offset).toBe(10); // الرقم الحرفي 10 — على المفتاح الأمامي في ltr
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// §F01-a3 — الأسطر الفارغة داخل التحديد بلا تمييز بصري: selectAll عبر أسطر
// فارغة متتالية كان ينتج **مستطيلين فقط** (الأسطر الفارغة بلا مقاطع فتُقفز)
// — الإصلاح: مستطيل بعرض الشريط الكتابي عند توفر opts.boxOrigin
// (selection.ts:399-413) وبلا boxOrigin يبقى التدهور الموثق (مستطيلان).
// ═══════════════════════════════════════════════════════════════════════════
describe('G04 · F01-a3 — أسطر فارغة متتالية («أب\\n\\n\\n\\nج») داخل selectAll', () => {
  it('F01-a3 · selectAll(7) مع boxOrigin ⇒ 5 مستطيلات تغطي كل الأسطر (شريط كامل [0,200] للفراغات) — لا مستطيلان فقط', async () => {
    const res = await layoutOf('أب\n\n\n\nج', 200, 200, { fontSize: 24 });
    // الأرضية: 5 أسطر — «أب» ثم ثلاثة فارغة ثم «ج» بالبدايات [0,3,4,5,6]:
    expect(res.lines.length).toBe(5);
    expect(res.lines.map((l) => l.logicalStart)).toEqual([0, 3, 4, 5, 6]);
    const bo: HitBoxOrigin = { direction: 'rtl', align: 'start', stripLeft: 0, stripRight: 200 };
    const rects = selectionRects(res, selectAll('tb:g04', 7), { boxOrigin: bo, ascPx: 20, descPx: 6 });
    // مستطيل لكل سطر — ليس مستطيلين (العرض القديم):
    expect(rects.length).toBe(5);
    expect(rects.map((x) => x.line)).toEqual([0, 1, 2, 3, 4]);
    // الأسطر الفارغة الثلاثة: شريط بعرض الكتابة كاملاً [0,200] — الأرقام الحرفية
    // (baselines [25.66,61.66,97.66,133.66,169.66] · ascPx=20/descPx=6):
    const stripY: Array<[number, number]> = [[41.66, 67.66], [77.66, 103.66], [113.66, 139.66]];
    for (let li = 1; li <= 3; li++) {
      const R = rects[li]!;
      expect(R.x0).toBe(0);
      expect(R.x1).toBe(200);
      expect(eq2(R.y0, stripY[li - 1]![0])).toBe(true);
      expect(eq2(R.y1, stripY[li - 1]![1])).toBe(true);
      expect(eq2(R.y0, res.lines[li]!.baselineY - 20)).toBe(true);
      expect(eq2(R.y1, res.lines[li]!.baselineY + 6)).toBe(true);
    }
    // السطران غير الفارغين بحبرهما — الأرقام الحرفية (عرض «أب»=25 · «ج»=15):
    expect(res.lines.map((l) => l.width)).toEqual([25, 0, 0, 0, 15]);
    expect(eq2(rects[0]!.x0, 175)).toBe(true); // «أب» [175,200] (start في rtl: الحافة اليمنى)
    expect(eq2(rects[0]!.x1, 200)).toBe(true);
    expect(eq2(rects[0]!.y0, 5.66)).toBe(true);
    expect(eq2(rects[0]!.y1, 31.66)).toBe(true);
    expect(eq2(rects[4]!.x0, 185)).toBe(true); // «ج» [185,200]
    expect(eq2(rects[4]!.x1, 200)).toBe(true);
    expect(eq2(rects[4]!.y0, 149.66)).toBe(true);
    expect(eq2(rects[4]!.y1, 175.66)).toBe(true);
    // التدهور الموثق (البلا boxOrigin): مستطيلان فقط — عرَض العيب القديم نفسه:
    const bare = selectionRects(res, selectAll('tb:g04', 7), { ascPx: 20, descPx: 6 });
    expect(bare.length).toBe(2);
    expect(bare.map((x) => x.line)).toEqual([0, 4]);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// §F01-b / NEW-16-F01-01 — فراغات الذيل والصدارة: الجذر القائم **في المحرك**
// (layout.ts:741-749: تخطي الصدارة عديمة الحبر + قصّ الذيل عديم الحبر —
// مسجَّل NEW-16-F01-01 على المحرك ولا يُلمس بتجميد ADR-0016) يجعل
// selectAll(len) يمدّ التحديد خارج المدى المغطى فترمي selectionRects
// SELECTION_OFFSET_NOT_COVERED (الثلاثية CRASH-REAL في P16-F01). الإصلاح
// التوافقي (CP1): قصّ المدى إلى التغطية (selection.ts:376-388) — لا رمي
// ومستطيلات المدى المغطى.
// ═══════════════════════════════════════════════════════════════════════════
describe('G04 · F01-b / NEW-16-F01-01 — فراغات الذيل («مرحبا␠␠␠») والصدارة+الذيل («␠␠␠مقدمة␠␠␠») في selectAll', () => {
  it('F01-b · «مرحبا   »: التغطية [0,5) من len=8 (layout.ts:748-749 يقصّ الذيل) — selectAll(8) لا يرمي ويعطي مستطيل الحبر الكامل', async () => {
    const res = await layoutOf('مرحبا   ', 600, 80);
    // أرضية العيب القائم (NEW-16-F01-01): الذيل المبتلع — len=8 > totalLen=5:
    expect('مرحبا   '.length).toBe(8);
    const lastL = res.lines[res.lines.length - 1]!;
    const coverEnd = lastL.logicalStart + lastL.text.length;
    expect(coverEnd).toBe(5); // الوحدات 5..7 خارج كل سطر (جذر المحرك)
    // قبل الرقعة: الرمي SELECTION_OFFSET_NOT_COVERED:8. الآن — لا رمي:
    const rects = selectionRects(res, selectAll('tb:g04', 8));
    expect(rects.length).toBe(1); // مستطيل المدى المغطى [0,5) — حبر «مرحبا» كاملاً
    // الرقم الحرفي: عرض الحبر 41px عند الحافة اليمنى للشريط (start في rtl):
    expect(eq2(rects[0]!.x0, 559)).toBe(true);
    expect(eq2(rects[0]!.x1, 600)).toBe(true);
    expect(eq2(rects[0]!.x1 - rects[0]!.x0, res.lines[0]!.width)).toBe(true);
    expect(eq2(rects[0]!.x1 - rects[0]!.x0, 41)).toBe(true);
    expect(rects[0]!.line).toBe(0);
  });

  it('F01-b · «   مقدمة   »: التغطية [3,8) من len=11 (صدارة 741-743 + ذيل 748-749) — selectAll(11) لا يرمي ويعطي مستطيل المدى المغطى', async () => {
    const res = await layoutOf('   مقدمة   ', 600, 80);
    expect('   مقدمة   '.length).toBe(11);
    expect(res.lines[0]!.logicalStart).toBe(3); // الصدارة مبتلعة (NEW-16-F01-01)
    const coverEnd = res.lines[0]!.logicalStart + res.lines[0]!.text.length;
    expect(coverEnd).toBe(8); // الذيل مبتلع أيضاً
    // لا رمي + مستطيل وحيد للمغطى [3,8) — الرقم الحرفي (حبر «مقدمة» 44px):
    const rects = selectionRects(res, selectAll('tb:g04', 11));
    expect(rects.length).toBe(1);
    expect(eq2(rects[0]!.x0, 556)).toBe(true);
    expect(eq2(rects[0]!.x1, 600)).toBe(true);
    expect(eq2(rects[0]!.x1 - rects[0]!.x0, 44)).toBe(true);
    expect(rects[0]!.line).toBe(0);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// §F03-a — TypeError الخام لطلبات فاسدة البنية في قناة text:layout: قبل
// الرقعة ثلاثة مواقع ترمي TypeError خاماً: (١) req غير كائن ⇒ 'blockId' in
// req (computeTextLayout.ts:123)؛ (٢) req={} ⇒ بناء صدى req.box.w بعد تصنيف
// المحرك؛ (٣) box=null ⇒ validateTextBox يقرأ box[field]. العقد
// (NFR-T4-004): الفشل مصنّف — والاستثناء المسموح الوحيد عائلة NOT_FOUND
// للفرع الثلاثي (موثق E03).
// ═══════════════════════════════════════════════════════════════════════════
describe('G04 · F03-a — حارس مدخل قناة text:layout للطلبات فاسدة البنية', () => {
  // خدمة مشاريع حقيقية (قاعدة مؤقتة) — عائلة NOT_FOUND مصنفة لا TypeError:
  let projects: ProjectService;
  beforeAll(() => {
    const root = mkdtempSync(join(tmpdir(), 'g04-f03-'));
    const appDb = openAppDb(join(root, 'app.db'));
    projects = new ProjectService(appDb, join(root, 'projects'));
  });
  // تبعيات المعالج: الشابِر/السجل الحقيقيان المشتركان أعلاه + المشاريع المؤقتة:
  const deps = () => ({ projects, shaper, fontRegistry });

  it('F03-a · الطلب غير الكائني (null/سلسلة/رقم/مصفوفة) ⇒ invalid مصنّف TEXT_NOT_STRING لا TypeError خام (كلا فرعي الاتحاد)', async () => {
    for (const bad of [null, 'blockId', 42, [1, 2, 3]] as unknown[]) {
      const resp = await computeTextLayout(deps(), bad as TextLayoutRequest);
      expect(resp.layout.kind).toBe('invalid');
      if (resp.layout.kind === 'invalid') {
        expect(resp.layout.issues[0]!.code).toBe('TEXT_NOT_STRING');
        expect(resp.layout.issues[0]!.field).toBe('text');
      }
      expect(resp.box).toEqual({ x: 0, y: 0, w: 0, h: 0 });
      expect(resp.source).toBeNull(); // عقد ipc.ts:180 — النص غير نصي
      expect(resp.engineVersion).toBe(ENGINE_VERSION);
    }
  });

  it('F03-a · الفرع الحر: box=null/مفقود بنص صالح ⇒ invalid مصنّف BOX_NOT_FINITE (كان validateTextBox يقرأ box[field] على null)', async () => {
    for (const req of [{ text: 'مرحبا', box: null }, { text: 'مرحبا' }]) {
      const resp = await computeTextLayout(deps(), req as unknown as TextLayoutRequest);
      expect(resp.layout.kind).toBe('invalid');
      if (resp.layout.kind === 'invalid') {
        expect(resp.layout.issues[0]!.code).toBe('BOX_NOT_FINITE');
        expect(resp.layout.issues[0]!.field).toBe('box');
      }
      expect(resp.source).toBeNull();
    }
    // السليم لا يُحجب بالحارس (فرع حر حقيقي عبر المحرك):
    const good = await computeTextLayout(deps(), {
      text: 'مرحبا',
      style: { fontSize: 20, direction: 'rtl', align: 'start', autofit: false },
      box: { w: 600, h: 80 },
    });
    expect(good.layout.kind).toBe('ok');
    expect(good.box).toEqual({ x: 0, y: 0, w: 600, h: 80 });
    expect(good.source).not.toBeNull();
  });

  it('F03-a · الفرع الثلاثي الفاسد (معرفات مجهولة/أنواع خاطئة/null) ⇒ عائلة NOT_FOUND المصنفة — صفر TypeError خام', async () => {
    const cases: unknown[] = [
      { projectId: 'لا-شيء', pageId: 'pg1', blockId: 'tb:1' }, // مشروع مجهول
      { projectId: 42, pageId: 'pg1', blockId: 'tb:1' }, // نوع خاطئ (رقم)
      { projectId: null, pageId: null, blockId: null }, // مفاتيح حاضرة بقيم معدومة (F-03-6)
    ];
    for (const req of cases) {
      let err: unknown;
      try {
        await computeTextLayout(deps(), req as TextLayoutRequest);
      } catch (e) {
        err = e;
      }
      expect(err).toBeInstanceOf(Error);
      expect((err as Error).message).toMatch(/NOT_FOUND/); // مصنّف لا TypeError خام
      expect(err).not.toBeInstanceOf(TypeError);
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// §F04-4 — zoom القديم محبوساً في closure مستمع السحب: جلسة تفتح عند zoom=1
// ثم setZoom(2) وسطها ⇒ mousedown (من رندر حديث) يضرب المرسي الصحيح بينما
// mousemove (مسجل مرة واحدة بuseEffect[editing]) كان يحسب localLayoutX
// بzoom=1 ⇒ التحديد [2,23) بدل [16,23) — 14 وحدة زائفة (قياس F04/ص15 على
// «راجع example.com للمزيد»). الإصلاح: قراءة zoom لحظة الحدث من
// useStore.getState() (TextLayerEditable.tsx:295-310).
//
// **المستوى**: منطق نقي هنا (المكوّن ‎.tsx خارج نوعية node-config — انظر
// التنويه أعلى الملف): مرآة موثقة لتخطيط المسودة (TextLayerEditable.tsx:
// 82-218 — نموذج حاضنة D07: CHAR_W=8 لكل وحدة UTF-16، غليف لكل جرافيم،
// المقاطع بصرية متصاعدة) + مرآة معادلة localLayoutX في فرع jsdom
// (getBoundingClientRect أصفار ⇒ left = bbox.x × z). الأرقام الحرفية
// للصائد: layoutX=54 (صحيح) مقابل 168 (قديم) ⇒ off 16 مقابل off 2.
// ملاحظة أمانة: مستوى jsdom القائم يغطي عقد zoom×المؤشر (ح13 في
// in-canvas-editing: المؤشر يتبع ×2) لكن **ليس** سحب التحديد بعد setZoom
// وسط الجلسة — توصية مسجَّلة للوحة السطح؛ هنا يقفل قرار القراءة اللحظية
// (نضارة useStore.getState().zoom) + معادلة التحويل/الإصابة بأرقام الصائد.
// ═══════════════════════════════════════════════════════════════════════════
describe('G04 · F04-4 — سحب تحديد مع setZoom في منتصف الجلسة: zoom يُقرأ لحظة الحدث', () => {
  const CHAR_W = 8; // مرآة CHAR_W (TextLayerEditable.tsx:91 — نموذج D07)

  /** مرآة buildDraftLayout لسطر واحد rtl (TextLayerEditable.tsx:164-218) */
  function draftLayout(text: string, fontSize = 18, lineHeight = 1.6): { lay: OkOutcome; baselineY: number } {
    // ── مرآة splitRuns (TextLayerEditable.tsx:113-149): عربي R · لاتيني L ·
    //    المحايد N1/N2 — بين قويين متحدين اتجاههما وإلا أساس الفقرة (rtl) ──
    const isR = (c: number) =>
      (c >= 0x0600 && c <= 0x06ff) || (c >= 0x0750 && c <= 0x077f) ||
      (c >= 0x08a0 && c <= 0x08ff) || (c >= 0xfb50 && c <= 0xfdff) || (c >= 0xfe70 && c <= 0xfeff);
    const isL = (c: number) => (c >= 0x41 && c <= 0x5a) || (c >= 0x61 && c <= 0x7a);
    const cls = [...text].map((ch) => {
      const c = ch.codePointAt(0)!;
      return isR(c) ? 'R' : isL(c) ? 'L' : 'N';
    });
    const n = text.length;
    const resolved: ('R' | 'L')[] = new Array(n);
    let i = 0;
    while (i < n) {
      if (cls[i] !== 'N') {
        resolved[i] = cls[i] as 'R' | 'L';
        i++;
        continue;
      }
      let j = i;
      while (j < n && cls[j] === 'N') j++;
      const prev = i > 0 ? resolved[i - 1] : null;
      let next: 'R' | 'L' | null = null;
      for (let k = j; k < n; k++) {
        if (cls[k] !== 'N') { next = cls[k] as 'R' | 'L'; break; }
      }
      const dir: 'R' | 'L' = prev !== null && next !== null && prev === next ? prev : 'R';
      for (let k = i; k < j; k++) resolved[k] = dir;
      i = j;
    }
    const runs: Array<{ start: number; end: number; dir: 'rtl' | 'ltr' }> = [];
    let s = 0;
    for (let k = 1; k <= n; k++) {
      if (k === n || resolved[k] !== resolved[s]) {
        runs.push({ start: s, end: k, dir: resolved[s] === 'R' ? 'rtl' : 'ltr' });
        s = k;
      }
    }
    const visRuns = [...runs].reverse(); // مرآة UAX#9 L2 لأساس rtl
    const bounds = graphemeBoundaries(text);
    const clusters: Array<{ start: number; end: number }> = [];
    for (let i = 0; i + 1 < bounds.length; i++) clusters.push({ start: bounds[i]!, end: bounds[i + 1]! });
    const glyphs: PositionedGlyph[] = [];
    const segments: LineLayout['segments'] = [];
    let pen = 0;
    for (const vr of visRuns) {
      const cis = clusters.map((c, ci) => ({ c, ci })).filter(({ c }) => c.start >= vr.start && c.start < vr.end).map(({ ci }) => ci);
      if (cis.length === 0) continue;
      const ordered = vr.dir === 'rtl' ? [...cis].reverse() : cis;
      const segX = pen;
      for (const ci of ordered) {
        const c = clusters[ci]!;
        const adv = (c.end - c.start) * CHAR_W;
        glyphs.push({ x: pen, y: 0, gid: 1, absCluster: c.start, advance: adv });
        pen += adv;
      }
      segments.push({ text: text.slice(vr.start, vr.end), x: segX, width: pen - segX, dir: vr.dir });
    }
    const line: LineLayout = {
      glyphs, segments, width: pen, baselineY: fontSize * lineHeight,
      fontSize, text, logicalStart: 0,
    };
    return { lay: { lines: [line], fontSize, overflow: false, heightPx: fontSize * lineHeight, kind: 'ok' }, baselineY: fontSize * lineHeight };
  }

  /** مرآة localLayoutX في فرع jsdom (TextLayerEditable.tsx:295-310): left = bbox.x×z */
  const localLayoutX = (clientX: number, z: number, bboxX: number) => (clientX - bboxX * z) / z;
  const asHit = (h: { offset: number; affinity: 'upstream' | 'downstream' }): HitResult =>
    ({ blockId: 'tb:g04', offset: h.offset, affinity: h.affinity });

  it('F04-4 · setZoom(2) وسط الجلسة: mousedown@128 ⇒ off 23 وmousemove@228 بzoom اللحظي ⇒ layoutX=54 ⇒ off 16 ⇒ التحديد [16,23) لا [2,23)', async () => {
    const text = 'راجع example.com للمزيد';
    const { lay, baselineY } = draftLayout(text);
    expect(lay.lines[0]!.width).toBe(184); // 23 وحدة × 8 — أرضية المرآة (نموذج D07)

    // (١) نضارة القراءة التي يقوم عليها الإصلاح (TextLayerEditable.tsx:302):
    useStore.setState({ zoom: 1 }); // الجلسة تفتح عند zoom=1
    useStore.getState().setZoom(2); // تغيير برمجي وسط الجلسة (عقد ح13)
    expect(useStore.getState().zoom).toBe(2);

    // (٢) mousedown بعد التكبير (رندر حديث ⇒ zoom=2): clientX=128 ⇒ layoutX=4 ⇒ off 23:
    const anchorX = localLayoutX(128, useStore.getState().zoom, 60); // bbox.x=60 (زرع نمط plant)
    expect(anchorX).toBe(4);
    const anchorHit = hitTest(lay, anchorX, baselineY);
    expect(anchorHit.offset).toBe(23); // أقصى يسار بصري = النهاية المنطقية (rtl)

    // (٣) mousemove بzoom اللحظي (الإصلاح — يُقرأ عند الحدث لا عند التسجيل):
    const moveX = localLayoutX(228, useStore.getState().zoom, 60);
    expect(moveX).toBe(54); // الرقم الحرفي للصائد
    const moveHit = hitTest(lay, moveX, baselineY);
    expect(moveHit.offset).toBe(16); // حد الاتجاه (نهاية الجزيرة اللاتينية)
    const sel = updateFromDrag(asHit(anchorHit), { ...moveHit, blockId: 'tb:g04' });
    expect(logicalRange(sel)).toEqual({ start: 16, end: 23 }); // التحديد الصحيح

    // (٤) التباين الحرفي (لماذا يعضّ الاختبار): المفسد القديم — zoom محبوس عند
    // التسجيل (1) ⇒ layoutX=168 ⇒ off 2 ⇒ [2,23) — 14 وحدة زائفة (قياس F04/ص15):
    const staleX = localLayoutX(228, 1, 60);
    expect(staleX).toBe(168);
    const staleHit = hitTest(lay, staleX, baselineY);
    expect(staleHit.offset).toBe(2);
    const staleSel = updateFromDrag(asHit(anchorHit), { ...staleHit, blockId: 'tb:g04' });
    expect(logicalRange(staleSel)).toEqual({ start: 2, end: 23 });
    expect(logicalRange(sel).start - logicalRange(staleSel).start).toBe(14); // الانحراف المقيس

    // (٥) استعادة zoom للعزل:
    useStore.getState().setZoom(1);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// §F06-3 — حارس الطول على سطح التحرير: نص 10003 عند الالتزام كان يدخل المتجر
// **صامتاً** (الحد 10000 لا يُكتشف إلا عند طلب التخطيط لاحقاً — TEXT_TOO_LONG
// مصنّفاً). الإصلاح: نقطة التزام موحدة commitText (TextLayerEditable.tsx:
// 411-428) ترفض بtoast مخنوق (editor.textTooLong) — لا دخول صامت.
//
// **المستوى**: منطق الحارس بمعزل (المكوّن ‎.tsx خارج نوعية node-config —
// التنويه أعلى الملف): (١) الثابت الحرفي؛ (٢) مرآة شرط الرفض نفسه
// (v.length > TEXT_MAX_LENGTH) برسالة i18n نفسها؛ (٣) بوابة القناة عند
// المحرك (10000 مقبول / 10001 مرفوض مصنّفاً) — عقد الحد الموحد الذي يحرسه
// السطح. ملاحظة أمانة: حالة السطح الحرفية (10003 عبر onChange ⇒ صفر كتابة
// في المتجر + toast) غير مجسَّدة بعد في اختبارات jsdom القائمة
// (in-canvas-editing) — توصية مسجَّلة للوحة السطح؛ هذا الملف يقفل عقد
// الحارس القابل للعزل عند node-config.
// ═══════════════════════════════════════════════════════════════════════════
describe('G04 · F06-3 — حارس الطول (TEXT_MAX_LENGTH) عند الالتزام: رفض موثق لا دخول صامت', () => {
  it('F06-3 · 10003 ⇒ مرفوض معلَناً (رسالة الحد) و10000 ⇒ مقبول — والقناة تصنف 10001 invalid/TEXT_TOO_LONG', async () => {
    // (١) الثابت الحرفي (validation.ts:57):
    expect(TEXT_MAX_LENGTH).toBe(10_000);
    // (٢) مرآة حارس commitText (TextLayerEditable.tsx:416 — نفس الثابت والمقارنة):
    const lenGuard = (v: string): { rejected: boolean; toastAr: string | null } =>
      v.length > TEXT_MAX_LENGTH
        ? { rejected: true, toastAr: t('editor.textTooLong', 'ar') }
        : { rejected: false, toastAr: null };
    const g10003 = lenGuard('م'.repeat(10003)); // مشهد الصائد (9998+تركيب 5)
    expect(g10003.rejected).toBe(true); // لا دخول صامت
    expect(g10003.toastAr).toContain('10000'); // الرفض موثق برسالة الحد
    expect(g10003.toastAr).toContain('مرفوض');
    expect(lenGuard('م'.repeat(10000)).rejected).toBe(false); // الحد شامل: 10000 مقبول
    expect(lenGuard('م'.repeat(9998 + 2)).rejected).toBe(false); // 10000 بالضبط عبر التركيب
    // (٣) بوابة القناة (المصدر الموثق للحد — F03 قاس 10000=ok/10001=invalid):
    const over = await engine.layout('م'.repeat(10001), { w: 100, h: 20000 }, STYLE);
    expect(over.kind).toBe('invalid');
    if (over.kind === 'invalid') {
      expect(over.issues.some((i) => i.code === 'TEXT_TOO_LONG')).toBe(true);
    }
    const atLimit = await engine.layout('م'.repeat(10000), { w: 100, h: 20000 }, STYLE);
    expect(atLimit.kind).toBe('ok'); // سقف الحد نفسه يمر بالقناة — الحارس السطحي هو خط الدفاع
  });
});
