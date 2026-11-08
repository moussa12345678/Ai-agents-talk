// @vitest-environment jsdom
// ═══════════════════════════════════════════════════════════════════════════
// tests/ui/font-loader-eviction.test.ts — P21-R2 (بطارية إخلاء RSS · ADR-0023 D5)
// ═══════════════════════════════════════════════════════════════════════════
// بطارية إخلاء LRU لمحمّل خطوط الرندرر بعد جراحة P21 (fontLoader.ts):
//   • LAZY_FONT_RETENTION=1: عند إتمام تسجيل كسولة تُخلّى الكسولات الأخرى
//     (الأقدم استخداماً) فوق سقف الاحتفاظ — document.fonts.delete + محو
//     المذكرة، فالطلب التالي يعيد رحلة fonts:read كاملة (صون صحيح لا تكديس).
//   • المندفعة (eager من fonts:list — سلطة التمييز) محصّنة: لا تُخلّى بإخلاء
//     صريح ولا بLRU ولا تُخلّي غيرها.
//   • evictFont صريح + fontLoaderStats (نمط fxCacheStats) + مذكرة الفشل
//     failedFamilies لا تُمسّ بالإخلاء.
//
// النمط المرجعي الحرفي: tests/ui/fx-bridge.test.tsx القسمان 6 و7 (الأسطر
// 306-370) — التدهور في jsdom الخام، ثم زرع FontFace + document.fonts في
// beforeEach وحذفهما في afterEach، وموك window.zenith لقناتي fontsList/
// fontsRead (الأسطر 76-126). موك fontsRead يعيد بايتات جديدة لكل نداء،
// وموك document.fonts يضم add وdelete معاً (الإخلاء يستدعي delete).
//
// ⚠ تلوث الحالة النمطية (مثل fx-bridge): fontLoader وحدة ذات حالة (registered/
// faces/eager/evictions/failed) تُحفظ بين حالات الملف نفسه — لذا المجموعات
// مرتّبة عمداً بسلسلة موثّقة، ولكل حالة أسماء عائلات فريدة لا تتقاطع (Ghost/
// Lazy Alpha/Lazy B/Broken X/Survivor Y/No Delete Z…). عدّادات الموكات تُصفَّر
// بين الحالات (clearAllMocks) فتقيس كل حالة رحلاتها هي وحدها؛ evictions تراكمية
// عبر الملف فتُقاس بالفروق عن لقطة بداية الحالة (s0). المندفعتان ثابتتان في
// كل القوائم المزروعة ('Noto Naskh Arabic' و'Noto Sans Arabic') حتى يبقى
// طقم eager مستقراً عبر السلسلة كلها.
//
// دفتر الحالة عبر المجموعة الثالثة (الترتيب مقصود — لا تُعِد ترتيب الحالات):
//   it1  ensureBundledFonts ⇒ المندفعتان مسجلتان (faces=2)            V=0
//   it2  +Lazy Alpha ثم +Lazy Alpha 2 (يخلّي Alpha)                   V=1
//   it3  +SC (يخلّي Alpha 2 المتخلِّف) ثم +Lazy B (يخلّي SC)           V=3
//   it4  +SC ثانية برحلة كاملة (يخلّي Lazy B)                         V=4
//   it5  إصابة SC — رحلة صفرية (لمسة LRU)                             V=4
//   it6  evictFont(SC) صريح ثم إعادة تسجيله برحلة كاملة               V=5
//   it7  رفض evictFont: غير مسجّلة/مندفعة/مزدوجة (يخلّي SC وحدها)      V=6
//   it8  مذكرة فشل Broken X — رحلة قراءة واحدة                        V=6
//   it9  +Survivor Y ثم إخلاؤه — مذكرة الفشل صمدت بلا رحلة جديدة      V=7
//   it10 موك fonts بلا delete ⇒ أحسن الجهد (يخلّي No Delete Z)         V=8
// ═══════════════════════════════════════════════════════════════════════════
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import {
  LAZY_FONT_RETENTION,
  ensureBundledFonts,
  ensureFont,
  evictFont,
  fontLoaderStats,
} from '@renderer/fonts/fontLoader';
import type { FontsListEntry, FontsReadResult } from '@shared/contracts/ipc';

// ── القوائم المزروعة لـ fonts:list — المندفعتان ثابتتان في كل القوائم ─────────
const NASKH: FontsListEntry = {
  family: 'Noto Naskh Arabic', file: 'NotoNaskhArabic-Regular.ttf', source: 'bundled', bytes: 307592, eager: true,
};
const SANS_ARABIC: FontsListEntry = {
  family: 'Noto Sans Arabic', file: 'NotoSansArabic-Regular.ttf', source: 'bundled', bytes: 844676, eager: true,
};
const SC_ENTRY: FontsListEntry = {
  family: 'Noto Sans SC', file: 'NotoSansSC-Regular.otf', source: 'bundled', bytes: 10595936, eager: false,
};
const LAZY_ALPHA: FontsListEntry = {
  family: 'Lazy Alpha', file: 'LazyAlpha-Regular.ttf', source: 'bundled', bytes: 2048, eager: false,
};
const LAZY_B: FontsListEntry = {
  family: 'Lazy B', file: 'LazyB-Regular.ttf', source: 'bundled', bytes: 4096, eager: false,
};

/** القائمة الافتراضية: المندفعتان + SC كسولة (نمط fx-bridge:70-74) */
const BASE_LIST: FontsListEntry[] = [NASKH, SANS_ARABIC, SC_ENTRY];

// ── موكات القناتين (قابلة للعدّ والتحكم — نمط fx-bridge:84-126) ────────────────
/** عائلات يرفض لها موك fonts:read بـ FONT_FAMILY_UNKNOWN (حقن فشل القناة) */
const readFailFamilies = new Set<string>();

/** fontsRead يعيد بايتات جديدة لكل نداء (عدّ النداءات يُحسب بأمان) */
const fontsReadMock = vi.fn(async (family: string): Promise<FontsReadResult> => {
  if (readFailFamilies.has(family)) {
    return { ok: false, code: 'FONT_FAMILY_UNKNOWN', family, message: 'موك: عائلة مجهولة (حقن فشل)' };
  }
  return { ok: true, family, file: 'mock.ttf', source: 'bundled', bytes: new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]) };
});

/** القائمة الحالية — تُبدَّل من داخل كل حالة حسب سيناريوها */
let plantedList: FontsListEntry[] = BASE_LIST;
const fontsListMock = vi.fn(async (): Promise<FontsListEntry[]> => plantedList);

// جسر المعاينة: الحد الأدنى الذي يستهلكه fontLoader (windowShim يقرأ globalThis)
;(globalThis as unknown as Record<string, unknown>).window = globalThis;
;(globalThis as unknown as Record<string, unknown>).zenith = {
  fontsList: fontsListMock,
  fontsRead: fontsReadMock,
};

// ── سجلّ الوجوه المضافة/المحذوفة عبر موك document.fonts ────────────────────────
type FakeFace = { family: string; src: unknown };
const addedFaces: FakeFace[] = [];
const deletedFaces: FakeFace[] = [];
const deletedFamilies = (): string[] => deletedFaces.map((f) => f.family);

/** زرع قدرة التسجيل (نمط fx-bridge:333-350) + delete للإخلاء (جديد P21) */
function plantFontFaceSupport(): void {
  addedFaces.length = 0;
  deletedFaces.length = 0;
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
    add: (f: FakeFace) => { addedFaces.push(f); },
    delete: (f: FakeFace) => { deletedFaces.push(f); },
  };
}

/** استرجاع البيئة الخام (jsdom بلا القدرة) — الموك كان ملك الوصف فقط */
function uprootFontFaceSupport(): void {
  delete (globalThis as unknown as Record<string, unknown>).FontFace;
  delete (document as unknown as Record<string, unknown>).fonts;
}

beforeEach(() => {
  vi.clearAllMocks(); // عدّادات الموكات فقط — التطبيقات الافتراضية تبقى
  addedFaces.length = 0;
  deletedFaces.length = 0;
  readFailFamilies.clear();
  plantedList = BASE_LIST;
});

/** نداءات fonts:read لعائلة خلال الحالة الحالية (العدّاد مُصفَّر بين الحالات) */
const readCallsFor = (family: string): number =>
  fontsReadMock.mock.calls.filter((c) => c[0] === family).length;

// ── 1) العقد الصلب: سقف الاحتفاظ بالكسولات (بطارية 9 — ADR-0023 D5) ──────────
describe('العقد الصلب — سقف احتفاظ الكسولات (ADR-0023 D5)', () => {
  it('LAZY_FONT_RETENTION يساوي 1 حرفياً — والحالة البِكر للوحدة معلنة كاملة', () => {
    // أول حالة في الملف: الوحدة لم تُستدعَ بعد — اللقطة البِكر حتمية
    expect(LAZY_FONT_RETENTION).toBe(1);
    expect(fontLoaderStats()).toEqual({
      registered: [],
      faces: 0,
      eager: [],
      evictions: 0,
      lazyRetention: 1,
    });
  });

  it('fontLoaderStats().lazyRetention يكشف السقف نفسه (نمط fxCacheStats)', () => {
    expect(fontLoaderStats().lazyRetention).toBe(1);
    expect(fontLoaderStats().lazyRetention).toBe(LAZY_FONT_RETENTION);
  });
});

// ── 2) التدهور الموثّق في jsdom الخام (بلا FontFace) — بطارية 7 (نمط القسم 6) ──
describe('التدهور في jsdom الخام (بلا FontFace) — بلا رمي ولا قراءة', () => {
  it('ensureFont ⇒ false بلا قراءة (حارس البيئة يسبق القناة) — والبيئة فعلًا بلا قدرة', async () => {
    // فرضية القسم نفسها في fx-bridge:310 — jsdom الخام بلا FontFace/document.fonts
    expect(typeof FontFace === 'undefined' || !document.fonts).toBe(true);
    const ok = await ensureFont('Ghost A');
    expect(ok).toBe(false);
    expect(fontsReadMock).not.toHaveBeenCalled(); // صفر رحلات قراءة
  });

  it('evictFont ⇒ false على غير المسجّلة — وfontLoaderStats سليمة بلا رمي', () => {
    expect(evictFont('Ghost B')).toBe(false);
    const s = fontLoaderStats(); // لا يرمي — الشكل سليم دائماً
    expect(s.faces).toBe(0);
    expect(s.registered).toEqual([]);
    expect(s.evictions).toBe(0);
  });

  it('ensureBundledFonts ⇒ متدهورة: المندفعتان في failed وصفر قراءات — والسرد سلطة التمييز', async () => {
    const r = await ensureBundledFonts();
    expect(r).toEqual({
      registered: [],
      failed: ['Noto Naskh Arabic', 'Noto Sans Arabic'], // SC كسولة لا تُذكر أصلاً
    });
    expect(fontsListMock).toHaveBeenCalledTimes(1);
    expect(fontsReadMock).not.toHaveBeenCalled(); // حارس البيئة يسبق القراءة
    // P21: السرد الناجح يملأ طقم المندفعة حتى في التسجيل المتدهور (سلطة التمييز)
    expect(fontLoaderStats().eager).toEqual(['Noto Naskh Arabic', 'Noto Sans Arabic']);
  });
});

// ── 3) البطارية الحية بموك FontFace مزروع — إخلاء LRU بصونٍ صحيح ──────────────
describe('زرع FontFace — البطارية الحية: إخلاء LRU بسقف 1 وصون صحيح', () => {
  beforeEach(() => {
    plantFontFaceSupport();
  });

  afterEach(() => {
    uprootFontFaceSupport();
  });

  it('المندفعة محصّنة: evictFont(eager) ⇒ false والسرد مطابق — لا محذوفات ولا عدّ إخلاء', async () => {
    plantedList = [NASKH, SANS_ARABIC, LAZY_ALPHA];
    const s0 = fontLoaderStats();
    const r = await ensureBundledFonts();
    expect(r.registered.sort()).toEqual(['Noto Naskh Arabic', 'Noto Sans Arabic']);
    expect(r.failed).toEqual([]);
    expect(fontLoaderStats().eager).toEqual(['Noto Naskh Arabic', 'Noto Sans Arabic']);
    // الدرع الصريح: المندفعتان ترفضان الإخلاء كلتاهما
    expect(evictFont('Noto Naskh Arabic')).toBe(false);
    expect(evictFont('Noto Sans Arabic')).toBe(false);
    // لا محو من document.fonts ولا عدّ إخلاء ولا نقص وجوه
    expect(deletedFamilies()).toEqual([]);
    const s1 = fontLoaderStats();
    expect(s1.registered).toEqual(['Noto Naskh Arabic', 'Noto Sans Arabic']);
    expect(s1.faces).toBe(s0.faces + 2); // الوجها المندفعان مضافان
    expect(s1.evictions).toBe(s0.evictions);
    expect(addedFaces.map((f) => f.family).sort()).toEqual(['Noto Naskh Arabic', 'Noto Sans Arabic']);
    expect(addedFaces[0]!.src).toBeInstanceOf(Uint8Array); // البايتات مباشرة — لا blob
  });

  it('تسجيل كسولة ثانية يخلّي الكسولة الأولى (LRU) ولا يمسّ المندفعتين أبداً', async () => {
    plantedList = [NASKH, SANS_ARABIC, LAZY_ALPHA];
    const s0 = fontLoaderStats(); // faces=2: المندفعتان من الحالة السابقة
    // الكسولة الأولى: لا كسولات سواها ⇒ تسجيلها لا يُخلّي شيئاً
    expect(await ensureFont('Lazy Alpha')).toBe(true);
    expect(readCallsFor('Lazy Alpha')).toBe(1); // رحلة كاملة
    expect(fontLoaderStats().evictions).toBe(s0.evictions);
    // الكسولة الثانية (خارج السرد — registerFamily لا يستشير القائمة):
    // retention=1 ⇒ الأولى (الأقدم استخداماً) تُخلّى فور تسجيل الثانية
    expect(await ensureFont('Lazy Alpha 2')).toBe(true);
    expect(readCallsFor('Lazy Alpha 2')).toBe(1);
    expect(deletedFamilies()).toEqual(['Lazy Alpha']); // document.fonts.delete عليها
    const s1 = fontLoaderStats();
    expect(s1.evictions).toBe(s0.evictions + 1);
    // المندفعتان باقيتان في الوجوه والتسجيل — لم تُخلَّا ولم تُخلِّ
    expect(s1.registered).toEqual(['Lazy Alpha 2', 'Noto Naskh Arabic', 'Noto Sans Arabic']);
    expect(s1.faces).toBe(s0.faces + 1); // +Alpha −Alpha +Alpha2 ⇒ يشملهما بعد كل شيء
    expect(deletedFamilies()).not.toContain('Noto Naskh Arabic');
    expect(deletedFamilies()).not.toContain('Noto Sans Arabic');
  });

  it('LRU retention 1 — التبديل بين الكسولات: SC تُخلّى عند تسجيل Lazy B', async () => {
    plantedList = [NASKH, SANS_ARABIC, SC_ENTRY, LAZY_B];
    const s0 = fontLoaderStats(); // faces=3: {N, S, Lazy Alpha 2} المتخلِّفة
    expect(await ensureFont('Noto Sans SC')).toBe(true);
    expect(readCallsFor('Noto Sans SC')).toBe(1); // رحلة قراءة واحدة
    // عند تسجيل SC خُليت الكسولة المتخلِّفة من الحالة السابقة (Lazy Alpha 2)
    expect(await ensureFont('Lazy B')).toBe(true);
    expect(readCallsFor('Lazy B')).toBe(1);
    // retention=1: لم يبقَ لغير Lazy B مكان ⇒ SC أُخليت (الأحدث استخداماً قبلها)
    expect(deletedFamilies()).toEqual(['Lazy Alpha 2', 'Noto Sans SC']);
    const s1 = fontLoaderStats();
    expect(s1.evictions).toBe(s0.evictions + 2);
    expect(s1.registered).not.toContain('Noto Sans SC'); // أُخليت من المذكرة
    expect(s1.registered).toEqual(['Lazy B', 'Noto Naskh Arabic', 'Noto Sans Arabic']);
    expect(s1.faces).toBe(s0.faces); // السقف مستقر: مندفعتان + كسولة واحدة
    expect(s1.eager).toEqual(['Noto Naskh Arabic', 'Noto Sans Arabic']); // الدرع لم يُمسّ
  });

  it('إعادة التسجيل بعد الإخلاء: رحلة fonts:read كاملة جديدة — والعدّاد تراكمي', async () => {
    const s0 = fontLoaderStats(); // SC غير مسجّلة (أُخليت في الحالة السابقة)
    expect(s0.registered).not.toContain('Noto Sans SC');
    // مذكرة التسجيل مُحيت فالطلب يعيد الرحلة كاملة (صون صحيح لا تكديس):
    // العدّاد مُصفَّر بين الحالات ⇒ 1 هنا = النداء الثاني لSC عبر الملف
    expect(await ensureFont('Noto Sans SC')).toBe(true);
    expect(readCallsFor('Noto Sans SC')).toBe(1);
    // retention=1: إعادة تسجيل SC تخلّي Lazy B (آخر كسولة أخرى)
    expect(deletedFamilies()).toEqual(['Lazy B']);
    const s1 = fontLoaderStats();
    expect(s1.evictions).toBe(s0.evictions + 1); // تراكمي — لا يُصفَّر بالإخلاء
    expect(s1.faces).toBe(s0.faces); // العودة إلى السقف (مندفعتان + كسولة)
    expect(s1.registered).toEqual(['Noto Naskh Arabic', 'Noto Sans Arabic', 'Noto Sans SC']);
  });

  it('الإصابة (ensureFont على مسجّلة) ⇒ رحلة صفرية: صفر قراءات وصفر إخلاءات', async () => {
    // مع retention=1 لا يمكن عزل لمسة LRU بترتيبٍ observable (كل كسولة جديدة
    // تُخلّي كل الكسولات الأخرى أياً كان ترتيب الاستخدام) — فالأثر المرئي الوحيد
    // للإصابة/اللمسة (touch في المصدر) هو رحلة صفرية: لا fonts:read ولا إخلاء.
    const s0 = fontLoaderStats(); // SC مسجّلة من الحالة السابقة
    expect(s0.registered).toContain('Noto Sans SC');
    expect(await ensureFont('Noto Sans SC')).toBe(true); // إصابة ⇒ لمسة استخدام
    expect(fontsReadMock).not.toHaveBeenCalled(); // صفر نداءات قناة
    expect(readCallsFor('Noto Sans SC')).toBe(0);
    const s1 = fontLoaderStats();
    expect(s1.evictions).toBe(s0.evictions);
    expect(s1.faces).toBe(s0.faces);
    expect(s1.registered).toContain('Noto Sans SC');
    expect(deletedFamilies()).toEqual([]);
  });

  it('evictFont صريح على كسولة مسجّلة ⇒ true + document.fonts.delete + محو المذكرة', async () => {
    const s0 = fontLoaderStats(); // faces=3 وSC مسجّلة
    expect(evictFont('Noto Sans SC')).toBe(true);
    expect(deletedFamilies()).toEqual(['Noto Sans SC']); // delete استُدعي بوجهها
    const s1 = fontLoaderStats();
    expect(s1.registered).not.toContain('Noto Sans SC');
    expect(s1.faces).toBe(s0.faces - 1);
    expect(s1.evictions).toBe(s0.evictions + 1);
    // محو المذكرة: الطلب التالي يعيد رحلة كاملة (قراءة جديدة) لا إصابة
    expect(await ensureFont('Noto Sans SC')).toBe(true);
    expect(readCallsFor('Noto Sans SC')).toBe(1); // رحلة كاملة بعد الإخلاء الصريح
    expect(fontLoaderStats().faces).toBe(s0.faces); // عاد للسقف
    // لا كسولات أخرى ⇒ رحلة الإعادة لا تُخلّي شيئاً (والمندفعة لا تُخلّي)
    expect(fontLoaderStats().evictions).toBe(s0.evictions + 1);
  });

  it('evictFont يرفض: غير المسجّلة ⇒ false · المندفعة ⇒ false · المزدوجة ⇒ false', () => {
    const s0 = fontLoaderStats(); // SC مسجّلة (أُعيدت في الحالة السابقة)
    expect(evictFont('Never Seen Q')).toBe(false); // لم تُسجَّل قط
    expect(evictFont('Noto Naskh Arabic')).toBe(false); // الدرع — مندفعة
    expect(evictFont('Noto Sans SC')).toBe(true); // الإخلاء الوحيد في الحالة
    expect(evictFont('Noto Sans SC')).toBe(false); // مزدوجة — ذهب الوجه
    expect(deletedFamilies()).toEqual(['Noto Sans SC']); // سُجّل المحذوف مرة واحدة
    const s1 = fontLoaderStats();
    expect(s1.evictions).toBe(s0.evictions + 1);
    expect(s1.faces).toBe(s0.faces - 1);
    expect(s1.registered).toEqual(['Noto Naskh Arabic', 'Noto Sans Arabic']);
  });

  it('فشل fonts:read يُذكَّر: ensureFont ⇒ false مرتين برحلة قراءة واحدة', async () => {
    readFailFamilies.add('Broken X'); // حقن فشل القناة (FONT_FAMILY_UNKNOWN)
    const s0 = fontLoaderStats();
    expect(await ensureFont('Broken X')).toBe(false);
    expect(readCallsFor('Broken X')).toBe(1); // المحاولة الوحيدة
    // المذكرة: الطلب الثاني لا يعيد المحاولة صامتة
    expect(await ensureFont('Broken X')).toBe(false);
    expect(readCallsFor('Broken X')).toBe(1);
    const s1 = fontLoaderStats();
    expect(s1.registered).not.toContain('Broken X');
    expect(s1.faces).toBe(s0.faces); // لا وجه للفاشلة
    expect(s1.evictions).toBe(s0.evictions);
  });

  it('إخلاء كسولة ناجحة لا يمسّ مذكرة الفشل — بلا رحلة قراءة جديدة للفاشلة', async () => {
    readFailFamilies.add('Broken X'); // المذكرة قائمة من الحالة السابقة
    const s0 = fontLoaderStats(); // لا كسولات مسجّلة الآن (SC أُخليت في it7)
    // كسولة ناجحة تُسجَّل ثم تُخلّى صراحةً — إخلاء فعلي في محيط الفشل
    expect(await ensureFont('Survivor Y')).toBe(true);
    expect(readCallsFor('Survivor Y')).toBe(1);
    expect(evictFont('Survivor Y')).toBe(true);
    expect(deletedFamilies()).toEqual(['Survivor Y']);
    // مذكرة الفشل صمدت: بلا رحلة جديدة لBroken X رغم الإخلاء المجاور
    expect(await ensureFont('Broken X')).toBe(false);
    expect(readCallsFor('Broken X')).toBe(0); // نداؤها الوحيد كان في it8
    // الفشل ليس تسجيلاً: evictFont عليها ⇒ false ولا يفتح المذكرة
    expect(evictFont('Broken X')).toBe(false);
    expect(await ensureFont('Broken X')).toBe(false);
    expect(readCallsFor('Broken X')).toBe(0); // ما زالت محفوظة
    const s1 = fontLoaderStats();
    expect(s1.registered).toEqual(['Noto Naskh Arabic', 'Noto Sans Arabic']);
    expect(s1.faces).toBe(s0.faces); // عاد للأساس (المندفعتان)
    expect(s1.evictions).toBe(s0.evictions + 1);
  });

  it('document.fonts بلا delete (موك ناقص) ⇒ إخلاء أحسن الجهد: لا رمي والمحو المحلي تم', async () => {
    // موك ناقص عمداً: add فقط — المصدر يستدعي delete عبر ؟. فلا يرمي أبداً
    (document as unknown as Record<string, unknown>).fonts = {
      add: (f: FakeFace) => { addedFaces.push(f); },
    };
    const s0 = fontLoaderStats();
    expect(await ensureFont('No Delete Z')).toBe(true); // التسجيل لا يحتاج delete
    expect(readCallsFor('No Delete Z')).toBe(1);
    expect(evictFont('No Delete Z')).toBe(true); // لا يرمي — أحسن الجهد
    // لا delete عضواً ⇒ لا محذوفات مسجّلة، لكن الذاكرة المحلية محيت كذلك
    expect(deletedFamilies()).toEqual([]);
    const s1 = fontLoaderStats();
    expect(s1.registered).not.toContain('No Delete Z');
    expect(s1.faces).toBe(s0.faces); // +Z ثم −Z
    expect(s1.evictions).toBe(s0.evictions + 1);
    // استرجاع الموك الكامل لسلامة ما بعد الحالة (آخر حالة في المجموعة)
    (document as unknown as Record<string, unknown>).fonts = {
      add: (f: FakeFace) => { addedFaces.push(f); },
      delete: (f: FakeFace) => { deletedFaces.push(f); },
    };
  });
});
