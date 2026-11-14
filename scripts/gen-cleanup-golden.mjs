// ═══════════════════════════════════════════════════════════════════════════
// STAGE 05 · PHASE 20 (NFR-T5-007 · الصف 25 من مصفوفة القبول) · gen-cleanup-golden.mjs
// مولّد العطلة الذهبية الموحّدة للفئات الـ25 — بصمات sha256 فوق بايتات RGBA الخام
// للمخرج الكامل بعد كل منطقة (قبل أي ترميز — قانون P08: حاوية PNG لا تُثبَّت أبداً).
//
// الآلية (مرآة gen-text-removal-golden.mjs حرفياً — النمط الأم): القيم المتوقعة
// يحسبها تقييم TS مضمّن يستورد المحركات الحية الثلاثة وعقودها الحية
// (buildZoneMaskFromGeometry + runTextRemovalCore · buildBubbleZoneMask +
// runBubbleCleanupCore · buildBackgroundZoneMask + runBackgroundRestorationCore)
// والإصدارات الحية الأربعة (TEXT_REMOVAL/BUBBLE_CLEANUP/BACKGROUND_RESTORATION/
// TRADITIONAL_ENGINE_VERSION) والمقاييس المساعدة النقية
// (@shared/cleaning/imageMetrics — تحكيم 20-5) عبر الألياسات @main/@shared.
// التحقق المزدوج: التقييم كله يُشغَّل مرتين ويُطالب بتطابق stdout بتّياً — أي
// انزياح يُرمى ولا يُكتب ذهبي.
//
// ⚠ درس البنية المحروق مرة (موثّق في scripts/text-removal-evidence.mjs:210-222
// وترويسة gen-text-removal-golden.mjs): استيراد المحرك عبر tsx-eval يمتد فيه
// استيراد اسمي (@shared/* عبر ai/errors.ts من cleaningInpaint) — علم --tsconfig
// CLI علّق تجريبياً في هذه البيئة (يشنّق) بينما متغير البيئة TSX_TSCONFIG_PATH
// يعمل — نستخدمه حصراً (تحكيم 20-6).
//
// الممثّلات (تحكيم 20-2.4 + 20-7 + الانحرافان 20-13/20-14):
//  - ممثّل واحد لكل فئة من 1..25، منتقى حتمياً = أول حالة للفئة بترتيب المبيّن.
//  - فئات 1–5 ← عطلة bubble-cleanup (runBubbleCleanupCore بfillMode='ink' —
//    نمط الذهب القائم حرفياً: قناع buildBubbleZoneMask من bubblePolygon وتوالي
//    الفقاعات على الصورة المتطوّرة).
//  - فئات 6–9/18–19 ← عطلة text-removal (توالي المناطق على الصورة المتطوّرة:
//    buildZoneMaskFromGeometry من مدخل المبيّن لكل منطقة ثم القلب بfillMode='ink').
//  - فئات 10–16/20–22 ← عطلة background-restoration (runBackgroundRestorationCore
//    بقناع buildBackgroundZoneMask من polygon وprotect=[]).
//  - فئة 17 ← CG-01 (عائلة النص، 4 مناطق عبر اللوحات + حارس الأبعاد) ·
//    فئة 23 ← CG-03 (عائلة النص + ثابت اللون المحلي) · فئة 24 ← CG-05 (رفض أمين
//    مثبَّت — انحراف 20-14: بصمة المخرج = بصمة المدخل بتّياً وقراءات تشهد ببقاء
//    الحبر) · فئة 25 ← CG-07 (سلسلة ثلاثية المراحل: نص ← فقاعة ← خلفية، ومنطقة
//    الخلفية رفض أمين في مرحلتها — انحراف 20-14).
//  - تحدٍّ حتمي مجمد (تحكيم 20-5: نوافذ SSIM ‏8×8): إن كانت أي منطقة ممثِّلة
//    أصغر من 8×8 اقتصاصاً فالمولّد يستبدل الممثّل بثاني حالة للفئة توثيقاً في
//    الذهبية (repSubstituted:true + المسوّغ) — لا كتم ولا إلغاء؛ وإن لم تُحترم
//    الحد الأدنى في كل حالات الفئة ففشل صوت عالٍ قبل أي كتابة.
//
// سلسلة العطلة قبل أي قياس (تحكيم 20-6): بصمات sha256 لملفات الصفحات والنظيفة
// على القرص تطابق مبيّنات عطلاتها الأربعة حرفياً (عطلة CG تُقرأ نظيفتها من حقل
// `clean` بالواصلة cg-XX-clean.png — من المبيّن لا مشتقة) — لا ذهبي فوق عطلة
// راكدة/معدّلة. حارس الفئات: فئات المبيّنات الأربعة تطابق 1..25 بالضبط بلا فجوة
// ولا تكرار، ولكل عطلة نطاق فئاتها المجمد (20-1) — أي انزياخ يُرفض صوتاً عالياً.
//
// المسار السحابي (cloud-dispatch) لا يُثبَّت بصماتٍ أبداً (صف 33) — العطلة
// للمسارات الحتمية حصراً، ومسارات needs-cloud الرفضية تُثبَّت كما هي (نمط TR-07:
// بصمة المخرج = بصمة المدخل + قراءات صادقة تشهد بالرفض — شهادة لا زينة).
//
// المقاييس المساعدة (psnrDb/ssimMean) تسجَّل ولا تُحاكَم (قانون «مساعدة حصراً»
// NFR-T5-007): الأحكام كلها بتّية/بنائية. إسقاط Infinity في التسلسل الذهبي
// (تحكيم 20-5): psnrDb:null + psnrExact:true.
//
// التشغيل من جذر المستودع:  node scripts/gen-cleanup-golden.mjs
// ═══════════════════════════════════════════════════════════════════════════
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const CORPORA = {
  'text-removal': join(ROOT, 'tests', 'fixtures', 'corpus', 'text-removal'),
  'bubble-cleanup': join(ROOT, 'tests', 'fixtures', 'corpus', 'bubble-cleanup'),
  'background-restoration': join(ROOT, 'tests', 'fixtures', 'corpus', 'background-restoration'),
  'cleanup-golden': join(ROOT, 'tests', 'fixtures', 'corpus', 'cleanup-golden'),
};
const MANIFEST_PATHS = {
  'text-removal': join(CORPORA['text-removal'], 'manifest.json'),
  'bubble-cleanup': join(CORPORA['bubble-cleanup'], 'manifest.json'),
  'background-restoration': join(CORPORA['background-restoration'], 'manifest.json'),
  'cleanup-golden': join(CORPORA['cleanup-golden'], 'manifest.json'),
};
const FIXTURE = join(ROOT, 'tests', 'fixtures', 'cleaning', 'cleanup-corpus-golden.json');
const HELPERS_METRICS_URL = pathToFileURL(join(ROOT, 'tests', 'helpers', 'imageMetrics.ts')).href;

const CATEGORY_COUNT = 25;
const SSIM_MIN = 8; // ضلع نافذة SSIM المجمدة (تحكيم 20-5) — حد أدنى للاقتصاص
const STAMP = 'P20 fixed-stamp (deterministic — no live clock)';
const NOTE =
  'raw-RGBA law: sha256 over the raw full-output RGBA pre-encode after each region (P08 — PNG container never pinned); ' +
  'cloud path NEVER fingerprint-pinned (row 33). Coverage: ONE representative per category 1..25 (first case per category ' +
  'in manifest order — adjudication 20-2.4), the coverage map (representativeOf) spans all 53 cases of the four deterministic ' +
  'corpora with no orphan and no duplicate, 38 regions fingerprinted. Routing per adjudication 20-7 + deviations 20-13/20-14: ' +
  'categories 1-5 runBubbleCleanupCore (fillMode=ink, zone=buildBubbleZoneMask from bubblePolygon, bubbles chained on the ' +
  'evolved image); 6-9/18-19/23/24 and category 17 runTextRemovalCore (fillMode=ink, regions chained, zone=' +
  'buildZoneMaskFromGeometry from the manifest entry); 10-16/20-22 runBackgroundRestorationCore (zone=buildBackgroundZoneMask ' +
  'from polygon, protect=[]); category 25 is the three-stage chain text→bubble→background on the single evolved image, and its ' +
  'background stage is an HONEST REFUSAL pinned in its stage (needs-cloud ring-insufficient — deviation 20-14: the image stays ' +
  'as after stage 2). Category 24 is an honest-refusal PIN too (deviation 20-14: output hash = input hash, residual readings ' +
  'certify the ink stays — TR-07 pattern). degradedBand:true marks category-24 regions only (manifest). ' +
  'psnrDb:null + psnrExact:true is the JSON projection of PSNR Infinity (adjudication 20-5); psnrDb/ssimMean are AUXILIARY ' +
  'readings over the region bbox crop (out vs clean) — never a verdict (NFR-T5-007); verdicts are bit-exact fingerprints and ' +
  'constructive constants only. originalUntouchedSha256 is the on-disk page file hash re-measured after the whole chain ' +
  '(NFR-T5-001 universal constant). sharp/vips versions are tripwired by the consumer test.';

/** حرّاس الترتيب/العدد لكل عطلة — أرقام العطلات المجمدة (20-2.1). */
const EXPECTED_CORPUS_SHAPE = {
  'text-removal': {
    caseCount: 14,
    regionCount: 31,
    caseOrder: ['TR-01', 'TR-02', 'TR-03', 'TR-04', 'TR-05', 'TR-06', 'TR-07', 'TR-08', 'TR-09', 'TR-10', 'TR-11', 'TR-12', 'TR-13', 'TR-14'],
    categories: [6, 7, 8, 9, 18, 19],
  },
  'bubble-cleanup': {
    caseCount: 10,
    regionCount: 11,
    caseOrder: ['BC-01', 'BC-02', 'BC-03', 'BC-04', 'BC-05', 'BC-06', 'BC-07', 'BC-08', 'BC-09', 'BC-10'],
    categories: [1, 2, 3, 4, 5],
  },
  'background-restoration': {
    caseCount: 21,
    regionCount: 22,
    caseOrder: [
      'BG-01', 'BG-02', 'BG-03', 'BG-04', 'BG-05', 'BG-06', 'BG-07',
      'BG-08', 'BG-09', 'BG-10', 'BG-11', 'BG-12', 'BG-13', 'BG-14',
      'BG-15', 'BG-16', 'BG-17', 'BG-18', 'BG-19', 'BG-20', 'BG-21',
    ],
    categories: [10, 11, 12, 13, 14, 15, 16, 20, 21, 22],
  },
  'cleanup-golden': {
    caseCount: 8,
    regionCount: 30,
    caseOrder: ['CG-01', 'CG-02', 'CG-03', 'CG-04', 'CG-05', 'CG-06', 'CG-07', 'CG-08'],
    categories: [17, 23, 24, 25],
  },
};

/** اسم ملف الزوج النظيف لحالة — عطلة CG تُقرأ من حقل clean (بالواصلة) لا تُشتق. */
function cleanFileOf(corpus, c) {
  if (corpus === 'cleanup-golden') {
    if (typeof c.clean !== 'string' || c.clean.length === 0) {
      throw new Error(`gen-cleanup-golden: ${c.caseId}: حقل clean مفقود من مبيّن cleanup-golden`);
    }
    return c.clean;
  }
  return c.page.replace(/\.png$/, '.clean.png');
}

/** مناطق الحالة بالمعنى الموحّد (فقاعات BC أو regions البقية) بأبعاد اقتصاصها. */
function caseRegionSizes(corpus, c) {
  if (corpus === 'bubble-cleanup') return c.bubbles.map((b) => [b.bbox[2], b.bbox[3]]);
  return c.regions.map((r) => (Array.isArray(r.bbox) ? [r.bbox[2], r.bbox[3]] : [r.bbox.w, r.bbox.h]));
}

// ── تقييم TS مضمّن: يستورد المحركات والعقود والمقاييس الحية ويطبع JSON نقياً على stdout ──
// الانتقاء (الفئة ← الحالة) يُحسب هنا في mjs ويُحقن حرفياً في التقييم — منطق واحد
// لا مرآتين، والتقييم منفّذ لا منتقي (تحكيم 20-2.4).
const EVAL_BODY = `
(async () => {
  const { createHash } = await import('node:crypto');
  const { readFileSync } = await import('node:fs');
  const sharp = (await import('sharp')).default;

  const MANIFESTS = {};
  for (const [name, p] of Object.entries(MANIFEST_PATHS)) {
    MANIFESTS[name] = JSON.parse(readFileSync(p, 'utf8'));
  }
  function sha256(buf) { return createHash('sha256').update(buf).digest('hex'); }

  async function decodeRgba(absPath) {
    const { data, info } = await sharp(readFileSync(absPath)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    if (info.channels !== 4) throw new Error('golden.decodeRgba: القنوات ' + info.channels + ' ≠ 4');
    return { width: info.width, height: info.height, rgba: new Uint8Array(data) };
  }

  /** اقتصاص bbox من RGBA كامل (نسخ مستقلة للقياس الإقليمي — تحكيم 20-5). */
  function cropRgba(rgba, pageW, x, y, w, h) {
    const out = new Uint8Array(w * h * 4);
    for (let j = 0; j < h; j++) {
      const src = ((y + j) * pageW + x) * 4;
      out.set(rgba.subarray(src, src + w * 4), j * w * 4);
    }
    return out;
  }

  function zonePixelCount(mask) {
    let n = 0;
    for (let i = 0; i < mask.data.length; i++) if (mask.data[i] === 255) n++;
    return n;
  }

  /** حدود bbox موحّدة: TR/BC/CG مصفوفة [x,y,w,h] وBG كائن {x,y,w,h}. */
  function bboxOf(r) {
    return Array.isArray(r.bbox)
      ? { x: r.bbox[0], y: r.bbox[1], w: r.bbox[2], h: r.bbox[3] }
      : { x: r.bbox.x, y: r.bbox.y, w: r.bbox.w, h: r.bbox.h };
  }

  const representatives = [];
  for (const sel of SELECTION) {
    const manifest = MANIFESTS[sel.corpus];
    const c = manifest.cases.find((x) => x.caseId === sel.caseId);
    if (!c) throw new Error('golden: حالة الانتقاء ' + sel.caseId + ' غير موجودة في مبيّن ' + sel.corpus);
    const corpusDir = CORPUS_DIRS[sel.corpus];
    const dirty = await decodeRgba(corpusDir + '/' + c.page);
    const clean = await decodeRgba(corpusDir + '/' + CLEAN_FILES[sel.corpus + '/' + c.caseId]);
    if (dirty.width !== c.width || dirty.height !== c.height || clean.width !== c.width || clean.height !== c.height) {
      throw new Error('golden: أبعاد ' + c.caseId + ' على القرص تخالف المبيّن');
    }

    // المناطق بالمعنى الموحّد: BC فقاعاتها، والبقية مناطقها — بترتيب المبيّن حرفياً.
    const regionLikes = sel.corpus === 'bubble-cleanup' ? c.bubbles : c.regions;
    let cur = { width: dirty.width, height: dirty.height, rgba: new Uint8Array(dirty.rgba) };
    const regions = [];
    const chainStages = [];
    let stageNo = 0;
    for (const region of regionLikes) {
      // عائلة المحرك: عطلة الفقاعات فقاعة دائماً، وعطلة CG تحمل family لكل منطقة
      // (فئة 25: نص ← فقاعة ← خلفية — تحكيم 20-7)، والبقية عائلة عطلتها.
      const family =
        sel.corpus === 'bubble-cleanup' ? 'bubble'
          : sel.corpus === 'text-removal' ? 'text'
            : sel.corpus === 'background-restoration' ? 'background'
              : region.family;
      const regionId = sel.corpus === 'bubble-cleanup' ? region.bubbleId : region.regionId;
      const bbox = bboxOf(region);
      const polygon = family === 'bubble' ? region.bubblePolygon : region.polygon;
      const geo = {
        regionId,
        regionType: region.regionType,
        bbox,
        polygon,
        locked: region.locked === true,
      };
      let zone;
      if (family === 'text') {
        zone = TR_ENGINE.buildZoneMaskFromGeometry(geo, cur.width, cur.height);
      } else if (family === 'bubble') {
        zone = BC_ENGINE.buildBubbleZoneMask(geo, cur.width, cur.height);
        if (zone === null) throw new Error('golden: ' + regionId + ': مضلع المبيّن < 3 رؤوس (قانون 11-2)');
      } else {
        zone = BG_ENGINE.buildBackgroundZoneMask(geo, cur.width, cur.height);
        if (zone === null) throw new Error('golden: ' + regionId + ': مضلع المبيّن < 3 رؤوس (قانون 12-2)');
      }
      // برهان الحتمية داخل التمريرة نفسها: تشغيلتان على نسختين مستقلتين من المدخل
      const inputA = { width: cur.width, height: cur.height, rgba: new Uint8Array(cur.rgba) };
      const inputB = { width: cur.width, height: cur.height, rgba: new Uint8Array(cur.rgba) };
      const inSha = sha256(inputA.rgba);
      let r1, r2;
      if (family === 'text') {
        r1 = await TR_ENGINE.runTextRemovalCore({ image: inputA, zone, fillMode: 'ink', regionType: region.regionType });
        r2 = await TR_ENGINE.runTextRemovalCore({ image: inputB, zone, fillMode: 'ink', regionType: region.regionType });
      } else if (family === 'bubble') {
        r1 = await BC_ENGINE.runBubbleCleanupCore({ image: inputA, zone, fillMode: 'ink', regionType: region.regionType });
        r2 = await BC_ENGINE.runBubbleCleanupCore({ image: inputB, zone, fillMode: 'ink', regionType: region.regionType });
      } else {
        r1 = await BG_ENGINE.runBackgroundRestorationCore({ image: inputA, zone, protect: [], regionType: region.regionType });
        r2 = await BG_ENGINE.runBackgroundRestorationCore({ image: inputB, zone, protect: [], regionType: region.regionType });
      }
      const deterministic =
        r1.route === r2.route && r1.affectedPx === r2.affectedPx &&
        sha256(new Uint8Array(r1.out.rgba)) === sha256(new Uint8Array(r2.out.rgba));
      const outRgba = new Uint8Array(r1.out.rgba);
      if (r1.out.width !== cur.width || r1.out.height !== cur.height) {
        throw new Error('golden: ' + regionId + ': أبعاد المخرج ' + r1.out.width + 'x' + r1.out.height + ' ≠ المدخل ' + cur.width + 'x' + cur.height + ' (حارس الأبعاد — فئة 17/20-8)');
      }
      // القياسات: البقايا/الأقصى ضد النظيف داخل قناع المنطقة بعتبة المبيّن (عائلة P10)
      const tol = region.asserts.residualTol === null || region.asserts.residualTol === undefined ? 8 : region.asserts.residualTol;
      const residualCount = HELPERS.countResidual(outRgba, clean.rgba, zone, tol);
      const outsideDiffCount = HELPERS.countOutsideDiff(outRgba, inputA.rgba, zone);
      const maxChannelErr = HELPERS.maxChannelErr(outRgba, clean.rgba, zone);
      // المقاييس المساعدة (تحكيم 20-5): اقتصاص bbox المنطقة من المخرج والنظيف
      const cropOut = cropRgba(outRgba, cur.width, bbox.x, bbox.y, bbox.w, bbox.h);
      const cropClean = cropRgba(clean.rgba, clean.width, bbox.x, bbox.y, bbox.w, bbox.h);
      if (bbox.w < SSIM_MIN || bbox.h < SSIM_MIN) {
        throw new Error('golden: ' + regionId + ': اقتصاص ' + bbox.w + 'x' + bbox.h + ' أصغر من نافذة SSIM ' + SSIM_MIN + 'x' + SSIM_MIN + ' — انتقاء ممثّل غير محترم للحد الأدنى');
      }
      const psnr = METRICS.psnrLumaDb(cropOut, cropClean, bbox.w, bbox.h);
      const psnrExact = psnr === Infinity;
      const ssimMean = METRICS.ssimGray(cropOut, cropClean, bbox.w, bbox.h);
      const fill = r1.fillColor === null || r1.fillColor === undefined ? null : [r1.fillColor.r, r1.fillColor.g, r1.fillColor.b];
      const record = {
        regionId,
        family, // حقل البوابة حصراً (يُنزع قبل الكتابة): عائلة المحرك الموجّهة
        route: r1.route,
        reason: r1.reason === undefined ? null : r1.reason,
        outSha256: sha256(outRgba),
        outBytes: outRgba.length,
        fillColor: fill,
        affectedPx: r1.affectedPx,
        outsideDiffCount,
        regionStats: {
          residualCount,
          maxChannelErr,
          psnrDb: psnrExact ? null : psnr,
          psnrExact,
          ssimMean,
        },
        // حقول البوابة حصراً (تُنزع قبل كتابة الذهبية):
        inSha256: inSha,
        deterministic,
        outW: r1.out.width,
        outH: r1.out.height,
        zonePx: zonePixelCount(zone),
      };
      if (c.degradedBand === true) record.degradedBand = true;
      regions.push(record);
      stageNo += 1;
      chainStages.push({ stage: stageNo, family, regionId, outSha256: record.outSha256 });
      cur = r1.out; // السلسلة: مخرج هذه المنطقة مدخل التالية (نمط العائلة)
    }
    // مسار الحالة: فئة 25 سلسلة بالتعريف؛ وما عداها مسار مناطقها الموحّد (انزياح
    // المسارات داخل ممثّل واحد = فجوة عطلة تُرفض في البوابة لا هنا).
    let route;
    if (sel.category === 25) {
      route = 'chain';
    } else {
      const distinct = [...new Set(regions.map((r) => r.route))];
      if (distinct.length !== 1) {
        throw new Error('golden: ' + c.caseId + ': مسارات مناطق متعددة ' + JSON.stringify(distinct) + ' — لا مسار موحّد للحالة');
      }
      route = distinct[0];
    }
    // الثابت الشامل (NFR-T5-001): بصمة ملف الصفحة الأصلية على القرص بعد كل السلسلة
    const originalUntouchedSha256 = sha256(readFileSync(corpusDir + '/' + c.page));
    const rep = {
      category: sel.category,
      corpus: sel.corpus,
      caseId: c.caseId,
      representativeOf: sel.representativeOf,
      width: c.width,
      height: c.height,
      pageSha256: c.pageSha256,
      cleanSha256: c.cleanSha256,
      route,
      regions,
      originalUntouchedSha256,
    };
    if (sel.category === 25) rep.chainStages = chainStages;
    if (sel.substituted) {
      rep.repSubstituted = true;
      rep.repSubstitutionNote = sel.note;
    }
    representatives.push(rep);
  }

  const caseCount = Object.values(MANIFESTS).reduce((n, m) => n + m.cases.length, 0);
  const regionCount = representatives.reduce((n, r) => n + r.regions.length, 0);
  console.log(JSON.stringify({
    engineVersions: {
      textRemoval: TEXT_REMOVAL_ENGINE_VERSION,
      bubbleCleanup: BUBBLE_CLEANUP_ENGINE_VERSION,
      backgroundRestoration: BACKGROUND_RESTORATION_ENGINE_VERSION,
      traditional: TRADITIONAL_ENGINE_VERSION,
    },
    corpusManifestVersions: {
      'text-removal': MANIFESTS['text-removal'].version,
      'bubble-cleanup': MANIFESTS['bubble-cleanup'].version,
      'background-restoration': MANIFESTS['background-restoration'].version,
      'cleanup-golden': MANIFESTS['cleanup-golden'].version,
    },
    sharpVersion: sharp.versions.sharp,
    vipsVersion: sharp.versions.vips,
    categoryCount: representatives.length,
    caseCount,
    regionCount,
    representatives,
  }));
})().catch((e) => { console.error(e); process.exit(1); });
`;

const EVAL_SRC =
  'import * as TR_ENGINE from ' + JSON.stringify('@main/services/cleaning/textRemoval') + ';\n' +
  'import * as BC_ENGINE from ' + JSON.stringify('@main/services/cleaning/bubbleCleanup') + ';\n' +
  'import * as BG_ENGINE from ' + JSON.stringify('@main/services/cleaning/backgroundRestoration') + ';\n' +
  'import { TEXT_REMOVAL_ENGINE_VERSION } from ' + JSON.stringify('@shared/cleaning/textRemoval') + ';\n' +
  'import { BUBBLE_CLEANUP_ENGINE_VERSION } from ' + JSON.stringify('@shared/cleaning/bubbleCleanup') + ';\n' +
  'import { BACKGROUND_RESTORATION_ENGINE_VERSION } from ' + JSON.stringify('@shared/cleaning/backgroundRestoration') + ';\n' +
  'import { TRADITIONAL_ENGINE_VERSION } from ' + JSON.stringify('@shared/cleaning/traditional') + ';\n' +
  'import * as METRICS from ' + JSON.stringify('@shared/cleaning/imageMetrics') + ';\n' +
  'import * as HELPERS from ' + JSON.stringify(HELPERS_METRICS_URL) + ';\n' +
  'const MANIFEST_PATHS = ' + JSON.stringify(MANIFEST_PATHS) + ';\n' +
  'const CORPUS_DIRS = ' + JSON.stringify(CORPORA) + ';\n' +
  'const SSIM_MIN = ' + SSIM_MIN + ';\n' +
  'const SELECTION = ' + 'SELECTION_PLACEHOLDER' + ';\n' +
  'const CLEAN_FILES = ' + 'CLEAN_FILES_PLACEHOLDER' + ';\n' +
  EVAL_BODY;

/**
 * تمريرة تقييم واحدة — مرآة scripts/text-removal-evidence.mjs:215-222 حرفياً:
 * TSX_TSCONFIG_PATH (متغير بيئة) بدل علم --tsconfig (الذي يشنّق هنا) — المحركات
 * تمتد فيها استيرادات اسمية (@shared/* عبر ai/errors.ts من cleaningInpaint).
 */
function runEvalPass(selection, cleanFiles) {
  const src = EVAL_SRC
    .replace('SELECTION_PLACEHOLDER', () => JSON.stringify(selection))
    .replace('CLEAN_FILES_PLACEHOLDER', () => JSON.stringify(cleanFiles));
  return execFileSync('npx', ['tsx', '-e', src], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    env: { ...process.env, TSX_TSCONFIG_PATH: join(ROOT, 'tsconfig.node.json') },
  });
}

const sha256File = (abs) => createHash('sha256').update(readFileSync(abs)).digest('hex');

/** تحقق سلسلة العطلة الأربعة: بصمات القرص = بصمات المبيّنات حرفياً (وسخ ونظيف). */
function verifyCorpusIntegrity(manifests) {
  const problems = [];
  for (const [corpus, manifest] of Object.entries(manifests)) {
    for (const c of manifest.cases) {
      const dirtyAbs = join(CORPORA[corpus], c.page);
      const cleanAbs = join(CORPORA[corpus], cleanFileOf(corpus, c));
      if (sha256File(dirtyAbs) !== c.pageSha256) problems.push(`${c.caseId}: بصمة الوسخ على القرص تخالف البيان (${c.page})`);
      if (sha256File(cleanAbs) !== c.cleanSha256) problems.push(`${c.caseId}: بصمة النظيف على القرص تخالف البيان (${cleanFileOf(corpus, c)})`);
    }
  }
  return problems;
}

/** حرّاس الترتيب والعدد لكل عطلة + حارس الفئات 1..25 بلا فجوة ولا تكرار (20-1). */
function verifyOrderAndCategoryGuards(manifests) {
  const problems = [];
  for (const [corpus, shape] of Object.entries(EXPECTED_CORPUS_SHAPE)) {
    const m = manifests[corpus];
    if (m.version !== 1) problems.push(`${corpus}: إصدار المبيّن ${m.version} ≠ 1`);
    if (m.caseCount !== shape.caseCount) problems.push(`${corpus}: caseCount=${m.caseCount} ≠ ${shape.caseCount}`);
    if (m.cases.length !== shape.caseCount) problems.push(`${corpus}: عدد الحالات ${m.cases.length} ≠ ${shape.caseCount}`);
    for (let i = 0; i < shape.caseCount; i++) {
      if (m.cases[i] && m.cases[i].caseId !== shape.caseOrder[i]) {
        problems.push(`${corpus}: ترتيب الحالات انحرف عند ${i}: ${m.cases[i] ? m.cases[i].caseId : 'مفقودة'} ≠ ${shape.caseOrder[i]}`);
      }
    }
    let regions = 0;
    const seen = new Set();
    for (const c of m.cases) {
      const list = corpus === 'bubble-cleanup' ? c.bubbles : c.regions;
      regions += list.length;
      for (const r of list) {
        const id = corpus === 'bubble-cleanup' ? r.bubbleId : r.regionId;
        if (seen.has(id)) problems.push(`${corpus}: معرّف منطقة مكرر: ${id}`);
        seen.add(id);
      }
    }
    if (regions !== shape.regionCount) problems.push(`${corpus}: عدد المناطق ${regions} ≠ ${shape.regionCount}`);
    // نطاق فئات كل عطلة مجمد (20-1) — تسرب فئة بين العطلات = انزياح يُرفض
    const cats = new Set(m.cases.map((c) => c.category));
    for (const cat of cats) {
      if (!shape.categories.includes(cat)) problems.push(`${corpus}: فئة ${cat} خارج نطاق عطلته المجمد ${JSON.stringify(shape.categories)}`);
    }
  }
  // الفئات عبر العطلات الأربع: 1..25 بالضبط — أي فجوة/تكرار = فشل صوت (20-2.4)
  const allCats = new Set();
  for (const m of Object.values(manifests)) for (const c of m.cases) allCats.add(c.category);
  for (let cat = 1; cat <= CATEGORY_COUNT; cat++) {
    if (!allCats.has(cat)) problems.push(`الفئة ${cat} غير مغطاة بأي عطلة — فجوة في عنونة الـ25`);
  }
  if (allCats.size !== CATEGORY_COUNT) problems.push(`عدد الفئات الفعلية ${allCats.size} ≠ ${CATEGORY_COUNT}`);
  return problems;
}

/**
 * بناء الانتقاء الحتمي (20-2.4 + تحدّي SSIM): أول حالة لكل فئة بترتيب المبيّن
 * تحترم حد نافذة SSIM (كل مناطقها ≥ 8×8 اقتصاصاً)؛ وإلا فثاني حالة توثيقاً
 * (repSubstituted)؛ وإن لم تحترمها حالات الفئة كلها ففشل صوت عالٍ.
 */
function buildSelection(manifests) {
  const byCategory = new Map();
  for (const corpus of ['bubble-cleanup', 'text-removal', 'background-restoration', 'cleanup-golden']) {
    for (const c of manifests[corpus].cases) {
      if (!byCategory.has(c.category)) byCategory.set(c.category, []);
      byCategory.get(c.category).push({ corpus, caseEntry: c });
    }
  }
  const selection = [];
  const problems = [];
  for (let cat = 1; cat <= CATEGORY_COUNT; cat++) {
    const entries = byCategory.get(cat) ?? [];
    if (entries.length === 0) {
      problems.push(`الفئة ${cat}: لا حالات — مستحيل بعد حارس الفئات (خلل داخلي)`);
      continue;
    }
    let chosen = null;
    for (let i = 0; i < entries.length; i++) {
      const sizes = caseRegionSizes(entries[i].corpus, entries[i].caseEntry);
      if (sizes.every(([w, h]) => w >= SSIM_MIN && h >= SSIM_MIN)) {
        chosen = { entry: entries[i], idx: i };
        break;
      }
    }
    if (chosen === null) {
      problems.push(
        `الفئة ${cat}: كل حالاتها (${entries.map((e) => e.caseEntry.caseId).join(', ')}) تحمل منطقة أصغر من نافذة SSIM ${SSIM_MIN}×${SSIM_MIN} — لا ممثّل محترم للحد الأدنى (تحدّي 20-5)`,
      );
      continue;
    }
    selection.push({
      category: cat,
      corpus: chosen.entry.corpus,
      caseId: chosen.entry.caseEntry.caseId,
      representativeOf: entries.map((e) => e.caseEntry.caseId),
      substituted: chosen.idx > 0,
      note: chosen.idx > 0
        ? `استُبدل الممثّل الحتمي الأول (${entries[0].caseEntry.caseId}) — إحدى مناطقه أصغر من نافذة SSIM ${SSIM_MIN}×${SSIM_MIN} اقتصاصاً؛ ثاني حالة للفئة بترتيب المبيّن تحترم الحد الأدنى (تحدّي تحكيم 20-5)`
        : null,
    });
  }
  return { selection, problems };
}

/** بوابة النزاهة — كل شرط رفض موثّق في ترويسة الملف (لا يُكتب ذهبي عند أي خرق). */
function integrityGate(ev, manifests, selection) {
  const failures = [];
  const selByCat = new Map(selection.map((s) => [s.category, s]));

  // الرأس والانتقاء
  if (ev.categoryCount !== CATEGORY_COUNT) failures.push(`categoryCount=${ev.categoryCount} ≠ ${CATEGORY_COUNT}`);
  if (ev.representatives.length !== CATEGORY_COUNT) failures.push(`عدد الممثّلات ${ev.representatives.length} ≠ ${CATEGORY_COUNT}`);
  for (let i = 0; i < ev.representatives.length; i++) {
    if (ev.representatives[i].category !== i + 1) failures.push(`ترتيب الفئات انحرف عند ${i}: ${ev.representatives[i].category} ≠ ${i + 1}`);
  }
  // خريطة التغطية (20-2.3): اتحاد representativeOf = كل حالات العطلات الأربع بلا يتيم وبلا تكرار
  const allCaseIds = [];
  for (const m of Object.values(manifests)) for (const c of m.cases) allCaseIds.push(c.caseId);
  const covered = ev.representatives.flatMap((r) => r.representativeOf);
  const coveredSeen = new Set();
  for (const id of covered) {
    if (coveredSeen.has(id)) failures.push(`حالة مكررة في خريطة التغطية: ${id}`);
    coveredSeen.add(id);
  }
  for (const id of allCaseIds) {
    if (!coveredSeen.has(id)) failures.push(`يتيم في خريطة التغطية: ${id} غير ممثَّل`);
  }
  if (covered.length !== allCaseIds.length) failures.push(`حجم خريطة التغطية ${covered.length} ≠ عدد حالات العطلات ${allCaseIds.length}`);
  if (ev.caseCount !== allCaseIds.length) failures.push(`caseCount=${ev.caseCount} ≠ ${allCaseIds.length}`);

  for (const rep of ev.representatives) {
    const sel = selByCat.get(rep.category);
    const tag = `فئة ${rep.category}/${rep.caseId}`;
    if (!sel) {
      failures.push(`${tag}: لا انتقاء مطابقاً`);
      continue;
    }
    if (rep.corpus !== sel.corpus || rep.caseId !== sel.caseId) failures.push(`${tag}: الانتقاء انحرف (${rep.corpus}/${rep.caseId} ≠ ${sel.corpus}/${sel.caseId})`);
    if (JSON.stringify(rep.representativeOf) !== JSON.stringify(sel.representativeOf)) failures.push(`${tag}: خريطة تغطية الفئة تخالف الانتقاء`);
    const mCase = manifests[rep.corpus].cases.find((c) => c.caseId === rep.caseId);
    if (!mCase) {
      failures.push(`${tag}: الحالة غير موجودة في المبيّن`);
      continue;
    }
    if (rep.width !== mCase.width || rep.height !== mCase.height) failures.push(`${tag}: الأبعاد تخالف المبيّن`);
    if (rep.pageSha256 !== mCase.pageSha256 || rep.cleanSha256 !== mCase.cleanSha256) failures.push(`${tag}: بصمات الصفحة/النظيف تخالف المبيّن`);
    if (rep.originalUntouchedSha256 !== mCase.pageSha256) failures.push(`${tag}: originalUntouchedSha256 ≠ pageSha256 — ملف الصفحة الأصلية مُسّ (NFR-T5-001)`);

    // مسار الحالة: فئة 25 سلسلة؛ وما عداها المسار الموحّد لمناطقها
    if (rep.category === 25) {
      if (rep.route !== 'chain') failures.push(`${tag}: مسار الفئة 25 يجب أن يكون chain (سلسلة 20-7)`);
    } else {
      const distinct = [...new Set(rep.regions.map((r) => r.route))];
      if (distinct.length !== 1 || rep.route !== distinct[0]) failures.push(`${tag}: مسار الحالة ${rep.route} لا يطابق مسارات مناطقها ${JSON.stringify(distinct)}`);
    }

    const regionLikes = rep.corpus === 'bubble-cleanup' ? mCase.bubbles : mCase.regions;
    if (rep.regions.length !== regionLikes.length) {
      failures.push(`${tag}: عدد مناطق التقييم ${rep.regions.length} ≠ ${regionLikes.length}`);
      continue;
    }
    let prevOutSha = null;
    for (let j = 0; j < rep.regions.length; j++) {
      const er = rep.regions[j];
      const mr = regionLikes[j];
      const mId = rep.corpus === 'bubble-cleanup' ? mr.bubbleId : mr.regionId;
      const rtag = `${tag}/${mId}`;
      if (er.regionId !== mId) {
        failures.push(`${rtag}: ترتيب المناطق انحرف (${er.regionId} ≠ ${mId})`);
        continue;
      }
      if (!/^[0-9a-f]{64}$/.test(er.outSha256)) failures.push(`${rtag}: بصمة غير سداسية سليمة`);
      if (!/^[0-9a-f]{64}$/.test(er.inSha256)) failures.push(`${rtag}: بصمة مدخل غير سليمة (بوابة)`);
      if (er.outBytes !== rep.width * rep.height * 4) failures.push(`${rtag}: outBytes=${er.outBytes} ≠ width*height*4=${rep.width * rep.height * 4}`);
      if (er.outW !== rep.width || er.outH !== rep.height) failures.push(`${rtag}: أبعاد المخرج ${er.outW}x${er.outH} ≠ المدخل (حارس الأبعاد — 20-8)`);
      if (er.deterministic !== true) failures.push(`${rtag}: التشغيلتان غير متطابقتين (sha256) — لا ذهبي فوق محرك غير حتمي`);
      if (j > 0 && er.inSha256 !== prevOutSha) failures.push(`${rtag}: مدخل المنطقة ≠ مخرج سابقتها — السلسلة انكسرت`);
      if (er.route !== mr.expectRoute) failures.push(`${rtag}: مسار فعلي ${er.route} ≠ المتوقع ${mr.expectRoute} — انحراف المسار يُرفض`);
      // عائلة المحرك: عطلات BC/TR/BG عائلة عطلتها؛ وعطلة CG عائلة منطقتها من المبيّن
      const expectedFamily =
        rep.corpus === 'bubble-cleanup' ? 'bubble'
          : rep.corpus === 'text-removal' ? 'text'
            : rep.corpus === 'background-restoration' ? 'background'
              : mr.family;
      if (er.family !== expectedFamily) failures.push(`${rtag}: عائلة التوجيه ${er.family} ≠ المتوقعة ${expectedFamily} (توجيه 20-7)`);
      // سبب الرفض: عطلة BG تحمله في المبيّن (expectReason)؛ ومنطقة خلفية المركّبة (فئة 25)
      // رفضها ring-insufficient مجمّد بقياس الانحراف 20-14؛ وما عداها لا سبب له
      if (rep.corpus === 'background-restoration') {
        if ((er.reason ?? null) !== (mr.expectReason ?? null)) failures.push(`${rtag}: سبب فعلي ${JSON.stringify(er.reason)} ≠ المتوقع ${JSON.stringify(mr.expectReason)}`);
      } else if (rep.corpus === 'cleanup-golden' && er.family === 'background') {
        if (er.reason !== 'ring-insufficient') failures.push(`${rtag}: سبب رفض منطقة الخلفية في المركّبة ${JSON.stringify(er.reason)} ≠ ring-insufficient (انحراف 20-14)`);
      } else if (er.reason !== null) {
        failures.push(`${rtag}: سبب رفض ${JSON.stringify(er.reason)} في موضع لا يحمل سبباً متوقعاً`);
      }
      if (er.outsideDiffCount !== 0) failures.push(`${rtag}: outsideDiffCount=${er.outsideDiffCount} ≠ 0 — المحرك لمس خارج منطقته (20-8)`);
      const degradedExpected = mCase.degradedBand === true;
      if ((er.degradedBand === true) !== degradedExpected) {
        failures.push(`${rtag}: وسم degradedBand=${er.degradedBand === true} ≠ المبيّن ${degradedExpected} (فئة 24 حصراً — 20-4)`);
      }
      if (er.route === 'flat-fill') {
        if (!Array.isArray(er.fillColor) || er.fillColor.length !== 3) failures.push(`${rtag}: مسار مسطّح بلا fillColor صادق`);
        if (mr.asserts.residualMaxCount !== null && er.regionStats.residualCount > mr.asserts.residualMaxCount) {
          failures.push(`${rtag}: residualCount=${er.regionStats.residualCount} > نطاق المبيّن ${mr.asserts.residualMaxCount} (flat)`);
        }
      }
      if (er.route === 'gradient-fill') {
        if (er.fillColor !== null) failures.push(`${rtag}: مسار متدرج بfillColor — يجب null`);
        if (mr.asserts.gradientResidualMaxFrac !== null) {
          const frac = er.zonePx > 0 ? er.regionStats.residualCount / er.zonePx : 1;
          if (frac > mr.asserts.gradientResidualMaxFrac) {
            failures.push(
              `${rtag}: كسر بقايا التدرج ${(frac * 100).toFixed(3)}% > ${(mr.asserts.gradientResidualMaxFrac * 100).toFixed(1)}% ` +
                `(residualCount=${er.regionStats.residualCount} / zonePx=${er.zonePx})`,
            );
          }
        }
      }
      if (er.route === 'needs-cloud') {
        // الرفض الأمين مُثبَّت (20-6/20-14): صفر أثر والمخرج = المدخل بتّياً
        if (er.affectedPx !== 0) failures.push(`${rtag}: رفض needs-cloud بأثر تعبئة ${er.affectedPx}`);
        if (er.fillColor !== null) failures.push(`${rtag}: رفض needs-cloud بfillColor — يجب null`);
        if (er.outSha256 !== er.inSha256) failures.push(`${rtag}: رفض needs-cloud غيّر الصورة (outSha ≠ inSha) — الرفض الأمين يُثبَّت كما هو`);
      }
      if (er.regionStats.psnrExact) {
        if (er.regionStats.psnrDb !== null) failures.push(`${rtag}: psnrExact=true مع psnrDb=${er.regionStats.psnrDb} ≠ null (إسقاط 20-5)`);
      } else if (typeof er.regionStats.psnrDb !== 'number' || !Number.isFinite(er.regionStats.psnrDb)) {
        failures.push(`${rtag}: psnrDb غير منتهٍ وغير psnrExact — قراءة فاسدة`);
      }
      if (typeof er.regionStats.ssimMean !== 'number' || !Number.isFinite(er.regionStats.ssimMean) || er.regionStats.ssimMean < -1 || er.regionStats.ssimMean > 1) {
        failures.push(`${rtag}: ssimMean خارج [-1,1] أو غير منتهٍ`);
      }
      if (typeof er.regionStats.residualCount !== 'number' || typeof er.regionStats.maxChannelErr !== 'number') {
        failures.push(`${rtag}: قراءات البقايا/الأقصى ليست أعداداً`);
      }
      prevOutSha = er.outSha256;
    }

    // فئة 25: السلسلة ثلاثية المراحل بترتيب العائلات وبصمة لكل مرحلة — والمرحلة
    // الثالثة رفض أمين يجمّد الصورة كما بعد الثانية (انحراف 20-14)
    if (rep.category === 25) {
      const stages = rep.chainStages ?? [];
      if (stages.length !== rep.regions.length) failures.push(`${tag}: chainStages=${stages.length} ≠ مناطق ${rep.regions.length}`);
      const expectedFamilies = ['text', 'bubble', 'background'];
      for (let s = 0; s < stages.length; s++) {
        if (stages[s].stage !== s + 1) failures.push(`${tag}: مرحلة ${s}: رقمها ${stages[s].stage} ≠ ${s + 1}`);
        if (stages[s].family !== expectedFamilies[s]) failures.push(`${tag}: مرحلة ${s + 1}: عائلتها ${stages[s].family} ≠ ${expectedFamilies[s]} (ترتيب 20-7)`);
        if (stages[s].regionId !== rep.regions[s].regionId) failures.push(`${tag}: مرحلة ${s + 1}: منطقتها ${stages[s].regionId} ≠ ${rep.regions[s].regionId}`);
        if (stages[s].outSha256 !== rep.regions[s].outSha256) failures.push(`${tag}: مرحلة ${s + 1}: بصمتها ≠ بصمة منطقتها`);
      }
      if (stages.length === 3 && rep.regions[2].route !== 'needs-cloud') {
        failures.push(`${tag}: المرحلة الثالثة (الخلفية) يجب أن تكون رفضاً أميناً needs-cloud (انحراف 20-14)`);
      }
      if (stages.length === 3 && stages[2].outSha256 !== stages[1].outSha256) {
        failures.push(`${tag}: رفض المرحلة الثالثة غيّر الصورة — يجب أن تظل كما بعد المرحلة الثانية (انحراف 20-14)`);
      }
    }
  }
  return failures;
}

/** تقرير لكل ممثّل — يُطبع دائماً (نجاحاً أو رفضاً). */
function printReport(ev) {
  console.log('cat | caseId  | corpus               | route        | regions | بقايا/أقصى | psnr/ssim (مساعدة)');
  for (const rep of ev.representatives) {
    const stats = rep.regions.map((r) => `${r.regionStats.residualCount}/${r.regionStats.maxChannelErr}`).join(' ');
    const aux = rep.regions
      .map((r) => (r.regionStats.psnrExact ? 'EXACT' : r.regionStats.psnrDb.toFixed(2)) + '/' + r.regionStats.ssimMean.toFixed(4))
      .join(' ');
    console.log(
      String(rep.category).padStart(3) + ' | ' + rep.caseId.padEnd(7) + ' | ' + rep.corpus.padEnd(20) + ' | ' + rep.route.padEnd(12) +
        ' | ' + String(rep.regions.length).padStart(7) + ' | ' + stats + ' | ' + aux,
    );
  }
}

function main() {
  const manifests = {};
  for (const [corpus, path] of Object.entries(MANIFEST_PATHS)) {
    manifests[corpus] = JSON.parse(readFileSync(path, 'utf8'));
  }

  const orderProblems = verifyOrderAndCategoryGuards(manifests);
  if (orderProblems.length > 0) {
    console.error('gen-cleanup-golden: رفض — حرّاس الترتيب/العدد/الفئات انكسروا:');
    for (const p of orderProblems) console.error(`  ✗ ${p}`);
    process.exit(1);
  }
  const corpusProblems = verifyCorpusIntegrity(manifests);
  if (corpusProblems.length > 0) {
    console.error('gen-cleanup-golden: رفض — سلسلة العطلة مكسورة (القرص ≠ المبيّن):');
    for (const p of corpusProblems) console.error(`  ✗ ${p}`);
    process.exit(1);
  }

  const { selection, problems: selectionProblems } = buildSelection(manifests);
  if (selectionProblems.length > 0) {
    console.error('gen-cleanup-golden: رفض — انتقاء الممثّلات فشل (تحدّي نافذة SSIM 20-5):');
    for (const p of selectionProblems) console.error(`  ✗ ${p}`);
    process.exit(1);
  }
  // أسماء ملفات الأزواج النظيفة تُحقن في التقييم حرفياً (عطلة CG بالواصلة — من المبيّن)
  const cleanFiles = {};
  for (const [corpus, m] of Object.entries(manifests)) {
    for (const c of m.cases) cleanFiles[corpus + '/' + c.caseId] = cleanFileOf(corpus, c);
  }

  // قانون التمريرتين: التقييم كله مرتين بتطابق بتّي — أي انزياح يُرمى بلا ذهبي
  const pass1 = runEvalPass(selection, cleanFiles);
  const pass2 = runEvalPass(selection, cleanFiles);
  if (pass1 !== pass2) {
    console.error('gen-cleanup-golden: رفض — التمريرتان غير متطابقتين بتّياً (لا يُكتب ذهبي)');
    process.exit(1);
  }
  const ev = JSON.parse(pass1);

  const failures = integrityGate(ev, manifests, selection);
  printReport(ev);
  if (failures.length > 0) {
    console.error(`gen-cleanup-golden: رفض — ${failures.length} خرق في بوابة النزاهة (لم يُكتب أي ملف):`);
    for (const f of failures) console.error(`  ✗ ${f}`);
    process.exit(1);
  }

  // كتابة الذهبية: تُنزع حقول البوابة (family/inSha256/deterministic/outW/outH/zonePx/reason)
  // — الذهبية تحمل الحقول المجمدة في 20-6 حصراً
  const representatives = ev.representatives.map((rep) => {
    const regions = rep.regions.map((r) => {
      const out = {
        regionId: r.regionId,
        route: r.route,
        outSha256: r.outSha256,
        outBytes: r.outBytes,
        fillColor: r.fillColor,
        affectedPx: r.affectedPx,
        outsideDiffCount: r.outsideDiffCount,
        regionStats: r.regionStats,
      };
      if (r.degradedBand === true) out.degradedBand = true;
      return out;
    });
    const out = {
      category: rep.category,
      corpus: rep.corpus,
      caseId: rep.caseId,
      representativeOf: rep.representativeOf,
      width: rep.width,
      height: rep.height,
      pageSha256: rep.pageSha256,
      cleanSha256: rep.cleanSha256,
      route: rep.route,
      regions,
      originalUntouchedSha256: rep.originalUntouchedSha256,
    };
    if (rep.chainStages !== undefined) out.chainStages = rep.chainStages;
    if (rep.repSubstituted === true) {
      out.repSubstituted = true;
      out.repSubstitutionNote = rep.repSubstitutionNote;
    }
    return out;
  });

  const fixture = {
    version: 1,
    generatedAt: STAMP,
    engineVersions: ev.engineVersions,
    corpusManifestVersions: ev.corpusManifestVersions,
    sharpVersion: ev.sharpVersion,
    vipsVersion: ev.vipsVersion,
    categoryCount: ev.categoryCount,
    caseCount: ev.caseCount,
    regionCount: ev.regionCount,
    note: NOTE,
    representatives,
  };
  mkdirSync(dirname(FIXTURE), { recursive: true });
  writeFileSync(FIXTURE, JSON.stringify(fixture, null, 2) + '\n');
  const routes = {};
  for (const rep of representatives) routes[rep.route] = (routes[rep.route] ?? 0) + 1;
  const substituted = representatives.filter((r) => r.repSubstituted === true).length;
  console.log(`✓ تمريرتا tsx-eval بتّياً متطابقتان (${Buffer.byteLength(pass1)} بايت لكل تمريرة)`);
  console.log(
    `✓ كُتب ${FIXTURE} — ${ev.categoryCount} فئة / ${ev.regionCount} منطقة / ${ev.caseCount} حالة مغطاة ` +
      `(flat=${routes['flat-fill'] ?? 0} · gradient=${routes['gradient-fill'] ?? 0} · needs-cloud=${routes['needs-cloud'] ?? 0} · chain=${routes['chain'] ?? 0} · استبدالات=${substituted})`,
  );
  console.log(
    `✓ الإصدارات من الوحدات الحية: TR=${ev.engineVersions.textRemoval} · BC=${ev.engineVersions.bubbleCleanup} · ` +
      `BG=${ev.engineVersions.backgroundRestoration} · traditional=${ev.engineVersions.traditional} · ` +
      `مبيّنات=${JSON.stringify(ev.corpusManifestVersions)} · sharp=${ev.sharpVersion} · vips=${ev.vipsVersion}`,
  );
}
main();
