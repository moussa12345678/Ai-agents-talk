// اختبارات سياسة التطبيع غير المدمرة — STAGE 04 · PHASE 05 (FR-T4-002، بداية S4-012)
// الأصل محفوظ باقياً؛ المنطقي = تعقيم حدود + NFC. لا يُفقد محتوى أبداً.
import { describe, expect, it } from 'vitest';
import { normalizeTextSource, buildCacheKey, ENGINE_VERSION } from '@shared/typesetting/model';
import { sanitizeText } from '@shared/domain/validation';
import { ShapingService } from '@main/services/typesetting/shaping';
import { TextLayoutEngine, unwrapOk } from '@main/services/typesetting/layout';
import { NASKH } from '../helpers/context';

describe('normalizeTextSource', () => {
  it('NFD → NFC: التطبيع المركب للنص المنطقي، والأصل يبقى كما ورد', () => {
    const nfd = 'سلا\u0652م'; // كسرة مفردة (Mn) — تبقى كما هي في NFC لكن نفحص السياسة بتركيب لاتيني أدق
    const s1 = normalizeTextSource(nfd);
    expect(s1.original).toBe(nfd);
    expect(s1.form).toBe('NFC');
    // مثال لاتيني قاطع: e + combining acute (NFD) → é (NFC)
    const nfdLatin = 'e\u0301';
    const s2 = normalizeTextSource(nfdLatin);
    expect(s2.original).toBe('e\u0301'); // الأصل لم يُمس
    expect(s2.logical).toBe('\u00E9'); // المنطقي NFC
    expect(s2.logical.length).toBe(1);
  });
  it('النص NFC أصلاً: منطقي = أصل (السيارة idempotent)', () => {
    const text = 'سلام أيها العالم';
    const s = normalizeTextSource(text);
    expect(s.logical).toBe(text);
  });
  it('ZWJ وZWNJ والتطويل محفوظة في المنطقي (محارف Cf/مدّ لا تُحذف)', () => {
    const text = 'لا\u200C زوج\u200D ه\u0640م'; // ZWNJ + ZWJ + tatweel صريحة
    const s = normalizeTextSource(text);
    expect(s.logical).toContain('\u200C'); // ZWNJ
    expect(s.logical).toContain('\u200D'); // ZWJ
    expect(s.logical).toContain('\u0640'); // tatweel
  });
  it('CRLF وCR → LF على الحدود فقط (الأصل محفوظ)', () => {
    const s = normalizeTextSource('أول\r\nثانٍ\rثالث');
    expect(s.original).toBe('أول\r\nثانٍ\rثالث');
    expect(s.logical).toBe('أول\nثانٍ\nثالث');
  });
  it('البدائل المفردة → U+FFFD في المنطقي (لا كسر لاحق في UTF-8/JSON)', () => {
    const s = normalizeTextSource('سلام\uD800');
    expect(s.logical).toBe('سلام\uFFFD');
  });
});

describe('sanitizeText — التعقيم موحد في طبقة التحقق (P05-A08 شرط 3)', () => {
  it('لا يعدل النص السليم', () => {
    expect(sanitizeText('سلام 123 ABC\nسطر')).toBe('سلام 123 ABC\nسطر');
  });
});

describe('buildCacheKey — حتمية المفتاح (NFR-T4-001)', () => {
  it('نفس (نص، خط، نمط) → نفس المفتاح؛ أي تغيير يغيّره', () => {
    const st = { fontSize: 18, lineHeight: 1.6, direction: 'rtl' as const };
    const k1 = buildCacheKey('سلام', 'naskh.ttf', st as never);
    const k2 = buildCacheKey('سلام', 'naskh.ttf', st as never);
    expect(k1).toEqual(k2);
    expect(k1.engineVersion).toBe(ENGINE_VERSION);
    expect(buildCacheKey('سلام!', 'naskh.ttf', st as never).textHash).not.toBe(k1.textHash);
    expect(buildCacheKey('سلام', 'sans.ttf', st as never).fontKey).not.toBe(k1.fontKey);
    expect(buildCacheKey('سلام', 'naskh.ttf', { ...st, fontSize: 20 } as never).styleHash).not.toBe(k1.styleHash);
  });
});

describe('التطبيع عبر المحرك — الأصل لا يتسرب إلى القياس', () => {
  it('مدخل CRLF يُخطَّط كسطرين (لا كسر سطر صامت داخل سطر)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const res = unwrapOk(await engine.layout('سطر أول\r\nسطر ثانٍ', { w: 400, h: 120 }, { fontSize: 18, direction: 'rtl', autofit: false }));
    expect(res.lines.length).toBe(2);
    expect(res.lines[1]!.text).toBe('سطر ثانٍ');
  });
  it('نتيجة التخطيط تحمل cacheKey قابلاً لإعادة الاشتقاق (نفس المدخل نفس المفتاح)', async () => {
    const shaper = await ShapingService.create(NASKH);
    const engine = new TextLayoutEngine(shaper, NASKH);
    const a = unwrapOk(await engine.layout('سلام أيها العالم', { w: 200, h: 100 }, { fontSize: 18 }));
    const b = unwrapOk(await engine.layout('سلام أيها العالم', { w: 200, h: 100 }, { fontSize: 18 }));
    expect(a.cacheKey).toEqual(b.cacheKey);
  });
});
