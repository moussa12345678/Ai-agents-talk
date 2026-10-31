// تعريف المسارين — كما نص برومجت المشروع حرفياً (PHASE 20)
import type { StepId } from '@shared/domain/types';
import type { AiCapability } from '@shared/contracts/ai';

export interface StepDef {
  id: StepId;
  /** قدرة AI مطلوبة — غياب مزود مفعّل = تخطٍّ موثق أو فشل واضح (لا fallback محلي) */
  capability?: AiCapability;
  optional?: boolean;
  /** خطوة تفاعلية: تتوقف بانتظار المستخدم في المسار اليدوي (editing) */
  interactive?: boolean;
}

/** Import → Editing → Cleanup (اختياري) → Arabic Typesetting → Quality Check → Export */
export const EDITING_PIPELINE: StepDef[] = [
  { id: 'import' },
  { id: 'editing', interactive: true },
  { id: 'cleanup', optional: true, capability: 'inpainting' },
  { id: 'typesetting' },
  { id: 'qc' },
  { id: 'export' },
];

/** Import → Detection → OCR → Context → Translation → Cleanup → Typesetting → QC → Export */
export const TRANSLATION_PIPELINE: StepDef[] = [
  { id: 'import' },
  { id: 'detection', capability: 'detection' },
  { id: 'ocr', capability: 'ocr' },
  { id: 'context', optional: true, capability: 'context' },
  { id: 'translation', capability: 'translation' },
  { id: 'cleanup', optional: true, capability: 'inpainting' },
  { id: 'typesetting' },
  { id: 'qc' },
  { id: 'export' },
];

export function pipelineFor(kind: 'editing' | 'translation'): StepDef[] {
  return kind === 'editing' ? EDITING_PIPELINE : TRANSLATION_PIPELINE;
}

/** خطوات تُنفَّذ لكل صفحة على حدة */
export const PAGE_SCOPED_STEPS: StepId[] = [
  'detection',
  'ocr',
  'context',
  'translation',
  'cleanup',
  'typesetting',
  'qc',
  'export',
];
