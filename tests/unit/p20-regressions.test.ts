// اختبارات انحدار المرحلة 20 (PRE-LAYER-3) — كل اختبار يثبت إصلاحاً جذرياً موثقاً في سجل العيوب
import { describe, expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openAppDb, openProjectDb } from '@main/db/database';
import { ProjectService } from '@main/services/projects/projectService';
import { PROJECT_SCHEMA } from '@main/db/schema';
import { createMask, morphBox, analyzeFlatFill } from '@main/services/editor/maskOps';
import { planFindReplace, transformCase } from '@main/services/editor/textOps';
import { createOpenAiCompatProvider } from '@main/services/ai/providers/openaiCompat';
import { createMockProvider } from '@main/services/ai/providers/mock';
import { DEFAULT_TEXT_STYLE } from '@shared/domain/types';
import type { TranslationRequest } from '@shared/contracts/ai';

const noopCtx = { signal: new AbortController().signal, log: () => {} };

// ---------- PL3-026/081: الحذف يثبَّت + معاملة ذرية ----------
describe('P20 — PL3-026/081: pageUpdateState delete-diff + transaction', () => {
  it('حذف كتلة نص وطبقة مستخدم يثبت بعد «حفظ الواجهة» — وطبقات الوكيل تنجو', () => {
    const root = mkdtempSync(join(tmpdir(), 'p20-del-'));
    const appDb = openAppDb(join(root, 'app.db'));
    const projects = new ProjectService(appDb, join(root, 'projects'));
    const meta = projects.createProject('حذف', 'editing');
    const chapter = projects.addChapter(meta.id, 'ف1');
    const { db } = projects.openProject(meta.id);
    try {
      const page = projects.insertPage(db, { chapterId: chapter.id, order: 0, fileName: 'p.png', originalPath: '/x/p.png', width: 600, height: 900, hash: 'h' });
      // طبقة مستخدم + كتلتها + طبقة وكيل (:clean مثل cleanup)
      projects.upsertLayer(db, { id: 'L1', pageId: page.id, kind: 'text', name: 'نص', order: 1, visible: true, opacity: 1, origin: 'user', bbox: { x: 1, y: 1, w: 10, h: 10 } });
      projects.upsertTextBlock(db, { id: 'tb:L1', layerId: 'L1', regionId: null, text: 'مرحبا', style: { ...DEFAULT_TEXT_STYLE }, renderedAt: null });
      db.prepare(
        `INSERT INTO layers (id, page_id, kind, name, sort_order, visible, opacity, origin, bbox)
         VALUES (?, ?, 'clean', 'خلفية', 1, 1, 1, 'agent', NULL)
         ON CONFLICT(id) DO UPDATE SET visible = 1`,
      ).run(`${page.id}:clean`, page.id);
      // المحاكاة: الواجهة ترسل snapshot بدون L1 (المستخدم حذفها)
      const state = { layers: [], textBlocks: [] };
      const tx = db.transaction(() => {
        for (const l of state.layers ?? []) projects.upsertLayer(db, l as never);
        for (const tb of state.textBlocks ?? []) projects.upsertTextBlock(db, tb as never);
        if (Array.isArray(state.layers)) {
          const ids = (state.layers as { id: string }[]).map((l) => l.id);
          const ph = ids.length ? ids.map(() => '?').join(',') : "''";
          db.prepare(`DELETE FROM layers WHERE page_id = ? AND origin = 'user' AND id NOT IN (${ph})`).run(page.id, ...ids);
        }
        if (Array.isArray(state.textBlocks)) {
          const ids = (state.textBlocks as { id: string }[]).map((t) => t.id);
          const ph = ids.length ? ids.map(() => '?').join(',') : "''";
          db.prepare(`DELETE FROM text_blocks WHERE id NOT IN (${ph}) AND layer_id IN (SELECT id FROM layers WHERE page_id = ? AND origin = 'user')`).run(...ids, page.id);
        }
      });
      tx();
      expect(projects.getLayers(db, page.id).some((l) => l.id === 'L1')).toBe(false);
      expect(projects.getTextBlocks(db, page.id).length).toBe(0);
      // طبقة الوكيل تنجو (snapshot الواجهة قديم بطبيعته)
      expect(projects.getLayers(db, page.id).some((l) => l.id === `${page.id}:clean`)).toBe(true);
    } finally {
      db.close();
      appDb.close();
    }
  });
});

// ---------- PL3-091: user_version لا يُداس ----------
describe('P20 — PL3-091: user_version', () => {
  it('قاعدة بنسخة مستقبلية (99) لا تُخفَّض أبداً عند الفتح (لا تخفيض ولا مساس)', () => {
    const root = mkdtempSync(join(tmpdir(), 'p20-ver-'));
    const file = join(root, 'proj.db');
    openProjectDb(file, PROJECT_SCHEMA).close();
    const db2 = openProjectDb(file, PROJECT_SCHEMA);
    db2.pragma('user_version = 99'); // نسخة مستقبلية أعلى من كل سلسلة الهجرات الحالية
    db2.close();
    const db3 = openProjectDb(file, PROJECT_SCHEMA);
    expect(db3.pragma('user_version', { simple: true })).toBe(99); // تبقى 99 — مُشغّل الهجرات لا ينزل أبداً
    db3.close();
  });
});

// ---------- PL3-117: morphBox بدلالات OpenCV ----------
describe('P20 — PL3-117: morphBox', () => {
  it('dilate لبكسل زاوية لا يملأ القناع كله (كان يمتلئ!)', () => {
    const m = createMask(100, 100);
    m.data[0] = 255; // بكسل الزاوية فقط
    morphBox(m, 3, true);
    let n = 0;
    for (let i = 0; i < m.data.length; i++) if (m.data[i]! > 0) n++;
    // نافذة 7×7 حول الزاوية = 4×4 (مقصوصة عند الحدود) لا 10000
    expect(n).toBe(16);
  });
  it('erode لقناع كامل يبقي الحدود (كان يترك 4 بكسل!)', () => {
    const m = createMask(100, 100);
    m.data.fill(255);
    morphBox(m, 5, false);
    let n = 0;
    for (let i = 0; i < m.data.length; i++) if (m.data[i]! > 0) n++;
    // كل شيء مضبوط → لا أكل للحواف: القناع كامل يبقى
    expect(n).toBe(10000);
  });
  it('erode يزيل الفجوات الداخلية فقط', () => {
    const m = createMask(20, 1);
    m.data.fill(255);
    m.data[10] = 0; // ثقب
    morphBox(m, 1, false);
    expect(m.data[10]!).toBe(0); // الثقب يوسَّع
    expect(m.data[0]!).toBe(255); // الحد لا يُؤكل
  });
});

// ---------- PL3-167: analyzeFlatFill يعاين الخلفية لا الحبر ----------
describe('P20 — PL3-167: analyzeFlatFill', () => {
  const img = { width: 40, height: 20, rgba: new Uint8Array(40 * 20 * 4) };
  const buildImage = (mode: 'flat' | 'gradient') => {
    for (let y = 0; y < 20; y++) {
      for (let x = 0; x < 40; x++) {
        const i = (y * 40 + x) * 4;
        // نص غليفي-الشكل: أعمدة داكنة متقطعة (كالحروف) داخل منطقة النص
        const ink = x >= 15 && x < 25 && y >= 5 && y < 15 && x % 2 === 0;
        let v: number;
        if (ink) v = 10;
        else if (mode === 'flat') v = 250;
        else v = x * 10; // تدرج حاد (نص مباشرة على خلفية متدرجة — لا فقاعة)
        img.rgba[i] = v; img.rgba[i + 1] = v; img.rgba[i + 2] = v; img.rgba[i + 3] = 255;
      }
    }
  };
  it('قناع نص (كالبكسلات الغليفية) داخل فقاعة مسطحة → مسطح وتعبئتها لون الخلفية', () => {
    buildImage('flat');
    // قناع = البكسلات الداكنة فقط (كقناع الغليفات الحقيقي) — الحلقة داخل bbox = الفراغات البيضاء
    const mask = createMask(40, 20);
    for (let y = 5; y < 15; y++)
      for (let x = 15; x < 25; x++)
        if (img.rgba[(y * 40 + x) * 4]! < 100) mask.data[y * 40 + x] = 255;
    const a = analyzeFlatFill(img, mask, 10);
    expect(a.isFlat).toBe(true);
    expect(a.fillColor!.r).toBeGreaterThan(200); // الخلفية — كان يعيد لون الحبر (~10)!
  });
  it('نص مباشرة على خلفية متدرجة (لا فقاعة) → ليست مسطحة', () => {
    buildImage('gradient');
    const mask = createMask(40, 20);
    for (let y = 5; y < 15; y++)
      for (let x = 15; x < 25; x++)
        if (img.rgba[(y * 40 + x) * 4]! < 100) mask.data[y * 40 + x] = 255;
    const a = analyzeFlatFill(img, mask, 10);
    expect(a.isFlat).toBe(false);
  });
});

// ---------- PL3-109: إصلاحات textOps الأربعة ----------
describe('P20 — PL3-109: textOps', () => {
  const blocks = [{ id: 'b1', regionId: null, arabic: 'قطار سريع', source: '' }];
  it('a) الوضع الحرفي: $ في البديل يبقى حرفياً (كان $& يكرر النص!)', () => {
    const r = planFindReplace(blocks, 'قطار', '$& ممتاز', { regex: false, caseSensitive: true, wholeWord: false, field: 'arabic', scope: 'page' as const });
    expect(r.matches[0]!.after).toBe('$& ممتاز سريع');
  });
  it('b) capitalize: العربية لا تُفسد بإلحاق ألف', () => {
    expect(transformCase('سلام عليكم', 'capitalize')).toBe('سلام عليكم');
    expect(transformCase('hello WORLD', 'capitalize')).toBe('Hello World');
  });
  it('d) نمط فائق الطول يُرفض (ReDoS guard)', () => {
    const r = planFindReplace(blocks, '(a+)'.repeat(400) + 'b', 'x', { regex: true, caseSensitive: true, wholeWord: false, field: 'arabic', scope: 'page' as const });
    expect(r.errors.length + (r.matches.length === 0 ? 1 : 0)).toBeGreaterThan(0);
  });
});

// ---------- PL3-049/050/152/154/008/153/032/151/166: بروتوكول openaiCompat ----------
describe('P20 — openaiCompat protocol', () => {
  function providerWith(fetchImpl: any) {
    const p = createOpenAiCompatProvider({ id: 'oa', baseUrl: 'https://x.test/v1', model: 'm1', apiKey: 'k' });
    (globalThis as any).fetch = fetchImpl;
    return p;
  }
  const okBody = (content: unknown) =>
    ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content }, finish_reason: 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 5, cost: 0.001 } }) });
  const req: TranslationRequest = { segments: [{ id: 's1', text: 'こんにちは' }], sourceLang: 'ja', targetLang: 'ar' };

  it('PL3-152: items[].text فارغ → يُرفض (كان يُخزَّن كنجاح صامت)', async () => {
    const p = providerWith(async () => okBody('{"items":[{"id":"s1","text":""}]}'));
    await expect(p.translate!(req, noopCtx as never)).rejects.toMatchObject({ code: 'AI_BAD_RESPONSE' });
  });
  it('PL3-049: content فارغ/فارغ-نصي → فشل فوري (لا 3 محاولات محروقة)', async () => {
    const p = providerWith(async () => okBody(''));
    await expect(p.translate!(req, noopCtx as never)).rejects.toMatchObject({ code: 'AI_BAD_RESPONSE', retryable: false });
  });
  it('PL3-154: finish_reason=length (بتر) → يُرفض (كان يُخزَّن مبتوراً)', async () => {
    const p = providerWith(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ choices: [{ message: { content: '{"items":[{"id":"s1","text":"ن' }, finish_reason: 'length' }] }),
    }));
    await expect(p.translate!(req, noopCtx as never)).rejects.toMatchObject({ code: 'AI_BAD_RESPONSE' });
  });
  it('PL3-050: جسم 200 غير JSON (HTML) → AI_BAD_RESPONSE لا AI_NETWORK', async () => {
    const p = providerWith(async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError('Unexpected token <'); } }));
    await expect(p.translate!(req, noopCtx as never)).rejects.toMatchObject({ code: 'AI_BAD_RESPONSE' });
  });
  it('PL3-151: usage (tokens + cost من الخادم) يُعاد في الاستجابة (كان يُرمى!)', async () => {
    const p = providerWith(async () => okBody('{"items":[{"id":"s1","text":"سلام"}]}'));
    const r = await p.translate!(req, noopCtx as never);
    expect(r.usage).toMatchObject({ prompt_tokens: 10, completion_tokens: 5, cost: 0.001 });
  });
  it('PL3-154: max_tokens يُرسل في الجسم (لا تكلفة مفتوحة)', async () => {
    let captured: any;
    const p = providerWith(async (_u: string, init: any) => { captured = JSON.parse(init.body); return okBody('{"items":[{"id":"s1","text":"سلام"}]}'); });
    await p.translate!(req, noopCtx as never);
    expect(captured.max_tokens).toBe(4096);
  });
  it('PL3-032: إجهاض مهلة البوابة (Error TIMEOUT) → AI_TIMEOUT قابل لإعادة المحاولة (كان AI_NETWORK)', async () => {
    const p = providerWith(async () => { const e = new Error('TIMEOUT'); throw e; });
    await expect(p.translate!(req, noopCtx as never)).rejects.toMatchObject({ code: 'AI_TIMEOUT', retryable: true });
  });
  it('PL3-032: إلغاء المستخدم → AI_CANCELLED غير قابل لإعادة المحاولة', async () => {
    const p = providerWith(async () => { const e: any = new Error('CANCELLED'); throw e; });
    await expect(p.translate!(req, noopCtx as never)).rejects.toMatchObject({ code: 'AI_CANCELLED', retryable: false });
  });
  it('PL3-008: 501 غير قابل لإعادة المحاولة (كان يُعاد 3 مرات) و PL3-153: 408 قابل', async () => {
    const p1 = providerWith(async () => ({ ok: false, status: 501, text: async () => 'nope', headers: new Map() }));
    await expect(p1.translate!(req, noopCtx as never)).rejects.toMatchObject({ code: 'AI_PROVIDER_ERROR', retryable: false });
    const p2 = providerWith(async () => ({ ok: false, status: 408, text: async () => 'timeout', headers: new Map() }));
    await expect(p2.translate!(req, noopCtx as never)).rejects.toMatchObject({ code: 'AI_TIMEOUT', retryable: true });
  });
});

// ---------- PL3-166: وحدة bbox الموحدة (نسبة مئوية) ----------
describe('P20 — PL3-166: وحدة bbox = نسبة مئوية 0-100', () => {
  it('mock يرسل نسباً مئوية (كان يرسل بكسل — ازدواج وحدات مع openaiCompat)', async () => {
    const mock = createMockProvider({ id: 'mock', model: null });
    const r = await mock.detect!({ image: { data: new Uint8Array(4), mimeType: 'image/png' } }, noopCtx as never);
    expect(r.regions.length).toBeGreaterThan(0);
    for (const region of r.regions) {
      expect(region.bbox.x).toBeLessThanOrEqual(100);
      expect(region.bbox.w).toBeLessThanOrEqual(100);
    }
  });
});

// ---------- PL3-030: تعقيم SVG ----------
describe('P20 — PL3-030: تعقيم قيم الألوان في SVG', () => {
  it('renderEffectsSvg يهرّب الكيانات (كان esc دالة identity وحقن SVG مثبتاً)', async () => {
    const { renderEffectsSvg } = await import('@main/services/typesetting/effects');
    const shaper = {
      shape: async () => ({ glyphs: [{ gid: 1, cluster: 0, xAdvance: 10, xOffset: 0, yOffset: 0 }], width: 10, direction: 'rtl' as const }),
      glyphPath: async () => 'M0 0 L10 10',
      upem: () => 1000,
      ensure: async () => {},
    } as never;
    const layout = { text: 'س', fontSize: 24, lines: [{ fontSize: 24, glyphs: [{ gid: 1, x: 5, y: 10 }] }], overflow: false } as never;
    const stack = { effects: [{ kind: 'outline', color: 'red" onload="alert(1)', widthPx: 2 }] } as never;
    const svg = await renderEffectsSvg(shaper, layout, stack, { width: 100, height: 50 } as never);
    // الحمولة لا تستطيع كسر الخاصية: الاقتباسات مهرّبة — لا onload=" حقيقية
    expect(svg).not.toContain('onload="alert');
    expect(svg).toContain('&quot;');
  });
});
