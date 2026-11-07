// mv-matrix — مصفوفة MV-01..MV-20: مخاليط نصية × تأثيرات عبر قناة fx:v1 (P17-R1 · قرار D4)
// ─────────────────────────────────────────────────────────────────────────────
// 20 حالة = 8 نصوص (عربية 3 — إحداها بحركات · لاتينية 2 · CJK 2 — عبر سلسلة
// الاحتياط NotoSansSC · مخلوطة 1) × 10 كومات (الأنواع الخمسة منفردة · تحويل-فقط
// · شفافية-فقط · الخمسة+تدرج الكاملة · تدرج+تفريغ · بلا كومة=محايد).
//
// كل حالة قابلة للرسم: computeEffectsRender الفرع (ب) ⇒ ok=true + سحر PNG +
// بصمة sha256(png) — البصمات العشرون مقفولة حرفياً كمتتالية، مع «قفل SHA
// مزدوج»: بصمة JSON تعريفات المصفوفة + بصمة البصمات المتسلسلة. حتمية PNG في
// هذا المستودع مثبتة (sharp @ density 72 — l2-effects-render: الحتمية عبر
// نداءين)؛ أي انزياح مستقبلي في المحرك/الخطوط/التنقيط يكسر البصمة بصوت.
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { ShapingService } from '@main/services/typesetting/shaping';
import { FontRegistry } from '@main/services/typesetting/fontRegistry';
import type { ProjectService } from '@main/services/projects/projectService';
import {
  computeEffectsRender,
  type FxRenderDeps,
} from '@main/services/typesetting/computeEffectsRender';
import type { FxRenderRequest, FxRenderResponse } from '@shared/contracts/ipc';
import type { TextEffectStack } from '@shared/editor/ballon';

const NASKH = join(process.cwd(), 'resources', 'fonts', 'NotoNaskhArabic-VF.ttf');
const FONTS_DIR = join(process.cwd(), 'resources', 'fonts');

const sha256 = (buf: Uint8Array | string): string =>
  createHash('sha256').update(buf as Uint8Array).digest('hex');

// ─── الكومات العشر (D4) ───
const S_OUTLINE: TextEffectStack = { effects: [{ kind: 'outline', color: '#ffffff', widthPx: 3 }], rotationDeg: 0, scale: 1 };
const S_SHADOW: TextEffectStack = { effects: [{ kind: 'shadow', color: '#00000066', offsetX: 3, offsetY: 4, blurPx: 6 }], rotationDeg: 0, scale: 1 };
const S_GLOW: TextEffectStack = { effects: [{ kind: 'glow', color: '#ffe082', blurPx: 6 }], rotationDeg: 0, scale: 1 };
const S_GRADIENT: TextEffectStack = { effects: [{ kind: 'gradient', from: '#8b0000', to: '#ff8c00', angleDeg: 90 }], rotationDeg: 0, scale: 1 };
const S_HOLLOW: TextEffectStack = { effects: [{ kind: 'hollow', color: '#111111', widthPx: 4 }], rotationDeg: 0, scale: 1 };
const S_TRANSFORM: TextEffectStack = { effects: [], rotationDeg: 12, scale: 1.15 };
const S_OPACITY: TextEffectStack = { effects: [], rotationDeg: 0, scale: 1, opacity: 0.6 };
const S_ALL5: TextEffectStack = {
  effects: [
    { kind: 'shadow', color: '#22222266', offsetX: 4, offsetY: 5, blurPx: 8 },
    { kind: 'glow', color: '#ffe082', blurPx: 6 },
    { kind: 'outline', color: '#ffffff', widthPx: 3 },
    { kind: 'gradient', from: '#8b0000', to: '#ff8c00', angleDeg: 90 },
    { kind: 'hollow', color: '#111111', widthPx: 1.5 },
  ],
  rotationDeg: 8,
  scale: 1.06,
};
const S_GRADHOLLOW: TextEffectStack = {
  effects: [
    { kind: 'gradient', from: '#8b0000', to: '#ff8c00', angleDeg: 90 },
    { kind: 'hollow', color: '#111111', widthPx: 4 },
  ],
  rotationDeg: 0,
  scale: 1,
};
const S_NONE: TextEffectStack = { effects: [], rotationDeg: 0, scale: 1 }; // محايد — تخطٍّ كامل

// ─── تعريفات المصفوفة (JSON هذا هو الطرف الأول للقفل المزدوج) ───
interface MvDef {
  id: string;
  text: string;
  dir: 'rtl' | 'ltr';
  box: { w: number; h: number };
  stackId: string;
  stack: TextEffectStack;
}

const DEFS: MvDef[] = [
  { id: 'MV-01', text: 'مرحبا بالعالم', dir: 'rtl', box: { w: 360, h: 140 }, stackId: 'outline', stack: S_OUTLINE },
  { id: 'MV-02', text: 'مرحبا بالعالم', dir: 'rtl', box: { w: 360, h: 140 }, stackId: 'shadow', stack: S_SHADOW },
  { id: 'MV-03', text: 'مرحبا بالعالم', dir: 'rtl', box: { w: 360, h: 140 }, stackId: 'glow', stack: S_GLOW },
  { id: 'MV-04', text: 'مرحبا بالعالم', dir: 'rtl', box: { w: 360, h: 140 }, stackId: 'gradient', stack: S_GRADIENT },
  { id: 'MV-05', text: 'مرحبا بالعالم', dir: 'rtl', box: { w: 360, h: 140 }, stackId: 'hollow', stack: S_HOLLOW },
  { id: 'MV-06', text: 'سلام عليكم', dir: 'rtl', box: { w: 360, h: 140 }, stackId: 'transform', stack: S_TRANSFORM },
  { id: 'MV-07', text: 'سلام عليكم', dir: 'rtl', box: { w: 360, h: 140 }, stackId: 'opacity', stack: S_OPACITY },
  { id: 'MV-08', text: 'سلام عليكم', dir: 'rtl', box: { w: 360, h: 140 }, stackId: 'all5', stack: S_ALL5 },
  { id: 'MV-09', text: 'مُبَارَك', dir: 'rtl', box: { w: 360, h: 140 }, stackId: 'gradhollow', stack: S_GRADHOLLOW },
  { id: 'MV-10', text: 'مُبَارَك', dir: 'rtl', box: { w: 360, h: 140 }, stackId: 'outline', stack: S_OUTLINE },
  { id: 'MV-11', text: 'HELLO WORLD', dir: 'ltr', box: { w: 320, h: 120 }, stackId: 'shadow', stack: S_SHADOW },
  { id: 'MV-12', text: 'HELLO WORLD', dir: 'ltr', box: { w: 320, h: 120 }, stackId: 'gradient', stack: S_GRADIENT },
  { id: 'MV-13', text: 'Mixed 123', dir: 'ltr', box: { w: 320, h: 120 }, stackId: 'hollow', stack: S_HOLLOW },
  { id: 'MV-14', text: 'Mixed 123', dir: 'ltr', box: { w: 320, h: 120 }, stackId: 'transform', stack: S_TRANSFORM },
  { id: 'MV-15', text: 'こんにちは世界', dir: 'ltr', box: { w: 300, h: 160 }, stackId: 'glow', stack: S_GLOW },
  { id: 'MV-16', text: 'こんにちは世界', dir: 'ltr', box: { w: 300, h: 160 }, stackId: 'gradient', stack: S_GRADIENT },
  { id: 'MV-17', text: '漫画中文', dir: 'ltr', box: { w: 300, h: 160 }, stackId: 'outline', stack: S_OUTLINE },
  { id: 'MV-18', text: '漫画中文', dir: 'ltr', box: { w: 300, h: 160 }, stackId: 'all5', stack: S_ALL5 },
  { id: 'MV-19', text: 'مرحبا CJK 世界 123', dir: 'rtl', box: { w: 380, h: 150 }, stackId: 'all5', stack: S_ALL5 },
  { id: 'MV-20', text: 'مرحبا CJK 世界 123', dir: 'rtl', box: { w: 380, h: 150 }, stackId: 'none', stack: S_NONE },
];

// البصمات العشرون المقفولة (sha256 لبايتات png لكل حالة؛ MV-20 المحايدة =
// بصمة البايتات الفارغة e3b0c442…) — محسوبة مرة عند التأليف من تشغيلة حية:
const DIGESTS: string[] = [
  'db23ea3711324e59c7933827f5b2fdae5b9c793c8d23a4daa8be6e47679b50a5',
  '3d46692500d95662ca3c3a1e554b71bd4df93a8dbd7741091dba59ef4e237dd8',
  'ab6c1e6af51b67a58e5f04402c238a873823b2c424c92a4676942ea6c33bdbf9',
  'ac9d5f8e42d03738abb28efac3a2f9b153ba751e2d112fbffb9509d6956d6aa6',
  'a1ec2137515fcea748eec4498118bf228aea1aaae4b0c91414b633446717788f',
  '5e9953b4a3c92c127f4bee371b9d0f55c301a89bcff519b5f5a930e995896b0c',
  '735bbfc60cdcc0b9d21e45fe1a8dedb200382eb8fc7a02a744e76a05acddf8dc',
  '02832c67bad9a3f3c0343bf96e70a7596b078a87703ad31541966adafa005be0',
  '77d6adef40c096b799cb01f846ab326ec0adc183bf110760486a739ac74f6c0f',
  'ec4556752f19f85609cd1cd03dcb7472eccbcf793886cf5a001bbeff92428057',
  '399f8a7a2cb0ec0d8b6d47785ce355de66c38f821205c98d27bfdd712f491db3',
  'c34fef8d5347b83e3cc254df36d3bc3f0624d4c54158cbbed9393073db48427d',
  '47a7217b25a322db906e9693a1da608f93b350cb63ba4ab4593238611bb112fa',
  'a300db9d55bac77a9945524c240ae37b0a4aecafc1966da239a90d522d871757',
  '8c3a6b7d4402617b99e6da63526ac778e7a4d5bd7010a2f5c28edc955d2812b0',
  'c852eeb82e3fa9e14d063596c3ba29e8f6d2e291e4209172e55b64fd0f4b0478',
  'b787a91cc03c273bd3cd875a007ea6b274d004c08b4b899d1c0b07301b822670',
  'bf69e60256be8fc9d6dcea46114574048ef6c999a772b30bec4d5c62af6778ad',
  '573168891f3d90cb2bc66030f8cabbe43ad887ce6681200c7e6fd6262b8d33ef',
  'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
];

// «قفل SHA مزدوج — D4»: بصمة تعريفات المصفوفة + بصمة البصمات المتسلسلة
const DEFS_SHA = '909fe801cf17a293882c99b38abfd12fcd14827cd9ea56cd024afbcd9a756d2d';
const DIGESTS_SHA = '9963d73a918373b5e2f40db1d11539531c3c5cd764db57e36597b0341772b735';

/** محرك واحد مشترك للمصفوفة (مذكرة وعد — A09 D2) */
let cached: Promise<FxRenderDeps> | null = null;
function mk(): Promise<FxRenderDeps> {
  cached ??= (async () => {
    const shaper = await ShapingService.create(NASKH);
    return {
      shaper,
      fontRegistry: FontRegistry.create(FONTS_DIR),
      projects: {} as unknown as ProjectService, // الفرع (ب) لا يقرأ projects إطلاقاً
    };
  })();
  return cached;
}

describe('mv-matrix (P17-R1 · قرار D4): MV-01..MV-20 — مخاليط نصوص × كومات + قفل SHA مزدوج', () => {
  it('عشرون حالة: كل قابلة للرسم ok بسحر PNG وبصمة مقفولة — والمحايدة MV-20 تتخطى', async () => {
    const { projects, shaper, fontRegistry } = await mk();
    const deps: FxRenderDeps = { projects, shaper, fontRegistry };
    const digests: string[] = [];
    for (const def of DEFS) {
      const req: FxRenderRequest = {
        text: def.text,
        style: {
          fontSize: 26, lineHeight: 1.5, align: 'center', direction: def.dir, autofit: false,
          effects: def.stack,
        },
        box: def.box,
      };
      const res: FxRenderResponse = await computeEffectsRender(deps, req);
      if (def.stackId === 'none') {
        // MV-20: بلا كومة قابلة للرسم ⇒ محايد (ok=true، png فارغة، svg='')
        expect(res.ok, def.id).toBe(true);
        expect(res.neutral, def.id).toBe(true);
        expect(res.png.length, def.id).toBe(0);
      } else {
        expect(res.ok, def.id).toBe(true);
        expect(res.neutral, def.id).toBe(false);
        expect(res.issues, def.id).toEqual([]);
        expect(res.png.length, def.id).toBeGreaterThan(0);
        expect([res.png[0], res.png[1], res.png[2], res.png[3]], def.id).toEqual([0x89, 0x50, 0x4e, 0x47]);
      }
      digests.push(sha256(res.png));
    }
    // البصمات العشرون مقفولة حرفياً (بما فيها بصمة الفارغة للمحايدة)
    expect(digests).toEqual(DIGESTS);
    // «قفل SHA مزدوج»: تعريفات المصفوفة + البصمات المتسلسلة (بلا فواصل)
    expect(sha256(JSON.stringify(DEFS))).toBe(DEFS_SHA);
    expect(sha256(digests.join(''))).toBe(DIGESTS_SHA);
  }, 120000);
});
