// ═══════════════════════════════════════════════════════════════════════════
// P06-E08 · gen-geometry-golden.mjs — مولّد العطلة الذهبية لمسبارات المحاذاة
// display↔image↔provider (صف 6 من مصفوفة القبول · STAGE 05/PHASE 06).
//
// الآلية: المولّد ذاته رياضيات حتمية فطرية فقط (mulberry32 بثوابت مجمدة — لا
// Date.now ولا Math.random)، أما القيم المتوقعة فيحسبها تقييم TS مضمّن نصاً أدناه
// يستورد الوحدات الحية src/shared/cleaning/{geometry,providerSpace,model}.ts عبر
// مسارات file:// ويُشغّل بـ npx tsx -e (execFileSync من node:child_process) — قيمة
// واحدة لكل نداء. التحقق المزدوج: يُشغّل التقييم مرتين ويُطالب بتطابق stdout بتّياً
// (نمط captureV8DigestPair في p16-gates/determinism.ts) قبل كتابة الملف — أي انزياح
// يُرمى ولا يُكتب ذهبي. generatedAt ختم ثابت بلا ساعة حية: إعادة التوليد بتّياً
// مستقلة. الأعداد المسلسلة تُقرّب إلى 9 منازل داخل التقييم نفسه.
//
// التشغيل من جذر المستودع:  node scripts/gen-geometry-golden.mjs
// ═══════════════════════════════════════════════════════════════════════════
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const FIXTURE = join(ROOT, 'tests', 'fixtures', 'cleaning', 'geometry-golden.json');
const SEED = 20261109;
const HAND_COUNT = 18;
const STRESS_COUNT = 150;
/** ثوابت mulberry32 المجمدة: [خطوة الجمع، تباعد البذور بفيفا الذهبي، المضاعف، الإزاحة] */
const LCG = Object.freeze([1814248701, 2654435761, 1, 0]);
const STAMP = 'P06 fixed-stamp (deterministic — no live clock)';

// ── mulberry32 بثوابت المستودع الأربعة أعلاه حرفياً [خطوة الجمع، تباعد البذور
// بفيفا الذهبي، مضاعف 1|a، إزاحة البداية] — حتمي بتّياً ──
function mulberry32(seed) {
  let a = ((seed ^ LCG[1]) + LCG[3]) >>> 0;
  return function next() {
    a = (a + LCG[0]) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), LCG[2] | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(SEED);
const rint = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
const rrange = (lo, hi) => lo + rand() * (hi - lo);
const quant = (v, q) => Math.round(v / q) * q;
const zoomLog = () => Math.exp(rrange(Math.log(0.08), Math.log(4)));
const hash16 = (w, h) => createHash('sha256').update('p06-geom:' + w + 'x' + h).digest('hex').slice(0, 16);
const srcOf = (w, h) => ({ width: w, height: h, contentHash: hash16(w, h) });
const VP1 = { zoom: 1, panX: 0, panY: 0, dpr: 1 };
const DSP = ['image', 'display', 'canvas'];

// ── الحالات اليدوية H-01..H-18 (المدخلات هنا؛ القيم المتوقعة من الوحدات الحية) ──
const HAND = [
  // الهوية ثم التكبير الصحيح 2 و3 (صحيحة بالضبط) ثم افتراضي المتجر 0.6 (كسري)
  { id: 'H-01', op: 'identity', spaces: DSP, viewport: { zoom: 1, panX: 0, panY: 0, dpr: 1 }, source: srcOf(640, 480), input: { bbox: { x: 100, y: 80, w: 240, h: 160 }, polygon: null }, tolerance: 'exact', chain: 1 },
  { id: 'H-02', op: 'zoom', spaces: DSP, viewport: { zoom: 2, panX: 0, panY: 0, dpr: 1 }, source: srcOf(640, 480), input: { bbox: { x: 100, y: 80, w: 240, h: 160 }, polygon: null }, tolerance: 'exact', chain: 1 },
  { id: 'H-03', op: 'zoom', spaces: DSP, viewport: { zoom: 3, panX: 17, panY: 29, dpr: 1 }, source: srcOf(640, 480), input: { bbox: { x: 100, y: 80, w: 240, h: 160 }, polygon: null }, tolerance: 'exact', chain: 1 },
  { id: 'H-04', op: 'zoom', spaces: DSP, viewport: { zoom: 0.6, panX: 0, panY: 0, dpr: 1 }, source: srcOf(640, 480), input: { bbox: { x: 137, y: 89, w: 241, h: 163 }, polygon: null }, tolerance: 'math', chain: 2 },
  // كثافة الجهاز 1.25 و2 — مسار التصدير الكانفس (display·dpr)
  { id: 'H-05', op: 'export', spaces: DSP, viewport: { zoom: 0.6, panX: 0, panY: 0, dpr: 1.25 }, source: srcOf(640, 480), input: { bbox: { x: 137, y: 89, w: 241, h: 163 }, polygon: null }, tolerance: 'math', chain: 2 },
  { id: 'H-06', op: 'export', spaces: DSP, viewport: { zoom: 0.6, panX: 0, panY: 0, dpr: 2 }, source: srcOf(640, 480), input: { bbox: { x: 137, y: 89, w: 241, h: 163 }, polygon: null }, tolerance: 'math', chain: 2 },
  // إزاحة سالبة — العرض قد يقع يسار/أعلى الأصل
  { id: 'H-07', op: 'pan', spaces: DSP, viewport: { zoom: 0.6, panX: -192, panY: -144, dpr: 1 }, source: srcOf(640, 480), input: { bbox: { x: 137, y: 89, w: 241, h: 163 }, polygon: null }, tolerance: 'math', chain: 2 },
  // قصّ عند حافة القناع (تقاطع جزئي بالضبط عند الحد) ثم قصّ خارجي ⇒ null
  { id: 'H-08', op: 'crop', spaces: ['image', 'crop', 'page'], viewport: VP1, source: srcOf(800, 600), input: { bbox: { x: 300, y: 100, w: 200, h: 400 }, polygon: null, crop: { x: 0, y: 0, w: 400, h: 600, contentHash: hash16(400, 600) } }, tolerance: 'exact', chain: 1 },
  { id: 'H-09', op: 'crop', spaces: ['image', 'crop', 'page'], viewport: VP1, source: srcOf(800, 600), input: { bbox: { x: 400, y: 100, w: 200, h: 400 }, polygon: null, crop: { x: 0, y: 0, w: 300, h: 600, contentHash: hash16(300, 600) } }, tolerance: 'exact', chain: 1 },
  // جولة النسب المئوية (snap-1px على الإياب)
  { id: 'H-10', op: 'percent', spaces: ['image', 'provider'], viewport: VP1, source: srcOf(1247, 937), input: { bbox: { x: 137, y: 89, w: 431, h: 503 }, polygon: null }, tolerance: 'snap-1px', chain: 2 },
  // إعادة إرساء القياس 1200×1600 → 600×800 (math + حد المساحة)
  { id: 'H-11', op: 'resize', spaces: ['image', 'page'], viewport: VP1, source: srcOf(1200, 1600), input: { bbox: { x: 240, y: 320, w: 480, h: 640 }, polygon: [[240, 320], [720, 320], [720, 960], [240, 960]], resize: { width: 600, height: 800, contentHash: hash16(600, 800) } }, tolerance: 'math', chain: 1 },
  // التقطيع: 800×2400 openai بلاطتان؛ 1800×2600 openai بلاطتان؛ 1800×2600 flux أربع بلاطات ≤1440 (الحسم المركزي 06-2)
  { id: 'H-12', op: 'provider-tile', spaces: ['image', 'provider'], viewport: VP1, source: srcOf(800, 2400), input: { bbox: { x: 0, y: 0, w: 800, h: 2400 }, polygon: null, family: 'openai-images' }, tolerance: 'exact', chain: 1 },
  { id: 'H-13', op: 'provider-tile', spaces: ['image', 'provider'], viewport: VP1, source: srcOf(1800, 2600), input: { bbox: { x: 0, y: 0, w: 1800, h: 2600 }, polygon: null, family: 'openai-images' }, tolerance: 'exact', chain: 1 },
  { id: 'H-14', op: 'provider-tile', spaces: ['image', 'provider'], viewport: VP1, source: srcOf(1800, 2600), input: { bbox: { x: 0, y: 0, w: 1800, h: 2600 }, polygon: null, family: 'replicate-flux-fill' }, tolerance: 'exact', chain: 1 },
  // التصغير الموحد: openai 1000×1000 ⇒ 992×992؛ flux 1600×1000 ⇒ 1440×900؛ stability ثابت 4MP
  { id: 'H-15', op: 'provider-dims', spaces: ['image', 'provider'], viewport: VP1, source: srcOf(1000, 1000), input: { bbox: { x: 100, y: 100, w: 800, h: 800 }, polygon: null, family: 'openai-images' }, tolerance: 'exact', chain: 1 },
  { id: 'H-16', op: 'provider-dims', spaces: ['image', 'provider'], viewport: VP1, source: srcOf(1600, 1000), input: { bbox: { x: 200, y: 150, w: 1200, h: 700 }, polygon: null, family: 'replicate-flux-fill' }, tolerance: 'exact', chain: 1 },
  { id: 'H-17', op: 'provider-dims', spaces: ['image', 'provider'], viewport: VP1, source: srcOf(1024, 1024), input: { bbox: { x: 64, y: 64, w: 512, h: 512 }, polygon: null, family: 'stability-edit' }, tolerance: 'exact', chain: 1 },
  // حارس الحدود يميناً/أسفلاً (x+w=W وy+h=H بالضبط) + sentinel انعكاس y↦H−y يكسره
  { id: 'H-18', op: 'zoom', spaces: DSP, viewport: { zoom: 0.6, panX: -59.4, panY: 37.2, dpr: 1.25 }, source: srcOf(999, 997), input: { bbox: { x: 399, y: 298, w: 600, h: 699 }, polygon: null }, tolerance: 'math', chain: 2 },
];

// ── إجهاد S-0001..S-0150: تكبير لوغاريتمي [0.08,4]، إزاحة [−W,W]، مضلعات 3-8
//    رؤوس مقنّنة 0.01px، والعمليات تدور — أبعاد المصدر بنسبة [0.5,2] كي لا تنفجر
//    حدود نسبة OpenAI (1:3–3:1) بعد الكبس في أي مسار ──
const STRESS_OPS = ['zoom', 'pan', 'export', 'identity', 'crop', 'percent', 'resize', 'provider-dims'];
const FAMILIES = ['openai-images', 'stability-edit', 'replicate-flux-fill', 'replicate-lama', 'fal-mask', 'clipdrop-clean'];
let familyIdx = 0; // عدّاد مستقل كي لا يحبس تدوير العمليات (8) عائلات المزوّد (6) في الزوجية فقط
const STRESS = [];
for (let i = 0; i < STRESS_COUNT; i++) {
  const W = rint(600, 2200);
  const H = rint(Math.max(600, Math.round(W * 0.5)), Math.min(2200, Math.round(W * 2)));
  const vp = { zoom: zoomLog(), panX: rrange(-W, W), panY: rrange(-H, H), dpr: [1, 1.25, 2][rint(0, 2)] };
  const op = STRESS_OPS[i % STRESS_OPS.length];
  if (op === 'identity') {
    vp.zoom = 1;
    vp.panX = 0;
    vp.panY = 0;
  }
  const nVerts = rint(3, 8);
  const polygon = [];
  for (let k = 0; k < nVerts; k++) polygon.push([quant(rrange(0, W), 0.01), quant(rrange(0, H), 0.01)]);
  const xs = polygon.map((p) => p[0]);
  const ys = polygon.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const input = { bbox: { x: minX, y: minY, w: maxX - minX, h: maxY - minY }, polygon };
  if (op === 'crop') {
    const cw = rint(Math.round(W * 0.3), Math.round(W * 0.9));
    const ch = rint(Math.round(H * 0.3), Math.round(H * 0.9));
    input.crop = { x: rint(0, W - cw), y: rint(0, H - ch), w: cw, h: ch, contentHash: hash16(cw, ch) };
  }
  if (op === 'resize') {
    const nw = Math.max(16, Math.round(W * rrange(0.25, 2)));
    const nh = Math.max(16, Math.round(H * rrange(0.25, 2)));
    input.resize = { width: nw, height: nh, contentHash: hash16(nw, nh) };
  }
  if (op === 'provider-dims') input.family = FAMILIES[familyIdx++ % FAMILIES.length];
  const spaces = op === 'percent' ? ['image', 'provider'] : op === 'crop' ? ['image', 'crop', 'page'] : op === 'resize' ? ['image', 'page'] : op === 'provider-dims' ? ['image', 'provider'] : DSP;
  STRESS.push({ id: 'S-' + String(i + 1).padStart(4, '0'), op, spaces, viewport: vp, source: srcOf(W, H), input, tolerance: 'math', chain: 2 });
}
// كل الأعداد المسلسلة تُقرّب إلى 9 منازل — المدخلات هنا والمتوقعة داخل التقييم
// نفسه، فيتطابق إعادة الاشتقاق في عقد الاختبار مع العطلة بتّياً (لا غبار الفاصلة 15).
function round9All(list) {
  const walk = (v) => {
    if (typeof v === 'number') return Math.round(v * 1e9) / 1e9;
    if (Array.isArray(v)) return v.map(walk);
    if (v !== null && typeof v === 'object') {
      const o = {};
      for (const k of Object.keys(v)) o[k] = walk(v[k]);
      return o;
    }
    return v;
  };
  return list.map(walk);
}
const CASES = round9All([...HAND, ...STRESS]);

// ── تقييم TS مضمّن: يستورد الوحدات الحية ويطبع القيم المتوقعة المقربة إلى 9 منازل ──
const GEOM_URL = pathToFileURL(join(ROOT, 'src', 'shared', 'cleaning', 'geometry.ts')).href;
const PSPACE_URL = pathToFileURL(join(ROOT, 'src', 'shared', 'cleaning', 'providerSpace.ts')).href;
const MODEL_URL = pathToFileURL(join(ROOT, 'src', 'shared', 'cleaning', 'model.ts')).href;
const EVAL_TS =
  'import { GEOMETRY_VERSION, imageToCanvasBox, imageToDisplayBox, imageBoxToProviderPercent, reAnchorOnCrop, reAnchorOnResize, clipBoxToSource } from ' + JSON.stringify(GEOM_URL) + ';\n' +
  'import { PROVIDER_SPACE_VERSION, PROVIDER_DIMS_POLICIES, deriveProviderDimsPlan } from ' + JSON.stringify(PSPACE_URL) + ';\n' +
  'import { CLEANUP_MODEL_VERSION } from ' + JSON.stringify(MODEL_URL) + ';\n' +
  'const CASES = ' + JSON.stringify(CASES) + ';\n' +
  'const DISPLAY_OPS = new Set(["identity", "zoom", "pan", "export"]);\n' +
  'function round9(v) {\n' +
  '  if (typeof v === "number") return Math.round(v * 1e9) / 1e9;\n' +
  '  if (Array.isArray(v)) return v.map(round9);\n' +
  '  if (v !== null && typeof v === "object") { const o = {}; for (const k of Object.keys(v)) o[k] = round9(v[k]); return o; }\n' +
  '  return v;\n' +
  '}\n' +
  'const OUT = {};\n' +
  'for (const c of CASES) {\n' +
  '  const W = c.source.width, H = c.source.height, vp = c.viewport, bbox = c.input.bbox;\n' +
  '  const e = { display: null, canvas: null, crop: null, percent: null, provider: null, reanchor: null };\n' +
  '  if (DISPLAY_OPS.has(c.op)) { e.display = imageToDisplayBox(bbox, vp); e.canvas = imageToCanvasBox(bbox, vp); }\n' +
  '  if (c.op === "percent") e.percent = imageBoxToProviderPercent(bbox, W, H);\n' +
  '  if (c.op === "crop") {\n' +
  '    const geo = { bbox: bbox, polygon: c.input.polygon, sourceWidth: W, sourceHeight: H, space: "page" };\n' +
  '    const crop = c.input.crop;\n' +
  '    const clipped = clipBoxToSource(crop, W, H);\n' +
  '    const next = { pageId: c.id, lineage: "clean", version: 1, contentHash: crop.contentHash, width: clipped === null ? 0 : clipped.w, height: clipped === null ? 0 : clipped.h };\n' +
  '    const r = reAnchorOnCrop(geo, next, crop);\n' +
  '    e.crop = r === null ? null : { bbox: r.bbox, polygon: r.polygon, sourceWidth: r.sourceWidth, sourceHeight: r.sourceHeight };\n' +
  '  }\n' +
  '  if (c.op === "resize") {\n' +
  '    const geo = { bbox: bbox, polygon: c.input.polygon, sourceWidth: W, sourceHeight: H, space: "page" };\n' +
  '    const rs = c.input.resize;\n' +
  '    const next = { pageId: c.id, lineage: "clean", version: 1, contentHash: rs.contentHash, width: rs.width, height: rs.height };\n' +
  '    const r = reAnchorOnResize(geo, next, rs.width / W, rs.height / H);\n' +
  '    e.reanchor = { bbox: r.bbox, polygon: r.polygon, sourceWidth: r.sourceWidth, sourceHeight: r.sourceHeight };\n' +
  '  }\n' +
  '  if (c.op === "provider-tile" || c.op === "provider-dims") {\n' +
  '    const plan = deriveProviderDimsPlan({ sourceWidth: W, sourceHeight: H, maskPngBytes: null, policy: PROVIDER_DIMS_POLICIES[c.input.family] });\n' +
  '    e.provider = { strategy: plan.strategy, requestWidth: plan.requestWidth, requestHeight: plan.requestHeight, tiles: plan.tiles.map(function (t) { return [t.box.x, t.box.y, t.box.w, t.box.h, t.requestWidth, t.requestHeight]; }) };\n' +
  '  }\n' +
  '  OUT[c.id] = round9(e);\n' +
  '}\n' +
  'console.log(JSON.stringify({ modelVersion: CLEANUP_MODEL_VERSION, geometryVersion: GEOMETRY_VERSION, providerSpaceVersion: PROVIDER_SPACE_VERSION, expected: OUT }));\n';

function runEvalPass() {
  return execFileSync('npx', ['tsx', '-e', EVAL_TS], { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
}

function main() {
  const pass1 = runEvalPass();
  const pass2 = runEvalPass();
  if (pass1 !== pass2) throw new Error('gen-geometry-golden: التمريرتان غير متطابقتين بتّياً — لا يُكتب ذهبي');
  const ev = JSON.parse(pass1);
  const cases = {};
  for (const c of CASES) {
    if (!Object.prototype.hasOwnProperty.call(ev.expected, c.id)) throw new Error('gen-geometry-golden: الحالة ' + c.id + ' غائبة عن مخرج التقييم');
    cases[c.id] = { op: c.op, spaces: c.spaces, viewport: c.viewport, source: c.source, input: c.input, expected: ev.expected[c.id], tolerance: c.tolerance, chain: c.chain };
  }
  const ids = Object.keys(cases);
  if (ids.length !== HAND_COUNT + STRESS_COUNT) throw new Error('gen-geometry-golden: عدد الحالات ' + ids.length + ' ≠ ' + (HAND_COUNT + STRESS_COUNT));
  for (let i = 0; i < HAND_COUNT; i++) if (ids[i] !== 'H-' + String(i + 1).padStart(2, '0')) throw new Error('gen-geometry-golden: ترتيب الحالات اليدوية انحرف عند ' + i);
  for (let i = 0; i < STRESS_COUNT; i++) if (ids[HAND_COUNT + i] !== 'S-' + String(i + 1).padStart(4, '0')) throw new Error('gen-geometry-golden: ترتيب الإجهاد انحرف عند ' + i);
  const fixture = {
    version: 1,
    generatedAt: STAMP,
    modelVersion: ev.modelVersion,
    geometryVersion: ev.geometryVersion,
    providerSpaceVersion: ev.providerSpaceVersion,
    seed: SEED,
    lcg: [...LCG],
    stressCount: STRESS_COUNT,
    cases,
  };
  mkdirSync(dirname(FIXTURE), { recursive: true });
  writeFileSync(FIXTURE, JSON.stringify(fixture, null, 2) + '\n');
  console.log('✓ تمريرتا tsx-eval بتّياً متطابقتان (' + Buffer.byteLength(pass1) + ' بايت لكل تمريرة)');
  console.log('✓ كُتب ' + FIXTURE + ' — ' + ids.length + ' حالة (' + HAND_COUNT + ' يدوية + ' + STRESS_COUNT + ' إجهاد) · seed=' + SEED + ' · lcg=' + JSON.stringify([...LCG]));
  console.log('✓ الإصدارات من الوحدات الحية: model=' + ev.modelVersion + ' · geometry=' + ev.geometryVersion + ' · providerSpace=' + ev.providerSpaceVersion);
}
main();
