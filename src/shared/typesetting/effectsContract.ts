// effectsContract.ts — P14-D04 (الحاضنة): **توقيع مؤقت** لعقد زميلي C02
// (مسودة drafts/effectsContract.ts لم تكن موجودة بعد عند بدء D04 — استُخرج هذا
// الملف حرفياً من النموذج الأولي الكامل المقيس في probes/P14-C02.ts §1 [114/114
// فحصاً PASS · EXIT=0]، وهو حرفياً ما سيهبط في CP0 عند
// src/shared/typesetting/effectsContract.ts وفق P14-C02 §8 بند 1).
// عند هبوط مسودة الزميل الحقيقية تستبدل هذا الملف — نفس المسار النسبي
// (./effectsContract) ونفس الصادرات ⇒ effects.hardened.ts لا يتغير إطلاقاً.
//
// الوحدة نقية: صفر استيراد وقت-تشغيل (type-only من ballon) — قابلة للاستيراد
// من renderer/main/الاختبارات/المسبارات بلا WASM ولا sharp ولا Node APIs.
// الاستيراد النسبي وحده عُدّل لمسار المستودع (نمط المسبارات) ليعمل من الحاضنة.
import type { TextEffect, TextEffectKind, TextEffectStack } from '../editor/ballon';

// ---------- المدى المسمّى (كل حد مبرر بقياس لوحة A — انظر P14-C02 §2) ----------
export const EFFECT_WIDTH_MIN = 0.5; // outline/hollow — أصغر سماكة تنتج حبراً فوق عتبة AA (A03)
export const EFFECT_WIDTH_MAX = 64; // 0.125em عند FONT_SIZE_MAX=512 — حد المانغا السميك
export const SHADOW_BLUR_MIN = 0; // 0 = ظل حاد مسموح تصميماً (A02 حالة 18)
export const GLOW_BLUR_MIN = 1; // التوهج = التمويه نفسه؛ <1px غير محسوس (A04: 0.55–0.75·blurPx)
export const BLUR_MAX = 128; // σ=64: هالة كحد أعلى معقول + قماش موسّع محدود
export const SHADOW_OFFSET_ABS_MAX = 256; // نصف FONT_SIZE_MAX — ما فوقها قرار تخطيط لا ظل
export const ANGLE_DEG_ABS_MAX = 360; // دورية التدرج: ما وراء ±360 مرادف تام (تجزئة كاش)
export const ROTATION_DEG_ABS_MAX = 360; // نفس الدورية — ±1e9 مرفوض (A02 S2/S3)
export const SCALE_MIN = 0.1; // A05 §9-3: 0.0001 تنهار لنقطة (صفر حبر مقيس)
export const SCALE_MAX = 4; // A05 §9-3: 1.3 تقصّ 20.4% مقيساً — 4 سقف SFX
export const EFFECTS_MAX_ITEMS = 32; // G06: 100k عنصر = 12.39MB رسائل/ندة DoS مقيس — رفض مبكر O(1) بسابقة TOO_MANY_VERTICES

// ---------- أكواد الأخطاء المصنّفة (enum ككائن ثابت + اتحاد نوعي) ----------
export const EffectsValidationCode = {
  StackNotArray: 'EFFECTS_STACK_NOT_ARRAY', // يقابل STACK_NOT_ITERABLE (B04)
  ElementInvalid: 'EFFECTS_ELEMENT_INVALID', // يقابل LAYER_DROPPED (B04)
  KindUnknown: 'EFFECTS_KIND_UNKNOWN', // يقابل LAYER_DROPPED (B04)
  KindDuplicate: 'EFFECTS_KIND_DUPLICATE', // يقابل LAYER_DROPPED/duplicate (B04)
  FieldMissing: 'EFFECTS_FIELD_MISSING', // لا نظير إعلاني — تُرفض عند البوابة
  FieldNotFinite: 'EFFECTS_FIELD_NOT_FINITE', // يقابل NAN_FIELD (B04)
  FieldOutOfRange: 'EFFECTS_FIELD_OUT_OF_RANGE', // لا نظير — تُرفض عند البوابة
  ColorInvalid: 'EFFECTS_COLOR_INVALID', // لا نظير — تُرفض عند البوابة
  StackTooLong: 'EFFECTS_STACK_TOO_LONG', // G06: سقف عناصر الكومة — رفض مبكر قبل أي مسح
} as const;
export type EffectsValidationCode = (typeof EffectsValidationCode)[keyof typeof EffectsValidationCode];

export interface EffectsValidationIssue {
  code: EffectsValidationCode;
  /** مسار حرفي: 'effects' | 'effects[2].blurPx' | 'rotationDeg' | 'scale' */
  field: string;
  kind?: TextEffectKind;
  value?: unknown;
  /** قالب عربي مغلق — القيم الحرفية مقيسة/مرسلة، والرموز اللاتينية (field/kind) مضمّنة */
  message: string;
}

export interface EffectsValidationResult {
  ok: boolean;
  issues: EffectsValidationIssue[];
  /** الرسائل العربية وحدها — تحفظ شكل القناة القائمة {ok, errors} */
  errors: string[];
}

// ---------- بوابة الألوان: hex فقط (#RGB | #RRGGBB | #RRGGBBAA) ----------
const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

/** لون صالح؟ — hex حصراً: أضيق وأأمن (charset حقني-مقاوم بنيوياً) */
export function isValidColor(v: unknown): boolean {
  return typeof v === 'string' && HEX_COLOR_RE.test(v);
}

/** الصيغة القياسية للون: توحيد الحالة + توسيع #abc → #aabbcc (للكاش/الرسم القياسي) */
export function canonicalColor(v: string): string {
  const low = v.toLowerCase();
  if (low.length === 4) return `#${low[1]}${low[1]}${low[2]}${low[2]}${low[3]}${low[3]}`;
  return low;
}

// ---------- جدول مواصفات الحقول لكل نوع ----------
type FieldSpec =
  | { name: string; type: 'color' }
  | { name: string; type: 'number'; min: number; max: number };

const EFFECT_SPECS: Record<TextEffectKind, readonly FieldSpec[]> = {
  outline: [
    { name: 'color', type: 'color' },
    { name: 'widthPx', type: 'number', min: EFFECT_WIDTH_MIN, max: EFFECT_WIDTH_MAX },
  ],
  shadow: [
    { name: 'color', type: 'color' },
    { name: 'offsetX', type: 'number', min: -SHADOW_OFFSET_ABS_MAX, max: SHADOW_OFFSET_ABS_MAX },
    { name: 'offsetY', type: 'number', min: -SHADOW_OFFSET_ABS_MAX, max: SHADOW_OFFSET_ABS_MAX },
    { name: 'blurPx', type: 'number', min: SHADOW_BLUR_MIN, max: BLUR_MAX },
  ],
  glow: [
    { name: 'color', type: 'color' },
    { name: 'blurPx', type: 'number', min: GLOW_BLUR_MIN, max: BLUR_MAX },
  ],
  gradient: [
    { name: 'from', type: 'color' },
    { name: 'to', type: 'color' },
    { name: 'angleDeg', type: 'number', min: -ANGLE_DEG_ABS_MAX, max: ANGLE_DEG_ABS_MAX },
  ],
  hollow: [
    { name: 'color', type: 'color' },
    { name: 'widthPx', type: 'number', min: EFFECT_WIDTH_MIN, max: EFFECT_WIDTH_MAX },
  ],
};

const STACK_NUMERIC: readonly { name: 'rotationDeg' | 'scale'; min: number; max: number }[] = [
  { name: 'rotationDeg', min: -ROTATION_DEG_ABS_MAX, max: ROTATION_DEG_ABS_MAX },
  { name: 'scale', min: SCALE_MIN, max: SCALE_MAX },
];

// ---------- القوالب العربية المغلقة (رسائل حقلية — طبقة البوابة) ----------
const msg = {
  stackNotArray: (got: string) =>
    `effects ليست مصفوفة (وصل ${got}) — STACK_NOT_ITERABLE؛ لا يمكن التحقق أو الرسم`,
  element: (i: number, got: string) => `effects[${i}] ليس كائناً (${got}) — عنصر فاسد في الكومة`,
  kindUnknown: (i: number, kind: unknown) =>
    `نوع مجهول '${String(kind)}' في effects[${i}].kind — الأنواع الخمسة فقط: outline/shadow/glow/gradient/hollow`,
  kindDuplicate: (i: number, kind: string) =>
    `نوع مكرر (duplicate) '${kind}' في effects[${i}].kind — الكومة مجموعة أنواع؛ أزِل التكرار`,
  fieldMissing: (field: string, owner: string) => `الحقل الإلزامي ${field} غائب في ${owner}`,
  fieldNotFinite: (field: string, v: unknown, owner: string) =>
    `قيمة غير عددية/غير منتهية (${field}=${String(v)} في ${owner}) — NaN/∞ يتسرب إلى SVG`,
  fieldOutOfRange: (field: string, v: number, min: number, max: number, owner: string) =>
    `${field}=${v} خارج المدى [${min}, ${max}] في ${owner}`,
  colorInvalid: (field: string, v: unknown, owner: string) =>
    `لون غير صالح '${String(v)}' في ${field} (${owner}) — hex فقط: #RGB أو #RRGGBB أو #RRGGBBAA`,
};

// ---------- المدقق المصعّد: نقّي، كليّ، لا يقذف أبداً ----------
export function validateEffectStackV2(input: unknown): EffectsValidationResult {
  const issues: EffectsValidationIssue[] = [];
  const push = (code: EffectsValidationCode, field: string, message: string, kind?: TextEffectKind, value?: unknown) =>
    issues.push({ code, field, message, ...(kind !== undefined ? { kind } : {}), ...(value !== undefined ? { value } : {}) });

  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    push(EffectsValidationCode.StackNotArray, 'effects', msg.stackNotArray(typeNameOf(input)));
    return { ok: false, issues, errors: issues.map((i) => i.message) };
  }
  const stack = input as Record<string, unknown>;
  const effects = stack.effects;
  if (!Array.isArray(effects)) {
    push(EffectsValidationCode.StackNotArray, 'effects', msg.stackNotArray(typeNameOf(effects)), undefined, effects);
    return { ok: false, issues, errors: issues.map((i) => i.message) };
  }
  // G06 (سقف الكومة): رفض مبكر O(1) — 0.23µs مقابل 76.76ms عند 100k (مقيس)
  if (effects.length > EFFECTS_MAX_ITEMS) {
    push(EffectsValidationCode.StackTooLong, 'effects',
      `الكومة تضم ${effects.length} تأثيراً — السقف ${EFFECTS_MAX_ITEMS} (EFFECTS_MAX_ITEMS)؛ أزِل الفائض`, undefined, effects.length);
    return { ok: false, issues, errors: issues.map((i) => i.message) };
  }

  const seen = new Set<string>();
  for (let i = 0; i < effects.length; i++) {
    const el = effects[i];
    const at = `effects[${i}]`;
    if (el === null || typeof el !== 'object' || Array.isArray(el)) {
      push(EffectsValidationCode.ElementInvalid, at, msg.element(i, typeNameOf(el)), undefined, el);
      continue;
    }
    const eff = el as Record<string, unknown>;
    const kind = eff.kind;
    if (typeof kind !== 'string' || !(kind in EFFECT_SPECS)) {
      push(EffectsValidationCode.KindUnknown, `${at}.kind`, msg.kindUnknown(i, kind), undefined, kind);
      continue; // نوع مجهول: تعذّر التحقق من مواصفة مجهولة
    }
    if (seen.has(kind)) {
      push(EffectsValidationCode.KindDuplicate, `${at}.kind`, msg.kindDuplicate(i, kind), kind as TextEffectKind, kind);
      continue; // المكرر يُرفض ولا يُفحص (الأول فُحص)
    }
    seen.add(kind);
    const spec = EFFECT_SPECS[kind as TextEffectKind];
    const owner = kind as TextEffectKind; // دلالة السلسلة نفسها — ويوثَّق kind في المشكلة
    for (const fs of spec) {
      const field = `${at}.${fs.name}`;
      const v = eff[fs.name];
      if (v === undefined || v === null) {
        push(EffectsValidationCode.FieldMissing, field, msg.fieldMissing(field, owner), owner, v);
        continue;
      }
      if (fs.type === 'color') {
        if (!isValidColor(v)) {
          push(EffectsValidationCode.ColorInvalid, field, msg.colorInvalid(field, v, owner), owner, v);
        }
      } else {
        if (typeof v !== 'number' || !Number.isFinite(v)) {
          push(EffectsValidationCode.FieldNotFinite, field, msg.fieldNotFinite(field, v, owner), owner, v);
        } else if (v < fs.min || v > fs.max) {
          push(EffectsValidationCode.FieldOutOfRange, field, msg.fieldOutOfRange(fs.name, v, fs.min, fs.max, owner), owner, v);
        }
      }
    }
  }

  for (const fs of STACK_NUMERIC) {
    const v = stack[fs.name];
    const owner = 'الكومة';
    if (v === undefined || v === null) {
      push(EffectsValidationCode.FieldMissing, fs.name, msg.fieldMissing(fs.name, owner), undefined, v);
      continue;
    }
    if (typeof v !== 'number' || !Number.isFinite(v)) {
      push(EffectsValidationCode.FieldNotFinite, fs.name, msg.fieldNotFinite(fs.name, v, owner), undefined, v);
    } else if (v < fs.min || v > fs.max) {
      push(EffectsValidationCode.FieldOutOfRange, fs.name, msg.fieldOutOfRange(fs.name, v, fs.min, fs.max, owner), undefined, v);
    }
  }

  return { ok: issues.length === 0, issues, errors: issues.map((i) => i.message) };
}

function typeNameOf(v: unknown): string {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  return typeof v;
}

// ---------- التسوية القياسية (للكاش): ترتيب دلالي + طيّ الدورات + فارغ≡غائب ----------
const CANONICAL_ORDER: readonly TextEffectKind[] = ['shadow', 'glow', 'outline', 'hollow', 'gradient'];

function foldRot(deg: number): number {
  return (((deg % 360) + 540) % 360) - 180; // إلى (−180, 180]
}
function foldAngle(deg: number): number {
  return ((deg % 360) + 360) % 360; // إلى [0, 360)
}

function rebuildEffect(kind: TextEffectKind, src: Record<string, unknown>): TextEffect | null {
  const out: Record<string, unknown> = { kind };
  for (const fs of EFFECT_SPECS[kind]) {
    const v = src[fs.name];
    if (fs.type === 'color') {
      out[fs.name] = typeof v === 'string' && isValidColor(v) ? canonicalColor(v) : v ?? null;
    } else {
      if (typeof v !== 'number' || !Number.isFinite(v)) return null; // دفاع أخير: أسقِط الطبقة (يدرِسها المصيّر اليوم)
      out[fs.name] = fs.name === 'angleDeg' ? foldAngle(v) : v; // طيّ دورية التدرج إلى [0,360)
    }
  }
  return out as unknown as TextEffect;
}

/**
 * الشكل القياسي للكومة — للتجزئة (styleHash) ولإدخال الرسم القياسي.
 * كليّة وفاقدة على المدخلات الفاسدة (البوابة هي صوت الرفض) — لا تقذف أبداً.
 * - الغائب/null/ليس كائناً → null (≡ لا كومة)
 * - الشكل المحايد {[], 0, 1} → null (فارغ ≡ غائب — شرط A07-2)
 * - الترتيب: ترتيب بثّ طبقات المصيّر shadow→glow→outline→hollow→gradient (شرط A07-1)
 * - التكرار: آخر-يفوز (نفس دلالة byKind في المصيّر — دفاع أخير موثق)
 * - rotationDeg يُطوى إلى (−180, 180] وangleDeg إلى [0, 360) وhex يُوحَّد ويُوسَّع
 * - opacity يُمرَّر finite ∈ [0,1] والغياب/الفساد/خارج المدى ⇒ إسقاط (غيابه=1
 *   دلالياً — قرار C01-10/D04-S4) — إصلاح فجوة D04 §3-أ: بدونه يسقط مسار
 *   validate→normalize→render شفافية المستخدم عند التسوية
 */
export function normalizeEffectStack(input: unknown): TextEffectStack | null {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) return null;
  const raw = input as Record<string, unknown>;
  const byKind = new Map<TextEffectKind, Record<string, unknown>>();
  if (Array.isArray(raw.effects)) {
    for (const el of raw.effects) {
      if (el === null || typeof el !== 'object' || Array.isArray(el)) continue;
      const kind = (el as Record<string, unknown>).kind;
      if (typeof kind !== 'string' || !(kind in EFFECT_SPECS)) continue;
      byKind.set(kind as TextEffectKind, el as Record<string, unknown>); // آخر-يفوز
    }
  }
  const effects: TextEffect[] = [];
  for (const k of CANONICAL_ORDER) {
    const src = byKind.get(k);
    if (!src) continue;
    const rebuilt = rebuildEffect(k, src);
    if (rebuilt) effects.push(rebuilt);
  }
  const rot = typeof raw.rotationDeg === 'number' && Number.isFinite(raw.rotationDeg) ? foldRot(raw.rotationDeg) : 0;
  const scl = typeof raw.scale === 'number' && Number.isFinite(raw.scale) && raw.scale > 0 ? raw.scale : 1;
  // P14-E06 (إصلاح فجوة D04 §3-أ): opacity يُمرَّر finite ∈ [0,1] — الغياب/الفساد/
  // خارج المدى ⇒ إسقاط (غيابه = 1 دلالياً — قرار C01-10/D04-S4). البوابة هي صوت
  // الرفض؛ المُسوّي صناعة شكل قياسي — والقيمة المحفوظة تنجو إلى الرسم القياسي
  // (سمة opacity على <g> الجذري — D04 S4) بدل أن تُسقط شفافية المستخدم.
  const op =
    typeof raw.opacity === 'number' && Number.isFinite(raw.opacity) && raw.opacity >= 0 && raw.opacity <= 1
      ? raw.opacity
      : undefined;
  if (effects.length === 0 && rot === 0 && scl === 1 && op === undefined) return null; // فارغ ≡ غائب (الشفافية بيانات لا تُسقط)
  return { effects, rotationDeg: rot, scale: scl, ...(op !== undefined ? { opacity: op } : {}) };
}

/**
 * محايدة بصرياً؟ — الكومة لا ترسم شيئاً ولا تحوّل: بلا عناصر قابلة للرسم
 * (الكل فاسد/غير معروف) ∧ الدوران %360=0 ∧ scale=1 ∧ لا شفافية.
 * قرار F04-ح1/G10 (إصلاح ثغرة F01): البوابة القديمة `effects.length===0` في
 * القمع كانت تُسقط دوران كومة التحويل-فقط (3 نقرات من لوحة الخصائص) بينما
 * المعاينة ترسمه والأنابيب تُضيّق الشريط لأجله — فصار «لا رسم ولا تحويل»
 * شرط التخطي الموحد في القمع/القنوات (المساواة الحدية عبر normalize نفسها).
 */
export function isVisuallyNeutral(input: unknown): boolean {
  return normalizeEffectStack(input) == null;
}
