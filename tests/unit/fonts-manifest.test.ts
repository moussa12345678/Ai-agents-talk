// fonts-manifest — حارس مجموعة الخطوط المضمّنة (P15 · ر1 من B07 · تحقق S12 — C05)
// ─────────────────────────────────────────────────────────────────────────────
// المسودة (حاضنة D05) للاختبار الهابط في tests/unit/fonts-manifest.test.ts ضمن
// عتابة CP2 نفسها (مع ملفَي الخط والرخصة — B07-ر1 · C06 كناري 15): يغلق فجوة
// «لا حارس على مجموعة الخطوط» — لا workflow في CI يتحقق من resources/fonts،
// والاختبارات القائمة تحرس الخططين العربيين فقط (font-registry/vf-axes/
// fallback-coverage/measure-parity/export-effects/agent عبر helpers/context)،
// فتسجيل عائلة بلا ملف (أو ملف بلا رخصة) كان يمرّ صامتاً (D05-E3: صفر ذكر
// لNotoSansSC في tests/src/scripts/.github @ 1138e3c).
//
// ما يكشفه دفعةً واحدة:
//   1) «عائلة مسجلة بلا ملف»: KNOWN_FAMILIES تحمل 'Noto Sans SC' والملف محذوف/
//      مفقود ⇒ الفحص 2 (resolve عبر FontRegistry الحقيقي) يرمي.
//   2) «ملف بلا رخصة»: خط بلا OFL جارٍ ⇒ الفحص 3.
//   3) «ملف زائد/ناقص» في الدليل ⇒ الفحص 1 (قائمة حرفية مفروزة).
//   4) «SC مبتور/subset»: الحجم ≤ 10 MiB ⇒ الفحص 2 (قرار B07: كامل غير معدَّل —
//      الـsubset يوجب إسقاط RFN «Source» وإعادة التسمية وفق OFL §1/§2).
//
// ملاحظة الهبوط: الاختبار أحمر قبل CP2 بالتصميم (resources/fonts اليوم 4 ملفات
// — D05-E5) — يهبط في نفس التزام S12 (الخط + الرخصة + السطر) فيصير أخضر.
// نمط الاستيراد والفهرسة حرفيّ من tests/unit/font-registry.test.ts +
// tests/helpers/context.ts:11 (FONTS_DIR = join(process.cwd(), 'resources', 'fonts')).
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { FontRegistry } from '@main/services/typesetting/fontRegistry';
import { FONTS_DIR } from '../helpers/context';

/** القائمة النهائية بعد CP2 (P15): 3 خطوط + 3 رخص OFL — مفروزة (ASCII: OFL-SC.txt قبل OFL-Sans.txt) */
const FINAL_LIST = [
  'NotoNaskhArabic-VF.ttf',
  'NotoSansArabic-VF.ttf',
  'NotoSansSC-Regular.ttf',
  'OFL-Naskh.txt',
  'OFL-SC.txt',
  'OFL-Sans.txt',
];

/** كل خط مضمّن: عائلته المسجلة (KNOWN_FAMILIES — S12) + حد حجم أدنى + رخصته الجارية */
const BUNDLED_FONTS: Array<{ file: string; family: string; minBytes: number; license: string }> = [
  { file: 'NotoNaskhArabic-VF.ttf', family: 'Noto Naskh Arabic', minBytes: 300_000, license: 'OFL-Naskh.txt' },
  { file: 'NotoSansArabic-VF.ttf', family: 'Noto Sans Arabic', minBytes: 800_000, license: 'OFL-Sans.txt' },
  // قرار B07: SC كامل غير معدَّل (10,595,936 B مقيساً) — الحد 10 MiB يرفض أي subset
  { file: 'NotoSansSC-Regular.ttf', family: 'Noto Sans SC', minBytes: 10 * 1024 * 1024, license: 'OFL-SC.txt' },
];

/** ترويسة حقوق SC كما قاسها B07 من nameID 0 (RFN «Source») — S12-C05 حرفياً */
const SC_COPYRIGHT_LINE = "Copyright 2014-2021 Adobe (https://www.adobe.com/), with Reserved Font Name 'Source'.";

describe('fonts-manifest (P15-ر1 — حارس مجموعة resources/fonts)', () => {
  it('الدليل يحوي القائمة النهائية بالضبط: 3 خطوط + 3 رخص OFL (لا زائد ولا ناقص)', () => {
    expect(readdirSync(FONTS_DIR).sort()).toEqual(FINAL_LIST);
  });

  it('كل عائلة مسجلة (KNOWN_FAMILIES/S12) تحل لملفها الموجود بأحجام دنيا — SC كامل >10MiB', () => {
    const reg = FontRegistry.create(FONTS_DIR);
    for (const f of BUNDLED_FONTS) {
      const res = reg.resolve(f.family); // يرمي FONT_FAMILY_UNKNOWN لو سُجلت العائلة بلا ملف
      expect(res.path).toBe(join(FONTS_DIR, f.file));
      expect(existsSync(res.path), `${f.file} موجود على القرص`).toBe(true);
      expect(statSync(res.path).size, `${f.file} ≥ ${f.minBytes} B (حد أدنى)`).toBeGreaterThan(f.minBytes);
    }
  });

  it('لكل خط رخصة OFL 1.1 جارية بنص كامل — وترويسة SC تحمل RFN «Source» (لا نسخ لرخصة الآخر)', () => {
    for (const f of BUNDLED_FONTS) {
      const lic = join(FONTS_DIR, f.license);
      expect(existsSync(lic), `${f.license} جارٍ لـ${f.file}`).toBe(true);
      const txt = readFileSync(lic, 'utf8');
      expect(txt.length, `${f.license}: نص OFL كامل (~4.3KB) لا جذع`).toBeGreaterThan(3000);
      expect(txt).toContain('SIL OPEN FONT LICENSE Version 1.1');
      expect(txt.split('\n')[0]).toMatch(/^Copyright /); // ترويسة حقوق لكل رخصة
    }
    // تخصص SC: الترويسة من nameID 0 المقيس (B07 §2) — تحرس «ملف بلا رخصة» و«رخصة منسوخة من غيره»
    expect(readFileSync(join(FONTS_DIR, 'OFL-SC.txt'), 'utf8').split('\n')[0]).toBe(SC_COPYRIGHT_LINE);
  });
});
