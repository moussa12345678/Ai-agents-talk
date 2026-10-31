// InpaintPolicy — LAYER 2 · PHASE 20
// سياسة الإصلاح السحابي: سقف تكلفة لكل عملية/صفحة + حدود تقطيع + فحص لزوم الإصلاح.
// مواصفة: لا يُستدعى مزود صور قبل اعتماد الميزانية — والفرشاة التقليدية لا تمر من هنا إطلاقاً.
import type { InpaintTilePlan } from '@shared/editor/ballon';

export interface InpaintBudgetConfig {
  /** الحد الأقصى لكل صفحة بالدولار (null = بلا سقف — غير مستحسن إنتاجياً) */
  perPageUsd: number | null;
  /** تقدير تكلفة القسمة الواحدة (دولار) — يُضبط حسب تسعيرة المزود المعتمد */
  perTileUsd: number;
  /** أكبر ضلع للقسمة (نمط KŌMA الموثق) */
  maxTileSide: number;
  /** تداخل الأقسام بالبكسل */
  tileOverlapPx: number;
  /** أقل بكسلات قناع في القسمة كي تُرسل (توفير طلبات شبه فارغة) */
  minMaskPixelsPerTile: number;
}

export const DEFAULT_INPAINT_BUDGET: InpaintBudgetConfig = {
  perPageUsd: 0.5,
  perTileUsd: 0.04,
  maxTileSide: 1800,
  tileOverlapPx: 160,
  minMaskPixelsPerTile: 64,
};

export interface InpaintDecision {
  allowed: boolean;
  tiles: InpaintTilePlan[];
  estimatedCostUsd: number;
  reason: string;
}

/** يقرر: هل تُرسل عملية الإصلاح للمزود؟ وبأي أقسام وبأي تكلفة متوقعة؟ */
export function decideInpaint(tiles: InpaintTilePlan[], spentUsd: number, cfg: InpaintBudgetConfig): InpaintDecision {
  const useful = tiles.filter((t) => t.maskPixels >= cfg.minMaskPixelsPerTile);
  const cost = Number((useful.length * cfg.perTileUsd).toFixed(4));
  if (useful.length === 0) {
    return { allowed: false, tiles: [], estimatedCostUsd: 0, reason: 'لا بكسلات قناع كافية في أي قسمة' };
  }
  if (cfg.perPageUsd !== null && spentUsd + cost > cfg.perPageUsd) {
    // تجميد جزئي: نرسل ما تسمح به الميزانية (الأغنى أولاً — الترتيب من planInpaintTiles)
    let acc = 0;
    const allowed: InpaintTilePlan[] = [];
    for (const t of useful) {
      if (spentUsd + acc + cfg.perTileUsd > cfg.perPageUsd) break;
      acc += cfg.perTileUsd;
      allowed.push(t);
    }
    if (allowed.length === 0) {
      return { allowed: false, tiles: [], estimatedCostUsd: 0, reason: `سقف الصفحة $${cfg.perPageUsd} مستهلك (الم spending=${spentUsd.toFixed(3)})` };
    }
    return {
      allowed: true,
      tiles: allowed,
      estimatedCostUsd: Number(acc.toFixed(4)),
      reason: `تجميد جزئي بسبب سقف الصفحة: ${allowed.length}/${useful.length} قسمة`,
    };
  }
  return { allowed: true, tiles: useful, estimatedCostUsd: cost, reason: 'ضمن الميزانية' };
}
