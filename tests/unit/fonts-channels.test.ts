// fonts-channels — قناتا fonts:list / fonts:read على السجل الحقيقي (P17-R1 · قرار D5)
// ─────────────────────────────────────────────────────────────────────────────
// السرد (list) والقراءة (readByFamily) يُستدعيان مباشرة على FontRegistry فوق
// resources/fonts الحقيقي (نمط font-registry.test.ts) — البراهين: 3 عائلات
// مضمّنة بالضبط بأحجام القرص الحرفية · علم eager حصراً للعائلتين العربيتين
// (EAGER_FAMILIES — D5) والـSC (10.6MB) كسول · bytes مطابقة بالبايت للملف على
// القرص · العائلة المجهولة فشل مصنّف FONT_FAMILY_UNKNOWN بلا رمي · المطابقة
// المطبَّعة (حالة/فراغات) تحل للمعياري.
import { describe, expect, it } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { FontRegistry, EAGER_FAMILIES } from '@main/services/typesetting/fontRegistry';
import { FONTS_DIR } from '../helpers/context';

const reg = FontRegistry.create(FONTS_DIR);

const FILES: Record<string, string> = {
  'Noto Naskh Arabic': 'NotoNaskhArabic-VF.ttf',
  'Noto Sans Arabic': 'NotoSansArabic-VF.ttf',
  'Noto Sans SC': 'NotoSansSC-Regular.ttf',
};

describe('fonts:list / fonts:read (P17-R1 · قرار D5 — السجل مباشرة)', () => {
  it('list(): ثلاث عائلات مضمّنة بالضبط — بالأسماء والملفات والمصدر bundled', () => {
    const list = reg.list();
    expect(list.length).toBe(3);
    expect(list.map((f) => f.family).sort()).toEqual(['Noto Naskh Arabic', 'Noto Sans Arabic', 'Noto Sans SC']);
    for (const entry of list) {
      expect(FILES[entry.family]).toBe(entry.file); // basename — لا مسار مطلق
      expect(entry.source).toBe('bundled');
    }
  });

  it('list(): bytes موجبة وتطابق fs.statSync حرفياً لكل ملف', () => {
    for (const entry of reg.list()) {
      expect(entry.bytes).toBeGreaterThan(0);
      expect(entry.bytes).toBe(statSync(join(FONTS_DIR, entry.file)).size);
    }
  });

  it('list(): الأحجام المقيسة حرفياً — Naskh 307,592 · Sans 844,676 · SC 10,595,936', () => {
    const byFamily = new Map(reg.list().map((f) => [f.family, f.bytes]));
    expect(byFamily.get('Noto Naskh Arabic')).toBe(307592);
    expect(byFamily.get('Noto Sans Arabic')).toBe(844676);
    // قرار B07: SC كامل غير معدَّل (10,595,936B) — كسول حصراً (D5)
    expect(byFamily.get('Noto Sans SC')).toBe(10595936);
  });

  it('list(): eager حصراً للعائلتين العربيتين — SC كسول (قرار D5)', () => {
    const byFamily = new Map(reg.list().map((f) => [f.family, f.eager]));
    expect(byFamily.get('Noto Naskh Arabic')).toBe(true);
    expect(byFamily.get('Noto Sans Arabic')).toBe(true);
    expect(byFamily.get('Noto Sans SC')).toBe(false); // 10.6MB — read-on-demand فقط
  });

  it('EAGER_FAMILIES: القائمة الأصلية للقرار D5 — عائلتان عربيتان حصراً', () => {
    expect(EAGER_FAMILIES).toEqual(['Noto Naskh Arabic', 'Noto Sans Arabic']);
  });

  it('list(): حتمي عبر نداءين (نفس الترتيب والقيم — سرد حرفي من KNOWN_FAMILIES)', () => {
    expect(reg.list()).toEqual(reg.list());
    expect(reg.list().map((f) => f.family)).toEqual([
      'Noto Naskh Arabic', 'Noto Sans Arabic', 'Noto Sans SC',
    ]);
  });

  it('readByFamily: ok لكل عائلة — bytes تطابق ملف القرص بالبايت والطول حرفياً', () => {
    for (const [family, file] of Object.entries(FILES)) {
      const res = reg.readByFamily(family);
      expect(res.ok, family).toBe(true);
      if (!res.ok) throw new Error('unreachable');
      expect(res.family).toBe(family); // العائلة المعيارية
      expect(res.file).toBe(file);
      expect(res.source).toBe('bundled');
      expect(res.bytes).toBeInstanceOf(Uint8Array);
      expect(res.bytes.length).toBe(statSync(join(FONTS_DIR, file)).size);
      expect(Buffer.from(res.bytes).equals(readFileSync(join(FONTS_DIR, file)))).toBe(true);
    }
  });

  it('readByFamily: حجم SC الحرفي 10,595,936 — الحمولة الكاملة غير المعدَّلة', () => {
    const res = reg.readByFamily('Noto Sans SC');
    expect(res.ok).toBe(true);
    if (!res.ok) throw new Error('unreachable');
    expect(res.bytes.length).toBe(10595936);
    expect(res.bytes[0]).toBe(0x00); // magic TTF: 00 01 00 00
    expect(res.bytes[1]).toBe(0x01);
  });

  it('readByFamily: عائلة مجهولة ⇒ فشل مصنّف FONT_FAMILY_UNKNOWN بلا رمي (نمط resolve الصارم)', () => {
    const res = reg.readByFamily('Amiri');
    expect(res.ok).toBe(false);
    if (res.ok) throw new Error('unreachable');
    expect(res.code).toBe('FONT_FAMILY_UNKNOWN');
    expect(res.family).toBe('Amiri');
    expect(res.message).toContain('FONT_FAMILY_UNKNOWN:Amiri');
    // قائمة المتاح معلَنة بأسماء الملفات (نفس صيغة resolve القائمة — fontRegistry.ts:94)
    expect(res.message).toContain('NotoNaskhArabic-VF.ttf');
    expect(res.message).toContain('NotoSansSC-Regular.ttf');
  });

  it('readByFamily: مطابقة مطبَّعة — حالة/فراغات زائدة تحل للعائلة المعيارية', () => {
    const a = reg.readByFamily('  NOTO   sans   arabic ');
    expect(a.ok).toBe(true);
    if (!a.ok) throw new Error('unreachable');
    expect(a.family).toBe('Noto Sans Arabic'); // المعياري لا مدخل المستخدم
    expect(a.file).toBe('NotoSansArabic-VF.ttf');
    const b = reg.readByFamily('noto naskh arabic');
    expect(b.ok).toBe(true);
    if (!b.ok) throw new Error('unreachable');
    expect(b.family).toBe('Noto Naskh Arabic');
  });

  it('readByFamily: قراءتان متطابقتان بالبايت (نظرة فوق القرص — لا نسخة منحرفة)', () => {
    const a = reg.readByFamily('Noto Naskh Arabic');
    const b = reg.readByFamily('Noto Naskh Arabic');
    expect(a.ok && b.ok).toBe(true);
    if (!a.ok || !b.ok) throw new Error('unreachable');
    expect(Buffer.from(b.bytes).equals(Buffer.from(a.bytes))).toBe(true);
  });

  it('readByFamily: لا عبور مسارات بنيوياً — المدخل عائلة، والملف من الفهرس المعروف حصراً', () => {
    // مدخلات «مسارية» عدوانية تُعالَج كأسماء عائلات فاشلة — لا concatenation أبداً
    for (const evil of ['../../etc/passwd', 'Noto/../../Naskh', '.\\..\\secret', '']) {
      const res = reg.readByFamily(evil);
      expect(res.ok, JSON.stringify(evil)).toBe(false);
      if (!res.ok) expect(res.code).toBe('FONT_FAMILY_UNKNOWN');
    }
  });

  it('list()/readByFamily: لا يمسان سلوك الأساليب القائمة (resolve/listFonts بأثر رجعي سليم)', () => {
    // حارس عدم الانزدواج: الإضافات طرق جديدة — resolve الصارم كما هو حرفياً
    expect(() => reg.resolve('Amiri')).toThrow(/FONT_FAMILY_UNKNOWN:Amiri/);
    expect(reg.resolve('Noto Sans SC').path).toBe(join(FONTS_DIR, 'NotoSansSC-Regular.ttf'));
    expect(reg.defaultFontPath()).toBe(join(FONTS_DIR, 'NotoNaskhArabic-VF.ttf'));
  });
});
