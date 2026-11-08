// ═══════════════════════════════════════════════════════════════════════════
// P16-E03 (لوحة E · المرحلة 16 · FR-T4-013 · S4-005 شقه الثاني) — computeTextLayout
// المعالج المستخرج لقناة text:layout (نمط engineDispatch من A04-§6 · عقد C06-§1)
// هابط حرفياً من الحاضنة hatchery/D05/computeTextLayout.ts (المُبرهن 57/57)
// بتصحيح الاستيرادات لمسارات المستودع حصراً — العقد نفسه في @shared/contracts/ipc.
//
// الطلب اتحادي بنمط FindReplaceRequest (contracts/ipc.ts):
//   (أ) {projectId,pageId,blockId} — كتلة مخزنة (الثلاثي إلزامي — لا مسح O(مشاريع))
//   (ب) {text,style,box}          — تنضيد حر يطابق توقيع المحرك حرفياً
//   التمييز بنيوي: 'blockId' in req ⇒ (أ)؛ وإلا (ب) (C06-§1.1).
//
// الرد (C06-§1.2): { layout: LayoutOutcome, box: BBox, padding, source, engineVersion }
//   · box: الصندوق المحلول في فضاء الصفحة — (أ): من الحلّال الموحد؛ (ب): {0,0,w,h}
//   · padding: الحشية الفعلية المستهلكة (المشتقة inscribed/effect-aware إن حُلّت)
//   · source: TextSource|null — null ⇔ kind:'invalid' ∧ النص غير نصي
//   · engineVersion: ENGINE_VERSION دائماً (يشمل empty/invalid الخاليتين من cacheKey)
//
// الحلّال الموحد (C06-§3.2 — قرار الفضاء): region?.bbox ?? layer?.bbox ??
//   {x:40, y:40, w:page.width*0.4, h:page.height*0.2}
//   = ترتيب التصدير (ipc.ts:523) بذيل الأنابيب النسبي (runtime.ts:535) —
//   بلا لمس runtime.ts/exportService.ts القائمة (حارس CHANNELS-OK في الشهادة).
//
// تجميع النمط (أ) بنمط الأنابيب حرفياً (runtime.ts:539-575): سلسلة احتياط
// profileFor(family) · بوبة كومة التأثيرات validateEffectStackV2 ⇒ سقوط ·
// حشية effectAwareQuad/inscribed · أرضية MIN_READABLE_FONT_PX.
// المحرك يُستهلك كخدمة عبر توقيعه العام layout.ts:899 — صفر تعديل typesetting.
// ═══════════════════════════════════════════════════════════════════════════

import type { TextLayoutRequest, TextLayoutResponse } from '@shared/contracts/ipc';
import type { ProjectService } from '../projects/projectService';
import type { ShapingService } from './shaping';
import { TextLayoutEngine } from './layout';
import type { FontRegistry } from './fontRegistry';
import {
  classifyRegionShape,
  MIN_READABLE_FONT_PX,
} from '@shared/typesetting/bubbleShape';
import { effectAwareQuad } from '@shared/typesetting/effectPad';
import { validateEffectStackV2 } from '@shared/typesetting/effectsContract';
import { applyDigitPolicy, type DigitPolicy } from '@shared/domain/digits';
import {
  ENGINE_VERSION,
  normalizeTextSource,
  type Padding,
  type TextSource,
  type TypesetStyle,
} from '@shared/typesetting/model';
import type { BBox, Layer, Page, TextRegion } from '@shared/domain/types';
import type { TextEffectStack } from '@shared/editor/ballon';

// ─── العقد — هبط في src/shared/contracts/ipc.ts (بنمط قنوات text:* القائمة)،
// يُعاد تصديره هنا حفظاً لسطح الحاضنة (D05-§1) ───

export type { TextLayoutRequest, TextLayoutResponse };

/** تبعيات المعالج — كما يمررها معالج ipcMain.handle (بنمط pipelineRun:446) */
export interface TextLayoutDeps {
  projects: ProjectService;
  shaper: ShapingService;
  fontRegistry: FontRegistry;
}

export const ZERO_PADDING: Padding = { top: 0, right: 0, bottom: 0, left: 0 };

// ─── الحلّال الموحد (C06-§3.2) — نقطة واحدة للحقيقة، يعاد استخدامها في 17 ───

/**
 * region → layer → الذيل النسبي للأنابيب. أكبر نقطتي اتفاق مع التصدير
 * (ipc.ts:523: region?.bbox ?? layer?.bbox ?? …) والأنابيب (runtime.ts:535:
 * region?.bbox ?? {40,40,40%w,20%h}) — الفارق الوحيد المقصود: كتلة بلا region
 * لها layer.bbox (مطابقة المعاينة والتصدير) لا الافتراضي النسبي.
 */
export function resolveTextBox(
  region: TextRegion | null,
  layer: Layer | undefined,
  page: Pick<Page, 'width' | 'height'>,
): BBox {
  return (
    region?.bbox ??
    layer?.bbox ?? { x: 40, y: 40, w: page.width * 0.4, h: page.height * 0.2 }
  );
}

/** حلّال مرجعي للأنابيب — نسخة حرفية لتعبير runtime.ts:535 (للمقارنة في البرهان فقط) */
export function pipelineReferenceBox(
  region: TextRegion | null,
  page: Pick<Page, 'width' | 'height'>,
): BBox {
  return region?.bbox ?? { x: 40, y: 40, w: page.width * 0.4, h: page.height * 0.2 };
}

/** حلّال مرجعي للتصدير — نسخة حرفية لتعبير ipc.ts:523 (للمقارنة في البرهان فقط) */
export function exportReferenceBox(
  region: TextRegion | null,
  layer: Layer | undefined,
): BBox {
  return region?.bbox ?? layer?.bbox ?? { x: 40, y: 40, w: 300, h: 120 };
}

// ─── إعادة حساب source بالدوال النقية نفسها (C06-§2 — قرار: لا تعديل محرك) ───
// layout.ts:921-923 حرفياً: السياسة ثم التطبيق ثم normalizeTextSource —
// المحرك يحسبها داخلياً ويهدرها (A03-§5-5)؛ المعالج يعيد نداءها نفسها.

function sourceOf(text: string, policy: DigitPolicy | undefined): TextSource {
  const p = policy ?? 'preserve';
  const input = p === 'preserve' ? text : applyDigitPolicy(text, p);
  return normalizeTextSource(input);
}

// ─── المعالج — دالة نقية قابلة للاختبار بلا إلكترون (نمط applyPageFindReplace) ───

export async function computeTextLayout(
  deps: TextLayoutDeps,
  req: TextLayoutRequest,
): Promise<TextLayoutResponse> {
  // P16-CP1 (F03-a · P1 — حارس مدخل): الطلب غير الكائني (null/سلسلة/رقم/مصفوفة عبر
  // IPC فوضوي) كان يرمي TypeError خاماً عند 'blockId' in req (:123) — الآن رد invalid
  // مصنّف بنمط TEXT_NOT_STRING القائم (NFR-T4-004: الفشل مصنّف لا Error مقذوف؛
  // الطلب لا يحمل نصاً أصلاً ⟹ source=null بعقد ipc.ts:180).
  if (req == null || typeof req !== 'object' || Array.isArray(req)) {
    return {
      layout: { kind: 'invalid', issues: [{ code: 'TEXT_NOT_STRING', field: 'text' }] },
      box: { x: 0, y: 0, w: 0, h: 0 },
      padding: ZERO_PADDING,
      source: null,
      engineVersion: ENGINE_VERSION,
    };
  }
  // المحرك مسجَّل (نمط runtime.ts:483): سلسلة احتياط افتراضية عبر FontRegistry
  const engine = new TextLayoutEngine(
    deps.shaper,
    deps.fontRegistry.defaultFontPath(),
    deps.fontRegistry,
  );

  if ('blockId' in req) {
    // ══ الفرع (أ): كتلة مخزنة — قراءة ذرية ثم إغلاق قاعدة البيانات قبل أي await ══
    const { db } = deps.projects.openProject(req.projectId); // يرمي PROJECT_NOT_FOUND:id (projectService.ts:104)
    let snap: {
      page: Page;
      text: string;
      style: TypesetStyle;
      region: TextRegion | null;
      layer: Layer | undefined;
      fallbacks?: string[];
    };
    try {
      const page = deps.projects.getPageById(db, req.pageId);
      if (!page) throw new Error('PAGE_NOT_FOUND'); // بنمط pageGet:274
      const block = deps.projects
        .getTextBlocks(db, req.pageId)
        .find((b) => b.id === req.blockId);
      if (!block) throw new Error('BLOCK_NOT_FOUND'); // بنمط pageGet:274
      const regions = deps.projects.getRegions(db, req.pageId);
      const region = block.regionId
        ? (regions.find((r) => r.id === block.regionId) ?? null)
        : null;
      const layer = deps.projects
        .getLayers(db, req.pageId)
        .find((l) => l.id === block.layerId);
      // PHASE 10 (قبولية #9): سلسلة احتياط الكتلة من font_profiles (runtime.ts:488-490)
      const fontProfiles = deps.projects.getFontProfiles(db, req.projectId);
      const fp = fontProfiles.find((p) => p.family === block.style.fontFamily) ?? null;
      snap = {
        page,
        text: block.text,
        style: block.style as TypesetStyle,
        region,
        layer,
        fallbacks: fp?.fallbackChain?.length ? fp.fallbackChain : undefined,
      };
    } finally {
      db.close();
    }

    // ══ الحلّال الموحد (§3) + تجميع النمط بنمط الأنابيب (runtime.ts:535-575) ══
    const box = resolveTextBox(snap.region, snap.layer, snap.page);
    const styleWithFallbacks = snap.fallbacks
      ? ({ ...snap.style, fallbacks: snap.fallbacks } as TypesetStyle)
      : snap.style;
    const userPad: Padding | undefined = (snap.style as { padding?: Padding }).padding;
    const rawStack = (snap.style as { effects?: unknown }).effects;
    const stackVerdict = rawStack == null ? null : validateEffectStackV2(rawStack);
    const stack: TextEffectStack | undefined =
      rawStack != null && stackVerdict?.ok ? (rawStack as TextEffectStack) : undefined;
    const shape = snap.region ? classifyRegionShape(snap.region) : null;
    const effPad: Padding =
      shape && snap.region
        ? effectAwareQuad(shape, snap.region.bbox, userPad ?? ZERO_PADDING, stack)
        : userPad ?? ZERO_PADDING;
    const style2: TypesetStyle = shape
      ? ({ ...styleWithFallbacks, padding: effPad } as TypesetStyle)
      : styleWithFallbacks;
    // P13-C03: أرضية القراءة 10 — الرفع فقط للأنماط التي خفضها المستخدم دونها
    const floor = Math.max(snap.style.minFontSize ?? 0, MIN_READABLE_FONT_PX);
    const finalStyle: TypesetStyle =
      floor > (snap.style.minFontSize ?? 0)
        ? ({ ...style2, minFontSize: floor } as TypesetStyle)
        : style2;

    const layout = await engine.layout(snap.text, { w: box.w, h: box.h }, finalStyle);
    return {
      layout,
      box,
      padding: effPad,
      source:
        typeof snap.text === 'string'
          ? sourceOf(snap.text, finalStyle.digitPolicy)
          : null,
      engineVersion: ENGINE_VERSION,
    };
  }

  // ══ الفرع (ب): تنضيد حر — نداء المحرك حرفياً، القناة لا تدمج شيئاً خفياً ══
  // P16-CP1 (F03-a · P1 — حماية الصدى+المحرك): box معدوم/غير كائن ⇒ رد invalid
  // مصنّف (BOX_NOT_FINITE) قبل النداء — كان validateTextBox يقرأ box[field] على null
  // فيرمي TypeError خاماً (validation.ts:111 عبر layout.ts:908)، وصدى req.box.w في
  // الرد أدناه كان ينهار بعد نجاح تصنيف المحرك TEXT_NOT_STRING.
  if (req.box == null || typeof req.box !== 'object' || Array.isArray(req.box)) {
    return {
      layout: { kind: 'invalid', issues: [{ code: 'BOX_NOT_FINITE', field: 'box' }] },
      box: { x: 0, y: 0, w: 0, h: 0 },
      padding: ZERO_PADDING,
      source: null,
      engineVersion: ENGINE_VERSION,
    };
  }
  const layout = await engine.layout(req.text, req.box, req.style);
  return {
    layout,
    box: { x: 0, y: 0, w: req.box.w, h: req.box.h },
    padding: req.style?.padding ?? ZERO_PADDING,
    source:
      typeof req.text === 'string'
        ? sourceOf(req.text, req.style?.digitPolicy)
        : null,
    engineVersion: ENGINE_VERSION,
  };
}
