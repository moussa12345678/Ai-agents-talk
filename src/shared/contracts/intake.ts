// عقد استقبال مقاطع الترجمة — STAGE 04 · PHASE 05 (FR-T4-018)
// الحدود النوعية بين المرحلة 3 (الترجمة — لم تُنفَّذ بعد) والمرحلة 4 (التنضيد).
// مبني على عقود Layer-3 P01 المخططة (4 أنماط، 8 أنواع نص 1:1 مع RegionType،
// 1–2 بديل، حالات QA) ومعزول بنيوياً عن أي runtime ترجمة: لا يستورد من
// contracts/ai.ts ولا من services/translation — استقلال قابل للإثبات باختبار حدود.
// الوضع A (تحرير فقط): نفس العقد مع origin='manual' و source=null — لا أي استدعاء AI.
// النص بيانات غير موثوقة لا يُفسَّر أبداً (NFR-T4-004).

import type { RegionType, TextDirection, TextLanguage, TextStyle } from '../domain/types';

/** أنماط الترجمة المخططة (Layer-3 P01) — الفصحى السلسة هي الافتراضي */
export type TranslationStyleId = 'fluent-modern' | 'classical-formal' | 'white-arabic' | 'user-defined';

/** حالات QA الخمس (اتساقاً مع 5 حالات Layer-3 مقابل 3 في جدول translations) */
export type TranslationQaState = 'ready' | 'approved' | 'needs-review' | 'rejected' | 'failed';

/** مصدر المقطع: AI (وضع B) أو إدخال يدوي (وضع A — Editing Only) */
export type IntakeOrigin = 'ai' | 'manual';

/** مرجع النص الأصلي المقدس (لا يُستبدل ولا يُفقد — FR-T4-016) */
export interface IntakeSourceRef {
  text: string;
  language: TextLanguage;
  ocrResultId: string | null;
}

export interface IntakeSegment {
  /** معرف مستقر للمقطع داخل المشروع */
  id: string;
  /** اقتران بالمنطقة/الفقاعة — الهندسة تبقى في regions (مصدر وحيد للحقيقة الهندسية) */
  regionId: string;
  pageId: string;
  /** نوع النص — مطابقة 1:1 مع RegionType الثمانية (عقد Layer-3 §3) */
  type: RegionType;
  /** النص العربي (غير موثوق — بيانات صماء) */
  text: string;
  /** الاتجاه: rtl افتراضياً؛ ltr لحالة التوقيعات/الشعارات الأجنبية */
  direction: TextDirection;
  style: TextStyle;
  /** مطلوب عندما origin='ai' (التوثيق والمراجعة) — null في الوضع A */
  source: IntakeSourceRef | null;
  /** النمط التحريري — اختياري حتى تهبط Layer-3 */
  styleId?: TranslationStyleId;
  /** 0–2 بدائل (عقد Layer-3 §8) */
  alternatives: string[];
  qa: TranslationQaState;
  origin: IntakeOrigin;
  /** سبب المراجعة — توافق أمامي */
  reviewReason?: string;
}

/** حالات QA المسموح دخولها التنضيد (المرفوض/الفاشل لا يدخلان) */
export const INTAKE_ALLOWED_QA: readonly TranslationQaState[] = ['ready', 'approved', 'needs-review'];

/** الخريطة 5→3 لحالة جدول translations (حفظ) */
export function mapQaToTranslationStatus(qa: TranslationQaState): 'draft' | 'approved' | 'rejected' {
  if (qa === 'approved') return 'approved';
  if (qa === 'rejected' || qa === 'failed') return 'rejected';
  return 'draft'; // ready / needs-review
}

export type IntakeIssueCode =
  | 'ID_EMPTY'
  | 'REGION_ID_EMPTY'
  | 'PAGE_ID_EMPTY'
  | 'TYPE_INVALID'
  | 'TEXT_EMPTY'
  | 'TEXT_WHITESPACE_ONLY'
  | 'TEXT_TOO_LONG'
  | 'DIRECTION_INVALID'
  | 'STYLE_MISSING'
  | 'STYLE_DIRECTION_MISMATCH'
  | 'ALTERNATIVES_TOO_MANY'
  | 'QA_INVALID'
  | 'QA_NOT_ALLOWED'
  | 'ORIGIN_INVALID'
  | 'AI_SOURCE_REQUIRED'
  | 'SOURCE_TEXT_EMPTY';

export interface IntakeIssue {
  code: IntakeIssueCode;
  field: string;
}

export interface IntakeValidationResult {
  ok: boolean;
  issues: IntakeIssue[];
}

const REGION_TYPES: readonly RegionType[] = [
  'dialogue',
  'narration',
  'caption',
  'thought',
  'sfx',
  'small-text',
  'outside-bubble',
  'signature',
];

/**
 * تحقق بنيوي صرف (لا تفسير للمحتوى أبداً): أعضاء التعداد، نص غير فارغ،
 * بدائل ≤ 2، ai ⇒ source، واتساق اتجاه النمط مع اتجاه المقطع، وبوابة QA.
 */
export function validateIntakeSegment(seg: unknown): IntakeValidationResult {
  const issues: IntakeIssue[] = [];
  const s = (seg ?? {}) as Partial<IntakeSegment>;

  if (typeof s.id !== 'string' || s.id.length === 0) issues.push({ code: 'ID_EMPTY', field: 'id' });
  if (typeof s.regionId !== 'string' || s.regionId.length === 0) issues.push({ code: 'REGION_ID_EMPTY', field: 'regionId' });
  if (typeof s.pageId !== 'string' || s.pageId.length === 0) issues.push({ code: 'PAGE_ID_EMPTY', field: 'pageId' });
  if (s.type == null || !REGION_TYPES.includes(s.type)) issues.push({ code: 'TYPE_INVALID', field: 'type' });

  if (typeof s.text !== 'string' || s.text.length === 0) {
    issues.push({ code: 'TEXT_EMPTY', field: 'text' });
  } else if (s.text.trim().length === 0) {
    issues.push({ code: 'TEXT_WHITESPACE_ONLY', field: 'text' });
  } else if (s.text.length > 10_000) {
    issues.push({ code: 'TEXT_TOO_LONG', field: 'text' });
  }

  if (s.direction !== 'rtl' && s.direction !== 'ltr') issues.push({ code: 'DIRECTION_INVALID', field: 'direction' });

  if (s.style == null || typeof s.style !== 'object') {
    issues.push({ code: 'STYLE_MISSING', field: 'style' });
  } else if (s.direction != null && s.style.direction !== s.direction) {
    issues.push({ code: 'STYLE_DIRECTION_MISMATCH', field: 'style.direction' });
  }

  if (s.alternatives != null && (!Array.isArray(s.alternatives) || s.alternatives.length > 2)) {
    issues.push({ code: 'ALTERNATIVES_TOO_MANY', field: 'alternatives' });
  }

  const allowed: readonly string[] = INTAKE_ALLOWED_QA;
  if (s.qa == null || !['ready', 'approved', 'needs-review', 'rejected', 'failed'].includes(s.qa)) {
    issues.push({ code: 'QA_INVALID', field: 'qa' });
  } else if (!allowed.includes(s.qa)) {
    issues.push({ code: 'QA_NOT_ALLOWED', field: 'qa' });
  }

  if (s.origin !== 'ai' && s.origin !== 'manual') {
    issues.push({ code: 'ORIGIN_INVALID', field: 'origin' });
  } else if (s.origin === 'ai') {
    const src = s.source;
    if (src == null || typeof src !== 'object') {
      issues.push({ code: 'AI_SOURCE_REQUIRED', field: 'source' });
    } else if (typeof src.text !== 'string' || src.text.length === 0) {
      issues.push({ code: 'SOURCE_TEXT_EMPTY', field: 'source.text' });
    }
  }

  return { ok: issues.length === 0, issues };
}

/** مثال أصغر صالح — للتوثيق والاختبارات (الوضع A يدوياً) */
export function makeMinimalIntakeSegment(overrides: Partial<IntakeSegment> = {}): IntakeSegment {
  return {
    id: 'seg-1',
    regionId: 'reg-1',
    pageId: 'page-1',
    type: 'dialogue',
    text: 'نص تجريبي',
    direction: 'rtl',
    style: {
      fontFamily: 'Noto Naskh Arabic',
      fontSize: 18,
      bold: false,
      italic: false,
      align: 'center',
      color: '#111111',
      outlineColor: null,
      outlineWidth: 0,
      lineHeight: 1.6,
      letterSpacing: 0,
      direction: 'rtl',
      autofit: true,
      minFontSize: 10,
    },
    source: null,
    alternatives: [],
    qa: 'ready',
    origin: 'manual',
    ...overrides,
  };
}
