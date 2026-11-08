// ═══════════════════════════════════════════════════════════════════════════
// P16-D05 (لوحة D · المرحلة 16) — v8-digest: أداة هضم كوربوس v8 (بوابة صفر-انزياح)
//
// يعيد إنتاج مسار استهلاك tests/unit/typography-corpus.test.ts حرفياً (1230س
// @ 0db1552): يقرأ tests/fixtures/typography-corpus/corpus.json (110 إدخالات
// 25/35/50) ويحرّك البطارية بالنداء نفسه (ShapingService.create(NASKH) مرة واحدة
// → new TextLayoutEngine(shaper, NASKH) لكل مستوى + الحالة المسجَّلة الوحيدة
// mixedMultiScriptRunFonts بـ FontRegistry.create(FONTS_DIR) — test:561-562)،
// ويبني ملخصات الهضم الثلاثة t1/t2/t3 بترتيب الكوربوس (ترتيب إدراج مستقر —
// نمط getRegions P20/PL3-112)، ثم JSON.stringify({t1,t2,t3}) → البايتات + sha256.
//
// أمانة النقل: كل حساب يُغذي digest[e.id] منسوخ حرفياً (الحقول بترتيبها).
// النداءات التي تغذي التوكيدات وحدها (توأمات الهوية، حلقات المحارف المفردة،
// قمع SVG/التنقيط لإدخالات v7 السبعة التي لا تسجل هضماً أصلاً في الاختبار)
// أُسقطت — لا أثر لها على قيم الهضم: المحرك دالة نقطة بلا حالة عابرة
// للاستدعاءات (كاش الخطوط يُدفأ بلا تغيير القياس). إدخالات v7 السبعة
// (T3-36..42) يُعاد نداء layout لها (تسلسل الاستدعاء نفسه) ولا تُسجّل —
// كما في الاختبار حرفياً.
//
// الاستعمال (نمط بوابة v7 من P15 — E02/G07): الالتقاط على شجرة الأساس،
// ثم مطابقة الأساس ≡ المطعَّمة ≡ بروفة الهبوط بالبت.
// ═══════════════════════════════════════════════════════════════════════════

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { splitRuns } from '../../src/main/services/typesetting/bidi';
import { ShapingService } from '../../src/main/services/typesetting/shaping';
import {
  TextLayoutEngine,
  layoutToSvg,
  unwrapOk,
} from '../../src/main/services/typesetting/layout';
import {
  classifyRegionShape,
  inscribedPadding,
} from '../../src/shared/typesetting/bubbleShape';
import { validatePaddingVsBox } from '../../src/shared/domain/validation';
import { FontRegistry } from '../../src/main/services/typesetting/fontRegistry';
import type { TextLayoutResult, LayoutOutcome } from '../../src/shared/typesetting/model';
import type { TextEffectStack } from '../../src/shared/editor/ballon';

// ─── أنواع مدخلات الكوربوس (نسخة مطابقة لواجهات الاختبار) ───

interface T1Entry {
  id: string;
  text: string;
  base: 'rtl' | 'ltr';
}
interface T2Entry {
  id: string;
  kind: string;
  text: string;
  text2?: string;
  half?: string;
  size: number;
  dir?: 'rtl' | 'ltr';
  features?: Record<string, number>;
  fontPath?: string;
}
interface T3Entry {
  id: string;
  kind: string;
  text: string;
  box: { w: number; h: number };
  polygon?: number[][] | null;
  region?: { x: number; y: number };
  shapePad?: { top: number; right: number; bottom: number; left: number };
  style: Record<string, unknown> & { digitPolicy?: 'preserve' | 'arabic-indic' | 'western' };
  effects?: TextEffectStack;
  /** P20/ADR-0022 (v9): ملف الشكل — يفعّل مسار widthAtY (T3-51..56). */
  shapeProfile?: import('../../src/shared/typesetting/bubbleShape').WritableShape;
}
interface Corpus {
  tier1Bidi: T1Entry[];
  tier2Shaping: T2Entry[];
  tier3Layout: T3Entry[];
}

export interface CorpusDigest {
  t1: Record<string, unknown>;
  t2: Record<string, unknown>;
  t3: Record<string, unknown>;
}

export interface DigestStats {
  bytes: number;
  sha256: string;
}

/** الحجم بالبايت + SHA-256 (نمط hashFile — projectService.ts:795-797) */
export function digestStats(d: unknown): DigestStats {
  const s = JSON.stringify(d);
  return {
    bytes: Buffer.byteLength(s, 'utf8'),
    sha256: createHash('sha256').update(s).digest('hex'),
  };
}

// ─── المستوى 1: bidi (splitRuns/visualRuns — test:202-222) ───

function runTier1(corpus: Corpus): Record<string, unknown> {
  const digest: Record<string, unknown> = {};
  for (const e of corpus.tier1Bidi) {
    const runs = splitRuns(e.text, e.base);
    digest[e.id] = runs.map((r) => [r.text, r.dir]);
  }
  return digest;
}

// ─── المستوى 2: التشكيل (test:224-583) ───

async function runTier2(
  shaper: ShapingService,
  corpus: Corpus,
  repoRoot: string,
): Promise<Record<string, unknown>> {
  const FONTS_DIR = join(repoRoot, 'resources', 'fonts');
  const NASKH = join(FONTS_DIR, 'NotoNaskhArabic-VF.ttf');
  const digest: Record<string, unknown> = {};
  const engine = new TextLayoutEngine(shaper, NASKH);
  for (const e of corpus.tier2Shaping) {
    switch (e.kind) {
      case 'basicArabic': {
        const r = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        await shaper.shape(e.text, { sizePx: e.size * 2, direction: 'rtl' });
        digest[e.id] = { g: r.glyphs.length, w: r.width.toFixed(3) };
        break;
      }
      case 'latinLtrClusters': {
        const r = await shaper.shape(e.text, { sizePx: e.size, direction: 'ltr' });
        digest[e.id] = r.glyphs.map((g) => g.cluster).join(',');
        break;
      }
      case 'mixedMeasureEqualsRunSum': {
        const runs = splitRuns(e.text, e.dir ?? 'rtl');
        let sum = 0;
        for (const r of runs)
          sum += (await shaper.shape(r.text, { sizePx: e.size, direction: r.dir })).width;
        const laid = unwrapOk(
          await engine.layout(e.text, { w: 10000, h: 200 }, {
            fontSize: e.size, minFontSize: 8, lineHeight: 1.5, align: 'start',
            direction: e.dir ?? 'rtl', autofit: false,
          }),
        );
        digest[e.id] = {
          runs: runs.length,
          lineW: +laid.lines[0]!.width.toFixed(2),
          sum: +sum.toFixed(2),
        };
        break;
      }
      case 'digitsAscendingClusters': {
        const r = await shaper.shape(e.text, { sizePx: e.size, direction: 'ltr' });
        digest[e.id] = r.glyphs.map((g) => g.cluster).join(',');
        break;
      }
      case 'spaceMonotonic': {
        const w1 = (await shaper.shape(e.text, { sizePx: e.size, direction: 'ltr' })).width;
        const w2 = (await shaper.shape(e.text2!, { sizePx: e.size, direction: 'ltr' })).width;
        digest[e.id] = [w1.toFixed(3), w2.toFixed(3)];
        break;
      }
      case 'lamAlefLigature': {
        const r = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        await shaper.shape('ل', { sizePx: e.size, direction: 'rtl' });
        await shaper.shape('ا', { sizePx: e.size, direction: 'rtl' });
        digest[e.id] = { g: r.glyphs.length, w: +r.width.toFixed(2) };
        break;
      }
      case 'joiningForms': {
        const r = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        digest[e.id] = { g: r.glyphs.length, w: +r.width.toFixed(2) };
        break;
      }
      case 'featureToggleMark': {
        const on = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        const off = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl', features: e.features });
        const mOn = on.glyphs.find((g) => g.xAdvance === 0)!;
        digest[e.id] = { on: [mOn.xOffset, mOn.yOffset], w: off.width };
        break;
      }
      case 'featureToggleRlig': {
        const on = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        const off = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl', features: e.features });
        digest[e.id] = { onW: on.width, offW: off.width };
        break;
      }
      case 'featureToggleKern': {
        const on = await shaper.shape(e.text, { sizePx: e.size, direction: e.dir ?? 'ltr' });
        const off = await shaper.shape(e.text, { sizePx: e.size, direction: e.dir ?? 'ltr', features: e.features });
        digest[e.id] = { onW: on.width, offW: off.width };
        break;
      }
      case 'fallbackTofuReported': {
        const res = unwrapOk(
          await engine.layout(e.text, { w: 500, h: 100 }, {
            fontSize: e.size, minFontSize: 8, lineHeight: 1.5, align: 'start',
            direction: 'rtl', autofit: false,
          }),
        );
        digest[e.id] = { cps: res.tofu!.codepoints.join(',') };
        break;
      }
      case 'fallbackChainCovers': {
        const SANS = join(FONTS_DIR, 'NotoSansArabic-VF.ttf');
        unwrapOk(
          await engine.layout(e.text, { w: 300, h: 80 }, {
            fontSize: e.size, minFontSize: 8, lineHeight: 1.5, align: 'start',
            direction: 'rtl', autofit: false,
          }),
        );
        const rescued = unwrapOk(
          await engine.layout(e.text, { w: 300, h: 80 }, {
            fontSize: e.size, minFontSize: 8, lineHeight: 1.5, align: 'start',
            direction: 'rtl', autofit: false, fallbacks: [SANS],
          }),
        );
        digest[e.id] = { rescued: true, w: +rescued.lines[0]!.width.toFixed(2) };
        break;
      }
      case 'fallbackNoFalsePositive': {
        unwrapOk(
          await engine.layout(e.text, { w: 300, h: 80 }, {
            fontSize: e.size, minFontSize: 8, lineHeight: 1.5, align: 'start',
            direction: 'rtl', autofit: false,
          }),
        );
        digest[e.id] = { tofu: 0 };
        break;
      }
      case 'marksZeroAdvance': {
        const r = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        await shaper.shape(e.text2!, { sizePx: e.size, direction: 'rtl' });
        digest[e.id] = { g: r.glyphs.length, w: +r.width.toFixed(2) };
        break;
      }
      case 'singleChar': {
        const r = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        digest[e.id] = r.width.toFixed(3);
        break;
      }
      case 'longWordMonotonic': {
        const wFull = (await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' })).width;
        const wHalf = (await shaper.shape(e.half!, { sizePx: e.size, direction: 'rtl' })).width;
        digest[e.id] = [wHalf.toFixed(3), wFull.toFixed(3)];
        break;
      }
      case 'determinism': {
        const a = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        digest[e.id] = a.glyphs.map((g) => g.gid).join(',');
        break;
      }
      case 'upperLatin': {
        const r = await shaper.shape(e.text, { sizePx: e.size, direction: 'ltr' });
        digest[e.id] = r.width.toFixed(3);
        break;
      }
      case 'bufferPool': {
        const before = { ...shaper.bufferStats };
        await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        const after = shaper.bufferStats;
        digest[e.id] = {
          dAlloc: after.allocations - before.allocations,
          dReuse: after.reuses - before.reuses,
        };
        break;
      }
      case 'zeroInkNoWidth': {
        const r = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        await shaper.shape(e.text2!, { sizePx: e.size, direction: 'rtl' });
        digest[e.id] = { w: +r.width.toFixed(2) };
        break;
      }
      case 'zwjJoiningKept': {
        const a = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        await shaper.shape(e.text2!, { sizePx: e.size, direction: 'rtl' });
        digest[e.id] = { w: +a.width.toFixed(2) };
        break;
      }
      case 'zwspJoiningTransparent': {
        const a = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        await shaper.shape(e.text2!, { sizePx: e.size, direction: 'rtl' });
        digest[e.id] = { w: +a.width.toFixed(2) };
        break;
      }
      case 'nbspSpaceWidth': {
        const a = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        await shaper.shape(e.text2!, { sizePx: e.size, direction: 'rtl' });
        digest[e.id] = { w: +a.width.toFixed(2) };
        break;
      }
      case 'isolateZeroAdvance': {
        const r = await shaper.shape(e.text, { sizePx: e.size, direction: 'rtl' });
        await shaper.shape(e.text2!, { sizePx: e.size, direction: 'rtl' });
        const iso = r.glyphs.find((g) => g.cluster === e.text.length - 1)!;
        digest[e.id] = { w: +r.width.toFixed(2), isoGid: iso.gid };
        break;
      }
      case 'cjkSansNoTofu': {
        const SC = join(repoRoot, e.fontPath!);
        const scShaper = await ShapingService.create(SC);
        const r = await scShaper.shape(e.text, { sizePx: e.size, direction: 'ltr' });
        digest[e.id] = {
          g: r.glyphs.length,
          w: +r.width.toFixed(2),
          gids: r.glyphs.map((g) => g.gid).join(','),
        };
        break;
      }
      case 'mixedMultiScriptRunFonts': {
        const registry = FontRegistry.create(FONTS_DIR);
        const engineReg = new TextLayoutEngine(shaper, NASKH, registry);
        const res = unwrapOk(
          await engineReg.layout(e.text, { w: 500, h: 100 }, {
            fontSize: e.size, minFontSize: 8, lineHeight: 1.5, align: 'start',
            direction: 'rtl', autofit: false,
          }),
        );
        const SC = join(FONTS_DIR, 'NotoSansSC-Regular.ttf');
        const cjk = res.lines[0]!.glyphs.filter((g) => g.fontPath === SC);
        digest[e.id] = {
          tofu: 0,
          cjkPath: SC.endsWith('NotoSansSC-Regular.ttf'),
          nCjk: cjk.length,
        };
        break;
      }
      default:
        throw new Error(`unknown tier2 kind: ${e.kind}`);
    }
  }
  return digest;
}

// ─── المستوى 3: التنضيد (test:585-1199) ───

async function runTier3(
  shaper: ShapingService,
  corpus: Corpus,
  repoRoot: string,
): Promise<Record<string, unknown>> {
  const FONTS_DIR = join(repoRoot, 'resources', 'fonts');
  const NASKH = join(FONTS_DIR, 'NotoNaskhArabic-VF.ttf');
  const digest: Record<string, unknown> = {};
  const engine = new TextLayoutEngine(shaper, NASKH);
  for (const e of corpus.tier3Layout) {
    const layout = async (): Promise<TextLayoutResult> =>
      unwrapOk(await engine.layout(e.text, e.box, e.style as never));
    switch (e.kind) {
      case 'shrinkToFit': {
        const r = await layout();
        digest[e.id] = {
          fs: r.fontSize, lines: r.lines.length,
          w: r.lines.map((l) => +l.width.toFixed(2)), ov: r.overflow,
        };
        break;
      }
      case 'noShrinkNeeded': {
        const r = await layout();
        digest[e.id] = { fs: r.fontSize };
        break;
      }
      case 'overflowFlagged': {
        const r = await layout();
        digest[e.id] = { overflow: r.overflow };
        break;
      }
      case 'multiLineWrap': {
        const r = await layout();
        digest[e.id] = { lines: r.lines.length };
        break;
      }
      case 'rtlSpillLeft': {
        const r = await layout();
        const xs = r.lines.flatMap((l) => l.segments.map((s) => s.x));
        digest[e.id] = { minX: +Math.min(...xs).toFixed(2) };
        break;
      }
      case 'ltrEndSpillLeft': {
        const r = await layout();
        const xs = r.lines.flatMap((l) => l.segments.map((s) => s.x));
        digest[e.id] = { minX: +Math.min(...xs).toFixed(2) };
        break;
      }
      case 'svgClip': {
        const r = await layout();
        const svg = await layoutToSvg(shaper, r, { x0: 10, y0: 10, clip: { w: e.box.w, h: e.box.h } });
        digest[e.id] = svg.length;
        break;
      }
      case 'svgNoClipByDefault': {
        const r = await layout();
        const svg = await layoutToSvg(shaper, r, { x0: 0, y0: 0 });
        digest[e.id] = svg.length;
        break;
      }
      case 'layoutDeterminism': {
        const a = await layout();
        await layout();
        const strip = (r: TextLayoutResult) => JSON.stringify({
          fs: r.fontSize,
          lines: r.lines.map((l) => [l.width, l.fontSize, l.segments.map((s) => [s.text, s.x])]),
        });
        digest[e.id] = strip(a).length;
        break;
      }
      case 'lineHeightRespected': {
        const r = await layout();
        digest[e.id] = { h: r.heightPx };
        break;
      }
      case 'mixedSegments': {
        const r = await layout();
        digest[e.id] = r.lines[0]!.segments.map((s) => s.text);
        break;
      }
      case 'zwspBreakConsumed': {
        const r = await layout();
        digest[e.id] = { lines: r.lines.length, starts: r.lines.map((l) => l.logicalStart) };
        break;
      }
      case 'nbspGlue': {
        const r = await layout();
        digest[e.id] = { lines: r.lines.length, starts: r.lines.map((l) => l.logicalStart) };
        break;
      }
      case 'spaceBreaks': {
        const r = await layout();
        digest[e.id] = { lines: r.lines.length };
        break;
      }
      case 'kinsokuNoLeadingPunct': {
        const r = await layout();
        digest[e.id] = { lines: r.lines.map((l) => l.text) };
        break;
      }
      case 'emergencyGraphemeBreak': {
        const r = await layout();
        digest[e.id] = { lines: r.lines.length, em: r.emergencyBreaks === true };
        break;
      }
      case 'longWordNoBreakWide': {
        await layout();
        digest[e.id] = { lines: 1, em: false };
        break;
      }
      case 'digitGroupGlue': {
        await layout();
        digest[e.id] = { lines: 1, ov: true, em: false };
        break;
      }
      case 'mandatorySeparator': {
        const r = await layout();
        digest[e.id] = { lines: r.lines.length, starts: [0, 8] };
        break;
      }
      case 'multiParagraphBlank': {
        const r = await layout();
        digest[e.id] = { lines: r.lines.length };
        break;
      }
      case 'hyphenBreakAfter': {
        const r = await layout();
        digest[e.id] = { lines: r.lines.map((l) => l.text) };
        break;
      }
      case 'paddingWrap': {
        const r = await layout();
        unwrapOk(await engine.layout(e.text, e.box, { ...e.style, padding: undefined } as never));
        digest[e.id] = { lines: r.lines.length, h: r.heightPx, ov: r.overflow };
        break;
      }
      case 'paddingBaseline': {
        const r = await layout();
        digest[e.id] = { b0: +r.lines[0]!.baselineY.toFixed(3) };
        break;
      }
      case 'paddingOverflowFlag': {
        const r = await layout();
        const bare = unwrapOk(
          await engine.layout(e.text, e.box, { ...e.style, padding: undefined } as never),
        );
        digest[e.id] = { lines: r.lines.length, h: r.heightPx, ov: r.overflow, bareOv: bare.overflow };
        break;
      }
      case 'justifyDeterminism': {
        const d1 = await layout();
        await layout();
        digest[e.id] = { w: d1.lines[0]!.width, x: d1.lines[0]!.segments[0]!.x };
        break;
      }
      // ══ كوربوس v6 — inscribed (P13-G04): المضلع حشية رباعية ══
      case 'inscribedDiamond':
      case 'inscribedCloud':
      case 'inscribedEllipse': {
        const bb = { x: e.region!.x, y: e.region!.y, w: e.box.w, h: e.box.h };
        const shape = classifyRegionShape({ bbox: bb, polygon: e.polygon! })!;
        const quad = inscribedPadding(shape, bb, { userPad: e.shapePad, grid: 4 });
        const r = unwrapOk(
          await engine.layout(e.text, e.box, { ...e.style, padding: quad } as never),
        );
        digest[e.id] = {
          quad: [quad.left, quad.right, quad.top, quad.bottom].map((v) => +v.toFixed(2)),
          fs: r.fontSize, n: r.lines.length, w: r.lines.map((l) => +l.width.toFixed(2)),
          b0: +r.lines[0]!.baselineY.toFixed(2),
        };
        break;
      }
      case 'inscribedFloorReached': {
        const bb = { x: e.region!.x, y: e.region!.y, w: e.box.w, h: e.box.h };
        const shape = classifyRegionShape({ bbox: bb, polygon: e.polygon! })!;
        const quad = inscribedPadding(shape, bb, { userPad: e.shapePad, grid: 4 });
        const r = unwrapOk(
          await engine.layout(e.text, e.box, { ...e.style, padding: quad } as never),
        );
        digest[e.id] = {
          fs: r.fontSize, n: r.lines.length, h: r.heightPx, ov: r.overflow,
          vov: r.visualOverflow === true, em: r.emergencyBreaks === true,
        };
        break;
      }
      case 'inscribedNoPolygonIdentity': {
        const r = unwrapOk(await engine.layout(e.text, e.box, e.style as never));
        const d30 = corpus.tier3Layout.find((x) => x.id === 'T3-30')!;
        const d30bb = { x: d30.region!.x, y: d30.region!.y, w: d30.box.w, h: d30.box.h };
        const d30shape = classifyRegionShape({ bbox: d30bb, polygon: d30.polygon! })!;
        const d30quad = inscribedPadding(d30shape, d30bb, { userPad: d30.shapePad, grid: 4 });
        const d30r = unwrapOk(
          await engine.layout(d30.text, d30.box, { ...d30.style, padding: d30quad } as never),
        );
        digest[e.id] = {
          fs: r.fontSize, n: r.lines.length,
          w: r.lines.map((l) => +l.width.toFixed(2)),
          b0: +r.lines[0]!.baselineY.toFixed(2),
          mono: r.lines.length < d30r.lines.length,
        };
        break;
      }
      case 'inscribedCollapseInvalid': {
        const bb = { x: e.region!.x, y: e.region!.y, w: e.box.w, h: e.box.h };
        const shape = classifyRegionShape({ bbox: bb, polygon: e.polygon! })!;
        const quad = inscribedPadding(shape, bb, { userPad: e.shapePad, grid: 4 });
        validatePaddingVsBox(e.box, { padding: quad } as never);
        const out: LayoutOutcome = await engine.layout(
          e.text, e.box, { ...e.style, padding: quad } as never,
        );
        digest[e.id] = {
          quad: [quad.left, quad.right, quad.top, quad.bottom].map((v) => +v.toFixed(2)),
          kind: out.kind,
          codes: out.kind === 'invalid' ? out.issues.map((i) => i.code) : [],
        };
        break;
      }
      // ══ كوربوس v7 — التأثيرات (P14-D06): لا هضم مسجَّلاً في الاختبار —
      // يُعاد نداء layout وحده (تسلسل الاستدعاء نفسه) والقمع خارج الهضم ══
      case 'effectsShadowOutlinePair':
      case 'effectsGradientHarakat':
      case 'effectsHollowLamAlef':
      case 'effectsRotationOverflow':
      case 'effectsEmptyStackIdentity':
      case 'effectsExportFunnel':
      case 'effectsValidateGate': {
        unwrapOk(await engine.layout(e.text, { w: e.box.w, h: e.box.h }, e.style as never));
        break;
      }
      // ══ كوربوس v8 — النص المختلط (P15-B02/D06) ══
      case 'digitPolicy': {
        const r = await layout();
        const policy = e.style.digitPolicy ?? 'preserve';
        digest[e.id] = { policy, w: r.lines.map((l) => +l.width.toFixed(2)), h: r.heightPx };
        break;
      }
      case 'kinsokuArabicQuoteEdge': {
        const r = await layout();
        digest[e.id] = { lines: r.lines.map((l) => l.text) };
        break;
      }
      case 'verticalMixedColumn': {
        const r = await layout();
        digest[e.id] = { lines: r.lines.length, w: r.lines.map((l) => +l.width.toFixed(2)), h: r.heightPx };
        break;
      }
      // ══ كوربوس v9 — widthAtY (P20/ADR-0022): مرآة الاختبار حرفياً (نفس
      // النداءات/الترتيب — القيم المقيسة تُقفل في الهضم بالتطابق). ══
      case 'widthAtYEllipseRecovery': {
        const quad = inscribedPadding(
          (e.style as { shapeProfile: never }).shapeProfile,
          { x: 0, y: 0, w: e.box.w, h: e.box.h },
          { userPad: { top: 0, right: 0, bottom: 0, left: 0 } },
        );
        unwrapOk(await engine.layout(e.text, e.box, { ...e.style, padding: quad, shapeProfile: undefined } as never));
        const r = await layout();
        digest[e.id] = {
          fsp: r.fontSize, n: r.lines.length, w: r.lines.map((l) => +l.width.toFixed(2)),
          ov: r.overflow, probes: r.autofitProbes,
        };
        break;
      }
      case 'widthAtYFloorHonest':
      case 'widthAtYPolygonIrregular':
      case 'widthAtYNarrowBubble': {
        const r = await layout();
        digest[e.id] = {
          fs: r.fontSize, n: r.lines.length, h: r.heightPx, ov: r.overflow,
          probes: r.autofitProbes,
        };
        break;
      }
      case 'widthAtYLegacyIdentity': {
        const r = await layout();
        digest[e.id] = { fs: r.fontSize, n: r.lines.length, w: r.lines.map((l) => +l.width.toFixed(2)) };
        break;
      }
      case 'widthAtYScanProbes': {
        const r = await layout();
        digest[e.id] = { fs: r.fontSize, n: r.lines.length, probes: r.autofitProbes };
        break;
      }
      default:
        throw new Error(`unknown tier3 kind: ${e.kind}`);
    }
  }
  return digest;
}

// ─── البطارية الكاملة — كما في it() الرئيسي (test:1201-1223) ───

export interface CorpusDigestRun {
  digest: CorpusDigest;
  counts: { t1: number; t2: number; t3: number; total: number };
}

/** تمريرة واحدة بالبطارية فوق مشكّل معطى (test:1211-1215) */
async function runTiers(
  shaper: ShapingService,
  corpus: Corpus,
  repoRoot: string,
): Promise<CorpusDigest> {
  return {
    t1: runTier1(corpus),
    t2: await runTier2(shaper, corpus, repoRoot),
    t3: await runTier3(shaper, corpus, repoRoot),
  };
}

function loadCorpus(repoRoot: string): Corpus {
  return JSON.parse(
    readFileSync(join(repoRoot, 'tests', 'fixtures', 'typography-corpus', 'corpus.json'), 'utf8'),
  );
}

/** تشغيل البطارية كاملة مرة واحدة — ShapingService.create(NASKH) ثم المستويات الثلاثة */
export async function runV8CorpusDigest(repoRoot: string): Promise<CorpusDigestRun> {
  const corpus = loadCorpus(repoRoot);
  const NASKH = join(repoRoot, 'resources', 'fonts', 'NotoNaskhArabic-VF.ttf');
  const shaper = await ShapingService.create(NASKH);
  const digest = await runTiers(shaper, corpus, repoRoot);
  return {
    digest,
    counts: {
      t1: corpus.tier1Bidi.length,
      t2: corpus.tier2Shaping.length,
      t3: corpus.tier3Layout.length,
      total:
        corpus.tier1Bidi.length + corpus.tier2Shaping.length + corpus.tier3Layout.length,
    },
  };
}

/**
 * الالتقاط المزدوج (حتمية التشغيلتين — test:1209-1222): **مشكّل واحد مشترك**
 * عبر البطاريتين كما في الاختبار حرفياً (ShapingService.create(NASKH) مرة ثم
 * المستويات مرتين به) — عقد d1==d2: JSON.stringify(d2) === JSON.stringify(d1).
 */
export async function captureV8DigestPair(
  repoRoot: string,
): Promise<{
  counts: { t1: number; t2: number; t3: number; total: number };
  d1: CorpusDigest;
  d2: CorpusDigest;
  bitIdentical: boolean;
  stats1: DigestStats;
  stats2: DigestStats;
}> {
  const corpus = loadCorpus(repoRoot);
  const NASKH = join(repoRoot, 'resources', 'fonts', 'NotoNaskhArabic-VF.ttf');
  const shaper = await ShapingService.create(NASKH);
  const d1 = await runTiers(shaper, corpus, repoRoot);
  const d2 = await runTiers(shaper, corpus, repoRoot);
  const stats1 = digestStats(d1);
  const stats2 = digestStats(d2);
  return {
    counts: {
      t1: corpus.tier1Bidi.length,
      t2: corpus.tier2Shaping.length,
      t3: corpus.tier3Layout.length,
      total:
        corpus.tier1Bidi.length + corpus.tier2Shaping.length + corpus.tier3Layout.length,
    },
    d1,
    d2,
    bitIdentical: JSON.stringify(d2) === JSON.stringify(d1),
    stats1,
    stats2,
  };
}
