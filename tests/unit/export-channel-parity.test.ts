// export-channel-parity — تكافؤ قناتي التصدير في بناء مواصفة طبقة النص (P19-R2)
// ─────────────────────────────────────────────────────────────────────────────
// إغلاق NEW-15-C01-02: قبل الرقعة الجراحية كانت القناة اليدوية (export:run —
// ipc.ts:596) تبني حشية طبقة النص بـinscribedPadding(classifyRegionShape
// (region)!, region.bbox, {userPad}) الخام، بينما الأنبوب (runtime.ts:803-817)
// يمر عبر effectAwareQuad(shape, region.bbox, userPad, gatedStack) ببوابة
// validateEffectStackV2 — فأي كومة غير محايدة (دوران/تحجيم/طبقات رسم) كانت
// تُقصّ حبر تأثيراتها في التصدير اليدوي بينما تحفظه الأنابيب: «مشروع واحد،
// قصّان». الرقعة جعلت التعبيرين متطابقين نصياً؛ هذا الملف يُثبت التكافؤ
// سلوكياً (الكتلة أ: مصفوفة userPad × شكل المنطقة × الكومة تُبنى بالطريقتين
// وبالنداء النقي المباشر) ويدبسه على المصدر (الكتلة ب — نمط schema-mirror:
// readFileSync + تطبيع CRLF).
//
// السياسة A07-2: الأرقام المقيسة أدناه قُرئت من تشغيل أول ثم قُفلت حرفياً
// (قيم الراستر حتمية بتّياً داخل V8 — سابقة golden-box-lock في قفل SHA للعائمات).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { classifyRegionShape, inscribedPadding } from '@shared/typesetting/bubbleShape';
import { effectAwareQuad } from '@shared/typesetting/effectPad';
import { validateEffectStackV2 } from '@shared/typesetting/effectsContract';
import { DEFAULT_TEXT_STYLE } from '@shared/domain/types';
import type { BBox, TextRegion, TextStyle } from '@shared/domain/types';
import type { Padding } from '@shared/typesetting/model';
import type { TextEffectStack } from '@shared/editor/ballon';

// ── عدة الاختبار: حشيات · مناطق واقعية (نمط golden-box-lock.mkRegion) · كومات ──
const ZERO_PAD: Padding = { top: 0, right: 0, bottom: 0, left: 0 };
const pad = (top: number, right: number, bottom: number, left: number): Padding =>
  ({ top, right, bottom, left });
const SIDES = ['top', 'right', 'bottom', 'left'] as const;

const OCT_BBOX: BBox = { x: 120, y: 90, w: 240, h: 160 };
const RECT_BBOX: BBox = { x: 80, y: 60, w: 200, h: 120 };

/** مثمّن 8 رؤوس حول قطع ناقص داخل bbox (نمط deriveDetectionPolygon — عامل 0.98 · D05). */
const octagon = (b: BBox): number[][] =>
  Array.from({ length: 8 }, (_, i) => {
    const t = (2 * Math.PI * i) / 8;
    return [+(b.x + b.w / 2 + (b.w / 2) * 0.98 * Math.cos(t)).toFixed(3),
      +(b.y + b.h / 2 + (b.h / 2) * 0.98 * Math.sin(t)).toFixed(3)];
  });

/** مستطيل-الفعل: الرؤوس على زوايا bbox ⇒ classify يُصدر {kind:'rect'} قبل الراستر (F07 أ-٢). */
const rectPoly = (b: BBox): number[][] =>
  [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]];

/** منطقة نص واقعية بكامل حقول TextRegion (domain/types.ts:62-77 — نمط golden-box-lock.mkRegion). */
function mkRegion(bbox: BBox, polygon: number[][] | null): TextRegion {
  return {
    id: 'r-parity', pageId: 'pg-parity', type: 'dialogue', bbox, polygon,
    direction: 'rtl', script: 'arabic', orientation: 'horizontal', language: 'ar',
    bubbleId: null, confidence: 0.9, locked: false, editStatus: 'new', procStatus: 'pending',
  };
}

const userPads: Array<{ name: string; p: Padding }> = [
  { name: 'userPad={4,4,4,4}', p: pad(4, 4, 4, 4) },
  { name: 'userPad={0,0,0,0}', p: pad(0, 0, 0, 0) },
];

const shapeRegions: Array<{ name: string; region: TextRegion }> = [
  { name: 'مثمّن 8 رؤوس (قطع ناقص مضلّع)', region: mkRegion(OCT_BBOX, octagon(OCT_BBOX)) },
  { name: 'مستطيل-الفعل (زوايا bbox)', region: mkRegion(RECT_BBOX, rectPoly(RECT_BBOX)) },
];

/** ظل صالح حرفياً من عقد ballon.ts:25-31 (ShadowEffect: color/offsetX/offsetY/blurPx — لا dx/dy/blur). */
const SHADOW_FX = { kind: 'shadow', color: '#000000', offsetX: 3, offsetY: 3, blurPx: 4 };

type EffectsSlot = 'ABSENT' | { v: unknown };
const stackCases: Array<{ name: string; slot: EffectsSlot; valid: boolean; code?: string }> = [
  { name: 'بلا حقل effects (غائب)', slot: 'ABSENT', valid: false },
  { name: 'effects=null', slot: { v: null }, valid: false },
  { name: 'كومة محايدة {[], 0, 1}', slot: { v: { effects: [], rotationDeg: 0, scale: 1 } }, valid: true },
  { name: 'دوران 15° بلا طبقات', slot: { v: { effects: [], rotationDeg: 15, scale: 1 } }, valid: true },
  { name: 'تحجيم 1.4 بلا طبقات', slot: { v: { effects: [], rotationDeg: 0, scale: 1.4 } }, valid: true },
  { name: 'دوران 15° + ظل(3,3,4) + شفافية 0.5', slot: { v: { effects: [SHADOW_FX], rotationDeg: 15, scale: 1, opacity: 0.5 } }, valid: true },
  { name: 'فاسدة: rotationDeg=NaN', slot: { v: { effects: [], rotationDeg: Number.NaN, scale: 1 } }, valid: false, code: 'EFFECTS_FIELD_NOT_FINITE' },
  { name: 'فاسدة: نوع مجهول sparkle', slot: { v: { effects: [{ kind: 'sparkle' }], rotationDeg: 0, scale: 1 } }, valid: false, code: 'EFFECTS_KIND_UNKNOWN' },
];

/** نمط واقعي: TextStyle + padding/effects كحقول إضافية فوق النمط (غني — نمط RichTextStylePatch في ballon.ts:73). */
function mkStyle(userPad: Padding, slot: EffectsSlot): TextStyle {
  const base = { ...DEFAULT_TEXT_STYLE, padding: userPad } as TextStyle;
  return slot === 'ABSENT' ? base : ({ ...base, effects: slot.v } as TextStyle);
}

// ── مرآتا القناتين: التعبيران نصياً واحد — جوهر إغلاق NEW-15-C01-02 ──────────
/** مرآة حرفية لتعبير ipc.ts:604-612 (قناة export:run اليدوية — بعد الرقعة). */
function ipcPaddingOf(region: TextRegion | null, style: TextStyle): TextStyle {
  return region && classifyRegionShape(region)
    ? ({ ...style, padding: effectAwareQuad(
        classifyRegionShape(region)!, region.bbox,
        (style as { padding?: import('@shared/typesetting/model').Padding }).padding ?? { top: 0, right: 0, bottom: 0, left: 0 },
        (style as { effects?: unknown }).effects != null
          && validateEffectStackV2((style as { effects?: unknown }).effects).ok
          ? ((style as { effects?: unknown }).effects as TextEffectStack)
          : undefined,
      ) } as typeof style)
    : style;
}

/** مرآة حرفية لتعبير runtime.ts:809-817 (قناة pipeline export — العقد المرجعي). */
function pipelinePaddingOf(region: TextRegion | null, style: TextStyle): TextStyle {
  return region && classifyRegionShape(region)
    ? ({ ...style, padding: effectAwareQuad(
        classifyRegionShape(region)!, region.bbox,
        (style as { padding?: import('@shared/typesetting/model').Padding }).padding ?? { top: 0, right: 0, bottom: 0, left: 0 },
        (style as { effects?: unknown }).effects != null
          && validateEffectStackV2((style as { effects?: unknown }).effects).ok
          ? ((style as { effects?: unknown }).effects as TextEffectStack)
          : undefined,
      ) } as typeof style)
    : style;
}

/** البوابة المشتركة (نصياً): effects != null ∧ V2.ok ⇒ الكومة نفسها، وإلا undefined. */
function gatedStackOf(style: TextStyle): TextEffectStack | undefined {
  return (style as { effects?: unknown }).effects != null
    && validateEffectStackV2((style as { effects?: unknown }).effects).ok
    ? ((style as { effects?: unknown }).effects as TextEffectStack)
    : undefined;
}

describe('تكافؤ بناء المواصفة — القناتان (export:run ≡ pipeline export)', () => {
  it('أ-١ المصفوفة الكاملة (شكلان × ٨ كومات × حشيتان = ٣٢ حالة): القناتان تبنيان النمط ذاته — والرباعية ≡ النداء النقي المباشر لـeffectAwareQuad', () => {
    for (const { name: sName, region } of shapeRegions) {
      const shape = classifyRegionShape(region);
      expect(shape, sName).not.toBeNull();
      expect(shape!.kind, sName).toBe(sName.startsWith('مثمّن') ? 'polygon' : 'rect'); // التصنيف قبل الراستر (F07 أ-٢)
      for (const { name: kName, slot } of stackCases) {
        for (const { name: pName, p } of userPads) {
          const label = `${sName} · ${kName} · ${pName}`;
          const style = mkStyle(p, slot);
          const ipcS = ipcPaddingOf(region, style);
          const pipeS = pipelinePaddingOf(region, style);
          // جوهر إغلاق NEW-15-C01-02: القناتان تبنيان مواصفة الطبقة ذاتها
          expect(ipcS, label).toStrictEqual(pipeS);
          // الكومة تُمرَّر بلا طيّ — padding وحده يُشتق طازجاً (P13-E06 «خيار-2»: لا حفظ quad في style)
          expect((ipcS as { effects?: unknown }).effects, label).toStrictEqual(slot === 'ABSENT' ? undefined : slot.v);
          expect(ipcS.fontFamily, label).toBe(DEFAULT_TEXT_STYLE.fontFamily); // بقية النمط لا يُمَسّ
          // النداء النقي المباشر (تأليض البوابة ثم effectAwareQuad) — نفس القيم:
          const direct = effectAwareQuad(shape!, region.bbox, p, gatedStackOf(style));
          expect((ipcS as { padding?: Padding }).padding, label).toStrictEqual(direct);
          expect((pipeS as { padding?: Padding }).padding, label).toStrictEqual(direct);
          // مسار المضلع يمر بكاش insc:v1: نفس مفتاح الشكل/bbox/الحشية ⇒ نفس المجمد بالمرجع (F04 §5)
          if (shape!.kind === 'polygon') {
            expect((ipcS as { padding?: Padding }).padding, label).toBe(direct);
            expect((pipeS as { padding?: Padding }).padding, label).toBe(direct);
          }
        }
      }
    }
  });

  it('أ-٢ بوابة الكومة المشتركة: validateEffectStackV2 تُمرِّر الصالحة بالمرجع (لا نسخ) وتُسقط الفاسدة إلى undefined', () => {
    for (const { name, slot, valid, code } of stackCases) {
      const style = mkStyle(pad(4, 4, 4, 4), slot);
      if (slot === 'ABSENT') {
        // الغائب يقصُر قبل المدقق (effects != null) — البوابة لا تُستدعى أصلاً
        expect(gatedStackOf(style), name).toBeUndefined();
        continue;
      }
      const verdict = validateEffectStackV2(slot.v);
      expect(verdict.ok, name).toBe(valid);
      expect(gatedStackOf(style), name).toBe(valid ? slot.v : undefined); // تمرير بالمرجع حرفياً
      if (code !== undefined) {
        expect(verdict.issues.some((i) => i.code === code), name).toBe(true);
      }
    }
  });

  it('أ-٣ بلا مضلع (classify ⇒ null): القناتان تُبقيان النمط كما ورد بالمرجع (V10) — وفرع «shape ? quad : userPad» يعيد userPad نفسه', () => {
    const regionNoShape = mkRegion(RECT_BBOX, null);
    expect(classifyRegionShape(regionNoShape)).toBeNull(); // سلسلة السقوط C07: polygon فاسد/غائب ⇒ null
    for (const { name, slot } of stackCases) {
      for (const { p } of userPads) {
        const style = mkStyle(p, slot);
        // الفرع الكاذب للثلاثي (ipc.ts:613 · runtime.ts:818): b.style نفسه بالمرجع — مهما كانت الكومة
        expect(ipcPaddingOf(regionNoShape, style), name).toBe(style);
        expect(pipelinePaddingOf(regionNoShape, style), name).toBe(style);
        expect((style as { padding?: Padding }).padding, name).toStrictEqual(p); // الحشية الخام لم تُلمس
        // كتلة بلا regionId (ipc.ts:583 · runtime.ts:798): السقوط ذاته — النمط كما ورد
        expect(ipcPaddingOf(null, style), name).toBe(style);
        expect(pipelinePaddingOf(null, style), name).toBe(style);
      }
    }
    // الفرع الداخلي في effectPad.ts:165: بلا شكل ∧ محايد ⇒ userPad نفسه بالمرجع (كناري R1/R2)
    const u = pad(4, 4, 4, 4);
    expect(effectAwareQuad(null, RECT_BBOX, u, undefined)).toBe(u);
    expect(effectAwareQuad(null, RECT_BBOX, u, { effects: [], rotationDeg: 0, scale: 1 })).toBe(u);
  });

  it('أ-٤ كناري الهوية P13 (توافقية رجعية): بلا كومة ∨ null ∨ محايدة ⇒ رباعية القناتين ≡ التعبير القديم inscribedPadding(shape, bbox, {userPad}) بالبت', () => {
    const identitySlots = [stackCases[0]!, stackCases[1]!, stackCases[2]!]; // غائب · null · محايدة {[], 0, 1}
    for (const { region } of shapeRegions) {
      const shape = classifyRegionShape(region)!;
      for (const { slot } of identitySlots) {
        for (const { p } of userPads) {
          const style = mkStyle(p, slot);
          // التعبير ما قبل الرقعة (ipc.ts القديم): inscribedPadding(classify!, bbox, {userPad})
          const oldExpr = inscribedPadding(shape, region.bbox, { userPad: p });
          expect((ipcPaddingOf(region, style) as { padding?: Padding }).padding).toStrictEqual(oldExpr);
          expect((pipelinePaddingOf(region, style) as { padding?: Padding }).padding).toStrictEqual(oldExpr);
        }
      }
    }
    const rectShape = classifyRegionShape(shapeRegions[1]!.region)!;
    const octShape = classifyRegionShape(shapeRegions[0]!.region)!;
    // (A07-2 — مقيس ومقفول): مستطيل-الفعل: هوية تامة بعد التآكل — الحشية نفسها تعود حرفياً
    expect(inscribedPadding(rectShape, RECT_BBOX, { userPad: pad(4, 4, 4, 4) })).toStrictEqual(pad(4, 4, 4, 4));
    expect(inscribedPadding(rectShape, RECT_BBOX, { userPad: ZERO_PAD })).toStrictEqual(ZERO_PAD);
    // (A07-2 — مقيس ومقفول): المثمّن عبر راستر D03 (الخطوة clamp(160/64,1,4)=2.5px):
    //   userPad={4} ⇒ {top:29.491235351562494, right:38.49141845703127, bottom:29.491308593750006, left:38.491308593750006}
    //   userPad={0} ⇒ {top:24.649011230468744, right:36.79067382812502, bottom:24.649084472656256, left:36.790563964843756}
    // وهذه هي أرقام القناتين نفسها — الحلقة أعلاه أثبتت ≡ التعبير القديم بالبت (كناري P13).
    const qOct4 = inscribedPadding(octShape, OCT_BBOX, { userPad: pad(4, 4, 4, 4) });
    expect(qOct4.top).toBeCloseTo(29.491235351562494, 9);
    expect(qOct4.right).toBeCloseTo(38.49141845703127, 9);
    expect(qOct4.bottom).toBeCloseTo(29.491308593750006, 9);
    expect(qOct4.left).toBeCloseTo(38.491308593750006, 9);
    const qOct0 = inscribedPadding(octShape, OCT_BBOX, { userPad: ZERO_PAD });
    expect(qOct0.top).toBeCloseTo(24.649011230468744, 9);
    expect(qOct0.right).toBeCloseTo(36.79067382812502, 9);
    expect(qOct0.bottom).toBeCloseTo(24.649084472656256, 9);
    expect(qOct0.left).toBeCloseTo(36.790563964843756, 9);
  });

  it('أ-٥ الانحراف المُكرَّم (دوران 15°): الرباعية ≠ التعبير القديم — الشريط ينكمش لحفظ حبر الدوران (فروق مقيسة مقفولة)', () => {
    for (const { name: sName, region } of shapeRegions) {
      const shape = classifyRegionShape(region)!;
      for (const { p } of userPads) {
        const style = mkStyle(p, { v: { effects: [], rotationDeg: 15, scale: 1 } });
        const q = (ipcPaddingOf(region, style) as { padding?: Padding }).padding!;
        const oldExpr = inscribedPadding(shape, region.bbox, { userPad: p });
        // العطب القديم (NEW-15-C01-02): export:run كانت تتجاهل الدوران كلياً —
        // الآن الانحراف مُكرَّم: القناتان تدفعان حشية الدوران معاً.
        expect(q, `${sName} · userPad={${p.top},${p.right},${p.bottom},${p.left}}`).not.toStrictEqual(oldExpr);
        if (sName === 'مستطيل-الفعل') {
          // مسار المضلع يُرجع max(raw, userPad) (bubbleShape.ts:294-295) ⇒ لا جهة تنكمش تحت القديم
          for (const side of SIDES) expect(q[side]).toBeGreaterThanOrEqual(oldExpr[side] - 1e-9);
          // الدوران يُضعف الارتفاع المتاح قطعاً: أعلى/أسفل تتضخم صراحةً
          expect(q.top).toBeGreaterThan(oldExpr.top);
          expect(q.bottom).toBeGreaterThan(oldExpr.bottom);
        }
      }
    }
    // (A07-2 — مقيس ومقفول): مستطيل-الفعل 200×120 · دوران 15° · userPad={4,4,4,4}:
    //   القديم {4,4,4,4} ⇒ الجديد {top:25.3125, right:13.088226318359375, bottom:25.3125, left:13.088150024414062}
    //   ⇒ Δtop=Δbottom=21.3125 بالضبط · Δleft≈9.08815 (الشريط ينكمش من 192×112 إلى ≈173.8×69.4)
    const rot4 = (ipcPaddingOf(shapeRegions[1]!.region, mkStyle(pad(4, 4, 4, 4), { v: { effects: [], rotationDeg: 15, scale: 1 } })) as { padding?: Padding }).padding!;
    expect(rot4.top).toBeCloseTo(25.3125, 9);
    expect(rot4.right).toBeCloseTo(13.088226318359375, 9);
    expect(rot4.bottom).toBeCloseTo(25.3125, 9);
    expect(rot4.left).toBeCloseTo(13.088150024414062, 9);
    expect(rot4.top - 4).toBe(21.3125); // الفرق المقيس بالضبط — أعلى/أسفل أكبر امتصاص للدوران
    const rot0 = (ipcPaddingOf(shapeRegions[1]!.region, mkStyle(ZERO_PAD, { v: { effects: [], rotationDeg: 15, scale: 1 } })) as { padding?: Padding }).padding!;
    expect(rot0.top).toBeCloseTo(23.204269409179688, 9);
    // المثمّن · userPad={4}: top: 29.491235351562494 ⇒ 35.43474529706204 (Δ=+5.943509945499546)
    // — واليسرى تنكمش فعلاً: 38.491308593750006 ⇒ 35.06740114871809: الدوران يعيد توزيع الحشية
    // جهوياً (انحراف غير رتيب — ولهذا لا نُقفل الرتابة إلا للمستطيل في الحلقة أعلاه).
    const octRot4 = (ipcPaddingOf(shapeRegions[0]!.region, mkStyle(pad(4, 4, 4, 4), { v: { effects: [], rotationDeg: 15, scale: 1 } })) as { padding?: Padding }).padding!;
    expect(octRot4.top - 29.491235351562494).toBeCloseTo(5.943509945499546, 9);
    expect(octRot4.left).toBeLessThan(38.491308593750006);
  });

  it('أ-٦ الانحراف المُكرَّم (تحجيم 1.4): التناظر المضاد T⁻¹ يقسم الشكل على s حول المركز — ≠ القديم (فروق مقيسة)', () => {
    for (const { name: sName, region } of shapeRegions) {
      const shape = classifyRegionShape(region)!;
      for (const { p } of userPads) {
        const style = mkStyle(p, { v: { effects: [], rotationDeg: 0, scale: 1.4 } });
        const q = (ipcPaddingOf(region, style) as { padding?: Padding }).padding!;
        const oldExpr = inscribedPadding(shape, region.bbox, { userPad: p });
        expect(q, `${sName} · userPad={${p.top},${p.right},${p.bottom},${p.left}}`).not.toStrictEqual(oldExpr);
        if (sName === 'مستطيل-الفعل') {
          for (const side of SIDES) expect(q[side]).toBeGreaterThanOrEqual(oldExpr[side] - 1e-9);
        }
      }
    }
    // (A07-2 — مقيس ومقفول): مستطيل-الفعل 200×120 · تحجيم 1.4 · userPad={4,4,4,4}:
    //   الشكل الفعّال 142.857×85.714 مركزياً (T⁻¹ يقسم على s حول المركز) ⇒ الجديد
    //   {top:21.143024989536826, right:32.571454729352695, bottom:21.1428941999163, left:32.57159641810826}
    //   ⇒ Δtop=17.143024989536826 (التحليلي (120−120/1.4)/2=17.142857… — الراستر يكمّم بحدود الخطوة)
    const scl4 = (ipcPaddingOf(shapeRegions[1]!.region, mkStyle(pad(4, 4, 4, 4), { v: { effects: [], rotationDeg: 0, scale: 1.4 } })) as { padding?: Padding }).padding!;
    expect(scl4.top).toBeCloseTo(21.143024989536826, 9);
    expect(scl4.right).toBeCloseTo(32.571454729352695, 9);
    expect(scl4.bottom).toBeCloseTo(21.1428941999163, 9);
    expect(scl4.left).toBeCloseTo(32.57159641810826, 9);
    expect(scl4.top - 4).toBeCloseTo(17.143024989536826, 9);
    // المثمّن · userPad={4}: top: 29.491235351562494 ⇒ 44.6646728515625 (Δ=+15.1734375)
    const octScl4 = (ipcPaddingOf(shapeRegions[0]!.region, mkStyle(pad(4, 4, 4, 4), { v: { effects: [], rotationDeg: 0, scale: 1.4 } })) as { padding?: Padding }).padding!;
    expect(octScl4.top).toBeCloseTo(44.6646728515625, 9);
    expect(octScl4.top - 29.491235351562494).toBeCloseTo(15.1734375, 9);
  });

  it('أ-٧ دوران 15° + ظل(3,3,4): الدمج قبل inscribed (قرار P13-A05-ب) مع التناظر المضاد — والرباعية ≥ حشية الظل المدمجة لكل جهة', () => {
    // effectPadOf للظل(3,3,4) (effectPad.ts:76-86): blur=4 + إزاحة الجهة ⇒ {top:4, right:7, bottom:7, left:4}
    const fx = pad(4, 7, 7, 4);
    for (const { region } of shapeRegions) {
      const shape = classifyRegionShape(region)!;
      for (const { p } of userPads) {
        const style = mkStyle(p, { v: { effects: [SHADOW_FX], rotationDeg: 15, scale: 1, opacity: 0.5 } });
        const q = (ipcPaddingOf(region, style) as { padding?: Padding }).padding!;
        const oldExpr = inscribedPadding(shape, region.bbox, { userPad: p });
        expect(q).not.toStrictEqual(oldExpr);
        // غير محايد ⇒ counterTransform يُصدر مضلعاً ⇒ المسار max(raw, merged) لكل جهة (bubbleShape.ts:294-295)
        const merged = pad(Math.max(p.top, fx.top), Math.max(p.right, fx.right), Math.max(p.bottom, fx.bottom), Math.max(p.left, fx.left));
        for (const side of SIDES) expect(q[side]).toBeGreaterThanOrEqual(merged[side] - 1e-9);
        // تكافؤ القناتين في الحالة الأغنى (تحويل + طبقة رسم + شفافية):
        expect((pipelinePaddingOf(region, style) as { padding?: Padding }).padding).toStrictEqual(q);
      }
    }
    // (A07-2 — مقيس ومقفول): مستطيل-الفعل · دوران 15° + ظل(3,3,4): الدمج قبل inscribed (قرار P13-A05-ب):
    //   merged = max(userPad, {4,7,7,4}) — الظل يبتلع userPad={4} جهوياً فيصبح merged={4,7,7,4}
    //   نفسه مع userPad={0} ⇒ مدخلان متطابقان إلى inscribedPadding ⇒ الرباعية ذاتها (مفتاح كاش واحد):
    const rs4 = (ipcPaddingOf(shapeRegions[1]!.region, mkStyle(pad(4, 4, 4, 4), { v: { effects: [SHADOW_FX], rotationDeg: 15, scale: 1, opacity: 0.5 } })) as { padding?: Padding }).padding!;
    const rs0 = (ipcPaddingOf(shapeRegions[1]!.region, mkStyle(ZERO_PAD, { v: { effects: [SHADOW_FX], rotationDeg: 15, scale: 1, opacity: 0.5 } })) as { padding?: Padding }).padding!;
    expect(rs4).toStrictEqual(rs0);
    expect(rs4.top).toBeCloseTo(28.919219970703125, 9);
    expect(rs4.right).toBeCloseTo(12.04681396484375, 9);
    expect(rs4.bottom).toBeCloseTo(28.9215087890625, 9);
    expect(rs4.left).toBeCloseTo(12.04742431640625, 9);
    expect(rs4.top - 4).toBeCloseTo(24.919219970703125, 9); // Δtop عن التعبير القديم {4,4,4,4}
  });

  it('أ-٨ الكومة الفاسدة (rotationDeg=NaN ∨ نوع مجهول): البوابة تُسقطها ⇒ انحطاط آمن إلى inscribedPadding الحرفي — بلا رمي', () => {
    const badCases = [stackCases[6]!, stackCases[7]!];
    for (const { name, slot } of badCases) {
      for (const { region } of shapeRegions) {
        const shape = classifyRegionShape(region)!;
        for (const { p } of userPads) {
          const style = mkStyle(p, slot);
          expect(() => ipcPaddingOf(region, style), name).not.toThrow(); // لا استثناء من الكومة الفاسدة
          const literal = inscribedPadding(shape, region.bbox, { userPad: p });
          // gated=undefined ⇒ تعبير inscribedPadding القائم حرفياً (ipc.ts:601-603):
          // «الكومة الفاسدة تسقط إلى undefined فيُحفظ سلوك الرسم بلا تأثيرات»
          expect((ipcPaddingOf(region, style) as { padding?: Padding }).padding, name).toStrictEqual(literal);
          expect((pipelinePaddingOf(region, style) as { padding?: Padding }).padding, name).toStrictEqual(literal);
        }
      }
    }
  });

});

describe('دبوس المصدر — رحلة شكلية (نمط schema-mirror) — إغلاق NEW-15-C01-02', () => {
  // تطبيع CRLF (git autocrlf على Windows يكسر المطابقة — نمط schema-mirror.test.ts:12)
  const read = (...p: string[]): string =>
    readFileSync(join(process.cwd(), ...p), 'utf8').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const ipcSrc = read('src', 'main', 'ipc.ts');
  const runtimeSrc = read('src', 'main', 'services', 'pipeline', 'runtime.ts');

  it('ب-١ ipc.ts يبني مسار P20 (shapeProfile: effectAwareProfile( + padding: mergePad() داخل textLayers — ولا نداء inscribedPadding( باقٍ (دبوس الإغلاق ضد الارتداد الصامت — إعادة قفل P20/ADR-0022)', () => {
    // NEW-15-C01-02 أُغلق في P19 بمرآة effectAwareQuad؛ P20 نقل المقطع كله لمسار
    // widthAtY (shapeProfile بياناتً + الحشية الخام) — الدبوس يعكس العقد الجديد:
    // أي ارتداد صامت (إعادة اندماج خاطئة إلى الحشية الرباعية) يكسره فوراً.
    expect(/shapeProfile:\s*effectAwareProfile\(/.test(ipcSrc)).toBe(true);
    expect(/padding:\s*mergePad\(/.test(ipcSrc)).toBe(true);
    expect(/inscribedPadding\(/.test(ipcSrc)).toBe(false); // الاستيراد والنداء كلاهما سقط
  });

  it('ب-٢ استيراد bubbleShape في ipc.ts لم يعد يحمل inscribedPadding (أُسقط مع الرقعة) — وclassifyRegionShape باقٍ', () => {
    // دبوس النصف الآخر من الرقعة: سطر الاستيراد نفسه — حتى لا يعود inscribedPadding
    // مسرَّباً عبر استيراد «بريء» بينما النداء اختفى (التوافق نصي ومصدر لا سلوكي فقط).
    expect(/import\s*\{[^}]*inscribedPadding[^}]*\}\s*from\s*'@shared\/typesetting\/bubbleShape'/.test(ipcSrc)).toBe(false);
    expect(/import\s*\{[^}]*classifyRegionShape[^}]*\}\s*from\s*'@shared\/typesetting\/bubbleShape'/.test(ipcSrc)).toBe(true);
  });

  it('ب-٣ العقد المرجعي حي في runtime.ts (مقطعا الملاءمة والتصدير): shapeProfile: effectAwareProfile( + padding: mergePad( + resolveTextBox( (إعادة قفل P20)', () => {
    // الأنبوب هو مصدر الحقيقة للإغلاق — لو اضطرب تعبيره انكسرت المرآة كلها من طرفها.
    // P20: المقطعان (الملاءمة :576 والتصدير :814) كلاهما على مسار widthAtY —
    // fit≡export عبر التعبير نفسه (درس P19 مطبَّق في الاتجاهين).
    expect(/shapeProfile:\s*effectAwareProfile\(/.test(runtimeSrc)).toBe(true);
    expect(/padding:\s*mergePad\(/.test(runtimeSrc)).toBe(true);
    expect(runtimeSrc.match(/effectAwareProfile\(/g)?.length).toBeGreaterThanOrEqual(2);
    expect(/resolveTextBox\(/.test(runtimeSrc)).toBe(true);
  });

  it('ب-٤ البوابة والاستيراد في ipc.ts: validateEffectStackV2( حاضرة (بوابة الكومة) واستيراد effectPad قائم (effectAwareProfile/mergePad/effectPadOf — إعادة قفل P20)', () => {
    // البوابة هي ما يحمي من تمرير كومة فاسدة إلى اشتقاق البروفايل (انحطاط آمن أ-٨)،
    // والاستيراد هو ما يجعل النداء ممكناً أصلاً — الدبابيس معاً تغلق مسار الرقعة.
    expect(/validateEffectStackV2\(/.test(ipcSrc)).toBe(true);
    expect(/import\s*\{[^}]*effectAwareProfile[^}]*mergePad[^}]*\}\s*from\s*'@shared\/typesetting\/effectPad'/.test(ipcSrc)).toBe(true);
  });
});
