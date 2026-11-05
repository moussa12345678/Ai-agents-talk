// ZENITH — Layer 2 · PHASE 14: Unified Ballon Adapter Contracts
// عقد الجسر بين الوظائف المحللة سلوكياً (مصدرها التحليل في docs/layer-2/research/)
// ونموذج Zenith: Page/TextRegion/TextBlock/Mask/Layer/Translation/RenderStyle/History/EditorOperation.
//
// قاعدة Clean-Room (قرار P13 في docs/layer-2/legal/REUSE_DECISION_MATRIX.md):
// هذه العقود مكتوبة من مواصفات سلوكية مستقلة — لا سطر واحد منقول من أي مصدر GPL.

import type { BBox, RegionType, TextDirection, TextOrientation, TextStyle } from '../domain/types';

// ---------- P15: مواصفة تأثيرات النص (تُطبَّق فوق glyphs مُشكَّلة فعلاً) ----------

export type TextEffectKind =
  | 'outline'      // حدّ خارجي حول المسار
  | 'shadow'       // ظل بإزاحة وتمويه
  | 'glow'         // توهج ناعم خلف النص
  | 'gradient'     // تعبئة متدرجة بدلاً من لون صلب
  | 'hollow';      // تفريغ (الحرف مفتوح والمقدمة الحد)

export interface OutlineEffect {
  kind: 'outline';
  color: string;
  widthPx: number;
}

export interface ShadowEffect {
  kind: 'shadow';
  color: string;
  offsetX: number; // يسار
  offsetY: number; // أسفل
  blurPx: number;
}

export interface GlowEffect {
  kind: 'glow';
  color: string;
  blurPx: number;
}

export interface GradientEffect {
  kind: 'gradient';
  from: string;
  to: string;
  /** اتجاه التدرج بالدرجات (0 = أفقي يميناً ←، 90 = عمودياً ↓) */
  angleDeg: number;
}

export interface HollowEffect {
  kind: 'hollow';
  color: string;
  widthPx: number;
}

export type TextEffect = OutlineEffect | ShadowEffect | GlowEffect | GradientEffect | HollowEffect;

/** كومة تأثيرات مرتبة: من الخلف إلى الأمام (الحد قبل التعبئة) */
export interface TextEffectStack {
  effects: TextEffect[];
  /** دوران الكتلة كاملة (درجات، عكس عقارب الساعة موجب) */
  rotationDeg: number;
  /** تكبير/تحجيم نسبي (1 = لا شيء) */
  scale: number;
  /** شفافية الكتلة كاملة [0..1] — غيابه = 1 (قرار P14-C01-10: هنا لا في TextStyle
   *  كي لا تتبدل بصمة مشاريع قائمة بخندق core — نفس حجة رفض maxFontSize في
   *  P13؛ يمس فقط بيانات لم تولد). تُطبق سمة opacity على <g> الجذري في المحرك
   *  (D04-S4) وopacity CSS في المعاينة (C04) — والتسوية تمررها finite∈[0,1]
   *  (E06 — إغلاق فجوة D04 §3-أ). */
  opacity?: number;
}

export const EMPTY_EFFECT_STACK: TextEffectStack = { effects: [], rotationDeg: 0, scale: 1 };

/** امتداد التنسيق الغني فوق TextStyle الحالي (بلا كسر التوافق) */
export interface RichTextStylePatch {
  style?: Partial<TextStyle>;
  /** تباعد أسطر نسبي (يتجاوز style.lineHeight عند التعيين) */
  lineHeightPx?: number;
  effects?: TextEffectStack;
  fontProfileId?: string;
}

// ---------- P16: عقود عمليات القناع ----------

export type MaskToolKind = 'brush' | 'eraser' | 'rect' | 'ellipse' | 'polygon' | 'lasso' | 'wand' | 'inpaint-brush';

export interface MaskStroke {
  tool: MaskToolKind;
  /** لـ brush/eraser/inpaint-brush: نقاط المسار */
  points: { x: number; y: number }[];
  radius: number;
  /** لـ rect/ellipse: صندوق */
  box?: BBox;
  /** لـ polygon/lasso: رؤوس */
  polygon?: number[][];
  /** لـ wand: بذرة + تسامح */
  seed?: { x: number; y: number };
  tolerance?: number;
}

export type MaskCombineOp = 'replace' | 'merge' | 'subtract';

export interface MaskOpPayload {
  pageId: string;
  regionId: string | null;
  strokes: MaskStroke[];
  combine: MaskCombineOp;
  /** عند true: تُطبَّق التقنية التقليدية (تعبئة لون مسطح) — صفر استدعاءات AI */
  traditionalOnly: boolean;
}

export interface MaskOpResult {
  /** PNG (قناة ألفا = القناع) جاهز للتكديس في الصورة */
  maskPng: Uint8Array;
  width: number;
  height: number;
  /** إن كان الجوف مسطح اللون: لون التعبئة المكتشف (مسار غير-AI) وإلا null */
  flatFillColor: { r: number; g: number; b: number } | null;
  /** خطة تقطيع الإصلاح السحابي (فارغة إن لم يلزم) */
  tiles: InpaintTilePlan[];
  /** التقدير الأقصى لتكلفة الإصلاح السحابي لهذه العملية (دولار) أو null */
  estimatedCostUsd: number | null;
}

export interface InpaintTilePlan {
  box: BBox;
  /** بكسلات القناع داخل هذا القسمة */
  maskPixels: number;
}

// ---------- P17: عقود تحرير الفقاعات والمناطق ----------

export interface RegionLockPayload {
  regionIds: string[];
  locked: boolean;
}

export interface RegionGroupPayload {
  regionIds: string[];
  groupId: string | null;
}

export interface BubbleFitRequest {
  text: string;
  box: BBox;
  minFontSize: number;
  maxFontSize: number;
  /** اتجاه الكتابة داخل الفقاعة */
  direction: TextDirection;
  margin: number;
}

export interface BubbleFitResult {
  fontSize: number;
  lines: string[];
  fits: boolean;
  requiredScale: number; // ≤1: يتسع؛ >1: لا يتسع حتى بالحجم الأدنى
}

export type RegionEditOp =
  | { kind: 'move'; regionId: string; dx: number; dy: number }
  | { kind: 'resize'; regionId: string; before: BBox; after: BBox }
  | { kind: 'rotate'; regionId: string; deltaDeg: number }
  | { kind: 'associate'; regionId: string; bubbleId: string | null; previousBubbleId: string | null }
  | { kind: 'lock'; payload: RegionLockPayload }
  | { kind: 'group'; payload: RegionGroupPayload }
  | { kind: 'reorder'; regionId: string; fromIndex: number; toIndex: number };

// ---------- P18: عقود السياق الترجمي السحابي ----------

export interface PageFacts {
  pageId: string;
  sourceTexts: string[];
  summary: string | null;
  fullyTranslated: boolean;
}

export interface ContextWindowOptions {
  /** ميزانية التوكنات المخصصة للسياق المسبق (تاريخ + ملخصات) */
  tokenBudget: number;
  /** نسبة الأمان السفلي عند إخلاء النافذة (يُستهدف بعد الإخلاء) */
  lowWaterRatio: number;
  /** هوية إعادة البناء: أي تغيير هنا يبطل النافذة الحالية */
  rebuildIdentity: string;
}

export interface ContextWindowResult {
  historyPages: PageFacts[];
  summaries: { pageId: string; summary: string }[];
  droppedByBudget: number;
  tokenEstimate: number;
}

export interface StrictTranslationPayload {
  items: { id: string; text: string; alternatives: string[] }[];
  pageSummary: string | null;
}

// ---------- P19: أوامر الوكيل الموسعة (تُدمج مع CommandStack) ----------

export type AgentEditorCommand =
  | { intent: 'batch-format'; scope: 'page' | 'chapter' | 'project'; patch: RichTextStylePatch; regionIds?: string[] }
  | { intent: 'find-replace'; scope: 'page' | 'chapter' | 'project'; find: string; replace: string; regex: boolean; caseSensitive: boolean }
  | { intent: 'mask-op'; scope: 'region' | 'page'; payload: MaskOpPayload }
  | { intent: 'bubble-fit'; scope: 'region'; request: BubbleFitRequest }
  | { intent: 'region-edit'; scope: 'region' | 'page'; ops: RegionEditOp[] }
  | { intent: 'proofread'; scope: 'page' | 'chapter' }
  | { intent: 'review-alternatives'; scope: 'page' | 'chapter' };

/** أنواع المناطق القابلة للكشف السحابي — مطابقة RegionType في نموذج المجال */
export const DETECTABLE_REGION_TYPES: readonly RegionType[] = [
  'dialogue', 'narration', 'caption', 'thought', 'sfx', 'small-text', 'outside-bubble', 'signature',
] as const;

export const DETECTABLE_ORIENTATIONS: readonly TextOrientation[] = ['horizontal', 'vertical'] as const;
