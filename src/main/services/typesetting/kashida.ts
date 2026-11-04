// ═════════════════════════════════════════════════════════════════════════════
// kashida.ts — وحدة الكاشيدا النقية للتبرير العربي (إدراج U+0640) — PHASE 12 · S4-011
// ─────────────────────────────────────────────────────────────────────────────
// وحدة نقية بالكامل: لا WASM ولا خطوط ولا IO (A03 §5-1: «وحدة نقية، تُختبر بلا WASM»).
// تجميع حرفي من المسبارات المتحققة (لوحات D01–D05 + قرارات A05):
//   §1 joiningType           — P12-D01 (joiningType-draft.ts): جدول 317 مدخلاً من
//                              Unicode ArabicShaping-18.0.0.txt — بيانات HarfBuzz نفسها.
//   §2 loPriority + الزرم    — P12-D03 (probe-D03: 93/93) بترقيم A05 النهائي 0..5
//                              وتصحيحاته السبعة (ش ض · ذ · ظ · شبه-BEH/ر ز∪ياء · ؤ غ ·
//                              tdf#65344 ي ى ئ بإعفاء س/ش/ص/ض · التعادل→نهاية الكلمة).
//   §3 canKashidaBetween     — P12-D02 (probe-D02: 252/252): الشرائط السبع +
//                              حظر tdf#65344 الشكلي (عقد D03 §1.1 — من مرآة المسبار).
//   §4 scanKashidaCandidates — C01 §خطوة3: مسح run كامل (أهلية ثم أولوية + فهرس الكلمة).
//   §5 الموزّع والقبعات      — P12-D04 (d04-verify/kashida-ref.ts: 54/54) عن probe-C03
//                              (40/40): distributeKashidas/centeredSpread/finalizeSpaces/
//                              capacityUnits/capacityPx — القبعات 2/3/ρ=0.25 (A05-D1).
//   §6 رقع الـruns           — P12-D05 (probe-D05: 121/121): buildRunPatch/groupByRun.
//
// التبعية الخارجية الوحيدة: @shared/domain/unicode (isTatweel/isAlefCp المرفوعتان
// بقرار E04-R2 — مصدر حقيقة واحد). LAM_MARKS_ALEF لا يُستعمل هنا: قاعدة (5) بالجوار
// الفعلي L/R أصرّ من النمط (D02 §5-6)؛ النمط يبقى لخدمة isSpacingBoundary في layout.ts.
// ═════════════════════════════════════════════════════════════════════════════

import { isAlefCp, isTatweel } from '@shared/domain/unicode';

// ═════════════════ 1 · أنواع الوصل Joining_Type (P12-D01) ═════════════════════
// ─────────────────────────────────────────────────────────────────────────────
// أنواع الوصل (Joining_Type) — مولَّد آلياً من Unicode ArabicShaping-18.0.0.txt
// المصدر: https://www.unicode.org/Public/UNIDATA/ArabicShaping.txt · جُلب 2026-11-05
// المولِّد: npx tsx phase12-reports/probe-D01.ts (P12-D01) — لا يُعدَّل يدوياً.
//
// القاعدة الحرفية (ترويسة الملف، الأسطر 114–119):
//   المدرج ← قيمته · غير المدرج + gc∈{Mn,Me,Cf} ← T · غير المدرج الباقي ← U
// (HarfBuzz يطبق القاعدة نفسها: JOINING_TYPE_X = «استخدم الفئة العامة لاختيار U أو T»).
//
// النطاق: كتل العربية السبع 0600–06FF · 0750–077F · 0870–089F · 08A0–08FF ·
//         10EC0–10EFF · FB50–FDFF · FE70–FEFF + مدخلات Cf الحرجة 200C/200D/2066–2069.
// التقابل 1:1 مع الملف داخل النطاق (شامل مدخلات U المدرجة) — قابل للمراجعة سطراً سطراً.
// ملاحظات:
//   · أشكال العرض FB50–FDFF/FE70–FEFF غير مدرجة في الملف إطلاقاً → U بالقاعدة (HarfBuzz متفق).
//   · L (Left_Joining) موجود في العربية منذ Ext-C: حروف «التاج» 10ED9–10EEE (يوصل أمامياً فقط).
//   · مصائد الترتيب: 0600–0605/06DD/0890/0891/08E2/200C/2066–2069 كلها Cf لكنها مدرجة U —
//     لذا يُفحص الجدول قبل قاعدة T، وإلا صُنِّفت شفافةً خطأً.
// ─────────────────────────────────────────────────────────────────────────────

export type JoiningType = 'D' | 'C' | 'R' | 'U' | 'T' | 'L';

// D=ثنائي · C=موصل قسري (0640/0883–0885/ZWJ) · R=يميني لا يوصل أمامياً · L=يساري (Ext-C فقط)
// U=غير واصل · T=شفاف (يُشتق: غير المدرج + Mn|Me|Cf — لا يُخزَّن في الجدول)
const ARABIC_JOINING: Readonly<Record<number, 'D' | 'C' | 'R' | 'U' | 'L'>> = {
  0x0600: 'U', 0x0601: 'U', 0x0602: 'U', 0x0603: 'U', 0x0604: 'U', 0x0605: 'U', 0x0608: 'U', 0x060b: 'U',
  0x0620: 'D', 0x0621: 'U', 0x0622: 'R', 0x0623: 'R', 0x0624: 'R', 0x0625: 'R', 0x0626: 'D', 0x0627: 'R',
  0x0628: 'D', 0x0629: 'R', 0x062a: 'D', 0x062b: 'D', 0x062c: 'D', 0x062d: 'D', 0x062e: 'D', 0x062f: 'R',
  0x0630: 'R', 0x0631: 'R', 0x0632: 'R', 0x0633: 'D', 0x0634: 'D', 0x0635: 'D', 0x0636: 'D', 0x0637: 'D',
  0x0638: 'D', 0x0639: 'D', 0x063a: 'D', 0x063b: 'D', 0x063c: 'D', 0x063d: 'D', 0x063e: 'D', 0x063f: 'D',
  0x0640: 'C', 0x0641: 'D', 0x0642: 'D', 0x0643: 'D', 0x0644: 'D', 0x0645: 'D', 0x0646: 'D', 0x0647: 'D',
  0x0648: 'R', 0x0649: 'D', 0x064a: 'D', 0x066e: 'D', 0x066f: 'D', 0x0671: 'R', 0x0672: 'R', 0x0673: 'R',
  0x0674: 'U', 0x0675: 'R', 0x0676: 'R', 0x0677: 'R', 0x0678: 'D', 0x0679: 'D', 0x067a: 'D', 0x067b: 'D',
  0x067c: 'D', 0x067d: 'D', 0x067e: 'D', 0x067f: 'D', 0x0680: 'D', 0x0681: 'D', 0x0682: 'D', 0x0683: 'D',
  0x0684: 'D', 0x0685: 'D', 0x0686: 'D', 0x0687: 'D', 0x0688: 'R', 0x0689: 'R', 0x068a: 'R', 0x068b: 'R',
  0x068c: 'R', 0x068d: 'R', 0x068e: 'R', 0x068f: 'R', 0x0690: 'R', 0x0691: 'R', 0x0692: 'R', 0x0693: 'R',
  0x0694: 'R', 0x0695: 'R', 0x0696: 'R', 0x0697: 'R', 0x0698: 'R', 0x0699: 'R', 0x069a: 'D', 0x069b: 'D',
  0x069c: 'D', 0x069d: 'D', 0x069e: 'D', 0x069f: 'D', 0x06a0: 'D', 0x06a1: 'D', 0x06a2: 'D', 0x06a3: 'D',
  0x06a4: 'D', 0x06a5: 'D', 0x06a6: 'D', 0x06a7: 'D', 0x06a8: 'D', 0x06a9: 'D', 0x06aa: 'D', 0x06ab: 'D',
  0x06ac: 'D', 0x06ad: 'D', 0x06ae: 'D', 0x06af: 'D', 0x06b0: 'D', 0x06b1: 'D', 0x06b2: 'D', 0x06b3: 'D',
  0x06b4: 'D', 0x06b5: 'D', 0x06b6: 'D', 0x06b7: 'D', 0x06b8: 'D', 0x06b9: 'D', 0x06ba: 'D', 0x06bb: 'D',
  0x06bc: 'D', 0x06bd: 'D', 0x06be: 'D', 0x06bf: 'D', 0x06c0: 'R', 0x06c1: 'D', 0x06c2: 'D', 0x06c3: 'R',
  0x06c4: 'R', 0x06c5: 'R', 0x06c6: 'R', 0x06c7: 'R', 0x06c8: 'R', 0x06c9: 'R', 0x06ca: 'R', 0x06cb: 'R',
  0x06cc: 'D', 0x06cd: 'R', 0x06ce: 'D', 0x06cf: 'R', 0x06d0: 'D', 0x06d1: 'D', 0x06d2: 'R', 0x06d3: 'R',
  0x06d5: 'R', 0x06dd: 'U', 0x06ee: 'R', 0x06ef: 'R', 0x06fa: 'D', 0x06fb: 'D', 0x06fc: 'D', 0x06ff: 'D',
  0x0750: 'D', 0x0751: 'D', 0x0752: 'D', 0x0753: 'D', 0x0754: 'D', 0x0755: 'D', 0x0756: 'D', 0x0757: 'D',
  0x0758: 'D', 0x0759: 'R', 0x075a: 'R', 0x075b: 'R', 0x075c: 'D', 0x075d: 'D', 0x075e: 'D', 0x075f: 'D',
  0x0760: 'D', 0x0761: 'D', 0x0762: 'D', 0x0763: 'D', 0x0764: 'D', 0x0765: 'D', 0x0766: 'D', 0x0767: 'D',
  0x0768: 'D', 0x0769: 'D', 0x076a: 'D', 0x076b: 'R', 0x076c: 'R', 0x076d: 'D', 0x076e: 'D', 0x076f: 'D',
  0x0770: 'D', 0x0771: 'R', 0x0772: 'D', 0x0773: 'R', 0x0774: 'R', 0x0775: 'D', 0x0776: 'D', 0x0777: 'D',
  0x0778: 'R', 0x0779: 'R', 0x077a: 'D', 0x077b: 'D', 0x077c: 'D', 0x077d: 'D', 0x077e: 'D', 0x077f: 'D',
  0x0870: 'R', 0x0871: 'R', 0x0872: 'R', 0x0873: 'R', 0x0874: 'R', 0x0875: 'R', 0x0876: 'R', 0x0877: 'R',
  0x0878: 'R', 0x0879: 'R', 0x087a: 'R', 0x087b: 'R', 0x087c: 'R', 0x087d: 'R', 0x087e: 'R', 0x087f: 'R',
  0x0880: 'R', 0x0881: 'R', 0x0882: 'R', 0x0883: 'C', 0x0884: 'C', 0x0885: 'C', 0x0886: 'D', 0x0887: 'U',
  0x0888: 'U', 0x0889: 'D', 0x088a: 'D', 0x088b: 'D', 0x088c: 'D', 0x088d: 'D', 0x088e: 'R', 0x088f: 'D',
  0x0890: 'U', 0x0891: 'U', 0x08a0: 'D', 0x08a1: 'D', 0x08a2: 'D', 0x08a3: 'D', 0x08a4: 'D', 0x08a5: 'D',
  0x08a6: 'D', 0x08a7: 'D', 0x08a8: 'D', 0x08a9: 'D', 0x08aa: 'R', 0x08ab: 'R', 0x08ac: 'R', 0x08ad: 'U',
  0x08ae: 'R', 0x08af: 'D', 0x08b0: 'D', 0x08b1: 'R', 0x08b2: 'R', 0x08b3: 'D', 0x08b4: 'D', 0x08b5: 'D',
  0x08b6: 'D', 0x08b7: 'D', 0x08b8: 'D', 0x08b9: 'R', 0x08ba: 'D', 0x08bb: 'D', 0x08bc: 'D', 0x08bd: 'D',
  0x08be: 'D', 0x08bf: 'D', 0x08c0: 'D', 0x08c1: 'D', 0x08c2: 'D', 0x08c3: 'D', 0x08c4: 'D', 0x08c5: 'D',
  0x08c6: 'D', 0x08c7: 'D', 0x08c8: 'D', 0x08e2: 'U', 0x10ec2: 'R', 0x10ec3: 'D', 0x10ec4: 'D', 0x10ec6: 'D',
  0x10ec7: 'D', 0x10ed9: 'L', 0x10eda: 'L', 0x10edb: 'L', 0x10edc: 'L', 0x10edd: 'L', 0x10ede: 'L', 0x10edf: 'L',
  0x10ee0: 'L', 0x10ee1: 'L', 0x10ee2: 'L', 0x10ee3: 'L', 0x10ee4: 'L', 0x10ee5: 'L', 0x10ee6: 'L', 0x10ee7: 'L',
  0x10ee8: 'L', 0x10ee9: 'L', 0x10eea: 'L', 0x10eeb: 'L', 0x10eec: 'L', 0x10eed: 'L', 0x10eee: 'L',
  // مدخلات Cf خارج الكتل لكنها مصائد ترتيب (قيمها المدرجة تتقدم على قاعدة T):
  0x200c: 'U', 0x200d: 'C', 0x2066: 'U', 0x2067: 'U', 0x2068: 'U', 0x2069: 'U',  // ZWNJ · ZWJ · LRI · RLI · FSI · PDI
};

/**
 * نوع الوصل Joining_Type لنقطة ترميز — وفق Unicode 18.0.0.
 * ترتيب البحث إلزامي: (1) الجدول (2) قاعدة T (3) الافتراضي U.
 */
export function joiningType(cp: number): JoiningType {
  const listed = ARABIC_JOINING[cp];
  if (listed !== undefined) return listed;
  if (!Number.isInteger(cp) || cp < 0 || cp > 0x10ffff) return 'U';
  if (/^[\p{gc=Mn}\p{gc=Me}\p{gc=Cf}]$/u.test(String.fromCodePoint(cp))) return 'T';
  return 'U';
}

// شرطا A01 §5.1 (4)(5) — «أمامياً» = نحو الحرف التالي منطقياً (يسارَه بصرياً في RTL):

/** يوصل أمامياً (نحو التالي): D أو C أو L — شرط الجار السابق لموضع الكاشيدا */
export function joinsForward(cp: number): boolean {
  const j = joiningType(cp);
  return j === 'D' || j === 'C' || j === 'L';
}

/** يوصل خلفياً (نحو السابق): D أو C أو R — شرط الجار التالي لموضع الكاشيدا */
export function joinsBackward(cp: number): boolean {
  const j = joiningType(cp);
  return j === 'D' || j === 'C' || j === 'R';
}

// ═════════ 2 · أولوية الطبقات الجمالية loPriority (P12-D03 + تصحيحات A05) ═══════
// ─────────────────────────────────────────────────────────────────────────────
// كتلة الزرم/الأنواع كما جرت حرفياً في probe-D03.ts (93/93) — بيانات Unicode 16.0.0
// UCD/ArabicShaping.txt (كتلة الأساس 0600–06FF). تصحيحات A05-D2 السبعة مقيمة فيها:
// طبقة0 تضم ش ض (SEEN∪SAD) · طبقة1 تضم ذ (DAL) · طبقة2 تضم ظ (TAH) · طبقة3 المضيف
// شبه-BEH والمتابع ر/ز∪ياء · طبقة4 تضم ؤ (WAW) وغ (AIN) · tdf#65344 زمر YEH بإعفاء
// س/ش/ص/ض · الترقيم النهائي 0..5 (إزاحة −1 عن سلّم C03 التوثيقي 1..6).

/** محلّل '633,69A-69E' (سداسي عشري، مدىات) → Set<number> */
const R = (spec: string): Set<number> => {
  const s = new Set<number>();
  for (const p of spec.split(',')) {
    const parts = p.split('-').map((h) => parseInt(h, 16));
    const a = parts[0]!; // القائمة غير فارغة دوماً (الزرم حرفية)
    const b = parts[1] ?? a;
    for (let c = a; c <= b; c++) s.add(c);
  }
  return s;
};
// زرم الوصل (Joining_Group) كما تستهلكها kashida.cxx عبر ICU — ArabicShaping 16.0
const SEEN_SAD = R('633,634,635,636,69A-69E,6FA,6FB');                                  // SEEN∪SAD: س ش ص ض
const L1_SET = R('629,62F,630,647,688-690,6C0,6D5,6EE');                                 // TEH_MARBUTA∪DAL∪HEH
const L2_SET = R('622,623,625,627,637,638,643,644,63B,63C,671-673,675,69F,6A9,6AB-6B8'); // ALEF∪TAH∪LAM∪KAF∪GAF (ک/گ!)
const BEH_LIKE = R('626,628,62A,62B,646,649,64A,66E,678,679-680,6B9-6BD,6CC,6CE,63D-63F,6D0,6D1'); // BEH∪NOON∪NYA∪YEH∪FARSI_YEH
const REH_YEH = R('626,631,632,649,64A,678,691-699,63D-63F,6CC,6CD,6CE,6D0-6D3,6EF');   // REH∪YEH/ى/ے (جوار طبقة 3)
const L4_SET = R('624,639,63A,641,642,648,676,677,6A0,6A1-6A8,66F,6C4-6CB,6CF,6FC');    // WAW∪AIN∪QAF∪FEH
const YEH_FAM = R('626,649,64A,678,63D-63F,6CC,6CD,6CE,6D0-6D3');                        // ي/ى/ے… (لحظر tdf#65344 بعهد D02)
const R_JOINERS = R('622-625,627,629,62F-632,648,671-673,675-677,688-699,6C0,6C3-6CB,6CD,6CF,6D2,6D3,6D5,6EE,6EF'); // Joining_Type=R
const JOINING = new Set<number>([...R_JOINERS, ...BEH_LIKE, ...SEEN_SAD, ...L1_SET, ...L2_SET, ...L4_SET, ...REH_YEH, ...R('620,62C-62E,645,6AA,6BE,6C1,6C2,6BF,681-687,6FF,640,200D')]);
/** Joining_Type=T (شفاف — حركات Mn، غير معدودة في ArabicShaping) */
const isT = (cp: number): boolean => (cp >= 0x610 && cp <= 0x61a) || (cp >= 0x64b && cp <= 0x65f) || cp === 0x670 || (cp >= 0x6d6 && cp <= 0x6dc) || (cp >= 0x6df && cp <= 0x6e4) || (cp >= 0x6e7 && cp <= 0x6e8) || (cp >= 0x6ea && cp <= 0x6ed);
const cp = (s: string, i: number): number => s.codePointAt(i)!;
/** الجار الفعلي الأيسر (تخطّي الحركات T) — قد يعيد -1 عند حد البداية */
const effLeft = (t: string, i: number): number => { let j = i - 1; while (j >= 0 && isT(cp(t, j))) j--; return j; };
/** أول فهرس غير شفاف عند/بعد i — قد يعيد t.length (نهاية الكلمة) */
const effRight = (t: string, i: number): number => { let j = i; while (j < t.length && isT(cp(t, j))) j++; return j; };
/** هل text[pos] في «شكل نهائي»؟ = لا اتصال أمامياً (يمينيٌّ دائماً، أو لا جار واصل بعده) */
const isFinalForm = (t: string, pos: number): boolean => {
  const r = cp(t, pos);
  if (R_JOINERS.has(r)) return true;
  const n = effRight(t, pos + 1);
  return n >= t.length || !JOINING.has(cp(t, n));
};

/**
 * أولوية موضع إدراج الكاشيدا U+0640 داخل الكلمة — طبقات LibreOffice الجمالية 0–5.
 * (الأصل i18nutil/source/utility/kashida.cxx — A07 §4.1؛ الترقيم النهائي بقرار A05-D2:
 * مستوى LO رقم N ↔ طبقتنا N−1، والمستويان 6+7 مدمجان في 5، ومستوى LO 0 «بعد كاشيدا
 * المؤلف» معطَّل — يحل محلّه حارس جوار U+0640 في الأهلية §3):
 *   0 — بعد سين/صاد (زرم SEEN∪SAD: س ش ص ض…) وهي ابتدائية/وسطية (يضمنه عقد الأهلية).
 *   1 — قبل ة (TEH_MARBUTA) أو د/ذ (DAL) في أي موضع (يمينيا الوصل: شكلهما النهائي
 *        يظهر وسط الكلمة أيضاً)، أو ه (HEH) النهائية.
 *   2 — قبل ا (ALEF) في أي موضع، أو ط/ظ (TAH) أو ل (LAM) أو ك/گ/ک (KAF/GAF) النهائية.
 *   3 — قبل ب-الشكل الوسطية (زرم BEH∪NOON∪NYA∪YEH∪FARSI_YEH: ب ت ث ن ي ى ئ پ…)
 *        المسبوقة لر/ز (REH) ∪ الياء-الشكل (YEH) — قائمة IE5.5.
 *   4 — قبل و/ؤ (WAW) في أي موضع، أو ع/غ (AIN) أو ق (QAF) أو ف (FEH) النهائية.
 *   5 — عامة الواصلين (مستويا LO 6+7: «قبل نهائية بقية الواصلين» + «أي موضع صالح»).
 *
 * «R نهائية» بالشكل لا بالموضع (تعريف C01، أوسع قليلاً من LO الحرفي وأصدق للجمالية):
 * R لا يملك اتصالاً أمامياً — إما يميني الوصل (Joining_Type=R) أو لا جار فعلي واصل بعده.
 * التسوية عند تساوي الطبقة داخل الكلمة: «نحو نهاية الكلمة» = pos الأكبر أولاً (D03 §6 /
 * A05-D2 — حرفية LO) — تُنفَّذ في المستهلك (buildSlots §5: prio asc ثم i desc).
 *
 * @param text  نص الكلمة (شريحة كلمة واحدة بمسح §4؛ فهارس منطقية UTF-16).
 * @param pos   فهرس UTF-16 لموضع الإدراج: الكاشيدا ستجلس بين text[pos−1] و text[pos]
 *              (اتفاقية A01 §5.1؛ الجار الفعلي الأيسر = آخر غير-شفاف قبله عبر الحركات T).
 * @returns     طبقة 0–5 — أصغرها أفضل. المواضع غير المؤهلة لا تصل إلى هنا أصلاً.
 *
 * @precondition عقد D02: pos مؤهَّل — نجح في canKashidaBetween (الشرائط السبع +
 *   حرّاس A03/A06: لا جوار 0640/ZWJ/ZWNJ) وفي حظر tdf#65344. الدالة لا تتحقق من شيء
 *   من ذلك: نقية، بلا IO، حتمية (نقطة-دالة).
 *
 * @example
 *   loPriority('بسملة', 2)  // ⇒ 0  (بعد سين ابتدائية)
 *   loPriority('مكتبة', 4)  // ⇒ 1  (قبل ة نهائية)
 *   loPriority('شيء', 1)    // ⇒ 0  (استثناء tdf#65344: ياء نهائية بعد شين — SEEN)
 *   loPriority('كتب', 2)    // ⇒ 5  (ب نهائية — عامة الواصلين)
 */
export function loPriority(text: string, pos: number): number {
  const L = cp(text, effLeft(text, pos));        // الجار الفعلي الأيسر (عبر الحركات)
  const r = cp(text, pos);                       // R = المحرف الذي ستُدرَج الكاشيدا قبله
  const n = effRight(text, pos + 1);             // الجار الفعلي بعد R
  const N = n < text.length ? cp(text, n) : -1;
  if (SEEN_SAD.has(L)) return 0;                 // بعد سين/صاد (ابتدائية/وسطية بالأهلية) — يشمل استثناء tdf#65344
  const fin = R_JOINERS.has(r) || N < 0 || !JOINING.has(N);   // «R نهائية» = لا وصل أمامي
  if (L1_SET.has(r) && fin) return 1;            // قبل ة/د/ذ (أي موضع — شكلهما نهائي دائماً) أو ه نهائية
  if (L2_SET.has(r) && fin) return 2;            // قبل ا (أي موضع) أو ط/ظ/ل/ك/گ/ک نهائية
  if (BEH_LIKE.has(r) && REH_YEH.has(N)) return 3; // قبل ب-الشكل الوسطية المسبوقة لر/ز/ي/ى (الوسطية مضمونة هنا)
  if (L4_SET.has(r) && fin) return 4;            // قبل و/ؤ (أي موضع) أو ع/غ/ق/ف نهائية
  return 5;                                      // عامة الواصلين (مستويا LO 6+7 مدمجان)
}

// ═════════ 3 · أهلية الإدراج canKashidaBetween (P12-D02 — 252/252) ═══════════
// ─────────────────────────────────────────────────────────────────────────────

const MARK_RE = /\p{M}/u; // Mn/Mc/Me — عناقيد تتبع قاعدتها (تضم الحركات العربية)
const isLead = (u: number): boolean => u >= 0xd800 && u <= 0xdbff;
const isTrail = (u: number): boolean => u >= 0xdc00 && u <= 0xdfff;

/** بداية محرف الترميز السابق للوحدة التي تبدأ عند cpStart (خطوٌ واعٍ للأزواج البديلة) */
function prevCodePointStart(text: string, cpStart: number): number {
  const j = cpStart - 1;
  if (j >= 1 && isTrail(text.charCodeAt(j)) && isLead(text.charCodeAt(j - 1))) return j - 1;
  return j;
}

/**
 * هل يجوز إدراج كاشيدا U+0640 في الموضع i (وحدة UTF-16) من نص السطر/الـrun المنطقي؟
 * ستُجلس الكاشيدا بين text[i-1] (الجار «يساراً» منطقياً) و text[i] («يميناً») — قبل التشكيل.
 *
 * الشرائط السبع (كل شرط مسقط مستقل — P12-D02):
 *  (1) داخل النص حصراً: 1 ≤ i < length — حدّا السلسلة = حدّا الكلمة/السطر
 *      (A01: مكتوب[0]/[5] ΔW=−9!).
 *  (0) محاذاة الوحدة: i ليس نصف زوج بديل سفلي (العربية التكميلية موجودة في البيانات:
 *      ArabicShaping يدرج 10EC2 D و10ED9 L).
 *  (2) لا فصل علامة ممزوجة عن قاعدتها: jt(text[i]) ≠ 'T' (وباحتراز \p{M} — علامات
 *      بيانات 18.0 كلها T اليوم؛ تحصين صفر الأثر ضد إصدار مستقبلي).
 *  (3) L = الجار الفعلي يساراً: آخر محرف غير شفاف قبل i، بتخطّي T وخطوٍ واعٍ للأزواج
 *      البديلة — لا بجوار «بايتي» ساذج ولا Intl.Segmenter. إن لم يوجد (run يبدأ بحركة
 *      يتيمة) ⇒ ممنوع (3L): لا قاعدة واصلة يسار الموضع.
 *  (5) ليس داخل لام-ألف: ليس (L=U+0644 ∧ R∈ALEF) — وبما أن L/R تتخطيان الحركات، يحجب
 *      «لَا»/«لْا» تلقائياً (يكافئ LAM_MARKS_ALEF وأصرّ — عبر أي شفاف).
 *  (6) الوصل قائم أصلاً: jt(L) ∈ {D,C,L} (يوصل أمامياً — امتداد D02 عن {D,C} في A01)
 *      ∧ jt(R) ∈ {D,C,R} (يوصل خلفياً).
 *  (7) لا بجوار تطويل قائم ولا عبر واصلة صفرية: الجاران ليسا U+0640 (تطويل المؤلف
 *      محفوظ لا يُزاد — A03/A06-D2) وليسا U+200D ZWJ (وصل اصطناعي لا يُمد)؛
 *      أما U+200C ZWNJ فصنفه U فيسقط في (6) دون حارس خاص.
 *  (tdf#65344) لا كاشيدا قبل ياء-الشكل «نهائية» (ي ى ئ… — زرم YEH) إلا بعد سين/صاد
 *      (س ش ص ض — زرم SEEN∪SAD بأي وضعهما، عبر الحركات) فتصبح أولوية طبقة 0 —
 *      عقد D03 §1.1: الحظر يسكن الأهلية (مصدر حقيقة واحد مع loPriority).
 *
 * حتمية تامة، O(1) مدمجة في المتوسط، لا تعتمد على بيئة Intl — الإخراج: صحيح/خطأ فقط.
 */
export function canKashidaBetween(text: string, i: number): boolean {
  if (!Number.isInteger(i) || i < 1 || i >= text.length) return false; // (1) داخل الكلمة/النص حصراً
  if (isTrail(text.charCodeAt(i))) return false;              // (0) لا داخل زوج بديل (surrogate)
  const cpR = text.codePointAt(i)!;                            // (4) R ≡ i بعد اجتياز (2)
  if (joiningType(cpR) === 'T' || MARK_RE.test(String.fromCodePoint(cpR)))
    return false;                                              // (2) لا تفصل علامة/حركة عن قاعدتها
  let k = i - 1;                                               // (3) L: تخطَّ الشفافات يساراً
  if (k >= 1 && isTrail(text.charCodeAt(k)) && isLead(text.charCodeAt(k - 1))) k -= 1;
  let cpL = -1;
  for (; k >= 0; k = prevCodePointStart(text, k)) {
    const cp = text.codePointAt(k)!;
    if (joiningType(cp) !== 'T') { cpL = cp; break; }
  }
  if (cpL < 0) return false;                                   // (3L) بداية الـrun شفافات — لا جار واصل
  if (cpL === 0x0644 && isAlefCp(cpR)) return false;           // (5) داخل لام-ألف (عبر الحركات تلقائياً)
  const jl = joiningType(cpL);
  if (jl !== 'D' && jl !== 'C' && jl !== 'L') return false;    // (6أ) يسار يوصل أمامياً {D,C,L}
  const jr = joiningType(cpR);
  if (jr !== 'D' && jr !== 'C' && jr !== 'R') return false;    // (6ب) يمين يوصل خلفياً {D,C,R}
  if (isTatweel(cpL) || isTatweel(cpR)) return false;          // (7أ) لا بجوار تطويل قائم (مصدر حقيقة واحد)
  if (cpL === 0x200d || cpR === 0x200d) return false;          // (7ب) لا عبر ZWJ (#i98410)
  if (YEH_FAM.has(cpR) && isFinalForm(text, i) && !SEEN_SAD.has(cpL))
    return false;                                              // tdf#65344 — إلا بعد سين/صاد (فتصبح طبقة 0)
  return true;                                                 // بين واصلين — CLEAN 32/32 تجريبياً (A01 §3.2)
}

// ═════════ 4 · مسح مرشحي الـrun scanKashidaCandidates (C01 §خطوة3) ═══════════
// ─────────────────────────────────────────────────────────────────────────────

/**
 * مسح كل مواضع الكاشيدا المؤهلة داخل نص run واحد (C01 §خطوة3 — يغذّي عقد KWord §5):
 * لكل pos ∈ [1, len) تُفحص الأهلية (canKashidaBetween — الشرائط السبع + حظر tdf)
 * ثم تُحسب الطبقة الجمالية (loPriority). word = فهرس الكلمة داخل الـrun
 * (الكلمات مفصولة بU+0020 — عدد وحدات الفراغ قبل pos؛ 0 لأول كلمة).
 * الناتج بترتيب pos تصاعدياً؛ الترتيب/التسوية شأن المستهلك (D03 §6: prio asc ثم pos desc
 * — «نحو نهاية الكلمة»؛ الموزّع §5 يرتّب داخلياً فلا يُشترط ترتيب هنا).
 *
 * @example
 *   scanKashidaCandidates('مسجد كتاب') // ⇒ [{pos:1,prio:0,word:0}, {pos:2,prio:0,word:0},
 *                                        //    {pos:3,prio:4,word:0}, {pos:6,prio:0,word:1}, …]
 */
export function scanKashidaCandidates(runText: string): { pos: number; prio: number; word: number }[] {
  const out: { pos: number; prio: number; word: number }[] = [];
  let word = 0;
  for (let pos = 1; pos < runText.length; pos++) {
    if (runText.charCodeAt(pos - 1) === 0x0020) word += 1; // الفراغ قبل pos ⇒ بدأت كلمة جديدة
    if (canKashidaBetween(runText, pos)) {
      out.push({ pos, prio: loPriority(runText, pos), word });
    }
  }
  return out;
}

// ═════════ 5 · الموزّع والقبعات distributeKashidas (P12-D04 عن probe-C03) ═════
// ─────────────────────────────────────────────────────────────────────────────
// نقل حرفي لمنطق d04-verify/kashida-ref.ts (54/54) عن probe-C03.ts (40/40) —
// المصالحة الملزمة C01↔C03 (D04 §2): water-filling رتبياً + انتشار مركزي + المميّز
// قبل المكدّس + سقف السطر الاختياري maxPerLine (جسر C01↔C02).

/** موضع إدراج مؤهل: i = فهرس UTF-16 **مطلق في نص السطر المنطقي** (line.text)
 *  — الكاشيدا تجلس بين text[i−1] وtext[i]. prio = طبقة الأولوية الجمالية
 *  (LO kashida.cxx — عقد A05/A07) 0..5: داخل الكلمة حصراً (قرار C03-D1/A05-D2). */
export interface KPoint { i: number; prio: number }

/** كلمة عربية مؤهلة كما يسلّمها مُنتِج الأهلية (layoutLine عبر A01/A05):
 *  مواضعها المؤهلة بأولوياتها، عرضها الطبيعي (مجموع تقدمات غليفاتها في
 *  الـrun المشكَّل)، وسقف اختياري إضافي من المُنتِج (HB SAFE_TO_INSERT). */
export interface KWord {
  label: string; // تشخيصي فقط — لا يدخل الحساب
  points: KPoint[];
  widthPx: number;
  maxK?: number;
}

/** السياسة القابلة للضبط — القبعات المحافظة (C03-D2) + سقف السطر الاختياري
 *  (C01 §خطوة5ب stop='cap' · C03 §9.4: kashidaMaxPerLine افتراضه ∞). */
export interface KPolicy {
  maxPerWord: number;
  maxPerPoint: number;
  maxStretchRatio: number; // ρ
  maxPerLine?: number; // افتراضي ∞ — سقف إجمالي وحدات السطر (من النمط)
}

/** سقف الوحدات (غليفات U+0640) لكل كلمة — alreq «واحدة افتراضاً» في المسح الأول؛
 *  الثانية حصراً عند N>W (water-filling) — A05-D1/C03-D2. */
export const KASHIDA_MAX_PER_WORD = 2;

/** سقف التكديس عند الوصلة الواحدة — خطي ميكانيكياً (7/14/21px بالضبط)؛ الحد جمالي:
 *  الرف المستوي 0.27→0.48→0.69em — بعده يصبح الخط «شريطاً» (A05-D1). */
export const KASHIDA_MAX_PER_POINT = 3;

/** ρ — حارس النسبة: capOf يدخل floor(ρ·widthPx/A)؛ يستبعد الجزيئات (<28px نسخ/@32)
 *  وحارس وحيد في النطاق 28–56px ثم يفوّض لـmaxPerWord — A05-D3. */
export const KASHIDA_MAX_STRETCH = 0.25;

/** اسم بديل (D04 §5.1 يستعمل KASHIDA_MAX_STRETCH_RATIO توافقاً مع KPolicy.maxStretchRatio). */
export const KASHIDA_MAX_STRETCH_RATIO = KASHIDA_MAX_STRETCH;

/** السياسة الافتراضية — تجميع القبعات الثلاث (بلا maxPerLine — ∞ ضمنياً). */
export const KASHIDA_DEFAULT_POLICY: Readonly<KPolicy> = {
  maxPerWord: KASHIDA_MAX_PER_WORD,
  maxPerPoint: KASHIDA_MAX_PER_POINT,
  maxStretchRatio: KASHIDA_MAX_STRETCH,
};

type Phase = 'distinct' | 'stack';
interface Slot { p: KPoint; rank: number; phase: Phase }

/** عقد المخرجات النهائي (C03 §1.2/D04 §3.1): الخطة مجمّعة لكل موضع، مرتبة (word, i). */
export interface DistResult {
  perPoint: { word: number; point: KPoint; glyphs: number }[];
  used: number; // إجمالي غليفات U+0640 = Σ glyphs
  T: number; // الفضلة المرجعة لشريحة الفراغات: R − used×A
  N: number; // floor(R/A) — الطلب بوحدات كاملة
  C: number; // السعة القصوى الكلية (وحدات) = Σ capOf
  capacityExceeded: boolean; // N > C — القبعات لم تكفِ
  mode: 'kashida' | 'space-only';
}

/** سعة الكلمة (وحدات) = min(سقف الكلمة، سقف النقاط مجمّعة، حارس النسبة ρ، سقف المُنتِج). */
function capOf(w: KWord, A: number, policy: KPolicy): number {
  const ratio = Math.floor((policy.maxStretchRatio * w.widthPx) / A);
  return Math.max(0, Math.min(policy.maxPerWord, w.points.length * policy.maxPerPoint, ratio, w.maxK ?? Infinity));
}

/** قائمة استقبال الكلمة بترتيب الأذى التصاعدي (C03-D5):
 *  (1) المواضع المميّزة بترتيب (prio تصاعدياً، i تنازلياً — «نحو نهاية الكلمة»).
 *  (2) جولات التكديس (خيار أخير — A01 §5.3): جولة 2..maxPerPoint بالترتيب نفسه.
 *  ملاحظة بنيوية: رتبة العنصر q (صائغ) = q+1 دوماً ⇒ الموجات متتالية بلا فجوات. */
function buildSlots(w: KWord, A: number, policy: KPolicy): Slot[] {
  const cap = capOf(w, A, policy);
  const distinct = [...w.points].sort((a, b) => a.prio - b.prio || b.i - a.i);
  const slots: Slot[] = [];
  const push = (p: KPoint, rank: number, phase: Phase) => { if (slots.length < cap) slots.push({ p, rank, phase }); };
  distinct.forEach((p, k) => push(p, k + 1, 'distinct'));
  const n = distinct.length;
  for (let round = 2; round <= policy.maxPerPoint; round++)
    for (let j = 0; j < n; j++) push(distinct[j]!, (round - 1) * n + j + 1, 'stack');
  return slots;
}

/** انتشار مركزي حتمي لـ k وحدة على m كلمة (k ≤ m): المؤشرات floor((2j+1)·m/(2k))
 *  — تصاعدية، مميّزة، متوسّطة الحدود (مبرهنة في MATH). */
export function centeredSpread(k: number, m: number): number[] {
  if (k <= 0 || m <= 0 || k > m) throw new Error(`centeredSpread: k=${k} m=${m}`);
  const out: number[] = [];
  for (let j = 0; j < k; j++) out.push(Math.floor(((2 * j + 1) * m) / (2 * k)));
  return out;
}

/** الموزّع — الخوارزمية الموحّدة النهائية (المصالحة C01↔C03 — انظر P12-D04 §2).
 *  مدخلات مجمّدة ⇒ ناتج حتمي (نقطة دالة). الشرط المسبق: R ≥ 0 (المتحكم يضمنه
 *  بكبت C02-Q11-4: R = max(0, gap − T1))؛ خرقُه يمرَّر كما هو (T=R سالبة). */
export function distributeKashidas(words: readonly KWord[], R: number, A: number, policy: KPolicy = KASHIDA_DEFAULT_POLICY): DistResult {
  const W = words.length;
  // ── البوابات ──
  if (A <= 0 || W === 0) {
    return { perPoint: [], used: 0, T: R, N: A > 0 ? Math.floor(R / A) : 0, C: 0, capacityExceeded: false, mode: 'space-only' };
  }
  const N = Math.floor(R / A);
  const slots = words.map((w) => buildSlots(w, A, policy));
  const C = slots.reduce((s, x) => s + x.length, 0);
  const maxPerLine = policy.maxPerLine ?? Infinity;
  let demand = Math.max(0, Math.min(N, C, maxPerLine)); // القبعات صلبة + سقف السطر
  const taken = words.map(() => 0);
  const units: { word: number; point: KPoint }[] = [];
  // ── الموجات: water-filling رتبيّاً (رتبة r للجميع قبل r+1 لأيٍّ كان)،
  // وداخل الرتبة: المميّز قبل المكدّس (التكديس خيار أخير — A01 §5.3).
  for (let r = 1; demand > 0 && r <= policy.maxPerWord + policy.maxPerPoint; r++) {
    for (const phase of ['distinct', 'stack'] as const) {
      const elig: number[] = [];
      words.forEach((_, i) => {
        const slot = slots[i]!.find((s) => s.rank === r && s.phase === phase);
        if (slot && taken[i] === r - 1) elig.push(i);
      });
      if (elig.length === 0) continue;
      const k = Math.min(demand, elig.length);
      for (const wi of centeredSpread(k, elig.length)) {
        const i = elig[wi]!;
        const slot = slots[i]!.find((s) => s.rank === r && s.phase === phase)!;
        units.push({ word: i, point: slot.p });
        taken[i] = taken[i]! + 1;
      }
      demand -= k;
      if (demand === 0) break;
    }
  }
  const used = units.length;
  const perPoint: DistResult['perPoint'] = [];
  for (const u of units) {
    const ex = perPoint.find((e) => e.word === u.word && e.point.i === u.point.i);
    if (ex) ex.glyphs++;
    else perPoint.push({ word: u.word, point: u.point, glyphs: 1 });
  }
  perPoint.sort((a, b) => a.word - b.word || a.point.i - b.point.i);
  return { perPoint, used, T: R - used * A, N, C, capacityExceeded: N > C, mode: 'kashida' };
}

/** الفضلة sub-pixel (وكل عائد لشريحة الفراغات): أسهم كسرية متساوية على فرص
 *  الفراغ S، والفرصة الأخيرة **بالطرح** فتمتص كسر الفاصلة العائمة فقط
 *  (C03-D3 = C02-§2.2(ج) الموحّدة — «صفر بكسل مفقود» بلا عيب آخر-فجوة-أعرض). */
export function finalizeSpaces(T: number, S: number): { extras: number[]; unabsorbed: number } {
  if (S <= 0) return { extras: [], unabsorbed: T };
  if (T <= 0) return { extras: new Array<number>(S).fill(0), unabsorbed: 0 };
  const share = T / S;
  const extras = new Array<number>(S).fill(share);
  extras[S - 1] = T - share * (S - 1);
  return { extras, unabsorbed: 0 };
}

/** السعة القصوى الكلية بوحدات — يستخدمها الموزّع داخلياً والمتحكم لمخاطبة
 *  planJustify (C02 §5.1: capacity = C هذه، لا عدد المواضع الخام — عقد D04 §2.3). */
export function capacityUnits(words: readonly KWord[], A: number, policy: KPolicy = KASHIDA_DEFAULT_POLICY): number {
  if (A <= 0 || words.length === 0) return 0;
  return words.reduce((s, w) => s + capOf(w, A, policy), 0);
}

/** السعة القصوى الكلية بالبكسل = capacityUnits × A (C03 §1.2) — تُستدعى قبل
 *  شريحة الفراغات لقرار السقف المشروط (A06-D3: يعمل فقط عند وجود سعة). */
export function capacityPx(words: readonly KWord[], A: number, policy: KPolicy = KASHIDA_DEFAULT_POLICY): number {
  return capacityUnits(words, A, policy) * A;
}

// ═════════ 6 · رقع الـruns buildRunPatch + groupByRun (P12-D05 — 121/121) ═════
// ─────────────────────────────────────────────────────────────────────────────

/** رقعة run: النص المشكول (بعد إدراج U+0640) + خريطة تعويض العناقيد.
 *  map[j] = فهرس (وحدات UTF-16) الحرف الأصلي الذي ينتمي إليه الموضع j في jText:
 *  وحدة أصلية → فهرسها نفسه؛ كاشيدا مُدرجة → فهرس آخر وحدة من العنقود السابق
 *  (تشاركه عنقوده المخطوطي — A03-E6). الاستهلاك: absCluster = runStart + map[g.cluster]. */
export interface RunPatch { jText: string; map: number[] }

const TATWEEL = '\u0640';

/** بناء الرقعة: إدراج تنازلي (المواضع الأصلية تظل صالحة — لا دفتر تعويض)، كل كاشيدا
 *  ترث map[pos-1]. العقد: positions ⊆ [1, text.length-1] صحيحة الأهلية (A01: pos حدٌّ
 *  مخطوطي، بين واصلين، خارج لام-ألف وحدود الـrun) والتكرار = تكديس C03 (maxPerPoint).
 *  خارج العقد ⇒ رمي صريح (لا NaN صامت في absCluster). */
export function buildRunPatch(text: string, positions: number[]): RunPatch {
  // هوية لكل وحدة UTF-16 — Array.from(text) يعدّ نقاط الترميز فيفسد الأزواج الفضائية
  // (عناقيد HB بوحدات UTF-16 — hb_buffer_add_utf16)
  const map: number[] = Array.from({ length: text.length }, (_, j) => j);
  let jText = text;
  for (const pos of [...positions].sort((a, b) => b - a)) { // نسخة أولاً (نقاء المدخل) ثم تنازلياً
    if (!Number.isInteger(pos) || pos < 1 || pos >= text.length) {
      throw new Error(`buildRunPatch: موضع إدراج خارج النطاق [1, len-1]: ${pos}`);
    }
    jText = jText.slice(0, pos) + TATWEEL + jText.slice(pos);
    map.splice(pos, 0, map[pos - 1]!); // الكاشيدا تشارك فهرس آخر وحدة قبلها — absCluster صادق
  }
  return { jText, map };
}

/** تجميع مواضع الكاشيدات المخططة حسب الـrun — بترتيب أول ظهور (حتمي؛ يغذي حلقة رقع
 *  C01 §خطوة6-1). المدخل: أزواج (ri, pos) بمواضع نسبية لنص كل run. */
export function groupByRun(used: readonly { ri: number; pos: number }[]): Map<number, number[]> {
  const byRun = new Map<number, number[]>();
  for (const c of used) {
    const arr = byRun.get(c.ri);
    if (arr) arr.push(c.pos);
    else byRun.set(c.ri, [c.pos]);
  }
  return byRun;
}
