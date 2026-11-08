// ═══════════════════════════════════════════════════════════════════════════
// P20-R2 · gen-visual-golden.mjs — مولّد العطلة الذهبية للهارنس البصري (FR-T4-017)
//
// الوظيفة: إعادة توليد tests/fixtures/visual-regression/golden.json فوق المحرك
// الحقيقي (ShapingService.create(NASKH) → TextLayoutEngine بلا تسجيل — بناء
// حاضنة الكوربوس نفسها typography-corpus.test.ts:596) للحالات المختلطة:
//   · T3-43/49/50 (المختلط الجامع + العوازل عبر اللف) — النمط من مدخلات الكوربوس
//     حرفياً (fallbacks كما يقول style المدخل).
//   · T3-51..56 (مسار widthAtY — corpus v9/ADR-0022، shapeProfile من style المدخل).
//   · T1-19..25@layout (نصوص المستوى الأول عبر المحرك بنمط ثابت: fontSize 20 ·
//     lineHeight 1.5 · align start · direction حسب base المدخل · صندوق 200×120 ·
//     autofit false — مفاتيح @layout كي لا تتصادم مع هضم tier1Bidi النصي).
//
// البصمات لكل حالة (كلها حتمية): svgBytes (Buffer.byteLength للـSVG) · svgSha256
// (sha256 لسلسلة SVG نفسها من layoutToSvg بـ{x0:0,y0:0} بلا clip — عدّاد القصّ
// العالمي layoutToSvgClipCounter يظل صفراً فيُقصّ البثّ) · glyphCount (مجموع
// غليفات lines) · firstGlyph ([x,y] لأول غليف مقرّباً إلى منزلتين) — ولخمس حالات
// تمثيلية (T3-49 · T3-51 · T3-53 · T3-43 · T1-21@layout) بصمات تنقيط sharp
// الإضافية rasterSha256/rasterBytes (sharp(Buffer.from(svg)).png() — كثافة 72
// الضمنية، نفس شبكة rasterizeEffects@effects.ts:250).
//
// الحتمية: التوليد نفسه يتحقق داخلياً ×2 (تمريرتان بمحرك جديد لكل تمريرة فوق
// مشكّل واحد — نمط captureV8DigestPair/v8-digest-core.ts:690) والتنقيط ×3
// (تكرار عملية + تمريرة ثانية) قبل كتابة الملف — أي انزياح يُرمى ولا يُكتب ذهبي.
// generatedAt سلسلة ثابتة بلا ساعة حية: إعادة التوليد بتّياً مستقرة.
//
// التشغيل من جذر المستودع:  node scripts/gen-visual-golden.mjs
// ═══════════════════════════════════════════════════════════════════════════
import { createRequire } from 'node:module';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url))); // scripts/.. = جذر المستودع
const req = createRequire(join(ROOT, 'package.json'));
const esbuildNs = await import(pathToFileURL(req.resolve('esbuild')).href);
const esbuild = esbuildNs.default?.build ? esbuildNs.default : esbuildNs;
const sharp = (await import(pathToFileURL(req.resolve('sharp')).href)).default;

const CORPUS_PATH = join(ROOT, 'tests', 'fixtures', 'typography-corpus', 'corpus.json');
const GOLDEN_PATH = join(ROOT, 'tests', 'fixtures', 'visual-regression', 'golden.json');
const NASKH = join(ROOT, 'resources', 'fonts', 'NotoNaskhArabic-VF.ttf');

/** سلسلة ثابتة — لا تاريخ حيّ (إعادة التوليد بتّياً مستقرة) */
const GENERATED_AT = 'P20-R2 fixed-stamp: deterministic regeneration (no live clock)';

// ── انتقاء الحالات — نفس منطق tests/unit/visual-regression.test.ts بالبت ──
const T3_RE = /^T3-(43|49|50|5[1-6])$/;
const T1_RE = /^T1-(19|2[0-5])$/;
const corpus = JSON.parse(readFileSync(CORPUS_PATH, 'utf8'));
const t3 = corpus.tier3Layout.filter((e) => T3_RE.test(e.id));
const t1 = corpus.tier1Bidi.filter((e) => T1_RE.test(e.id));
if (t3.length !== 9) throw new Error(`expected 9 tier3 cases, got ${t3.length}`);
if (t1.length !== 7) throw new Error(`expected 7 tier1 cases, got ${t1.length}`);

/** T1@layout: النمط الثابت المحدّد في مهمة P20-R2 */
const t1Style = (base) => ({
  fontSize: 20,
  lineHeight: 1.5,
  align: 'start',
  direction: base,
  autofit: false,
});
const caseSpecs = [
  ...t3.map((e) => ({ key: e.id, text: e.text, box: e.box, style: e.style })),
  ...t1.map((e) => ({
    key: `${e.id}@layout`,
    text: e.text,
    box: { w: 200, h: 120 },
    style: t1Style(e.base),
  })),
];

/** الحالات الخمس المنقَّطة (الأبطأ — التمثيل الكافي): الرائد المختلط T3-49 ·
 * استرداد widthAtY T3-51 · المضلع غير المنتظم T3-53 · اللف المختلط T3-43 ·
 * تعاقب AN+EN في T1-21. */
const RASTER_KEYS = ['T3-49', 'T3-51', 'T3-53', 'T3-43', 'T1-21@layout'];

// ── مدخل TS مجمّع بـesbuild (نمط scripts/p16-gates/v8-shift.ts:126-143 حرفياً:
// stdin + tsconfig.node.json + external harfbuzzjs) — التنقيط في هذا الملف نفسه ──
const ENTRY_TS = `
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, layoutToSvg, unwrapOk } from '@main/services/typesetting/layout';
import { createHash } from 'node:crypto';

const NASKH = ${JSON.stringify(NASKH)};
const CASES = ${JSON.stringify(caseSpecs)};

async function renderPass(shaper) {
  const engine = new TextLayoutEngine(shaper, NASKH); // محرك جديد لكل تمريرة (نمط runTiers)
  const svgByKey = {};
  const fps = {};
  for (const c of CASES) {
    const r = unwrapOk(await engine.layout(c.text, c.box, c.style));
    const svg = await layoutToSvg(shaper, r, { x0: 0, y0: 0 });
    let glyphCount = 0;
    let firstGlyph = null;
    for (const line of r.lines) {
      for (const g of line.glyphs) {
        if (firstGlyph === null) firstGlyph = [+g.x.toFixed(2), +g.y.toFixed(2)];
        glyphCount++;
      }
    }
    svgByKey[c.key] = svg;
    fps[c.key] = {
      svgBytes: Buffer.byteLength(svg, 'utf8'),
      svgSha256: createHash('sha256').update(svg, 'utf8').digest('hex'),
      glyphCount,
      firstGlyph,
    };
  }
  return { svgByKey, fps };
}

export async function main() {
  const shaper = await ShapingService.create(NASKH);
  const pass1 = await renderPass(shaper);
  const pass2 = await renderPass(shaper);
  return { pass1, pass2 };
}
`;

async function main() {
  const tmp = mkdtempSync(join(tmpdir(), 'p20r2-golden-'));
  let pass1;
  let pass2;
  try {
    const bundlePath = join(tmp, 'gen-visual-golden.bundle.mjs');
    await esbuild.build({
      stdin: {
        contents: ENTRY_TS,
        resolveDir: ROOT,
        loader: 'ts',
        sourcefile: 'gen-visual-golden.entry.ts',
      },
      bundle: true,
      format: 'esm',
      platform: 'node',
      target: 'node22',
      outfile: bundlePath,
      tsconfig: join(ROOT, 'tsconfig.node.json'),
      external: ['harfbuzzjs'],
      logLevel: 'silent',
    });
    // زرع __zenithDynamicImport بنمط v8-shift.ts:140-141 (harfbuzzjs ESM/TLA عبر require)
    globalThis.__zenithDynamicImport = (m) => import(pathToFileURL(req.resolve(m)).href);
    const mod = await import(pathToFileURL(bundlePath).href);
    ({ pass1, pass2 } = await mod.main());
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }

  // ── الحتمية الداخلية: تمريرتان ⇒ بصمات متطابقة بالبت (وإلا لا يُكتب ذهبي) ──
  const fps1 = JSON.stringify(pass1.fps);
  const fps2 = JSON.stringify(pass2.fps);
  if (fps1 !== fps2) {
    for (const c of caseSpecs) {
      const a = JSON.stringify(pass1.fps[c.key]);
      const b = JSON.stringify(pass2.fps[c.key]);
      if (a !== b) console.error(`NON-DETERMINISTIC: ${c.key}\n  pass1=${a}\n  pass2=${b}`);
    }
    throw new Error('gen-visual-golden: pass1 !== pass2 — refusing to write golden');
  }

  // ── التنقيط ×3 لكل حالة منقطة: تكرار العملية + سلسلة التمريرة الثانية ──
  const rasterSet = new Set(RASTER_KEYS);
  const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
  for (const key of RASTER_KEYS) {
    const svg1 = pass1.svgByKey[key];
    const svg2 = pass2.svgByKey[key];
    if (svg1 !== svg2) throw new Error(`gen-visual-golden: svg drift between passes for ${key}`);
    const a = await sharp(Buffer.from(svg1)).png().toBuffer();
    const a2 = await sharp(Buffer.from(svg1)).png().toBuffer();
    const b = await sharp(Buffer.from(svg2)).png().toBuffer();
    if (Buffer.compare(a, a2) !== 0)
      throw new Error(`gen-visual-golden: sharp not repeatable for ${key}`);
    if (Buffer.compare(a, b) !== 0)
      throw new Error(`gen-visual-golden: raster drift between passes for ${key}`);
    pass1.fps[key].rasterSha256 = sha256(a);
    pass1.fps[key].rasterBytes = a.byteLength;
  }

  // ── العطلة الذهبية بترتيب الحالات القانوني (ترتيب الإدراج محفوظ في JSON) ──
  const cases = {};
  for (const c of caseSpecs) {
    const fp = pass1.fps[c.key];
    cases[c.key] = rasterSet.has(c.key)
      ? {
          svgBytes: fp.svgBytes,
          svgSha256: fp.svgSha256,
          glyphCount: fp.glyphCount,
          firstGlyph: fp.firstGlyph,
          rasterSha256: fp.rasterSha256,
          rasterBytes: fp.rasterBytes,
        }
      : {
          svgBytes: fp.svgBytes,
          svgSha256: fp.svgSha256,
          glyphCount: fp.glyphCount,
          firstGlyph: fp.firstGlyph,
        };
  }
  const golden = { version: 1, generatedAt: GENERATED_AT, cases };
  mkdirSync(dirname(GOLDEN_PATH), { recursive: true });
  writeFileSync(GOLDEN_PATH, `${JSON.stringify(golden, null, 2)}\n`, 'utf8');

  // ── ملخص قابل للفحص ──
  const bytes = caseSpecs.map((c) => pass1.fps[c.key].svgBytes);
  const glyphs = caseSpecs.reduce((s, c) => s + pass1.fps[c.key].glyphCount, 0);
  console.log('=== gen-visual-golden (P20-R2) ===');
  console.log(
    `cases: ${caseSpecs.length} (${t3.length} tier3 + ${t1.length} tier1@layout) · rasters: ${RASTER_KEYS.length}`,
  );
  console.log(`determinism: pass1 === pass2 (bit-identical) · sharp repeat + cross-pass identical`);
  console.log(
    `glyphs total: ${glyphs} · svgBytes range: ${Math.min(...bytes)}..${Math.max(...bytes)}`,
  );
  for (const key of RASTER_KEYS) {
    console.log(
      `raster ${key}: ${pass1.fps[key].rasterBytes}B · ${pass1.fps[key].rasterSha256.slice(0, 16)}…`,
    );
  }
  console.log(`written: ${GOLDEN_PATH} (${readFileSync(GOLDEN_PATH).byteLength}B)`);
}

main().catch((e) => {
  console.error('gen-visual-golden FAILED:', e);
  process.exit(1);
});
