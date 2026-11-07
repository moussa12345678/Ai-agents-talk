// @vitest-environment jsdom
// اختبار الواجهة (jsdom): جسر المعاينة fx:v1 + تسجيل الخطوط — P17-R2
// (FR-T4-014 «تكامل العرض» · قرارات D1/D5/D6/D7 — بنمط tests/ui/app.test.tsx
// وtests/ui/mixed-preview.test.tsx حرفياً في المحاكاة والزرع والعرض).
// ـــــــــــــــــــــــــــــــــــــ────────────────────────────────────────
// التغطية:
//  1-5) FxPreviewLayer مباشرة: ok⇒img (+موقع/pointer-events/alt) · neutral⇒null ·
//       ok:false⇒null بلا رمي (مع تحذير واحد) · الفك⇒إبطال URL مرة واحدة (D1) ·
//       تغيير الطلب⇒إبطال القديم واستخدام الجديد · رفض القناة⇒fallback ·
//       اتحاد الرحلات المتطابقة (خريطة الوحدة — D6 البسيطة).
//  6)   fontLoader في jsdom (بلا FontFace): تدهور موثّق بلا رمي + ensureFont=false.
//  7)   fontLoader بموك FontFace مزروع: التسجيل الفعلي + تحويل المتزامنات +
//       ensureBundledFonts (eager فقط — SC كسول لا يُقرأ).
//  8)   دخان EditorWorkspace: كتلة محددة بكومة غير محايدة + رد ok ⇒ الصورة فوق
//       تقريب CSS (الأصل موجود) + شارة الجسر · بلا كومة ⇒ لا صورة ولا نداء ·
//       رد محايد ⇒ احتياط CSS معلَن · الخطوط الجاهزة بشارة fontsReady.
// ملاحظة: URL.createObjectURL موجودة فعلاً في هذه البيئة (blob:nodedata:…) لكن
// تُجوَّس حتمياً (vi.spyOn) لعناوين قابلة للتثبيت وتتبّع الإبطال — معيار D1.
import { describe, expect, it, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { FxPreviewLayer } from '@renderer/editor/FxPreviewLayer';
import type { FxPreviewLayerProps } from '@renderer/editor/FxPreviewLayer';
import { ensureBundledFonts, ensureFont, listFonts } from '@renderer/fonts/fontLoader';
import { EditorWorkspace } from '@renderer/app/EditorWorkspace';
import { useStore } from '@renderer/state/store';
import { DEFAULT_TEXT_STYLE } from '@shared/domain/types';
import type { TextStyle, TextBlock, Layer, Page, ProjectMeta } from '@shared/domain/types';
import type { FxRenderRequest, FxRenderResponse, FontsListEntry, FontsReadResult } from '@shared/contracts/ipc';

// ── محاكاة كاملة لواجهة IPC (لا إلكترون هنا) — mixed-preview.test.tsx:24-76 حرفياً
// + الأعضاء الثلاثة الجديدة تحت الاختبار (fxRender/fontsList/fontsRead). ──
const settings = {
  locale: 'ar' as const,
  autonomy: 'manual' as const,
  budgetUsd: null,
  maxRequestsPerRun: null,
  defaultMode: 'editing' as const,
  devMockProvider: true,
  digitPolicy: 'preserve' as const,
};

const noop = () => {};

/** PNG زائف حتمي — توقيع الملف فقط (المحتوى لا يُفكّ في jsdom) */
const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);

const okResp = (): FxRenderResponse => ({
  fxVersion: 'fx:v1',
  engineVersion: 'test',
  ok: true,
  neutral: false,
  png: PNG_BYTES,
  svg: '<svg/>',
  width: 360,
  height: 140,
  box: { x: 60, y: 60, w: 360, h: 140 },
  issues: [],
});
const neutralResp = (): FxRenderResponse => ({ ...okResp(), neutral: true, png: new Uint8Array(0), svg: '' });
const failResp = (): FxRenderResponse => ({
  ...okResp(),
  ok: false,
  png: new Uint8Array(0),
  svg: '',
  issues: [{ code: 'FX_RENDER_FAILED', field: 'style' }],
});

const FONTS_LIST: FontsListEntry[] = [
  { family: 'Noto Naskh Arabic', file: 'NotoNaskhArabic-Regular.ttf', source: 'bundled', bytes: 307592, eager: true },
  { family: 'Noto Sans Arabic', file: 'NotoSansArabic-Regular.ttf', source: 'bundled', bytes: 844676, eager: true },
  { family: 'Noto Sans SC', file: 'NotoSansSC-Regular.otf', source: 'bundled', bytes: 10595936, eager: false },
];

const fontsReadOk = (family: string): FontsReadResult => ({
  ok: true,
  family,
  file: 'x.ttf',
  source: 'bundled',
  bytes: new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]),
});

const fxRenderMock = vi.fn(async (_req: FxRenderRequest): Promise<FxRenderResponse> => okResp());
const fontsListMock = vi.fn(async (): Promise<FontsListEntry[]> => FONTS_LIST);
const fontsReadMock = vi.fn(async (family: string): Promise<FontsReadResult> => fontsReadOk(family));

;(globalThis as any).window = globalThis;
;(globalThis as any).zenith = {
  appInfo: async () => ({ version: 'test', platform: 'linux', fontsDir: '/fonts' }),
  settingsGet: async () => settings,
  settingsSet: async (patch: any) => ({ ...settings, ...patch }),
  projectsList: async () => [],
  projectCreate: async () => ({ id: 'p1', name: 'مشروع', dirPath: '/tmp/p1', createdAt: '', updatedAt: '', mode: 'editing', sourceLang: 'ja', targetLang: 'ar', autonomy: 'manual', revision: 0 }),
  projectOpen: async () => ({ project: {}, chapters: [], pages: [] }),
  projectSave: async () => ({ revision: 1 }),
  projectClose: async () => {},
  projectBackup: async () => ({ file: '/tmp/b.zip' }),
  projectSetMode: async () => {},
  chapterList: async () => [],
  pageList: async () => [],
  pageGet: async () => ({ page: {}, layers: [], textBlocks: [], regions: [], masks: [] }),
  pageUpdateState: async () => {},
  textImport: async () => ({ applied: 0 }),
  effectsValidate: async () => ({ ok: true, errors: [] }),
  historyPush: async () => {},
  historyList: async () => [],
  historyApply: async () => {},
  providersList: async () => [],
  providerUpsert: async (c: any) => c,
  providerDelete: async () => {},
  providerSetKey: async () => ({ hasKey: true }),
  providerTest: async () => ({ ok: true, message: '' }),
  usageList: async () => [],
  pipelineRun: async () => ({}),
  pipelineControl: async () => ({}),
  jobsList: async () => [],
  agentCommand: async () => ({ parsed: { intent: 'unknown', scope: 'page', params: {} } }),
  agentControl: async () => ({}),
  agentState: async () => ({}),
  exportRun: async () => ({}),
  // P17-R2: الأعضاء تحت الاختبار — موكات قابلة للعدّ والتحكم
  fxRender: fxRenderMock,
  fontsList: fontsListMock,
  fontsRead: fontsReadMock,
  on: () => () => {},
};

// React 19 act
;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

// ── تجويس URL حتمياً (D1): عناوين mock-N قابلة للتثبيت + تتبّع الإبطال ──
const createdUrls: string[] = [];
const revokedUrls: string[] = [];
let lastBlob: unknown = null;
let urlSeq = 0;

beforeEach(() => {
  vi.clearAllMocks(); // عدّادات الموكات فقط — التطبيقات الافتراضية تبقى
  urlSeq = 0;
  createdUrls.length = 0;
  revokedUrls.length = 0;
  lastBlob = null;
  vi.spyOn(URL, 'createObjectURL').mockImplementation(((blob: Blob) => {
    lastBlob = blob;
    const u = `blob:mock-${++urlSeq}`;
    createdUrls.push(u);
    return u;
  }) as typeof URL.createObjectURL);
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(((u: string) => {
    revokedUrls.push(u);
  }) as typeof URL.revokeObjectURL);
});

afterEach(() => {
  vi.restoreAllMocks();
});

async function settle(ms = 30): Promise<void> {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
}

// ── عرض FxPreviewLayer مباشرة (الاختبارات 1-5) ──────────────────────────────
function fxProps(over: Partial<FxPreviewLayerProps> & { blockId: string }): FxPreviewLayerProps {
  return {
    blockId: over.blockId,
    fxRequest: over.fxRequest ?? { projectId: 'p1', pageId: 'pg1', blockId: over.blockId },
    box: over.box ?? { x: 40, y: 60, w: 320, h: 240 },
    zoom: over.zoom ?? 1,
    visible: over.visible ?? true,
    onResult: over.onResult,
  };
}

function renderFx(over: Partial<FxPreviewLayerProps> & { blockId: string }): { div: HTMLDivElement; root: ReturnType<typeof createRoot>; props: FxPreviewLayerProps } {
  const div = document.createElement('div');
  document.body.appendChild(div);
  const root = createRoot(div);
  const props = fxProps(over);
  act(() => {
    root.render(React.createElement(FxPreviewLayer, props));
  });
  return { div, root, props };
}

// ── 1-7) FxPreviewLayer مباشرة ───────────────────────────────────────────────
describe('FxPreviewLayer (jsdom) — جسر fx:v1 المرحلي ب', () => {
  beforeAll(() => {
    vi.spyOn(console, 'error').mockImplementation(noop);
  });

  it('رد ok غير محايد ⇒ صورة data-testid بمواصفات الد1 (موقع ×zoom · pointer-events:none · alt المحرك)', async () => {
    const { div, root } = renderFx({ blockId: 'tb-ok' });
    await settle();
    const img = div.querySelector<HTMLImageElement>('[data-testid="fx-preview-img"]');
    expect(img).toBeTruthy();
    expect(createdUrls.length).toBe(1); // createObjectURL استُدعي مرة واحدة
    expect(lastBlob).toBeInstanceOf(Blob); // بـBlob من بايتات PNG
    expect(img!.getAttribute('src')).toBe(createdUrls[0]);
    expect(img!.style.pointerEvents).toBe('none');
    expect(img!.draggable).toBe(false);
    expect(img!.alt).toBe('معاينة التأثيرات (محرك)'); // editor.fxPreviewEngine (ar)
    // مواصفات الموقع (فضاء الصفحة ×zoom=1): نفس معادلة TextLayerEditable
    expect(img!.style.left).toBe('40px');
    expect(img!.style.top).toBe('60px');
    expect(img!.style.width).toBe('320px');
    expect(img!.style.height).toBe('240px');
    expect(fxRenderMock).toHaveBeenCalledWith({ projectId: 'p1', pageId: 'pg1', blockId: 'tb-ok' });
    act(() => { root.unmount(); });
    div.remove();
  });

  it('رد محايد ⇒ لا صورة ولا createObjectURL — تقريب CSS يبقى العرض', async () => {
    fxRenderMock.mockResolvedValueOnce(neutralResp());
    const { div, root } = renderFx({ blockId: 'tb-neutral' });
    await settle();
    expect(div.querySelector('[data-testid="fx-preview-img"]')).toBeNull();
    expect(createdUrls.length).toBe(0);
    expect(revokedUrls.length).toBe(0);
    act(() => { root.unmount(); });
    div.remove();
  });

  it('رد ok:false ⇒ لا صورة ولا رمي — تحذير وحدة واحدة بالمسائل', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(noop);
    fxRenderMock.mockResolvedValueOnce(failResp());
    const { div, root } = renderFx({ blockId: 'tb-fail' });
    await settle();
    expect(div.querySelector('[data-testid="fx-preview-img"]')).toBeNull();
    expect(createdUrls.length).toBe(0);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(String(warnSpy.mock.calls[0]?.[0])).toContain('tb-fail');
    warnSpy.mockRestore();
    act(() => { root.unmount(); });
    div.remove();
  });

  it('الفك ⇒ revokeObjectURL مرة واحدة بالضبط على URL المُنشأ (معيار D1 الصلب)', async () => {
    const { div, root } = renderFx({ blockId: 'tb-unmount' });
    await settle();
    expect(createdUrls).toEqual(['blob:mock-1']);
    expect(revokedUrls).toEqual([]); // قبل الفك: صفر إبطالات
    act(() => { root.unmount(); });
    div.remove();
    expect(revokedUrls).toEqual(['blob:mock-1']); // مرة واحدة بالضبط
    expect(revokedUrls.filter((u) => u === 'blob:mock-1')).toHaveLength(1);
  });

  it('تغيير الطلب (blockId) ⇒ إبطال URL القديم واستخدام الجديد', async () => {
    const { div, root, props } = renderFx({ blockId: 'tb-a' });
    await settle();
    expect(div.querySelector('[data-testid="fx-preview-img"]')!.getAttribute('src')).toBe('blob:mock-1');
    // إعادة العرض بنفس الجذر بكتلة مغايرة — التوقيع يتغير فتُعاد الرحلة
    act(() => {
      root.render(React.createElement(FxPreviewLayer, { ...props, blockId: 'tb-b', fxRequest: { projectId: 'p1', pageId: 'pg1', blockId: 'tb-b' } }));
    });
    await settle();
    expect(revokedUrls).toEqual(['blob:mock-1']); // القديم أُبطل (D1)
    const img2 = div.querySelector<HTMLImageElement>('[data-testid="fx-preview-img"]');
    expect(img2).toBeTruthy();
    expect(img2!.getAttribute('src')).toBe('blob:mock-2'); // الجديد مستعمل
    expect(fxRenderMock).toHaveBeenCalledTimes(2);
    expect(fxRenderMock.mock.calls[1]![0]).toEqual({ projectId: 'p1', pageId: 'pg1', blockId: 'tb-b' });
    act(() => { root.unmount(); });
    div.remove();
    expect(revokedUrls).toEqual(['blob:mock-1', 'blob:mock-2']); // والجديد عند الفك
  });

  it('رفض القناة (invoke يرفض) ⇒ fallback صامت بلا رمي — CSS يبقى', async () => {
    fxRenderMock.mockRejectedValueOnce(new Error('ipc down'));
    const { div, root } = renderFx({ blockId: 'tb-reject' });
    await settle();
    expect(div.querySelector('[data-testid="fx-preview-img"]')).toBeNull();
    expect(createdUrls.length).toBe(0);
    act(() => { root.unmount(); });
    div.remove();
  });

  it('رحلتان بتوقيع متطابق جارتان ⇒ نداء fx:v1 واحد (اتحاد الرحلات — D6 البسيطة)', async () => {
    const req: FxRenderRequest = { projectId: 'p1', pageId: 'pg1', blockId: 'tb-shared' };
    const div = document.createElement('div');
    document.body.appendChild(div);
    const root = createRoot(div);
    act(() => {
      root.render(
        React.createElement(
          'div',
          null,
          React.createElement(FxPreviewLayer, { blockId: 'tb-shared', fxRequest: req, box: { x: 0, y: 0, w: 10, h: 10 }, zoom: 1, visible: true }),
          React.createElement(FxPreviewLayer, { blockId: 'tb-shared', fxRequest: { ...req }, box: { x: 0, y: 40, w: 10, h: 10 }, zoom: 1, visible: true }),
        ),
      );
    });
    await settle();
    expect(fxRenderMock).toHaveBeenCalledTimes(1); // رحلة واحدة للرتين
    expect(div.querySelectorAll('[data-testid="fx-preview-img"]').length).toBe(2); // صورتان بعنوانين مستقلين
    expect(createdUrls.length).toBe(2);
    act(() => { root.unmount(); });
    div.remove();
    expect(revokedUrls.sort()).toEqual(['blob:mock-1', 'blob:mock-2'].sort());
  });
});

// ── 6) fontLoader: التدهور الموثّق في jsdom (بلا FontFace) ────────────────────
describe('fontLoader في jsdom (بلا FontFace) — التدهور الموثّق', () => {
  it('ensureBundledFonts ⇒ نتيجة متدهورة بلا رمي: eager في failed وصفر تسجيل', async () => {
    // فرضية الاختبار نفسها: البيئة الحية بلا FontFace/document.fonts
    expect(typeof FontFace === 'undefined' || !(document as unknown as { fonts?: unknown }).fonts).toBe(true);
    const r = await ensureBundledFonts(); // لا throws
    expect(r).toEqual({
      registered: [],
      failed: ['Noto Naskh Arabic', 'Noto Sans Arabic'], // SC كسول لا يُذكر (لا يُحمَّل هنا أصلاً)
    });
    expect(fontsListMock).toHaveBeenCalledTimes(1);
    expect(fontsReadMock).not.toHaveBeenCalled(); // حارس البيئة يسبق القراءة — صفر حمولات
  });

  it('ensureFont ⇒ false بلا رمي وبلا قراءة (حارس البيئة) — listFonts يمر كما هو', async () => {
    const ok = await ensureFont('Noto Sans SC');
    expect(ok).toBe(false);
    expect(fontsReadMock).not.toHaveBeenCalled();
    const list = await listFonts();
    expect(list.map((e) => e.family)).toEqual(['Noto Naskh Arabic', 'Noto Sans Arabic', 'Noto Sans SC']);
  });
});

// ── 7) fontLoader: المسار الفعلي بموك FontFace مزروع ─────────────────────────
describe('fontLoader بموك FontFace مزروع — التسجيل الحي', () => {
  const addedFaces: Array<{ family: string; src: unknown }> = [];

  beforeEach(() => {
    addedFaces.length = 0;
    // زرع قدرة التسجيل: FontFace وهمية تُسجَّل أحمالها + document.fonts.add
    (globalThis as unknown as Record<string, unknown>).FontFace = class FakeFontFace {
      family: string;
      src: unknown;
      constructor(family: string, src: unknown) {
        this.family = family;
        this.src = src;
      }
      load(): Promise<FakeFontFace> {
        return Promise.resolve(this);
      }
    };
    (document as unknown as Record<string, unknown>).fonts = {
      add: (f: { family: string; src: unknown }) => addedFaces.push(f),
    };
  });

  afterEach(() => {
    // استرجاع البيئة الأصلية (jsdom بلا القدرة) — الموك كان ملك هذا الوصف فقط
    delete (globalThis as unknown as Record<string, unknown>).FontFace;
    delete (document as unknown as Record<string, unknown>).fonts;
  });

  it('ensureFont (كسول SC) ⇒ true + قراءة fonts:read + تسجيل باسم العائلة الحقيقي (لا استعارة — D5)', async () => {
    const ok = await ensureFont('Noto Sans SC');
    expect(ok).toBe(true);
    expect(fontsReadMock).toHaveBeenCalledWith('Noto Sans SC');
    expect(addedFaces.length).toBe(1);
    expect(addedFaces[0]!.family).toBe('Noto Sans SC'); // الاسم الحقيقي من السرد
    expect(addedFaces[0]!.src).toBeInstanceOf(Uint8Array); // البايتات مباشرة — لا blob URL
  });

  it('طلبان متزامنان على العائلة نفسها ⇒ رحلة قراءة واحدة (تحويل المتزامنات)', async () => {
    const p1 = ensureFont('Noto Sans Arabic');
    const p2 = ensureFont('Noto Sans Arabic'); // قبل حل الأول — يتشارك الرحلة
    expect(await p1).toBe(true);
    expect(await p2).toBe(true);
    expect(fontsReadMock).toHaveBeenCalledTimes(1);
  });

  it('ensureBundledFonts ⇒ المندفعة مسجَّلة والكسولة (SC 10.6MB) لم تُقرأ', async () => {
    const r = await ensureBundledFonts();
    expect(r.registered.sort()).toEqual(['Noto Naskh Arabic', 'Noto Sans Arabic']);
    expect(r.failed).toEqual([]);
    // SC كسول: صفر نداءات قراءة عبر المسار المندفع كله
    expect(fontsReadMock).not.toHaveBeenCalledWith('Noto Sans SC');
  });
});

// ── 8) دخان EditorWorkspace — التكامل الأدنى (D7) ────────────────────────────
describe('دخان EditorWorkspace — جسر fx + الخطوط (D5/D7)', () => {
  beforeAll(() => {
    vi.spyOn(console, 'error').mockImplementation(noop);
  });

  const PROJECT: ProjectMeta = { id: 'p1', name: 'مشروع الجسر', dirPath: '/tmp/p1', createdAt: '', updatedAt: '', mode: 'editing', sourceLang: 'ja', targetLang: 'ar', autonomy: 'manual', revision: 0 };
  const PAGE: Page = { id: 'pg1', chapterId: 'ch1', order: 0, fileName: 'p001.png', originalPath: '/tmp/p1/pages/p001.png', width: 1200, height: 1800, hash: 'h', mode: 'editing', status: 'imported' };

  /** كومة حدّ غير محايدة (بوابة العقد: hex + widthPx∈[0.5,64]) */
  const OUTLINE_STACK = { effects: [{ kind: 'outline', color: '#111111', widthPx: 2 }], rotationDeg: 0, scale: 1 };

  function plant(withEffects: boolean): TextBlock[] {
    const layers: Layer[] = [];
    const textBlocks: TextBlock[] = [];
    const style: Record<string, unknown> = { ...DEFAULT_TEXT_STYLE };
    if (withEffects) style.effects = OUTLINE_STACK; // تقاطع موضعي — نمط TextLayerEditable.tsx:72
    layers.push({ id: 'L1', pageId: 'pg1', kind: 'text', name: 'نص 1', order: 10, visible: true, opacity: 1, origin: 'user', bbox: { x: 60, y: 60, w: 360, h: 140 } });
    textBlocks.push({ id: 'tb:L1', layerId: 'L1', regionId: null, text: 'مرحبا بالجسر', style: style as unknown as TextStyle, renderedAt: null });
    useStore.setState({
      currentProject: PROJECT, pages: [PAGE], currentPageId: 'pg1',
      layers, textBlocks, regions: [], masks: [],
      selectedLayerId: null, zoom: 1, tab: 'editor', locale: 'ar',
    });
    return textBlocks;
  }

  function renderWorkspace(): { div: HTMLDivElement; root: ReturnType<typeof createRoot> } {
    const div = document.createElement('div');
    document.body.appendChild(div);
    const root = createRoot(div);
    act(() => {
      root.render(React.createElement(EditorWorkspace));
    });
    return { div, root };
  }

  it('كتلة محددة بكومة غير محايدة + رد ok ⇒ صورة المحرك فوق الأصل + شارة الجسر', async () => {
    const blocks = plant(true);
    useStore.setState({ selectedLayerId: blocks[0]!.layerId });
    const { div, root } = renderWorkspace();
    await settle();
    // الأصل حيّ (تقريب CSS لم يُمسّ — D7) والجسر فوقه
    expect(div.querySelector<HTMLElement>('.text-layer')).toBeTruthy();
    const img = div.querySelector<HTMLImageElement>('[data-testid="fx-preview-img"]');
    expect(img).toBeTruthy();
    expect(fxRenderMock).toHaveBeenCalledWith({ projectId: 'p1', pageId: 'pg1', blockId: blocks[0]!.id });
    expect(img!.getAttribute('src')).toBe(createdUrls[0]);
    expect(img!.style.pointerEvents).toBe('none');
    // الشريط: مفتاح fxBridgeActive حي
    expect(div.querySelector('[data-testid="fx-bridge-active"]')).toBeTruthy();
    expect(div.textContent).toContain('جسر رندر المحرك نشط');
    act(() => { root.unmount(); });
    div.remove();
  });

  it('بلا كومة (أو محايدة) ⇒ لا صورة ولا نداء fx:v1 ولا شارات جسر', async () => {
    const blocks = plant(false);
    useStore.setState({ selectedLayerId: blocks[0]!.layerId }); // محددة لكن بلا كومة
    const { div, root } = renderWorkspace();
    await settle();
    expect(div.querySelector('[data-testid="fx-preview-img"]')).toBeNull();
    expect(fxRenderMock).not.toHaveBeenCalled();
    expect(div.querySelector('[data-testid="fx-bridge-active"]')).toBeNull();
    expect(div.querySelector('[data-testid="fx-bridge-fallback"]')).toBeNull();
    act(() => { root.unmount(); });
    div.remove();
  });

  it('رد محايد ⇒ لا صورة وشارة الاحتياط (fxPreviewFallback) معلَنة', async () => {
    const blocks = plant(true);
    useStore.setState({ selectedLayerId: blocks[0]!.layerId });
    fxRenderMock.mockResolvedValueOnce(neutralResp());
    const { div, root } = renderWorkspace();
    await settle();
    expect(div.querySelector('[data-testid="fx-preview-img"]')).toBeNull();
    expect(div.querySelector('[data-testid="fx-bridge-fallback"]')).toBeTruthy();
    expect(div.textContent).toContain('معاينة تقريبية (CSS)');
    expect(createdUrls.length).toBe(0);
    act(() => { root.unmount(); });
    div.remove();
  });

  it('تسجيل الخطوط المندفعة (زرع FontFace) ⇒ شارة fontsReady — وjsdom الخالية لا تُظهرها', async () => {
    // بدون القدرة (jsdom الخام): الحالة السابقة عبر دخان أولي — لا شارة
    plant(false);
    const bare = renderWorkspace();
    await settle();
    expect(bare.div.querySelector('[data-testid="fonts-status"]')).toBeNull(); // تدهور بلا شارة
    act(() => { bare.root.unmount(); });
    bare.div.remove();
    // بالقدرة المزروعة: المندفعة تُسجَّل فتظهر شارة الجاهزية
    (globalThis as unknown as Record<string, unknown>).FontFace = class FakeFontFace {
      family: string;
      src: unknown;
      constructor(family: string, src: unknown) {
        this.family = family;
        this.src = src;
      }
      load(): Promise<FakeFontFace> {
        return Promise.resolve(this);
      }
    };
    (document as unknown as Record<string, unknown>).fonts = {
      add: () => {},
    };
    const { div, root } = renderWorkspace();
    await settle();
    expect(div.querySelector('[data-testid="fonts-status"]')).toBeTruthy();
    expect(div.textContent).toContain('الخطوط جاهزة');
    act(() => { root.unmount(); });
    div.remove();
    delete (globalThis as unknown as Record<string, unknown>).FontFace;
    delete (document as unknown as Record<string, unknown>).fonts;
  });
});
