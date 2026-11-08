// وصول آمن لـ window.zenith (سهل المحاكاة في اختبارات jsdom)
import type {
  ZenithApi,
  FxRenderRequest,
  FxRenderResponse,
  FontsListEntry,
  FontsReadResult,
} from '@shared/contracts/ipc';

// P17-R2 (FR-T4-014 «تكامل العرض»): امتداد الوجه المحلي للرندرر — نفس قاعدة
// preload.ts: العقود المشتركة هبطت مجمّدة من R1 بلا أعضاء الجسر الثلاثة
// (ZenithApi في src/shared/contracts/ipc.ts)، والتغيير فيها ممنوع بقاعدة
// التكليف، فالامتداد هنا يستهلك أنواع العقود المهبوطة حرفياً — المطابقة
// البنيوية مع وجه preload يضمنها استيراد النوع نفسه من المصدر نفسه.
// المستهلكون الحريسيون (نمط TextLayerEditable.tsx:310 مع textLayout) يقرؤون
// الأعضاء عبر Partial<…> لأن موك jsdom قد يفتقدهم.
export type ZenithApiP17 = ZenithApi & {
  fxRender(req: FxRenderRequest): Promise<FxRenderResponse>;
  fontsList(): Promise<FontsListEntry[]>;
  fontsRead(family: string): Promise<FontsReadResult>;
};

export const window: { zenith: ZenithApiP17 } = globalThis as unknown as { zenith: ZenithApiP17 };
