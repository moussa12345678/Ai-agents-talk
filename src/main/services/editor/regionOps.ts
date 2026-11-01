// RegionOpsEngine — LAYER 2 · PHASE 17
// محرر فقاعات ومناطق متقدم (المواصفة السلوكية المستقلة: docs/layer-2/research/BT_EDITOR_RE.md §4 + BT_ARCHITECTURE.md §4):
// إسناد هندسي نص↔فقاعة، ملاءمة نص لصندوق (بحث ثنائي بمقاس حقيق)، أقفال، تجميع، إعادة ترتيب،
// دوران/تحجيم — كلها كعمليات قابلة للتراجع (payload + inverse) عبر CommandStack الموجود.
import type { BBox, SpeechBubble, TextRegion } from '@shared/domain/types';
import type { BubbleFitRequest, BubbleFitResult, RegionEditOp } from '@shared/editor/ballon';

// ---------- الإسناد الهندسي نص ↔ فقاعة ----------

function polygonBBox(polygon: number[][]): BBox {
  const xs = polygon.map((p) => p[0]!);
  const ys = polygon.map((p) => p[1]!);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** نسبة تقاطع منطقة مع فقاعة (تطبيع على مساحة المنطقة — مواصفة سلوكية هندسية) */
export function coverageRatio(region: BBox, bubblePolygon: number[][]): number {
  const bb = polygonBBox(bubblePolygon);
  const ix = Math.max(0, Math.min(region.x + region.w, bb.x + bb.w) - Math.max(region.x, bb.x));
  const iy = Math.max(0, Math.min(region.y + region.h, bb.y + bb.h) - Math.max(region.y, bb.y));
  const inter = ix * iy;
  const regionArea = Math.max(1, region.w * region.h);
  return inter / regionArea;
}

/**
 * إسناد المناطق إلى أفضل فقاعة هندسياً.
 * يعيد خريطة regionId → bubbleId مع مراعاة عتبة تغطية دنيا (غير المطابقة تبقى بلا فقاعة).
 */
export function associateRegionsToBubbles(
  regions: Pick<TextRegion, 'id' | 'bbox' | 'bubbleId' | 'locked'>[],
  bubbles: SpeechBubble[],
  minCoverage = 0.4,
): Map<string, string | null> {
  const result = new Map<string, string | null>();
  for (const r of regions) {
    // القفل قرار مستخدم: لا يُمس (قاعدة أقفال المستخدم غير قابلة للتجاوز)
    if (r.locked) {
      result.set(r.id, r.bubbleId);
      continue;
    }
    let best: { id: string; ratio: number } | null = null;
    for (const b of bubbles) {
      const ratio = coverageRatio(r.bbox, b.polygon);
      if (!best || ratio > best.ratio) best = { id: b.id, ratio };
    }
    result.set(r.id, best && best.ratio >= minCoverage ? best.id : null);
  }
  return result;
}

/** استخراج منطقة فقاعة تقليدياً: أكبر جوف لون-موحد يحتوي نقطة البذرة (صفر AI) */
export function extractBubbleRegion(
  image: { width: number; height: number; rgba: Uint8Array },
  seed: { x: number; y: number },
  tolerance = 24,
): number[][] | null {
  const { width, height, rgba } = image;
  const sx = Math.round(seed.x);
  const sy = Math.round(seed.y);
  if (sx < 0 || sy < 0 || sx >= width || sy >= height) return null;
  const base = (sy * width + sx) * 4;
  const br = rgba[base]!;
  const bg = rgba[base + 1]!;
  const bb = rgba[base + 2]!;
  const tolSq = tolerance * tolerance * 3;
  const visited = new Uint8Array(width * height);
  const stack: [number, number][] = [[sx, sy]];
  let minX = sx;
  let maxX = sx;
  let minY = sy;
  let maxY = sy;
  let count = 0;
  while (stack.length > 0) {
    const [x, y] = stack.pop()!;
    if (x < 0 || y < 0 || x >= width || y >= height) continue;
    const idx = y * width + x;
    if (visited[idx]) continue;
    const i = idx * 4;
    const dr = rgba[i]! - br;
    const dg = rgba[i + 1]! - bg;
    const db = rgba[i + 2]! - bb;
    if (dr * dr + dg * dg + db * db > tolSq) continue;
    visited[idx] = 1;
    count++;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  if (count < 32) return null; // جوف ضئيل جداً — ليس فقاعة (عتبة سلوكية)
  return [
    [minX, minY],
    [maxX, minY],
    [maxX, maxY],
    [minX, maxY],
  ];
}

// ---------- ملاءمة النص لصندوق الفقاعة ----------

export type MeasureFn = (text: string, fontSize: number) => Promise<{ width: number; height: number }>;

/** لف الكلمات عند حجم معين (المقاس يُحقن — في التطبيق: محرك التنضيد الحقيقي) */
async function wrapLines(measure: MeasureFn, text: string, fontSize: number, maxW: number): Promise<string[]> {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const cand = current ? `${current} ${w}` : w;
    const m = await measure(cand, fontSize);
    if (m.width <= maxW || !current) current = cand;
    else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * ملاءمة تلقائية: أكبر حجم خط يفي داخل صندوق الفقاعة (ببحث ثنائي).
 * مواصفة: إن لم يفِ حتى الحد الأدنى يعيد requiredScale > 1 (نسبة التضخيم اللازمة).
 */
export async function fitTextToBubble(
  measure: MeasureFn,
  req: BubbleFitRequest,
): Promise<BubbleFitResult> {
  const innerW = Math.max(8, req.box.w - 2 * req.margin);
  const innerH = Math.max(8, req.box.h - 2 * req.margin);
  const fits = async (size: number) => {
    const lines = await wrapLines(measure, req.text, size, innerW);
    const m = await measure(req.text.split(/\s+/).filter(Boolean).join(' ') || req.text, size);
    void m;
    const height = lines.length * size * 1.6; // lineHeight افتراضي متسق مع نموذج التنسيق
    const widest = await Promise.all(lines.map((l) => measure(l, size)));
    const maxW = Math.max(0, ...widest.map((x) => x.width));
    return { lines, ok: height <= innerH && maxW <= innerW };
  };
  let lo = Math.max(4, req.minFontSize);
  let hi = Math.max(lo, req.maxFontSize);
  let best: { size: number; lines: string[] } = { size: lo, lines: [] };
  if ((await fits(hi)).ok) {
    const f = await fits(hi);
    best = { size: hi, lines: f.lines };
  } else {
    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      const f = await fits(mid);
      if (f.ok) {
        best = { size: mid, lines: f.lines };
        lo = mid + 1;
      } else hi = mid - 1;
    }
  }
  if (best.lines.length === 0) best.lines = (await fits(best.size)).lines;
  const finalCheck = await fits(best.size);
  const widthAtMin = await measure(req.text, best.size);
  const requiredScale = finalCheck.ok
    ? 1
    : Math.max(widthAtMin.width / Math.max(1, innerW), (best.lines.length * best.size * 1.6) / Math.max(1, innerH));
  return {
    fontSize: best.size,
    lines: finalCheck.lines,
    fits: finalCheck.ok,
    requiredScale: Number(requiredScale.toFixed(3)),
  };
}

// ---------- عمليات قابلة للتراجع (payload + inverse لكل عملية) ----------

export interface UndoableOp {
  kind: string;
  payload: RegionEditOp;
  inverse: RegionEditOp;
  label: string;
}

const bboxCopy = (b: BBox): BBox => ({ ...b });

export function planRegionEdit(op: RegionEditOp, context: { regions: Map<string, { bbox: BBox; order?: number }> }): UndoableOp | null {
  const region = context.regions.get(op.kind === 'associate' ? op.regionId : 'regionId' in op ? (op as { regionId?: string }).regionId ?? '' : '');
  switch (op.kind) {
    case 'move': {
      void region;
      return {
        kind: 'region-move',
        payload: op,
        inverse: { ...op, dx: -op.dx, dy: -op.dy },
        label: `تحريك منطقة ${op.regionId}`,
      };
    }
    case 'resize': {
      return {
        kind: 'region-resize',
        payload: op,
        inverse: { ...op, before: bboxCopy(op.after), after: bboxCopy(op.before) },
        label: `تحجيم منطقة ${op.regionId}`,
      };
    }
    case 'rotate': {
      return {
        kind: 'region-rotate',
        payload: op,
        inverse: { ...op, deltaDeg: -op.deltaDeg },
        label: `تدوير منطقة ${op.regionId}`,
      };
    }
    case 'associate': {
      return {
        kind: 'region-associate',
        payload: op,
        inverse: { ...op, bubbleId: op.previousBubbleId, previousBubbleId: op.bubbleId },
        label: `إسناد منطقة ${op.regionId} إلى فقاعة`,
      };
    }
    case 'lock': {
      return {
        kind: 'region-lock',
        payload: op,
        inverse: { ...op, payload: { ...op.payload, locked: !op.payload.locked } },
        label: op.payload.locked ? `تثبيت ${op.payload.regionIds.length} مناطق` : `تحرير ${op.payload.regionIds.length} مناطق`,
      };
    }
    case 'group': {
      return {
        kind: 'region-group',
        payload: op,
        inverse: op,
        label: op.payload.groupId ? `تجميع ${op.payload.regionIds.length} مناطق` : `فك تجميع ${op.payload.regionIds.length} مناطق`,
      };
    }
    case 'reorder': {
      const inverseTo = op.fromIndex;
      return {
        kind: 'region-reorder',
        payload: op,
        inverse: { ...op, toIndex: inverseTo },
        label: `إعادة ترتيب منطقة ${op.regionId}`,
      };
    }
  }
  return null;
}
