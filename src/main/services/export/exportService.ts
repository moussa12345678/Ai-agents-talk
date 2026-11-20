// ExportService — ست صيغ: PSD/PNG/JPG/PDF/CBZ/ZIP (PHASE 21)
// PSD: طبقات منفصلة (الأصل + النظيف + النص العربي) عبر ag-psd — يُقرأ برمجياً للتحقق،
// وفتحه في فوتوشوب يبقى "بانتظار تحقق Windows" (قاعدة الصدق §H).
import { mkdirSync, writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { PDFDocument } from 'pdf-lib';
import { zipSync } from 'fflate';
import { writePsdBuffer, readPsd, initializeCanvas } from 'ag-psd';

// shim خفيف لـ ag-psd في Node (بلا مكتبة canvas): القراءة للتحقق البنيوي فقط —
// بيانات البكسل الحقيقية تعالج بـ sharp مباشرة.
initializeCanvas(
  ((width: number, height: number) => ({
    width,
    height,
    getContext: () => ({
      canvas: null,
      fillStyle: '',
      fillRect() {},
      putImageData() {},
      getImageData: (_x: number, _y: number, w: number, h: number) => ({
        width: w,
        height: h,
        data: new Uint8ClampedArray(w * h * 4),
      }),
      createImageData: (w: number, h: number) => ({
        width: w,
        height: h,
        data: new Uint8ClampedArray(w * h * 4),
      }),
    }),
  })) as any,
);
import { toPng, toJpg } from '../images/imageService';
import type { ShapingService } from '../typesetting/shaping';
import { TextLayoutEngine, layoutToSvg } from '../typesetting/layout';
import { FontRegistry } from '../typesetting/fontRegistry';
// PHASE 14 (FR-T4-010 · P14-C05 §2-ب/E03): قمع التأثيرات — الأربعة من المحرك
// (rasterizeEffects عند 72 بعد S5 · validateEffectStack = غلاف إعادة توجيه بعد S2)
import { renderEffectsSvg, rasterizeEffects, compositeEffects } from '../typesetting/effects';
// E03 (تفوق على C05 §2-ب): بوابة القمع تستدعي المدقق المصعَّب مباشرة من العقد
// (src/shared/typesetting/effectsContract — C02/D01، يهبط CP0) — كليّ/مصنَّف/لا يقذف.
// P14-G01/G9 (F01 §4-G9): separableFx تتحول هي الأخرى إلى V2 (كان المدقق القديم
// يمرّ طقم الاختلافات — لون غير hex/خارج مدى C02/عنصر 42/حقول غائبة — فتُفصل
// كومة ترفضها بوابة القمع ⇒ طبقة :fx هي في الحقيقة طبقة حبر مزدوج مطموس) ⇒
// validateEffectStack لم يعد له مستدعٍ في الملف — يُسقط من الاستيراد (unused).
// P14-G01/G10+F04-ح1 (F04 §5-ج ح1): isVisuallyNeutral — مصدر حقيقة واحد لبوابة
// القمع (توصية C04 §8-ب1) — كومة بلا عناصر رسم + تحويل محايد ⇒ محايدة؛ غير
// المحايدة (تحويل-فقط) تجتاز البوابة فترسم حبرها حاملاً تحويلها (ح2 بالمحرك).
import { validateEffectStackV2, isVisuallyNeutral } from '@shared/typesetting/effectsContract';
import type { TypesetStyle } from '@shared/typesetting/model';

export interface TextLayerSpec {
  name: string;
  text: string;
  box: { x: number; y: number; w: number; h: number };
  /** PHASE 11 (P11-A06 — درء الانجراف البنيوي): النمط الكامل للمحرك بدل المجموعة
   *  المقتطعة — letterSpacing/features/variations/fallbacks تصل للتصدير كما تصل
   *  لخط الأنابيب (color تبقى إلزامية — يستهلكها rasterizeTextLayer). */
  style: Partial<TypesetStyle> & { color: string };
}

export interface PageExportSpec {
  pageId: string;
  order: number;
  originalBuffer: Buffer;
  cleanBuffer?: Buffer | null; // خلفية منظفة (من Inpainting API في L2)
  repairBuffers?: { name: string; buffer: Buffer }[];
  textLayers: TextLayerSpec[];
}

export interface ExportResult {
  files: string[];
  format: 'psd' | 'png' | 'jpg' | 'pdf' | 'cbz' | 'zip';
  /** P14-G01/G4 (F01 §4 · B04 §6-2): تحذيرات قمع التأثيرات المجمَّعة أثناء
   *  التصدير (أسطر `EFFECTS_INVALID:…` بقوالب B04 الحرفية) — مُنزّعة التكرار.
   *  المسار الأنابيبي يصبّها addJobEvent('warn',{pageId,warnings}) عند موقعه
   *  (runtime.ts export — نمط typesetting/qc) واليدوي يرفعها في رد export:run
   *  (ipc). القمع نفسه بلا db handle (خدمة رسم نقية — المُنشئ shaper/fontsDir
   *  فقط) فالإعلان عند موقع الاستدعاء (B04 §6-2 حرفياً). */
  fxWarnings: string[];
}

/** الصيغ المسموحة — P23/PL3-145: صيغة مجهولة كانت «تنجح» كذباً (لا فرع يلتقطها) */
export const EXPORT_FORMATS = ['psd', 'png', 'jpg', 'pdf', 'cbz', 'zip'] as const;

/** P23/PL3-145: تزامن محدود — Promise.all غير محدودة كانت تفتح خط sharp لكل طبقة
 *  نص دفعة واحدة → آلاف الطبقات = SIGKILL (مقاس P12-08). 4 ≈ حجم تجمع sharp الأصلي. */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]!, i);
      }
    }),
  );
  return out; // الترتيب محفوظ بالفهرس — حتمي
}

export class ExportService {
  constructor(
    private shaper: ShapingService | null,
    private fontsDir: string,
    /** PHASE 10 (S4-003): حل عائلة كل طبقة نصية */
    private fontRegistry?: FontRegistry,
  ) {}

  /** تنقيط طبقة نص عربية عبر مسارات الغليفات الحقيقية (نفس محرك التشكيل) */
  /** PHASE 14 (FR-T4-010 · P14-C05 §2-ب · E03 exact-diff): وضع تركيب طبقة التأثيرات في القمع.
   *  'merged'    (الافتراضي — الأزقة الخمسة + مفلطح PSD): base + fx مركّبة
   *  'text-only' (PSD طبقة الحبر): الحبر وحده بلا تأثيرات
   *  'fx-only'   (PSD طبقة التأثير): طبقة fx وحدها (يستدعيها زقّ PSD فقط،
   *              مسبوقة بفحص separableFx — لا تُستدعى بكومة فارغة/فاسدة) */
  async rasterizeTextLayer(
    spec: TextLayerSpec,
    pageW: number,
    pageH: number,
    fxMode: 'merged' | 'text-only' | 'fx-only' = 'merged',
    /** P14-G01/G4 (B04 §6-2): مصرف تحذيرات القمع — اختياري (بلا تمرير: صمت
     *  كما في E03 — توافق أي مستدعٍ خارجي/اختباري محفوظ). أسطر B04 تُدفع هنا
     *  عند إسقاط بوابة القمع وعند الطبقة الشفافة (G1/G2 قناة القمع). */
    fxWarnings?: string[],
  ): Promise<Buffer> {
    if (!this.shaper) throw new Error('SHAPER_UNAVAILABLE');
    // PHASE 10 (S4-003): الخط من عائلة النمط عبر التسجيل — لا ترميز صلب بعد اليوم
    const registry = this.fontRegistry ?? FontRegistry.create(this.fontsDir);
    const engine = new TextLayoutEngine(this.shaper, registry.defaultFontPath(), registry);
    // STAGE 04 · PHASE 05: النموذج الموحد — النمط الكامل والناتج المصنَّف
    const outcome = await engine.layout(spec.text, { w: spec.box.w, h: spec.box.h }, spec.style);
    if (outcome.kind !== 'ok') {
      // NEW-03-01/02: لا رسم صامت خاطئ لمدخل فاسد/فقاعة فارغة — طبقة شفافة صريحة
      // (خيوط المراجعة/علم الفائض تكتمل في PHASE 19) — لكل الأوضاع الثلاثة
      // P14-G01/G1-G2 (F01 §2 حالة 2 · وعد E01 §2-ج المؤجل): كومة موجودة لكن لا
      // حبر يحملها — الطبقة الشفافة كانت بلا إعلان (قناة القمع الثالثة). الكومة
      // الغائبة لا تُعلن (فارغ ≡ غائب — A07-2: إعلانها إزعاج لا صدق). صياغة السبب
      // صادقة بحسب بوابة V2: السليمة سقطت لغياب الحبر (glyphs=0) والفاسدة تُورد
      // أول مشكلة مصنَّفة معها.
      if (fxWarnings != null && spec.style.effects != null) {
        const v = validateEffectStackV2(spec.style.effects);
        fxWarnings.push(
          v.ok
            ? `EFFECTS_INVALID:كتلة ${spec.name}: سقطت كومة التأثيرات كلياً (STACK_DROPPED — glyphs=0: نص فراغات فقط، لا حبر يحمل تأثيراً) — صُدِّرت طبقة شفافة بلا أي تأثير؛ راجع نص الكتلة`
            : `EFFECTS_INVALID:كتلة ${spec.name}: سقطت كومة التأثيرات كلياً (STACK_DROPPED — glyphs=0 + ${v.issues[0]?.code ?? '؟'}:${v.issues[0]?.field ?? 'effects'}) — صُدِّرت طبقة شفافة بلا أي تأثير؛ راجع نص الكتلة وكومة التأثيرات`,
        );
      }
      return sharp({
        create: { width: pageW, height: pageH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
      })
        .png()
        .toBuffer();
    }
    const svg = await layoutToSvg(this.shaper, outcome, {
      x0: spec.box.x,
      y0: spec.box.y,
      color: spec.style.color,
      // P23/PL3-094(+fix): قص الرسم على حدود الصندوق — الفائض لا ينسكب على بقية
      // الصفحة (القصّ الآن فعّال فعلاً: على <g> حاضنة — S1/D05)
      clip: { w: spec.box.w, h: spec.box.h },
    });
    const wrapped = `<svg xmlns="http://www.w3.org/2000/svg" width="${pageW}" height="${pageH}">${svg.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`;
    const baseLayer = await sharp(Buffer.from(wrapped)).png().toBuffer();

    // ── PHASE 14: قمع التأثيرات (A06 §4ب/4ج · B05 §5/§6 · C01 قرار 2) ──
    // بوابة القمع (PL3-108): كومة غير صالحة/فارغة ⇒ نص أساسي فقط — تدهور آمن، لا
    // فراغ صامت. E03 (تفوق على C05): المدقق المصعَّب validateEffectStackV2 مباشرة
    // من العقد — يغلق تسريب NaN/∞ إلى librsvg (stdDeviation="NaN" — D04 ج) حتى
    // لو تأخر هبوط إعادة توجيه S2 في effects.ts؛ التوقيعان متطابقان (.ok).
    const stack = spec.style.effects;
    const valid = stack ? validateEffectStackV2(stack) : null;
    // P14-G01/G10+F04-ح1 (F01 §4-G10 · F04 §5-ج ح1): isVisuallyNeutral بدل
    // length===0 — كومة تحويل-فقط (effects:[] + دوران/تحجيم/شفافية) ليست «لا
    // كومة»: التحويلات سمات الكومة لا العناصر؛ كانت تُتخطى renderEffectsSvg
    // كلياً فلا يُرسم تحويلها في التصدير بينما تُنضَّد على شريط ضُيّق لأجلها
    // وتُعاين مدوّرة (G10 — أخطر ثغرة F01). المحايدة بصرياً (فارغ+هوية) ⇒
    // baseLayer — هوية بالبت (دبوس it#4: 12,038B=12,038B) والكومة الفارغة
    // الناقصة الحقول ترفضها V2 قبلها (شرط !valid?.ok يسبقها بالتقييم).
    if (fxMode === 'text-only' || !stack || !valid?.ok || isVisuallyNeutral(stack)) {
      // P14-G01/G4 (F01 §4 · B04 §3-أ قالب أ — قناة القمع): كومة موجودة أسقطتها
      // البوابة ⇒ إعلان (كان صامتاً — B04 §6 «المصيّر أبكم»). text-only بالتصميم
      // (مضاد الرسم المزدوج B05 §6-شرط2) لا يُعلن؛ والكومة المحايدة إسقاطها هوية
      // (لا شيء طُلب) لا تُعلن — FA-3 لا يُستنسخ في القناة الجديدة.
      if (fxMode !== 'text-only' && stack != null && valid != null && !valid.ok && fxWarnings != null) {
        const first = valid.issues[0]!;
        fxWarnings.push(
          `EFFECTS_INVALID:كتلة ${spec.name}: سقطت كومة التأثيرات كلياً (STACK_DROPPED — بوابة قمع التصدير: ${first.code}:${first.field}=${String(first.value ?? '؟')}) — صُدّر النص بلا أي تأثير؛ راجع كومة التأثيرات في لوحة الخصائص`,
        );
      }
      return baseLayer;
    }
    // هندسة B (A06 §S4): كانفس بحجم الصفحة + rotateAround = مركز box صراحةً —
    // الافتراضي width/2,height/2 = مركز الصفحة (انزياح A05-D03)؛ وكانفس بحجم box
    // يقصّ نزيف الظل/التوهج عند الحواف (A04/A05). compositeEffects عند {0,0} مع
    // كانفس الصفحة: القصّان max(0,…) لا يعضّان وتغطية كاملة بلا انزياح.
    const fxSvg = await renderEffectsSvg(
      this.shaper,
      outcome,
      stack,
      {
        x0: spec.box.x,
        y0: spec.box.y,
        width: pageW,
        height: pageH,
        rotateAround: { x: spec.box.x + spec.box.w / 2, y: spec.box.y + spec.box.h / 2 },
      },
      spec.style.color, // ← الجراحة (ج): fillColor = لون المستخدم (بدونه greenPx=0 مقيساً — A06 §S4-ج)
    );
    const fxPng = await rasterizeEffects(fxSvg, pageW, pageH); // 72 · رندر 1:1 — S5 (C05 §4)
    if (fxMode === 'fx-only') return Buffer.from(fxPng);

    // merged — قرار ترتيب التركيب (C05 §2-ج · مُتحقق حياً E03 §4): fx فوق base.
    // طبقة fx «اكتمال ذاتي» تحمل نسخة حبرها (تعبئة احتياطية عند ظل/توهج —
    // effects.hardened :187-192 · paint-order fill مع الحد — :148-153 · تدرج
    // كتعبئة — :161-186) فتغطي حبر base المطابق بالضبط ⇒ الظل/التوهج يظهران
    // خارج الحبر فقط (= خلفه بصرياً) والحد مع الحبر عبر paint-order داخل fx
    // ذاتها. base يبقى شبكة أمان: fx فارغة (خلل محرك) ⇒ النص الأساسي يظهر.
    const kinds = new Set(stack.effects.map((e) => e.kind));
    // P14-G01/F04-ح3 (F04 §5-ج ح3): blockNeutral — تحويل الكومة/شفافيتها هوية؟
    // (النصف التحويلي من isVisuallyNeutral — بلا شرط العناصر: يعني الكومات
    // غير الفارغة أيضاً). opacity عبر cast دفاعي (S19/ballon يهبط CP3 — والمحرك
    // يقرأه بالقالب نفسه).
    const stackOp = (stack as { opacity?: number }).opacity;
    const blockNeutral =
      (stack.rotationDeg ?? 0) % 360 === 0 &&
      (stack.scale ?? 1) === 1 &&
      (stackOp ?? 1) === 1;
    // الاستثناء الوحيد: hollow بلا outline ⇒ merged = fxPng وحدها. التفريغ يخنق
    // التعبئة الاحتياطية الصلبة حصراً (else-if :187 يطلب !hollow)؛ وإن حضر
    // التدرج فهو حبر fx نفسه بعد S3 (لم يعد يُقتل — D04 §3-3: القاعدة نفسها
    // قبل S3 وبعده)؛ وbase كان سيملأ فجوة التفريغ بحبر صلب ويُظلَّل الظل فوقه خطأً.
    const inkInFx =
      kinds.has('outline') ||
      (!kinds.has('hollow') && (kinds.has('shadow') || kinds.has('glow') || kinds.has('gradient')));
    // P14-G01/F04-ح3 (F04 §5-ج ح3 — قرار لوحة F04): !blockNeutral ⇒ fx-وحدها —
    // يقتل «نصّ-الدوران المزدوج» (base مستقيمة تحت fx مدوّرة ⇒ نصّان — C04 §8-ب2)
    // ويصحح عدم-خفوت الحبر في merged (base معتمة تحت fx فلا تخفت عند opacity<1 —
    // C04 §8-ب2/G6): fx تحمل حبرها (تعبئة الاحتياط/الحد/التدرج) فتكفي وحدها
    // وتحمل تحويلها/شفافيتها فوق الصفحة — = دلالة opacity الكتلة-كاملة في
    // المعاينة (C01 قرار 10). الثمن المعلن: سقوط شبكة أمان base لهذه الحالات
    // حصراً (الكومة عبرت بوابة V2 المصعّبة — 120/120). الكومات المحايدة
    // (كل الدبابيس المصممة it#1–#9/T3-41/A06) لا تُمس: compose كما هو.
    if (!inkInFx || !blockNeutral) return Buffer.from(fxPng);
    return Buffer.from(await compositeEffects(new Uint8Array(baseLayer), fxPng, { x: 0, y: 0 }));
  }

  /** الصورة المركبة النهائية (أصل + نظيف + نصوص) — للعرض في PNG/JPG/PDF
   *  P14-G01/G4: fxWarnings اختياري — مصرف تحذيرات القمع يُمرَّر لكل طبقة
   *  (rasterizeTextLayer merged) — بلا تمرير: سلوك E03 حرفياً (توافق). */
  async composite(spec: PageExportSpec, fxWarnings?: string[]): Promise<Buffer> {
    const base = spec.cleanBuffer ?? spec.originalBuffer;
    if (spec.textLayers.length === 0) return toPng(base);
    const meta = await sharp(base).metadata();
    const w = meta.width ?? 0;
    const h = meta.height ?? 0;
    // P23/PL3-145: تزامن محدود (4) بدل Promise.all غير المحدودة
    const positioned = await mapLimit(spec.textLayers, 4, async (tl) => ({
      input: await this.rasterizeTextLayer(tl, w, h, 'merged', fxWarnings),
      left: 0,
      top: 0,
    }));
    return sharp(base).composite(positioned).png().toBuffer();
  }

  async exportPages(pages: PageExportSpec[], format: ExportResult['format'], targetDir: string): Promise<ExportResult> {
    // P23/PL3-145: تحقق الصيغة قبل أي عمل — «exe» كانت ترجع نجاحاً كاذباً بملفات صفر
    if (!EXPORT_FORMATS.includes(format as (typeof EXPORT_FORMATS)[number])) {
      throw new Error(`INVALID_EXPORT_FORMAT:${String(format)}`);
    }
    mkdirSync(targetDir, { recursive: true });
    const files: string[] = [];
    // P14-G01/G4 (F01 §4 · B04 §6-2): مصرف تحذيرات القمع — يجمعها القمع من
    // موضعي الإسقاط (البوابة/الطبقة الشفافة) عبر composite/rasterizeTextLayer،
    // ثم تُنزَّع تكراراتها (PSD يستدعي نفس الطبقة للمفلطح + للطبقات — السطر
    // نفسه يصل مرتين) وتُعاد في ExportResult.fxWarnings — إعلان عند موقع
    // الاستدعاء (runtime/ipc)، لا داخل الخدمة (بلا db handle — §التوثيق أعلاه).
    const fxWarnings: string[] = [];
    // P20/PL3-142: الترقيم عام عبر كل الفصول (order قد يتكرر بين الفصول)
    const name = (p: PageExportSpec, ext: string) => `${String(p.order + 1).padStart(4, '0')}.${ext}`;

    if (format === 'png' || format === 'jpg') {
      for (const p of pages) {
        const composed = await this.composite(p, fxWarnings);
        const out = format === 'png' ? composed : await toJpg(composed);
        const f = join(targetDir, name(p, format));
        writeFileSync(f, out);
        files.push(f);
      }
    } else if (format === 'pdf') {
      const doc = await PDFDocument.create();
      for (const p of pages) {
        const png = await this.composite(p, fxWarnings);
        const img = await doc.embedPng(png);
        const page = doc.addPage([img.width, img.height]);
        page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
      }
      const bytes = await doc.save();
      const f = join(targetDir, 'chapter.pdf');
      writeFileSync(f, bytes);
      files.push(f);
    } else if (format === 'cbz' || format === 'zip') {
      const entries: Record<string, Uint8Array> = {};
      for (const p of pages) {
        const composed = await this.composite(p, fxWarnings);
        entries[name(p, format === 'cbz' ? 'jpg' : 'png')] =
          format === 'cbz' ? new Uint8Array(await toJpg(composed)) : new Uint8Array(composed);
      }
      // P23/PL3-145: fflate 0.8.3 بلا zip64 (حقول 32-بت) — رفض صريح فوق 4GB بدل ملف تالف
      const ZIP64_LIMIT = 0xffffffff;
      let totalEntryBytes = 0;
      for (const [entryName, buf] of Object.entries(entries)) {
        totalEntryBytes += buf.length;
        if (buf.length > ZIP64_LIMIT || totalEntryBytes > ZIP64_LIMIT) {
          throw new Error(`EXPORT_TOO_LARGE:${entryName}:${totalEntryBytes}`);
        }
      }
      const zipped = zipSync(entries, { level: 4 });
      const f = join(targetDir, `chapter.${format}`);
      writeFileSync(f, zipped);
      files.push(f);
    } else if (format === 'psd') {
      for (const p of pages) {
        const psd: any = {
          width: (await sharp(p.originalBuffer).metadata()).width,
          height: (await sharp(p.originalBuffer).metadata()).height,
          children: [] as any[],
        };
        // P20/PL3-140: المركّب المفلطح كان أسود 100% (imageData لم يُمرّر أبداً)
        // — التحقق المستقل (P12-01) أثبت الأصفار؛ هذا يجعل المصغّرات/القارئات الخارجية سليمة
        const composedBuf = await this.composite(p, fxWarnings);
        // PL3-146 (B05 §8): صفحة RGB بلا طبقات نص ⇒ composite() تُعيد toPng(base)
        // بثلاث قنوات (composite :187) بينما ag-psd يقرأ W·H·4 (psdWriter
        // getCompositeData) ⇒ RangeError: Invalid typed array length. ensureAlpha —
        // كلمة واحدة بنمط rasterLayer نفسه. النافذة الواقعية: تصدير فصل قبل
        // التنضيد / صفحات صامتة (JPEG مسح RGB). مُثبت بالمسبار (نجح بعدها).
        const compRaw = await sharp(composedBuf)
          .ensureAlpha()
          .raw()
          .toBuffer({ resolveWithObject: true });
        psd.imageData = {
          width: compRaw.info.width,
          height: compRaw.info.height,
          data: new Uint8ClampedArray(compRaw.data),
        };
        // الطبقات منفصلة قدر الإمكان: الأصل → النظيف → الترميمات → النصوص
        psd.children.push(await this.rasterLayer('original', p.originalBuffer));
        if (p.cleanBuffer) psd.children.push(await this.rasterLayer('clean', p.cleanBuffer));
        for (const r of p.repairBuffers ?? []) {
          psd.children.push(await this.rasterLayer(`repair:${r.name}`, r.buffer));
        }
        const meta = await sharp(p.originalBuffer).metadata();
        const pw = meta.width ?? 100;
        const ph = meta.height ?? 100;
        for (const tl of p.textLayers) {
          // PHASE 14 (B05 §6 · C01 قرار 3 · C05 §3/E03): طبقة text:ar:*:fx تُدفع
          // قبل طبقة الحبر — children[0]=القاع في ag-psd (psdReader حلقة عكسية
          // بunshift — مُتحقق حياً E03 §4-ب) والظل/التوهج خلف الحبر. fxMode يمنع
          // الرسم المزدوج: المفلطح (composite ⇒ merged) يحمل التأثير مرة واحدة،
          // وطبقة الحبر text-only بلا تأثير. قيد الانفصال: الكومة ⊆ {shadow,glow,
          // outline} فقط — gradient/hollow حبرهما ساكن في fx فتغطيته بالحبر الصلب
          // تخفيه ⇒ طبقة واحدة merged.
          const separable = this.separableFx(tl);
          if (separable) {
            const fxRaster = await this.rasterizeTextLayer(tl, pw, ph, 'fx-only', fxWarnings);
            psd.children.push(await this.rasterLayer(`text:ar:${tl.name}:fx`, fxRaster));
          }
          const raster = await this.rasterizeTextLayer(tl, pw, ph, separable ? 'text-only' : 'merged', fxWarnings);
          psd.children.push(await this.rasterLayer(`text:ar:${tl.name}`, raster));
        }
        const buf = writePsdBuffer(psd);
        const f = join(targetDir, `${String(p.order + 1).padStart(4, '0')}.psd`);
        writeFileSync(f, buf);
        files.push(f);
        // تحقق برمجي فوري (Round-trip)
        readPsd(buf, { useImageData: true });
      }
    }
    return { files, format, fxWarnings: Array.from(new Set(fxWarnings)) };
  }

  /**
   * STAGE 06 (S6-Y) — إضافي بحت: كتابة ملف الفصل المجمّع (pdf/cbz/zip) من صور PNG مؤلفة مسبقاً —
   * بوابة الأنبوب بعد التدرّج. الكتابة تلقائية (temp + rename) لضمان عدم وجود ملف ناقص أبداً.
   * لا يمس مسار exportPages التراثي إطلاقاً (المسار اليدوي في ipc.ts يبقى كما هو).
   */
  async exportChapterFromStaged(
    stagedPages: { name: string; png: Buffer }[],
    format: 'pdf' | 'cbz' | 'zip',
    targetDir: string,
  ): Promise<ExportResult> {
    if (format !== 'pdf' && format !== 'cbz' && format !== 'zip') {
      throw new Error(`INVALID_EXPORT_FORMAT:${String(format)}`);
    }
    mkdirSync(targetDir, { recursive: true });
    let bytes: Buffer;
    if (format === 'pdf') {
      const doc = await PDFDocument.create();
      for (const s of stagedPages) {
        const img = await doc.embedPng(s.png);
        const page = doc.addPage([img.width, img.height]);
        page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
      }
      bytes = Buffer.from(await doc.save());
    } else {
      const entries: Record<string, Uint8Array> = {};
      for (const s of stagedPages) {
        entries[`${s.name}.${format === 'cbz' ? 'jpg' : 'png'}`] =
          format === 'cbz' ? new Uint8Array(await toJpg(s.png)) : new Uint8Array(s.png);
      }
      // P23/PL3-145: نفس حارس 32-بت المعتمد أعلاه — رفض صريح بدل ملف تالف
      const ZIP64_LIMIT = 0xffffffff;
      let totalEntryBytes = 0;
      for (const [entryName, buf] of Object.entries(entries)) {
        totalEntryBytes += buf.length;
        if (buf.length > ZIP64_LIMIT || totalEntryBytes > ZIP64_LIMIT) {
          throw new Error(`EXPORT_TOO_LARGE:${entryName}:${totalEntryBytes}`);
        }
      }
      bytes = Buffer.from(zipSync(entries, { level: 4 }));
    }
    const finalPath = join(targetDir, `chapter.${format}`);
    const tmpPath = `${finalPath}.tmp-${process.pid}-${Date.now().toString(36)}`;
    writeFileSync(tmpPath, bytes);
    renameSync(tmpPath, finalPath);
    return { files: [finalPath], format, fxWarnings: [] };
  }

  /** PHASE 14 (P14-C05 §3 · E03): الكومة قابلة لانفصال PSD ⇔ كل عنصر ∈ {shadow,
   *  glow, outline} مع كومة صالحة غير فارغة. البرهان: ظل/توهج يرفقان تعبئة
   *  احتياطية صلبة بلون المستخدم (effects.hardened :187-192) والحد يحمل تعبئة
   *  paint-order صلبة (:148-153) — كلها تختفي تحت حبر text-only المطابق (نفس
   *  الغليفات/اللون) فيبقى الأثر الخارجي فقط = بصرياً ≡ merged. أما gradient
   *  (تعبئة الحبر ذاتها) أو hollow (تفريغ الحبر) فحبرهما يعيش في fx وتغطيته
   *  بالحبر الصلب تخفيه ⇒ طبقة واحدة مدموجة (merged) باسم text:ar:* بلا :fx.
   *  P14-G01/G9+F04-ح4: شرطان إضافيان — (G9) المدقق V2 نفسه كبوابة القمع
   *  (:172 — مصدر حقيقة واحد): كان القديم يمرّ طقم الاختلافات (لون غير hex/
   *  خارج مدى C02/حقول غائبة/عنصر 42/scale>4) بينما ترفضه البوابة (:181)
   *  ⇒ فُصلت كومة وطبقة :fx الناتجة (fx-only عبر بوابة فاشلة) هي في الحقيقة
   *  baseLayer = حبر — حبر مزدوج مطموس وطبقة كاذبة التسمية والتأثيرات مسقطة
   *  صامتة في PSD (F01 §4-G9). (ح4) الحيادية: كومة غير محايدة التحويل/الشفافية
   *  ⇒ غير قابلة — طبقة الحبر text-only مستقيمة تعلو :fx المدوّرة (تنافر
   *  فوتوشوب — اكتشاف F04 §5-ب)؛ وبعد ح3 صار merged غير المحايدة = fx-وحدها
   *  المطابقة للمفلطح فالانفصال لن يضيف إلا التنافر. */
  private separableFx(spec: TextLayerSpec): boolean {
    const stack = spec.style.effects;
    if (!stack || !validateEffectStackV2(stack).ok || stack.effects.length === 0) return false; // ← G9: V2
    const op = (stack as { opacity?: number }).opacity;
    if ((stack.rotationDeg ?? 0) % 360 !== 0 || (stack.scale ?? 1) !== 1 || (op ?? 1) !== 1) return false; // ← F04-ح4
    return stack.effects.every(
      (e) => e.kind === 'shadow' || e.kind === 'glow' || e.kind === 'outline',
    );
  }

  private async rasterLayer(name: string, buffer: Buffer | Uint8Array): Promise<any> {
    const png = await toPng(buffer);
    const { data, info } = await sharp(png)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    return {
      name,
      imageData: { width: info.width, height: info.height, data: new Uint8ClampedArray(data) },
    };
  }
}

/** قراءة PSD للتحقق (اختبارات) */
export function readPsdLayers(buffer: Buffer): { names: string[]; width: number; height: number } {
  const psd: any = readPsd(buffer, { useImageData: true });
  return {
    names: (psd.children ?? []).map((c: any) => c.name as string),
    width: psd.width,
    height: psd.height,
  };
}
