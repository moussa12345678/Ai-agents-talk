// ═══════════════════════════════════════════════════════════════════════════
// Q10 — المهاجم الختامي لمحرك التركيب المحروس — STAGE 05 · PHASE 13 (FR-T5-009
// صف 15 — الوكيل الختامي: الضباب العدائي الشمولي فوق runCompositionAccept/
// verifyCompositionCandidate، بمرآة بطاريات I10/K10/M10 1:1 على محرك القبول).
//
// أصناف الهجوم (كلٌّ كتلة describe — كل عدّاد يُعلن في التقرير النهائي):
//   A1 ضباب شمولي 320 تكراراً (SEED_MAIN=20261113 — بذرة ثابتة موثقة) فوق
//      مشاريع حقيقية مؤقتة (schema.sql حرفياً + صفحة 96×80 حتمية + منطقة +
//      مهمة بدورة قانونية PENDING→READY→RUNNING→CANDIDATE→REVIEW_REQUIRED +
//      مصنوع مولَّد من المولد المبذور). محاور العشّشة: هندسة المنطقة (مضلع
//      3-8 رؤوس داخل اللوحة / bbox-only / مقفلة أحياناً / bbox كسري أحياناً)،
//      موضع التغيير (داخل النطاق/خارجه/مماس للحافة داخلاً وخارجاً/نقطة مفردة/
//      لوحة كاملة — ومنها تغييرات ألفا-فقط)، أقنعة protect حية أحياناً (تتقاطع
//      أو لا، وبحافة ناعمة دون العتبة 128 أحياناً)، جار مقفل أحياناً، أبعاد
//      مرشح كاذبة أحياناً، وبصمة مصنوع محرفة أحياناً. الخصائص الإلزامية كل
//      تكرار: (أ) لا رمي غير معالج ولا كود خارج اتحاد السبعة عشر؛ (ب) الرفض
//      = صفر كتابة (بصمة قاعدة+شجرة قبل≡بعد)؛ (ج) القبول ⇒ المقبول ≡ المرشح
//      بتّياً ∧ outsidePx=0 ∧ identityProven ∧ صفا مراجعة+تاريخ بkind=
//      'cleanup:accept'؛ (د) الحتمية — كل تكرار سابع يُعاد تشغيله كاملاً بنسخ
//      عميقة (45 إعادة موثقة)؛ (هـ) المرآة الرباعية — أرقام التقرير وتفاصيل
//      الرفض تُشتق بالتوأم compositionZones ومن فك sharp المرجعي وتطابق حرفياً؛
//      (و) الأصل لم يُمسّ أبداً؛ (ز) سجل انتهاكات بسقف 25 + عدّادات صدق
//      التغطية. عرّافة التوأم تحسب النتيجة المتوقعة (كود+تفصيل أو تقريراً
//      كاملاً) بترتيب البوابات نفسه — التطابق بتّي لا تقريبي، والبكسلات
//      المتغيّرة تولَّد من هندسة النطاق نفسه بعد بنائه بالتوأم (لا عينة عمياء).
//   A2 سباقات التزامن (نمط bubble-adversarial A7): قبولان متزامنان (Promise.all)
//      فوق صفحتين منفصلتين، ثلاثة فوق صفحة واحدة بأدوار مختلفة، وزوج على نفس
//      (page,role): كل تشغيلة تستقر (قبول أو رفض مصنَّف)، المعرفات والمسارات
//      مميزة، لا حطام .tmp، الأصل لم يُمسّ، وعند نفس (page,role) حيّ ACCEPTED
//      واحد حصراً بعد الاستقرار (الفهرس الجزئي) مع سلسلة الإزاحة superseded_by
//      وpreviousAcceptedArtifactId. المحرك متزامن بنيوياً (قانون 1 في ترويسته)
//      فالسباق يُمارَس عند حدود الاستقرار فوق قاعدة/شجرة مشتركتين.
//   A3 مسح ساكن لمصدر المحرك (الخام والمنزوع التعليقات): حظر العمليات المحرّمة
//      (feather/edge-blend/blur/gaussian)، عزل المحركات الثلاث (لا استيراد/استدعاء
//      لtextRemoval/bubbleCleanup/backgroundRestoration)، لا setCleanupJobStatus
//      إطلاقاً (المحرك لا يرقّي — قانون 3)، allowlist الواردات المجمدة، صفر شبكة
//      (fetch/http/WebSocket/XMLHttpRequest/require()، لا Math.random، وDate.now
//      مرة واحدة بالضبط — سطر السجل ts، قانون 7)، واتحاد أكواد الرفض الحرفي:
//      مواضع refuse('CODE') في الكود ≡ السبعة عشر بالضبط (لا زيادة ولا نقصان).
//   A4 حدود وقنابل: PNG مفخخ (توقيع صحيح وIHDR بأبعاد هائلة تجعل rowBytes
//      ضخمة/IDAT مبتور/مرشح مجهول 5+/Adam7 interlace=1) ⇒ رفض مصنَّف لا انفجار؛
//      مفك الأصناف الغريبة (رمادي 1-بت، لوح 2-بت+tRNS أقصر من الجدول، RGB
//      16-بت) يطابق فك sharp المرجعي بتّياً (برهان الانحراف المعلن د3 —
//      الاقتطاع للبايت الأعلى مرآة libvips)؛ أبعاد كاذبة بكل الاتجاهات
//      (مفكوك≠مسجل، مسجل≠صفحة، صفحة محرفة العمودين)؛ مستند protect فاسد PNG
//      يتخطى بصوت (loudLog/console.warn) ولا يوقف القبول — مرآة «الحماية
//      السيئة لا توقف التنظيف»؛ منطقة جار مقفلة بهندسة JSON فاسدة تتخطى بصوت
//      لا رفض؛ لقطة إعادة غير قابلة للJSON.parse ⇒ REGION_CHANGED_AT_ACCEPT؛
//      قنابل صفوف المتجر (مصنوع شبح/مهمة CANDIDATE/منطقة شبح/mime محرف/مرساة
//      متقادمة/بصمة دخل مغايرة/نسخة قناع محذوفة/نسخة قناع بأبعاد مخالفة)؛ صدق
//      تفاصيل العدّ (12/12/5 تحليلياً محسوبة باليد)؛ وذرّية القبول (حقنة
//      writeHistory رامية بعد الإدراج ⇒ تراجع المعاملة كاملاً).
//   A5 حدود tripwire: قيم COMPOSITION_BOUNDS الثلاث الحرفية مثبتة بالمسح الساكن
//      (تغييرها يكسر العقد) وبالتشغيل ومع التوأم.
//   A6 الخناق الختامي: بعد كل شيء globalThis.fetch ما زال يرمي ZERO-NETWORK
//      والعدّاد صفر.
//
// RNG — mulberry32 بثوابت المستودع المجمدة [1814248701, 2654435761, 1, 0]
// (مرآة بطاريات I10/K10/M10 — لا Math.random في هذا الملف):
//   SEED_MAIN = 20261113 (ضباب A1 — بذرة ثابتة موثقة)
// التهمات: A1 = 320 تكرار ضباب (+45 إعادة حتمية كل سابع) + مدخل فاسد؛
// البقية مسبارات فردية فوق مشاريع مؤقتة مستقلة. بيانات تركيبية حصراً —
// بذور ثابتة، لا ساعة، لا شبكة.
// ═══════════════════════════════════════════════════════════════════════════
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';
import Database from 'better-sqlite3';
import sharp from 'sharp';
import { COMPOSITION_BOUNDS, COMPOSITION_ENGINE_VERSION } from '@shared/cleaning/composition';
import type { CompositionRefusalCode, CompositionReport } from '@shared/cleaning/composition';
import { runCompositionAccept, verifyCompositionCandidate } from '@main/services/cleaning/composition';
import type { AcceptCompositionDeps, AcceptCompositionInput, CompositionHistorySeed } from '@main/services/cleaning/composition';
import {
  insertCleanupJob,
  insertMaskDocument,
  insertMaskVersion,
  listCleanupReviews,
  setCleanupJobStatus,
  storeCleanupArtifact,
} from '@main/services/cleaning/cleanupStore';
import { TWIN_BOUNDS, twinBand, twinChangedPixels } from '../helpers/compositionZones';

// ── RNG موثق (mulberry32 — ثوابت المستودع المجمدة، لا Math.random) ──────────

const LCG = Object.freeze([1814248701, 2654435761, 1, 0]) as readonly [number, number, number, number];
const SEED_MAIN = 20261113; // بذرة الضباب الشمولي A1 — ثابتة وموثقة

function mulberry32(seed: number): () => number {
  let a = ((seed ^ LCG[1]) + LCG[3]) >>> 0;
  return function next(): number {
    a = (a + LCG[0]) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), LCG[2] | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function randInt(rand: () => number, lo: number, hi: number): number {
  return lo + Math.floor(rand() * (hi - lo + 1));
}
function pick<T>(rand: () => number, arr: readonly T[]): T {
  return arr[randInt(rand, 0, arr.length - 1)]!;
}

// ── الخنّاق: مسلَّح قبل أول it، مقفول التأكيد في A6 ─────────────────────────

let strangleCalls = 0;
beforeAll(() => {
  vi.stubGlobal('fetch', (..._args: unknown[]) => {
    strangleCalls++;
    throw new Error('ZERO-NETWORK: composition adversarial battery never touches the network');
  });
});
afterAll(() => {
  vi.unstubAllGlobals();
});

// ── مصدرا المحرك والعقد (مسح ساكن لA3/A5) ───────────────────────────────────

const ENGINE_PATH = join(process.cwd(), 'src', 'main', 'services', 'cleaning', 'composition.ts');
const CONTRACT_PATH = join(process.cwd(), 'src', 'shared', 'cleaning', 'composition.ts');
const SCHEMA_SQL = readFileSync(join(process.cwd(), 'src', 'main', 'db', 'schema.sql'), 'utf8');
const ENGINE_SRC = readFileSync(ENGINE_PATH, 'utf8');
const CONTRACT_SRC = readFileSync(CONTRACT_PATH, 'utf8');

/** نزع تعليقات TS مع احترام السلاسل النصية (مرآة M10/K10). */
function stripTsComments(src: string): string {
  const out: string[] = [];
  let inBlock = false;
  for (const line of src.split('\n')) {
    let code = '';
    let i = 0;
    let inStr: '"' | "'" | '`' | null = null;
    while (i < line.length) {
      const ch = line[i]!;
      const next = line[i + 1];
      if (inStr !== null) {
        code += ch;
        if (ch === '\\' && next !== undefined) {
          code += next;
          i += 2;
          continue;
        }
        if (ch === inStr) inStr = null;
        i += 1;
        continue;
      }
      if (!inBlock && (ch === '"' || ch === "'" || ch === '`')) {
        inStr = ch;
        code += ch;
        i += 1;
        continue;
      }
      if (!inBlock && ch === '/' && next === '/') break;
      if (!inBlock && ch === '/' && next === '*') {
        inBlock = true;
        i += 2;
        continue;
      }
      if (inBlock && ch === '*' && next === '/') {
        inBlock = false;
        i += 2;
        continue;
      }
      if (!inBlock) code += ch;
      i += 1;
    }
    out.push(code);
  }
  return out.join('\n');
}

const ENGINE_CODE = stripTsComments(ENGINE_SRC);
const CONTRACT_CODE = stripTsComments(CONTRACT_SRC);

// ── اتحاد أكواد الرفض السبعة عشر (المجمد — مرآة العقد حرفياً) ────────────────

const REFUSAL_CODES: readonly CompositionRefusalCode[] = [
  'ARTIFACT_NOT_FOUND', 'JOB_NOT_IN_REVIEW', 'CANDIDATE_TAMPERED', 'COMPOSITION_DECODE_FAILED',
  'COMPOSITION_FORMAT_INVALID', 'COMPOSITION_DIMS_MISMATCH', 'ANCHOR_STALE', 'INPUT_EVOLVED',
  'REGION_NOT_FOUND', 'REGION_CHANGED_AT_ACCEPT', 'REGION_LOCKED', 'MASK_VERSION_NOT_FOUND',
  'MASK_DIMS_MISMATCH', 'PROTECTED_TOUCHED', 'NEIGHBOR_LOCKED', 'COMPOSITION_OUT_OF_SCOPE',
  'COMPOSITE_IDENTITY_BROKEN',
];
const REFUSAL_SET: ReadonlySet<string> = new Set(REFUSAL_CODES);

/** تصنيف رسالة رمي الرفض — أول كود من الاتحاد يظهر في النص، أو null. */
function codeFromMessage(raw: string): CompositionRefusalCode | null {
  const m = /^([A-Z][A-Z_]+):/.exec(raw);
  if (m !== null && REFUSAL_SET.has(m[1]!)) return m[1] as CompositionRefusalCode;
  for (const code of REFUSAL_CODES) {
    if (raw.includes(code)) return code;
  }
  return null;
}

// ── أدوات عامة صغيرة ────────────────────────────────────────────────────────

const PAGE_W = 96;
const PAGE_H = 80;
const PAGE_ID = 'pg-main';
const REGION_ID = 'rg-main';
const JOB_ID = 'job-main';
const CHAPTER_ID = 'ch-q10';
const BASE_REGION: { x: number; y: number; w: number; h: number } = { x: 16, y: 12, w: 48, h: 36 };

type BandRect = { x: number; y: number; w: number; h: number };

function sha256Bytes(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}
function sha256File(abs: string): string {
  return createHash('sha256').update(readFileSync(abs)).digest('hex');
}
function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** بصمة شجرة ملفات المشروع كاملة (مسارات + sha256 مرتبة) — مرآة الذهب. */
function treeFingerprint(rootDir: string): string {
  const entries: string[] = [];
  const walk = (rel: string): void => {
    const abs = join(rootDir, rel);
    for (const de of readdirSync(abs, { withFileTypes: true })) {
      const r = rel ? `${rel}/${de.name}` : de.name;
      if (de.isDirectory()) walk(r);
      else entries.push(`${r}:${sha256File(join(rootDir, r))}`);
    }
  };
  walk('');
  entries.sort();
  return entries.join('|');
}

/** حطام .tmp تحت جذر المشروع (مرآة store-path). */
function collectTmpDebris(rootDir: string): string[] {
  const out: string[] = [];
  const walk = (rel: string): void => {
    const abs = join(rootDir, rel);
    for (const de of readdirSync(abs, { withFileTypes: true })) {
      const r = rel ? `${rel}/${de.name}` : de.name;
      if (de.isDirectory()) walk(r);
      else if (de.name.endsWith('.tmp')) out.push(r);
    }
  };
  walk('');
  return out;
}

// ── مرمّز PNG حتمي محلي (deflateSync) — بلا sharp في حلقة الضباب ────────────
// فلاتر 0..4 مدروسة (المرمّز يطبّق والفلتر والمفك يفكّه) — يمرّر فك sharp
// المرجعي في كل تكرار (برهان المرآة الرباعية). مع CRC صحيح للقطع.

const CRC_TABLE: readonly number[] = (() => {
  const table: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? (0xedb88320 ^ (c >>> 1)) >>> 0 : c >>> 1;
    table.push(c >>> 0);
  }
  return table;
})();
function crc32(buf: Uint8Array): number {
  let crc = 0xffffffff;
  for (const b of buf) crc = (CRC_TABLE[(crc ^ b) & 0xff]! ^ (crc >>> 8)) >>> 0;
  return (crc ^ 0xffffffff) >>> 0;
}
function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  new DataView(out.buffer).setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  new DataView(out.buffer).setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}
function u32be(v: number): Uint8Array {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setUint32(0, v);
  return b;
}

/** تجميع PNG خام: IHDR (+قطع إضافية قبل IDAT) + IDAT(deflateSync) + IEND. */
function assemblePng(
  width: number,
  height: number,
  bitDepth: number,
  colorType: number,
  interlace: number,
  extraChunks: Array<[string, Uint8Array]>,
  rawScanlines: Uint8Array,
): Uint8Array {
  const ihdr = new Uint8Array(13);
  ihdr.set(u32be(width), 0);
  ihdr.set(u32be(height), 4);
  ihdr[8] = bitDepth;
  ihdr[9] = colorType;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = interlace;
  const parts: Uint8Array[] = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), pngChunk('IHDR', ihdr)];
  for (const [type, data] of extraChunks) parts.push(pngChunk(type, data));
  parts.push(pngChunk('IDAT', new Uint8Array(deflateSync(Buffer.from(rawScanlines)))));
  parts.push(pngChunk('IEND', new Uint8Array(0)));
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

/** متنبئ Paeth للترميز (مرآة المعيار — نفس ترتيب a ثم b ثم c). */
function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/** ترميز RGBA8 (colorType 6) بفلاتر متغيرة الصفوف — حتمي بتّياً. */
function encodeRgbaPng(width: number, height: number, rgba: Uint8Array, filters: readonly number[]): Uint8Array {
  const bpp = 4;
  const rowBytes = width * bpp;
  const stride = 1 + rowBytes;
  const raw = new Uint8Array(height * stride);
  for (let y = 0; y < height; y++) {
    const f = filters[y % filters.length]!;
    raw[y * stride] = f;
    const srcRow = y * rowBytes;
    for (let x = 0; x < rowBytes; x++) {
      const cur = rgba[srcRow + x]!;
      const left = x >= bpp ? rgba[srcRow + x - bpp]! : 0;
      const up = y > 0 ? rgba[(y - 1) * rowBytes + x]! : 0;
      const upLeft = y > 0 && x >= bpp ? rgba[(y - 1) * rowBytes + x - bpp]! : 0;
      let v: number;
      if (f === 0) v = cur;
      else if (f === 1) v = cur - left;
      else if (f === 2) v = cur - up;
      else if (f === 3) v = cur - ((left + up) >> 1);
      else v = cur - paeth(left, up, upLeft);
      raw[y * stride + 1 + x] = v & 0xff;
    }
  }
  return assemblePng(width, height, 8, 6, 0, [], raw);
}

/** ترميز قناع ألفا (RGB=255 والقيمة في alpha — مرآة maskToPng) بأبعاد حرة. */
function encodeAlphaMaskPng(width: number, height: number, alpha: Uint8Array): Uint8Array {
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    rgba[i * 4] = 255;
    rgba[i * 4 + 1] = 255;
    rgba[i * 4 + 2] = 255;
    rgba[i * 4 + 3] = alpha[i]!;
  }
  return encodeRgbaPng(width, height, rgba, [0]);
}

/** مقارنة بنائية ثابتة الترتيب (المفاتيح مرتبة — لا حساسية لترتيب الحقول). */
function stableStringify(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v) ?? 'undefined';
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(',')}]`;
  const entries = Object.entries(v as Record<string, unknown>)
    .filter(([, val]) => val !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, val]) => `${JSON.stringify(k)}:${stableStringify(val)}`).join(',')}}`;
}

/** فك PNG مرجعي عبر sharp إلى RGBA خام (8-بت — المرجع المستقل للمفك المتزامن). */
async function sharpDecodeRgba(bytes: Uint8Array): Promise<Uint8Array> {
  const { data } = await sharp(Buffer.from(bytes)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return new Uint8Array(data);
}

// ── حقنة writeHistory (مرآة الذهب — عدّاد قانون الاستدعاء الواحد) ────────────

function makeHistoryInjector(): { writeHistory: AcceptCompositionDeps['writeHistory']; calls: () => number } {
  let n = 0;
  return {
    writeHistory: (db: Database.Database, entry: CompositionHistorySeed): number => {
      n += 1;
      db.prepare(
        `INSERT INTO history (id, page_id, kind, payload, inverse, label, actor, provider_id, ts, revision)
         VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
      ).run(
        `hist-q10-${n}`, entry.pageId, entry.kind, JSON.stringify(entry.payload),
        JSON.stringify(entry.inverse), entry.label, entry.actor, entry.ts, entry.revision,
      );
      return n;
    },
    calls: () => n,
  };
}

// ── مواد الضباب A1: المواصف + التأسيس + العرّافة ────────────────────────────

type ChangeMode = 'inside' | 'tangent-in' | 'point-in' | 'tangent-out' | 'outside' | 'point-out' | 'full';

interface FuzzSpec {
  label: string;
  pageRgba: Uint8Array;
  candidateRgba: Uint8Array;
  changedIdx: number[];
  filters: number[];
  regionBBox: BandRect;
  regionPolygon: number[][] | null;
  regionLocked: boolean;
  snapBBox: BandRect;
  snapPolygon: number[][];
  snapLocked: boolean;
  copyMask: { docId: string; alpha: Uint8Array } | null;
  protect: { docId: string; alpha: Uint8Array } | null;
  neighbor: { id: string; bbox: BandRect; polygon: number[][] | null } | null;
  dimsLie: { w: number; h: number } | null;
  tamper: boolean;
  mode: ChangeMode;
}

function roundBox(b: BandRect): { x: number; y: number; w: number; h: number } {
  return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.w), h: Math.round(b.h) };
}

/** نطاق المواصف كما يحسبه المحرك: مضلع اللقطة خاماً + bbox اللقطة مقرَّباً + ألفا النسخة. */
function specBand(spec: FuzzSpec): Uint8Array {
  return twinBand(PAGE_W, PAGE_H, {
    polygon: spec.snapPolygon.length >= 3 ? spec.snapPolygon : null,
    bboxRect: roundBox(spec.snapBBox),
    maskAlpha: spec.copyMask !== null ? spec.copyMask.alpha : null,
  });
}

/** خريطة الفروق الفعلية (4 قنوات) — مصدر العدّ في العرّافة (مرآة المحرك). */
function changedMapOf(spec: FuzzSpec): Uint8Array {
  const n = PAGE_W * PAGE_H;
  const m = new Uint8Array(n);
  const bd = spec.pageRgba;
  const cd = spec.candidateRgba;
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    if (bd[o] !== cd[o] || bd[o + 1] !== cd[o + 1] || bd[o + 2] !== cd[o + 2] || bd[o + 3] !== cd[o + 3]) m[i] = 1;
  }
  return m;
}

type OracleOutcome =
  | { accept: true; report: Omit<CompositionReport, 'artifactId'> }
  | { accept: false; code: CompositionRefusalCode; detail: string };

/** عرّافة التوأن — تحسب النتيجة المتوقعة بترتيب البوابات نفسه (3→6→9ج→12→13→14→قبول). */
function predictOutcome(spec: FuzzSpec, artifactId: string): OracleOutcome {
  if (spec.tamper) return { accept: false, code: 'CANDIDATE_TAMPERED', detail: artifactId };
  if (spec.dimsLie !== null) {
    return {
      accept: false,
      code: 'COMPOSITION_DIMS_MISMATCH',
      detail: `${PAGE_W}x${PAGE_H}vs${spec.dimsLie.w}x${spec.dimsLie.h}`,
    };
  }
  if (spec.regionLocked) return { accept: false, code: 'REGION_LOCKED', detail: REGION_ID };
  const band = specBand(spec);
  const changed = changedMapOf(spec);
  if (spec.protect !== null) {
    let px = 0;
    for (let i = 0; i < changed.length; i++) {
      if (changed[i] !== 0 && spec.protect.alpha[i]! >= TWIN_BOUNDS.maskAlphaThreshold) px++;
    }
    if (px > 0) return { accept: false, code: 'PROTECTED_TOUCHED', detail: String(px) };
  }
  if (spec.neighbor !== null) {
    const nbBand = twinBand(PAGE_W, PAGE_H, {
      polygon: spec.neighbor.polygon,
      bboxRect: roundBox(spec.neighbor.bbox),
    });
    let px = 0;
    for (let i = 0; i < changed.length; i++) {
      if (changed[i] !== 0 && nbBand[i] !== 0) px++;
    }
    if (px > 0) return { accept: false, code: 'NEIGHBOR_LOCKED', detail: `${spec.neighbor.id}:${px}` };
  }
  const stats = twinChangedPixels(spec.pageRgba, spec.candidateRgba, PAGE_W, PAGE_H, band);
  if (stats.outsideCount > 0) {
    return { accept: false, code: 'COMPOSITION_OUT_OF_SCOPE', detail: String(stats.outsideCount) };
  }
  let bandPx = 0;
  for (let i = 0; i < band.length; i++) if (band[i] === 255) bandPx++;
  return {
    accept: true,
    report: {
      engineVersion: COMPOSITION_ENGINE_VERSION,
      jobId: JOB_ID,
      pageId: PAGE_ID,
      regionId: REGION_ID,
      bandPx,
      affectedPx: stats.count,
      outsidePx: 0,
      maxChannelErr: stats.maxChannelErr,
      changedBbox: stats.bbox,
      protectOverlapPx: 0,
      neighborOverlap: [],
      identityProven: true,
    },
  };
}

function genPageRgba(rand: () => number): { rgba: Uint8Array; label: string } {
  const n = PAGE_W * PAGE_H;
  const rgba = new Uint8Array(n * 4);
  const kind = pick(rand, ['flat', 'gradient', 'checker'] as const);
  const base: [number, number, number] = [randInt(rand, 30, 225), randInt(rand, 30, 225), randInt(rand, 30, 225)];
  const base2: [number, number, number] = [
    Math.max(0, Math.min(255, base[0] - randInt(rand, 20, 90))),
    Math.max(0, Math.min(255, base[1] - randInt(rand, 20, 90))),
    Math.max(0, Math.min(255, base[2] - randInt(rand, 20, 90))),
  ];
  const slope: [number, number, number] = [(rand() * 2 - 1) * 0.9, (rand() * 2 - 1) * 0.9, (rand() * 2 - 1) * 0.9];
  for (let y = 0; y < PAGE_H; y++) {
    for (let x = 0; x < PAGE_W; x++) {
      const i = (y * PAGE_W + x) * 4;
      let c: [number, number, number];
      if (kind === 'flat') c = base;
      else if (kind === 'gradient') {
        c = [
          Math.max(0, Math.min(255, Math.round(base[0] + slope[0] * x))),
          Math.max(0, Math.min(255, Math.round(base[1] + slope[1] * y))),
          Math.max(0, Math.min(255, Math.round(base[2] + (slope[0] + slope[1]) * x))),
        ];
      } else c = ((x >> 2) + (y >> 2)) % 2 === 0 ? base : base2;
      rgba[i] = c[0];
      rgba[i + 1] = c[1];
      rgba[i + 2] = c[2];
      rgba[i + 3] = 255;
    }
  }
  return { rgba, label: kind };
}

/** عينة مبعثرة مميزة من مجموعة بكسلات (k عنصراً كحد أقصى). */
function scatterSample(rand: () => number, pool: readonly number[], k: number): number[] {
  const out: number[] = [];
  const seen = new Set<number>();
  let guard = 0;
  while (out.length < k && guard < k * 60 + 200) {
    guard++;
    const idx = pool[randInt(rand, 0, pool.length - 1)]!;
    if (seen.has(idx)) continue;
    seen.add(idx);
    out.push(idx);
  }
  return out;
}

/** أزواج الحافة: بكسل داخل النط وجاره الأيمن خارجه. */
function bandEdgePairs(band: Uint8Array): Array<[number, number]> {
  const pairs: Array<[number, number]> = [];
  for (let i = 0; i < band.length; i++) {
    if (band[i] !== 255) continue;
    const x = i % PAGE_W;
    if (x + 1 < PAGE_W && band[i + 1] !== 255) pairs.push([i, i + 1]);
  }
  return pairs;
}

/** بناء مواصف ضباب واحدة من المولد المبذور — البكسلات المتغيّرة من هندسة النطاق. */
function buildFuzzSpec(rand: () => number): FuzzSpec {
  const { rgba: pageRgba, label: pageKind } = genPageRgba(rand);

  // ── هندسة المنطقة: مضلع 3-8 رؤوس أو bbox-only، وكسور أحياناً، وقفل أحياناً ──
  const polygonMode = rand() < 0.6;
  const fractional = rand() < 0.2;
  const regionLocked = rand() < 0.08;
  const bw = randInt(rand, 12, 60);
  const bh = randInt(rand, 10, 50);
  const bx = randInt(rand, 0, PAGE_W - bw - 4);
  const by = randInt(rand, 0, PAGE_H - bh - 4);
  const regionBBox: BandRect = fractional
    ? { x: bx + 0.4, y: by + 0.6, w: bw + 0.2, h: bh + 0.9 }
    : { x: bx, y: by, w: bw, h: bh };
  let regionPolygon: number[][] | null = null;
  if (polygonMode) {
    const vn = randInt(rand, 3, 8);
    regionPolygon = [];
    for (let i = 0; i < vn; i++) regionPolygon.push([randInt(rand, 0, PAGE_W - 1), randInt(rand, 0, PAGE_H - 1)]);
  }

  // ── قناع نسخة المصنوع أحياناً (يدخل النطاق عند alpha≥128) ──
  let copyMask: FuzzSpec['copyMask'] = null;
  if (rand() < 0.2) {
    const alpha = new Uint8Array(PAGE_W * PAGE_H);
    const mw = randInt(rand, 8, 40);
    const mh = randInt(rand, 6, 30);
    const mx = randInt(rand, 0, PAGE_W - mw);
    const my = randInt(rand, 0, PAGE_H - mh);
    const soft = rand() < 0.4; // حافة ناعمة دون العتبة — لا تدخل النطاق
    for (let y = my; y < my + mh; y++) {
      for (let x = mx; x < mx + mw; x++) {
        const i = y * PAGE_W + x;
        alpha[i] = 255;
        if (soft && x === mx + mw - 1) alpha[i] = 100; // دون 128 حتماً
      }
    }
    copyMask = { docId: 'mdoc-q10-copy', alpha };
  }

  // اللقطة مرآة أمينة للصف (تطبيع Math.round متماثل يجتاز البوابة 9 دائماً)
  const snapBBox: BandRect = { ...regionBBox };
  const snapPolygon: number[][] = regionPolygon === null ? [] : regionPolygon.map((p) => [p[0]!, p[1]!]);
  const snapLocked = regionLocked;

  // ── النطاق من هندسة اللقطة (بعد بنائه بالتوأم — لا عينة عمياء) ──
  const band = twinBand(PAGE_W, PAGE_H, {
    polygon: snapPolygon.length > 0 ? snapPolygon : null,
    bboxRect: roundBox(snapBBox),
    maskAlpha: copyMask !== null ? copyMask.alpha : null,
  });
  const bandIdx: number[] = [];
  const outsideIdx: number[] = [];
  for (let i = 0; i < band.length; i++) {
    if (band[i] === 255) bandIdx.push(i);
    else outsideIdx.push(i);
  }

  // ── قناع protect حي أحياناً (يتقاطع أو لا) ──
  let protect: FuzzSpec['protect'] = null;
  if (rand() < 0.25) {
    const alpha = new Uint8Array(PAGE_W * PAGE_H);
    const intersecting = rand() < 0.6;
    let px = 0;
    let py = 0;
    let pw = 0;
    let ph = 0;
    if (intersecting) {
      // فوق وسط نطاق اللقطة (أو كامله أحياناً) — أي تغيير داخله يلمسه
      const bb = roundBox(snapBBox);
      if (rand() < 0.5) {
        px = bb.x;
        py = bb.y;
        pw = bb.w;
        ph = bb.h;
      } else {
        pw = Math.max(4, Math.floor(bb.w / 2));
        ph = Math.max(4, Math.floor(bb.h / 2));
        px = bb.x + Math.floor(bb.w / 4);
        py = bb.y + Math.floor(bb.h / 4);
      }
    } else {
      pw = randInt(rand, 4, 14);
      ph = randInt(rand, 4, 12);
      px = randInt(rand, 0, PAGE_W - pw);
      py = randInt(rand, 0, PAGE_H - ph);
    }
    const soft = rand() < 0.3;
    for (let y = py; y < py + ph && y < PAGE_H; y++) {
      for (let x = px; x < px + pw && x < PAGE_W; x++) {
        const i = y * PAGE_W + x;
        alpha[i] = 255;
        if (soft && y === py) alpha[i] = 127; // حدّ العتبة تماماً — دونها
      }
    }
    protect = { docId: 'mdoc-q10-protect', alpha };
  }

  // ── جار مقفل أحياناً (هندسته من صف المناطق — فوق النطاق أو بعيداً) ──
  let neighbor: FuzzSpec['neighbor'] = null;
  if (rand() < 0.18) {
    const overlapping = rand() < 0.6;
    let nb: BandRect;
    if (overlapping) {
      const bb = roundBox(snapBBox);
      nb = { x: bb.x, y: bb.y, w: bb.w, h: bb.h };
    } else {
      const nw = randInt(rand, 6, 20);
      const nh = randInt(rand, 6, 16);
      nb = { x: randInt(rand, 0, PAGE_W - nw), y: randInt(rand, 0, PAGE_H - nh), w: nw, h: nh };
    }
    neighbor = { id: 'rg-nb', bbox: nb, polygon: null };
  }

  // ── وضع التغيير ثم توليد البكسلات المتغيّرة من هندسة النطاق ──
  const modeRoll = rand();
  let mode: ChangeMode;
  if (modeRoll < 0.42) mode = 'inside';
  else if (modeRoll < 0.5) mode = 'tangent-in';
  else if (modeRoll < 0.58) mode = 'point-in';
  else if (modeRoll < 0.68) mode = 'tangent-out';
  else if (modeRoll < 0.84) mode = 'outside';
  else if (modeRoll < 0.9) mode = 'point-out';
  else mode = 'full';
  const edges = bandEdgePairs(band);
  if ((mode === 'tangent-in' || mode === 'tangent-out') && edges.length === 0) mode = 'inside';
  if ((mode === 'outside' || mode === 'point-out') && outsideIdx.length === 0) mode = 'inside';
  if ((mode === 'inside' || mode === 'point-in') && bandIdx.length === 0) mode = 'outside';

  const candidateRgba = new Uint8Array(pageRgba);
  const changedIdx: number[] = [];
  const paintChange = (idx: number): void => {
    const o = idx * 4;
    const or = pageRgba[o]!;
    const og = pageRgba[o + 1]!;
    const ob = pageRgba[o + 2]!;
    if (rand() < 0.25) {
      // تغيير ألفا-فقط (القنات الرابعة حارسة بتّياً — 4 قنوات شاملة alpha)
      candidateRgba[o + 3] = randInt(rand, 0, 200);
    } else {
      const r0 = randInt(rand, 0, 255);
      const g = randInt(rand, 0, 255);
      const b = randInt(rand, 0, 255);
      // إن تطابق اللون الجديد مع الأصل عمداً ⇒ اقلب الأحمر (فرق مضمون)
      const r = r0 === or && g === og && b === ob ? r0 ^ 0xff : r0;
      candidateRgba[o] = r;
      candidateRgba[o + 1] = g;
      candidateRgba[o + 2] = b;
    }
    changedIdx.push(idx);
  };
  if (mode === 'inside') {
    for (const idx of scatterSample(rand, bandIdx, randInt(rand, 1, 40))) paintChange(idx);
  } else if (mode === 'point-in') {
    paintChange(bandIdx[randInt(rand, 0, bandIdx.length - 1)]!);
  } else if (mode === 'tangent-in') {
    const [inPx] = edges[randInt(rand, 0, edges.length - 1)]!;
    paintChange(inPx);
  } else if (mode === 'tangent-out') {
    const [inPx, outPx] = edges[randInt(rand, 0, edges.length - 1)]!;
    paintChange(inPx);
    paintChange(outPx);
  } else if (mode === 'outside') {
    for (const idx of scatterSample(rand, outsideIdx, randInt(rand, 1, 40))) paintChange(idx);
  } else if (mode === 'point-out') {
    paintChange(outsideIdx[randInt(rand, 0, outsideIdx.length - 1)]!);
  } else {
    // لوحة كاملة: مرشح جديد كلياً (بما فيها ألفا عشوائية)
    for (let i = 0; i < PAGE_W * PAGE_H; i++) {
      const o = i * 4;
      candidateRgba[o] = randInt(rand, 0, 255);
      candidateRgba[o + 1] = randInt(rand, 0, 255);
      candidateRgba[o + 2] = randInt(rand, 0, 255);
      candidateRgba[o + 3] = rand() < 0.5 ? 255 : randInt(rand, 0, 255);
    }
    for (let i = 0; i < PAGE_W * PAGE_H; i++) changedIdx.push(i);
  }

  // ── أبعاد مسجلة كاذبة أحياناً + بصمة محرفة أحياناً ──
  let dimsLie: FuzzSpec['dimsLie'] = null;
  const dimsRoll = rand();
  if (dimsRoll < 0.12) {
    const variant = pick(rand, [
      { w: PAGE_W - 1, h: PAGE_H },
      { w: PAGE_W, h: PAGE_H - 1 },
      { w: PAGE_W + 1, h: PAGE_H },
      { w: PAGE_W, h: PAGE_H + 1 },
    ] as const);
    dimsLie = { w: variant.w, h: variant.h };
  }
  const tamper = rand() < 0.12;

  const filters = pick(rand, [[0], [0, 1], [0, 2], [1, 2], [0, 1, 2, 3, 4], [4], [2, 3]] as const);

  return {
    label: `${pageKind}/${mode}${regionPolygon !== null ? '/poly' : '/bbox'}${copyMask !== null ? '/copy' : ''}` +
      `${protect !== null ? '/protect' : ''}${neighbor !== null ? '/neighbor' : ''}` +
      `${dimsLie !== null ? '/dimsLie' : ''}${tamper ? '/tamper' : ''}${regionLocked ? '/locked' : ''}`,
    pageRgba,
    candidateRgba,
    changedIdx,
    filters: [...filters],
    regionBBox,
    regionPolygon,
    regionLocked,
    snapBBox,
    snapPolygon,
    snapLocked,
    copyMask,
    protect,
    neighbor,
    dimsLie,
    tamper,
    mode,
  };
}

interface Materialized {
  db: Database.Database;
  dir: string;
  dbPath: string;
  pageAbs: string;
  pageHash: string;
  candidateAbs: string;
  artifactId: string;
}

/** تأسيس مشروع حقيقي كامل من مواصف الضباب — دورة المتجر القانونية الكاملة. */
function materializeSpec(spec: FuzzSpec): Materialized {
  const dir = mkdtempSync(join(tmpdir(), 'q10-adv-'));
  mkdirSync(join(dir, 'pages'), { recursive: true });
  const pagePng = encodeRgbaPng(PAGE_W, PAGE_H, spec.pageRgba, spec.filters);
  const pageRel = 'pages/page.png';
  writeFileSync(join(dir, pageRel), pagePng);
  const dbPath = join(dir, 'project.db');
  const db = new Database(dbPath);
  db.exec(SCHEMA_SQL);
  db.prepare('INSERT INTO chapters (id, title, sort_order, mode) VALUES (?, ?, 0, NULL)').run(CHAPTER_ID, 'Q10 الضباب');
  const pageHash = sha256Bytes(pagePng);
  db.prepare(
    'INSERT INTO pages (id, chapter_id, sort_order, file_name, original_path, width, height, hash, mode, status) ' +
      'VALUES (?, ?, 0, ?, ?, ?, ?, ?, NULL, ?)',
  ).run(PAGE_ID, CHAPTER_ID, 'page.png', pageRel, PAGE_W, PAGE_H, pageHash, 'imported');
  db.prepare(
    'INSERT INTO regions (id, page_id, type, bbox, polygon, direction, script, orientation, language, bubble_id, confidence, locked, edit_status, proc_status) ' +
      "VALUES (?, ?, 'sfx', ?, ?, 'rtl', 'arabic', 'horizontal', 'ar', NULL, 0.9, ?, 'new', 'pending')",
  ).run(
    REGION_ID, PAGE_ID, JSON.stringify(spec.regionBBox),
    spec.regionPolygon === null ? null : JSON.stringify(spec.regionPolygon),
    spec.regionLocked ? 1 : 0,
  );
  if (spec.neighbor !== null) {
    db.prepare(
      'INSERT INTO regions (id, page_id, type, bbox, polygon, direction, script, orientation, language, bubble_id, confidence, locked, edit_status, proc_status) ' +
        "VALUES (?, ?, 'sfx', ?, NULL, 'rtl', 'arabic', 'horizontal', 'ar', NULL, 0.9, 1, 'new', 'pending')",
    ).run(spec.neighbor.id, PAGE_ID, JSON.stringify(spec.neighbor.bbox));
  }
  let maskVersionId: string | null = null;
  if (spec.copyMask !== null) {
    let painted = 0;
    for (const a of spec.copyMask.alpha) if (a >= TWIN_BOUNDS.maskAlphaThreshold) painted++;
    insertMaskDocument(db, {
      id: spec.copyMask.docId, pageId: PAGE_ID, regionId: REGION_ID, kind: 'clean',
      imageHash: pageHash, width: PAGE_W, height: PAGE_H,
    });
    const ver = insertMaskVersion(db, dir, {
      documentId: spec.copyMask.docId, version: 1,
      png: encodeAlphaMaskPng(PAGE_W, PAGE_H, spec.copyMask.alpha),
      width: PAGE_W, height: PAGE_H,
      sourceImageHash: pageHash, sourceWidth: PAGE_W, sourceHeight: PAGE_H,
      strokes: [], paintedPx: painted, author: 'user',
    });
    maskVersionId = ver.id;
  }
  if (spec.protect !== null) {
    let painted = 0;
    for (const a of spec.protect.alpha) if (a >= TWIN_BOUNDS.maskAlphaThreshold) painted++;
    insertMaskDocument(db, {
      id: spec.protect.docId, pageId: PAGE_ID, regionId: REGION_ID, kind: 'protect',
      imageHash: pageHash, width: PAGE_W, height: PAGE_H,
    });
    insertMaskVersion(db, dir, {
      documentId: spec.protect.docId, version: 1,
      png: encodeAlphaMaskPng(PAGE_W, PAGE_H, spec.protect.alpha),
      width: PAGE_W, height: PAGE_H,
      sourceImageHash: pageHash, sourceWidth: PAGE_W, sourceHeight: PAGE_H,
      strokes: [], paintedPx: painted, author: 'user',
    });
  }
  const snapshot: Record<string, unknown> = {
    zone: 'region',
    regionId: REGION_ID,
    regionType: 'sfx',
    bbox: spec.snapBBox,
    polygon: spec.snapPolygon.length > 0 ? spec.snapPolygon : null,
    locked: spec.snapLocked,
    maskDocumentId: spec.copyMask !== null ? spec.copyMask.docId : null,
    maskVersion: spec.copyMask !== null ? 1 : null,
    bounds: { ...TWIN_BOUNDS },
    engineVersion: COMPOSITION_ENGINE_VERSION,
    method: 'traditional',
  };
  insertCleanupJob(db, {
    id: JOB_ID, projectId: 'prj-q10', pageId: PAGE_ID, scope: 'region',
    regionIds: [REGION_ID], intent: 'background-restoration', method: 'traditional',
    imageHash: pageHash, request: snapshot,
  });
  setCleanupJobStatus(db, JOB_ID, 'READY');
  setCleanupJobStatus(db, JOB_ID, 'RUNNING');
  const candidatePng = encodeRgbaPng(PAGE_W, PAGE_H, spec.candidateRgba, spec.filters);
  const art = storeCleanupArtifact(db, dir, {
    jobId: JOB_ID, pageId: PAGE_ID, regionId: REGION_ID, role: 'clean',
    png: candidatePng,
    width: spec.dimsLie !== null ? spec.dimsLie.w : PAGE_W,
    height: spec.dimsLie !== null ? spec.dimsLie.h : PAGE_H,
    inputHash: pageHash, maskVersionId, providerId: null,
  });
  setCleanupJobStatus(db, JOB_ID, 'CANDIDATE');
  setCleanupJobStatus(db, JOB_ID, 'REVIEW_REQUIRED');
  const candidateAbs = join(dir, 'assets', 'cleanup', 'candidates', JOB_ID, `${PAGE_ID}.png`);
  if (spec.tamper) {
    const bytes = readFileSync(candidateAbs);
    bytes[bytes.length - 1] = (bytes[bytes.length - 1]! ^ 0x5a) & 0xff;
    writeFileSync(candidateAbs, bytes);
  }
  return { db, dir, dbPath, pageAbs: join(dir, pageRel), pageHash, candidateAbs, artifactId: art.id };
}

function disposeMaterialized(m: Materialized): void {
  m.db.close();
  rmSync(m.dir, { recursive: true, force: true });
}

/** نسخة عميقة من المواصف (لإعادة التشغيل الحتمية — بلا أي حالة مشتركة). */
function deepCopySpec(s: FuzzSpec): FuzzSpec {
  return {
    ...s,
    pageRgba: new Uint8Array(s.pageRgba),
    candidateRgba: new Uint8Array(s.candidateRgba),
    changedIdx: [...s.changedIdx],
    filters: [...s.filters],
    regionBBox: { ...s.regionBBox },
    regionPolygon: s.regionPolygon === null ? null : s.regionPolygon.map((p) => [p[0]!, p[1]!]),
    snapBBox: { ...s.snapBBox },
    snapPolygon: s.snapPolygon.map((p) => [p[0]!, p[1]!]),
    copyMask: s.copyMask === null ? null : { docId: s.copyMask.docId, alpha: new Uint8Array(s.copyMask.alpha) },
    protect: s.protect === null ? null : { docId: s.protect.docId, alpha: new Uint8Array(s.protect.alpha) },
    neighbor: s.neighbor === null ? null : { id: s.neighbor.id, bbox: { ...s.neighbor.bbox }, polygon: null },
    dimsLie: s.dimsLie === null ? null : { ...s.dimsLie },
  };
}

const FUZZ_INPUT: AcceptCompositionInput = { reviewer: 'user', reason: 'q10-ضباب-التركيب-الشمولي', issues: [] };

// ═══════════════════════════════════════════════════════════════════════════
// A1 — الضباب الشمولي (320 تكراراً بمولد مبذور — SEED_MAIN=20261113)
// ═══════════════════════════════════════════════════════════════════════════

const FUZZ_ITERS = 320;
const FUZZ_CODES: readonly CompositionRefusalCode[] = [
  'CANDIDATE_TAMPERED', 'COMPOSITION_DIMS_MISMATCH', 'REGION_LOCKED',
  'PROTECTED_TOUCHED', 'NEIGHBOR_LOCKED', 'COMPOSITION_OUT_OF_SCOPE',
];

describe('A1 · الضباب الشمولي لمحرك قبول التركيب — 320 تكراراً مبذورة (Q10 · FR-T5-009)', () => {
  it('fuzz-totality: 320 تكراراً — عرّافة التوأن تطابق بتّياً (كود+تفصيل أو تقريراً كاملاً)، الرفض صفر كتابة، القبول ≡ مرشح بتّياً بصفّي مراجعة وتاريخ، الحتمية كل سابع (45 إعادة)، المرآة الرباعية عبر sharp، والأصل لم يُمسّ أبداً', async () => {
    const rand = mulberry32(SEED_MAIN);
    const violations: string[] = [];
    const record = (msg: string): void => {
      if (violations.length < 25) violations.push(msg);
    };
    const codeCounts = new Map<string, number>();
    const bumpCode = (code: string): void => {
      codeCounts.set(code, (codeCounts.get(code) ?? 0) + 1);
    };
    const axisCounts: Record<string, number> = {
      polygonMode: 0, bboxOnly: 0, fractionalBBox: 0, lockedRegion: 0, copyMask: 0,
      protectDoc: 0, protectIntersecting: 0, neighborLocked: 0, neighborOverlapping: 0,
      dimsLie: 0, tampered: 0, alphaOnlyChanges: 0,
      inside: 0, 'tangent-in': 0, 'point-in': 0, 'tangent-out': 0, outside: 0, 'point-out': 0, full: 0,
    };
    const bumpAxis = (key: string): void => {
      axisCounts[key] = (axisCounts[key] ?? 0) + 1;
    };
    let accepts = 0;
    let refusals = 0;
    let reruns = 0;
    let verifyParityChecks = 0;

    for (let iter = 1; iter <= FUZZ_ITERS; iter++) {
      const spec = buildFuzzSpec(rand);
      if (spec.regionPolygon !== null) bumpAxis('polygonMode');
      else bumpAxis('bboxOnly');
      if (spec.regionBBox.x !== Math.round(spec.regionBBox.x) || spec.regionBBox.w !== Math.round(spec.regionBBox.w)) {
        bumpAxis('fractionalBBox');
      }
      if (spec.regionLocked) bumpAxis('lockedRegion');
      if (spec.copyMask !== null) bumpAxis('copyMask');
      if (spec.protect !== null) {
        bumpAxis('protectDoc');
      }
      if (spec.neighbor !== null) {
        bumpAxis('neighborLocked');
      }
      // التقاطع الفعلي (لا النية): الفروق ∩ الحماية/الجار — عدّ صدق التغطية
      const chMap = changedMapOf(spec);
      if (spec.protect !== null) {
        for (let i = 0; i < chMap.length; i++) {
          if (chMap[i] !== 0 && spec.protect.alpha[i]! >= TWIN_BOUNDS.maskAlphaThreshold) {
            bumpAxis('protectIntersecting');
            break;
          }
        }
      }
      if (spec.neighbor !== null) {
        const nbBandProbe = twinBand(PAGE_W, PAGE_H, {
          polygon: spec.neighbor.polygon,
          bboxRect: roundBox(spec.neighbor.bbox),
        });
        for (let i = 0; i < chMap.length; i++) {
          if (chMap[i] !== 0 && nbBandProbe[i] !== 0) {
            bumpAxis('neighborOverlapping');
            break;
          }
        }
      }
      if (spec.dimsLie !== null) bumpAxis('dimsLie');
      if (spec.tamper) bumpAxis('tampered');
      bumpAxis(spec.mode);
      const oracle = predictOutcome(spec, '<PENDING>');
      let alphaOnly = false;
      {
        const n = PAGE_W * PAGE_H;
        for (let i = 0; i < n; i++) {
          const o = i * 4;
          if (
            spec.pageRgba[o] === spec.candidateRgba[o]
            && spec.pageRgba[o + 1] === spec.candidateRgba[o + 1]
            && spec.pageRgba[o + 2] === spec.candidateRgba[o + 2]
            && spec.pageRgba[o + 3] !== spec.candidateRgba[o + 3]
          ) {
            alphaOnly = true;
            break;
          }
        }
      }
      if (alphaOnly) bumpAxis('alphaOnlyChanges');

      const mat = materializeSpec(spec);
      try {
        const oracleRun = predictOutcome(spec, mat.artifactId);
        if (oracle.accept !== oracleRun.accept) {
          record(`iter ${iter}: oracle instability (pending artifactId must not change the outcome)`);
          continue;
        }
        const pagePngBytes = new Uint8Array(readFileSync(mat.pageAbs));
        const candPngBytes = new Uint8Array(readFileSync(mat.candidateAbs));
        // (هـ) المرآة الرباعية — فك sharp المرجعي ≡ الخام قبل الترميز (roundtrip):
        const sharpPage = await sharpDecodeRgba(pagePngBytes);
        const sharpCand = await sharpDecodeRgba(candPngBytes);
        if (!bytesEqual(sharpPage, spec.pageRgba)) {
          record(`iter ${iter} [${spec.label}]: sharp decode of the PAGE drifted from the raw (encoder/roundtrip)`);
        }
        if (!bytesEqual(sharpCand, spec.candidateRgba)) {
          record(`iter ${iter} [${spec.label}]: sharp decode of the CANDIDATE drifted from the raw (encoder/roundtrip)`);
        }

        const before = {
          db: sha256File(mat.dbPath),
          tree: treeFingerprint(mat.dir),
          page: sha256File(mat.pageAbs),
          cand: sha256File(mat.candidateAbs),
        };

        // verifyCompositionCandidate قراءة-فقط: صفر كتابة + تطابق تام مع نتيجة القبول.
        const verify = verifyCompositionCandidate(mat.db, mat.dir, mat.artifactId);
        const afterVerify = { db: sha256File(mat.dbPath), tree: treeFingerprint(mat.dir) };
        if (afterVerify.db !== before.db || afterVerify.tree !== before.tree) {
          record(`iter ${iter} [${spec.label}]: VERIFY wrote (must be read-only)`);
        }
        verifyParityChecks++;
        if (verify.ok) {
          if (!oracleRun.accept) {
            record(`iter ${iter} [${spec.label}]: verify ACCEPTED an oracle-refused case`);
          }
        } else {
          if (oracleRun.accept) {
            record(`iter ${iter} [${spec.label}]: verify refused an oracle-accepted case`);
          } else if (verify.code !== oracleRun.code || verify.detail !== oracleRun.detail) {
            record(
              `iter ${iter} [${spec.label}]: verify ${verify.code}:${verify.detail} != oracle ${oracleRun.code}:${oracleRun.detail}`,
            );
          }
        }

        // النداء الحي — الرفض مصنَّف من رسالة الرمي.
        const injector = makeHistoryInjector();
        let result: ReturnType<typeof runCompositionAccept> | null = null;
        let threwMsg: string | null = null;
        try {
          result = runCompositionAccept(mat.db, mat.dir, mat.artifactId, FUZZ_INPUT, { writeHistory: injector.writeHistory });
        } catch (e) {
          threwMsg = e instanceof Error ? e.message : String(e);
        }

        const after = {
          db: sha256File(mat.dbPath),
          tree: treeFingerprint(mat.dir),
          page: sha256File(mat.pageAbs),
          cand: sha256File(mat.candidateAbs),
        };
        // (و) الأصل لم يُمسّ — في كل التكرارات (قبولاً ورفضاً).
        if (after.page !== before.page) record(`iter ${iter} [${spec.label}]: the ORIGINAL page file was touched`);
        if (after.cand !== before.cand) record(`iter ${iter} [${spec.label}]: the candidate file was rewritten`);

        if (threwMsg !== null) {
          refusals++;
          const code = codeFromMessage(threwMsg);
          if (code === null) {
            record(`iter ${iter} [${spec.label}]: refusal OUTSIDE the 17-union: ${threwMsg}`);
          } else {
            bumpCode(code);
            if (!oracleRun.accept) {
              if (threwMsg !== `${oracleRun.code}:${oracleRun.detail}`) {
                record(
                  `iter ${iter} [${spec.label}]: refusal "${threwMsg}" != oracle "${oracleRun.code}:${oracleRun.detail}"`,
                );
              }
            } else {
              record(`iter ${iter} [${spec.label}]: engine REFUSED an oracle-accepted case with ${code}`);
            }
          }
          // (ب) الرفض = صفر كتابة (قاعدة + شجرة).
          if (after.db !== before.db) record(`iter ${iter} [${spec.label}]: refusal WROTE to the DB file`);
          if (after.tree !== before.tree) record(`iter ${iter} [${spec.label}]: refusal WROTE to the project tree`);
          const debris = collectTmpDebris(mat.dir);
          if (debris.length > 0) record(`iter ${iter} [${spec.label}]: .tmp debris after refusal: ${debris[0]}`);
          if (injector.calls() !== 0) record(`iter ${iter} [${spec.label}]: refusal called writeHistory`);
        } else if (result !== null) {
          accepts++;
          if (!oracleRun.accept) {
            record(`iter ${iter} [${spec.label}]: engine ACCEPTED an oracle-refused case (${oracleRun.code})`);
          } else {
            // (هـ) التقرير كاملاً (عدا معرف المصنوع المولَّد من المتجر) ≡ العرّافة.
            const got = { ...result.report, artifactId: '<ART>' };
            const want = { ...oracleRun.report, artifactId: '<ART>' };
            if (stableStringify(got) !== stableStringify(want)) {
              record(
                `iter ${iter} [${spec.label}]: report ${JSON.stringify(got)} != oracle ${JSON.stringify(want)}`,
              );
            }
          }
          // (ج) قبول نظيف: خارج صفر + هوية مثبتة + ملف المقبول ≡ المرشح بتّياً.
          if (result.report.outsidePx !== 0) record(`iter ${iter} [${spec.label}]: accepted with outsidePx != 0`);
          if (result.report.identityProven !== true) record(`iter ${iter} [${spec.label}]: identityProven false`);
          if (result.previousAcceptedArtifactId !== null) {
            record(`iter ${iter} [${spec.label}]: previousAcceptedArtifactId must be null on a fresh project`);
          }
          const acceptedAbs = join(mat.dir, 'assets', 'cleanup', 'accepted', PAGE_ID, `${mat.artifactId}.png`);
          if (!existsSync(acceptedAbs)) {
            record(`iter ${iter} [${spec.label}}: accepted file missing`);
          } else if (!bytesEqual(new Uint8Array(readFileSync(acceptedAbs)), new Uint8Array(readFileSync(mat.candidateAbs)))) {
            record(`iter ${iter} [${spec.label}]: accepted file != candidate bytes`);
          }
          const reviews = listCleanupReviews(mat.db, mat.artifactId);
          if (reviews.length !== 1 || reviews[0]!.decision !== 'ACCEPTED' || reviews[0]!.reviewer !== 'user') {
            record(`iter ${iter} [${spec.label}]: review row missing/wrong (${reviews.length} rows)`);
          }
          const histRow = mat.db
            .prepare(`SELECT kind, payload, inverse FROM history WHERE page_id = ? AND kind = 'cleanup:accept'`)
            .get(PAGE_ID) as { kind: string; payload: string; inverse: string } | undefined;
          if (histRow === undefined) {
            record(`iter ${iter} [${spec.label}]: history row kind='cleanup:accept' missing`);
          } else {
            const payload = JSON.parse(histRow.payload) as { artifactId?: string; report?: { outsidePx?: number } };
            const inverse = JSON.parse(histRow.inverse) as { previousAcceptedArtifactId?: string | null };
            if (payload.artifactId !== mat.artifactId) {
              record(`iter ${iter} [${spec.label}]: history payload artifactId mismatch`);
            }
            if (payload.report === undefined || payload.report.outsidePx !== 0) {
              record(`iter ${iter} [${spec.label}]: history payload report missing/bad`);
            }
            if (inverse.previousAcceptedArtifactId !== null) {
              record(`iter ${iter} [${spec.label}]: history inverse previousAccepted must be null`);
            }
          }
          if (injector.calls() !== 1) {
            record(`iter ${iter} [${spec.label}]: writeHistory called ${injector.calls()} times (must be exactly 1)`);
          }
          const debris = collectTmpDebris(mat.dir);
          if (debris.length > 0) record(`iter ${iter} [${spec.label}]: .tmp debris after accept: ${debris[0]}`);
        } else {
          record(`iter ${iter} [${spec.label}]: no result and no throw — impossible state`);
        }

        // (د) الحتمية — كل تكرار سابع: إعادة تشغيل كاملة بنسخة عميقة فوق مشروع جديد.
        if (iter % 7 === 0) {
          reruns++;
          const spec2 = deepCopySpec(spec);
          const mat2 = materializeSpec(spec2);
          try {
            const oracle2 = predictOutcome(spec2, mat2.artifactId);
            const injector2 = makeHistoryInjector();
            let result2: ReturnType<typeof runCompositionAccept> | null = null;
            let threwMsg2: string | null = null;
            try {
              result2 = runCompositionAccept(mat2.db, mat2.dir, mat2.artifactId, FUZZ_INPUT, { writeHistory: injector2.writeHistory });
            } catch (e) {
              threwMsg2 = e instanceof Error ? e.message : String(e);
            }
            if (threwMsg2 !== null && threwMsg !== null) {
              const norm1 = threwMsg.replace(mat.artifactId, '<ART>');
              const norm2 = threwMsg2.replace(mat2.artifactId, '<ART>');
              if (norm1 !== norm2) {
                record(`iter ${iter} [${spec.label}]: re-run refusal "${norm2}" != "${norm1}"`);
              }
            } else if (threwMsg2 !== null || threwMsg !== null) {
              record(`iter ${iter} [${spec.label}]: re-run outcome kind drifted (accept/refuse)`);
            } else if (result !== null && result2 !== null) {
              const g1 = { ...result.report, artifactId: '<ART>' };
              const g2 = { ...result2.report, artifactId: '<ART>' };
              if (stableStringify(g1) !== stableStringify(g2)) {
                record(`iter ${iter} [${spec.label}]: re-run report drifted`);
              }
              const acc1 = join(mat.dir, 'assets', 'cleanup', 'accepted', PAGE_ID, `${mat.artifactId}.png`);
              const acc2 = join(mat2.dir, 'assets', 'cleanup', 'accepted', PAGE_ID, `${mat2.artifactId}.png`);
              if (existsSync(acc1) && existsSync(acc2)) {
                if (sha256File(acc1) !== sha256File(acc2)) {
                  record(`iter ${iter} [${spec.label}]: re-run accepted-file sha drifted`);
                }
              } else {
                record(`iter ${iter} [${spec.label}]: re-run accepted-file presence drifted`);
              }
              if (result2.review.decision !== result.review.decision) {
                record(`iter ${iter} [${spec.label}]: re-run review decision drifted`);
              }
              if (oracle2.accept !== oracleRun.accept) {
                record(`iter ${iter} [${spec.label}]: oracle self-drift on deep copy`);
              }
            }
          } finally {
            disposeMaterialized(mat2);
          }
        }
      } finally {
        disposeMaterialized(mat);
      }
    }

    expect(violations, `ضباب الشمولي — أول انتهاك: ${violations[0] ?? 'لا شيء'}`).toEqual([]);
    // صدق التغطية — الأكواد الستة التي يضمنها التصميم اشتعلت كلها ≥ مرة:
    for (const code of FUZZ_CODES) {
      expect(codeCounts.get(code) ?? 0, `كود ${code} لم يشتعل`).toBeGreaterThan(0);
    }
    expect(accepts).toBeGreaterThan(0);
    expect(refusals).toBeGreaterThan(0);
    expect(reruns).toBe(45); // floor(320/7)
    expect(verifyParityChecks).toBe(FUZZ_ITERS);
    // كل محور مُمارَس فعلاً:
    for (const [axis, count] of Object.entries(axisCounts)) {
      expect(count, `المحور ${axis} لم يُمارَس`).toBeGreaterThan(0);
    }
    console.log(
      `[Q10-A1] ${FUZZ_ITERS} تكراراً (+${reruns} إعادة حتمية): قبول=${accepts} رفض=${refusals} ` +
        `الأكواد=${JSON.stringify(Object.fromEntries(codeCounts))} المحاور=${JSON.stringify(axisCounts)}`,
    );
    // غلاف أداء لا دلالة (سابقة تصحيح lint في الطور 12): عدّاء Windows ثنائي النواة يبطئ عائلة
    // «مادة SQLite+PNG+sha256+حذف شجري لكل تكرار» 10–19x (composition-core 17.8x · cleanup-migration
    // 19.2x — مقيسة من سجلّي عدّاءي 94b5966)؛ هذا الضباب قُتل عند 300s هناك (run 43108843823) بينما
    // Linux-CI يُنهي الملف كاملاً في 16.4s وإخوته الـ19 في الملف نفسه خضر. 900s تغطي المدى المقدّر
    // ~300–550s بهامش ≥1.6x دون أي تغيير دلالي (نفس 320 تكراراً + 45 إعادة حتمية + كل المرايا).
  }, 900000);

  it('entry-invalid-zero-write: مدخل فاسد يُرمى قبل أي لمس للقاعدة — COMPOSITION_INVALID مصنَّفاً بترتيب المدقق المجمد، وبصمة القاعدة+الشجرة قبل≡بعد لكل نداء', () => {
    const mat = materializeSpec(buildHonestSpec());
    // المدخلات الفاسدة تُبنى خارج أنواع الواجهة عمداً (تخطي المدقق النوعي هو
    // وجه الهجوم) ثم تمرّر كما هي — مرآة عائلة INVALID في P10/P11/P12.
    const asInput = (v: unknown): AcceptCompositionInput => v as AcceptCompositionInput;
    try {
      const probes: Array<{ input: AcceptCompositionInput; artifactId: string; want: string }> = [
        {
          input: asInput({ reviewer: 'user', reason: null, issues: [] }),
          artifactId: 'bad id!',
          want: 'COMPOSITION_INVALID:ARTIFACT_ID_INVALID@artifactId',
        },
        {
          input: asInput({ reviewer: 'root', reason: null, issues: [] }),
          artifactId: mat.artifactId,
          want: 'COMPOSITION_INVALID:REVIEWER_INVALID@reviewer',
        },
        {
          input: asInput({ reviewer: 'user', reason: 'x'.repeat(2001), issues: [] }),
          artifactId: mat.artifactId,
          want: 'COMPOSITION_INVALID:REASON_INVALID@reason',
        },
        {
          input: asInput({ reviewer: 'user', reason: null, issues: [{ kind: 'nope', severity: 'info', note: null }] }),
          artifactId: mat.artifactId,
          want: 'COMPOSITION_INVALID:ISSUES_INVALID@issues.kind',
        },
        {
          // ترتيب المدقق: artifactId قبل reviewer (كلاهما فاسد ⇒ الأول يفوز)
          input: asInput({ reviewer: 'root', reason: null, issues: [] }),
          artifactId: 'also bad!!',
          want: 'COMPOSITION_INVALID:ARTIFACT_ID_INVALID@artifactId',
        },
      ];
      for (const probe of probes) {
        const before = { db: sha256File(mat.dbPath), tree: treeFingerprint(mat.dir) };
        expect(() =>
          runCompositionAccept(mat.db, mat.dir, probe.artifactId, probe.input, { writeHistory: makeHistoryInjector().writeHistory }),
        ).toThrow(probe.want);
        const after = { db: sha256File(mat.dbPath), tree: treeFingerprint(mat.dir) };
        expect(after.db).toBe(before.db);
        expect(after.tree).toBe(before.tree);
      }
      expect(sha256File(mat.pageAbs)).toBe(mat.pageHash);
    } finally {
      disposeMaterialized(mat);
    }
  });
});

// ── مواد القنابل: حالة أمينة أساسية + مفاتيح تحوير ──────────────────────────

function honestPageRgba(blobsInsideBand: boolean): Uint8Array {
  const rgba = new Uint8Array(PAGE_W * PAGE_H * 4);
  for (let i = 0; i < PAGE_W * PAGE_H; i++) {
    rgba[i * 4] = 232;
    rgba[i * 4 + 1] = 232;
    rgba[i * 4 + 2] = 232;
    rgba[i * 4 + 3] = 255;
  }
  if (blobsInsideBand) {
    for (const rect of [{ x: 24, y: 20, w: 10, h: 6 }, { x: 40, y: 30, w: 8, h: 8 }]) {
      for (let y = rect.y; y < rect.y + rect.h; y++) {
        for (let x = rect.x; x < rect.x + rect.w; x++) {
          const o = (y * PAGE_W + x) * 4;
          rgba[o] = 40;
          rgba[o + 1] = 90;
          rgba[o + 2] = 200;
          rgba[o + 3] = 255;
        }
      }
    }
  }
  return rgba;
}

/** مواصف أمينة أساسية: منطقة bbox {16,12,48,36} وتغيير كامل النطاق ⇒ قبول نظيف. */
function buildHonestSpec(): FuzzSpec {
  const pageRgba = honestPageRgba(false);
  const candidateRgba = new Uint8Array(pageRgba);
  const changedIdx: number[] = [];
  for (let y = BASE_REGION.y; y < BASE_REGION.y + BASE_REGION.h; y++) {
    for (let x = BASE_REGION.x; x < BASE_REGION.x + BASE_REGION.w; x++) {
      const o = (y * PAGE_W + x) * 4;
      candidateRgba[o] = 140;
      candidateRgba[o + 1] = 140;
      candidateRgba[o + 2] = 140;
      candidateRgba[o + 3] = 255;
      changedIdx.push(y * PAGE_W + x);
    }
  }
  return {
    label: 'honest-base',
    pageRgba,
    candidateRgba,
    changedIdx,
    filters: [0],
    regionBBox: { ...BASE_REGION },
    regionPolygon: null,
    regionLocked: false,
    snapBBox: { ...BASE_REGION },
    snapPolygon: [],
    snapLocked: false,
    copyMask: null,
    protect: null,
    neighbor: null,
    dimsLie: null,
    tamper: false,
    mode: 'inside',
  };
}

interface BombKnobs {
  candidatePng?: Uint8Array;               // بايتات مرشح بديلة (قنابل PNG/الأصناف الغريبة)
  pageRgba?: Uint8Array;                   // خامة الصفحة البديلة (الأصناف الغريبة تبني صفحتها)
  recordW?: number;                        // أبعاد مسجلة (مفكوك≠مسجل)
  recordH?: number;
  promoteReview?: boolean;                 // default true
  ghostArtifact?: boolean;                 // حذف صف المصنوع بعد التخزين
  ghostRegion?: boolean;                   // حذف صف المنطقة بعد التخزين
  artifactMime?: string;                   // UPDATE mime
  artifactW?: number;                      // UPDATE width/height بعد التخزين
  artifactH?: number;
  tamperPage?: boolean;                    // قلب بايت بملف الصفحة (مرساة متقادمة)
  attachCopyMask?: { w: number; h: number }; // قناع نسخة بأبعاد معطاة (قد تخالف الصفحة)
  deleteMaskVersion?: boolean;             // حذف صف النسخة بعد التخزين
  protectRect?: BandRect;                  // مستند protect بمستطيل ألفا معلوم
  protectGarbage?: boolean;                // مستند protect بPNG خردة
  neighborRect?: BandRect;                 // جار مقفل بمستطيل معلوم
  neighborBadGeometry?: boolean;           // جار مقفل بهندسة JSON فاسدة
  snapshotRaw?: string;                    // طلب خام غير قابل للJSON.parse
  change?: 'band-full' | 'row12' | 'outside5' | 'none'; // شكل تغيير المرشح (default band-full)
}

interface BombFixture {
  db: Database.Database;
  dir: string;
  dbPath: string;
  pageAbs: string;
  pageHash: string;
  candidateAbs: string;
  artifactId: string;
  maskVersionId: string | null;
  dispose: () => void;
}

/** تأسيس مشروع القنابل — الحالة الأمينة + مفتاح تحوير واحد (أو أكثر) قبل النداء. */
function setupBombCase(knobs: BombKnobs = {}): BombFixture {
  const pageRgba = knobs.pageRgba ?? honestPageRgba(false);
  // المرشح الافتراضي: النطاق كاملاً بلون مغاير (تغيير 48×36 داخل النطاق حصراً)
  let candidateRgba = new Uint8Array(pageRgba);
  for (let y = BASE_REGION.y; y < BASE_REGION.y + BASE_REGION.h; y++) {
    for (let x = BASE_REGION.x; x < BASE_REGION.x + BASE_REGION.w; x++) {
      const o = (y * PAGE_W + x) * 4;
      candidateRgba[o] = 140;
      candidateRgba[o + 1] = 140;
      candidateRgba[o + 2] = 140;
      candidateRgba[o + 3] = 255;
    }
  }
  if (knobs.change === 'row12') {
    candidateRgba = new Uint8Array(pageRgba);
    for (let x = 20; x < 32; x++) {
      const o = (20 * PAGE_W + x) * 4;
      candidateRgba[o] = 10;
      candidateRgba[o + 1] = 10;
      candidateRgba[o + 2] = 10;
      candidateRgba[o + 3] = 255;
    }
  } else if (knobs.change === 'outside5') {
    candidateRgba = new Uint8Array(pageRgba);
    for (let x = 70; x < 75; x++) {
      const o = (60 * PAGE_W + x) * 4;
      candidateRgba[o] = 10;
      candidateRgba[o + 1] = 10;
      candidateRgba[o + 2] = 10;
      candidateRgba[o + 3] = 255;
    }
  } else if (knobs.change === 'none') {
    candidateRgba = new Uint8Array(pageRgba);
  }

  const dir = mkdtempSync(join(tmpdir(), 'q10-bomb-'));
  mkdirSync(join(dir, 'pages'), { recursive: true });
  const pagePng = encodeRgbaPng(PAGE_W, PAGE_H, pageRgba, [0]);
  const pageRel = 'pages/page.png';
  writeFileSync(join(dir, pageRel), pagePng);
  const dbPath = join(dir, 'project.db');
  const db = new Database(dbPath);
  db.exec(SCHEMA_SQL);
  db.prepare('INSERT INTO chapters (id, title, sort_order, mode) VALUES (?, ?, 0, NULL)').run(CHAPTER_ID, 'Q10 قنابل');
  const pageHash = sha256Bytes(pagePng);
  db.prepare(
    'INSERT INTO pages (id, chapter_id, sort_order, file_name, original_path, width, height, hash, mode, status) ' +
      'VALUES (?, ?, 0, ?, ?, ?, ?, ?, NULL, ?)',
  ).run(PAGE_ID, CHAPTER_ID, 'page.png', pageRel, PAGE_W, PAGE_H, pageHash, 'imported');
  db.prepare(
    'INSERT INTO regions (id, page_id, type, bbox, polygon, direction, script, orientation, language, bubble_id, confidence, locked, edit_status, proc_status) ' +
      "VALUES (?, ?, 'sfx', ?, NULL, 'rtl', 'arabic', 'horizontal', 'ar', NULL, 0.9, 0, 'new', 'pending')",
  ).run(REGION_ID, PAGE_ID, JSON.stringify(BASE_REGION));
  if (knobs.neighborRect !== undefined) {
    db.prepare(
      'INSERT INTO regions (id, page_id, type, bbox, polygon, direction, script, orientation, language, bubble_id, confidence, locked, edit_status, proc_status) ' +
        "VALUES ('rg-nb', ?, 'sfx', ?, NULL, 'rtl', 'arabic', 'horizontal', 'ar', NULL, 0.9, 1, 'new', 'pending')",
    ).run(PAGE_ID, JSON.stringify(knobs.neighborRect));
  }
  if (knobs.neighborBadGeometry === true) {
    db.prepare(
      'INSERT INTO regions (id, page_id, type, bbox, polygon, direction, script, orientation, language, bubble_id, confidence, locked, edit_status, proc_status) ' +
        "VALUES ('rg-nb', ?, 'sfx', ?, ?, 'rtl', 'arabic', 'horizontal', 'ar', NULL, 0.9, 1, 'new', 'pending')",
    ).run(PAGE_ID, '###uh-oh###', '[[not even json');
  }

  let maskVersionId: string | null = null;
  if (knobs.attachCopyMask !== undefined) {
    const mw = knobs.attachCopyMask.w;
    const mh = knobs.attachCopyMask.h;
    const alpha = new Uint8Array(mw * mh);
    for (let y = 4; y < Math.min(mh, 20); y++) {
      for (let x = 4; x < Math.min(mw, 24); x++) alpha[y * mw + x] = 255;
    }
    insertMaskDocument(db, {
      id: 'mdoc-q10-copy', pageId: PAGE_ID, regionId: REGION_ID, kind: 'clean',
      imageHash: pageHash, width: mw, height: mh,
    });
    const ver = insertMaskVersion(db, dir, {
      documentId: 'mdoc-q10-copy', version: 1,
      png: encodeAlphaMaskPng(mw, mh, alpha),
      width: mw, height: mh,
      sourceImageHash: pageHash, sourceWidth: mw, sourceHeight: mh,
      strokes: [], paintedPx: 256, author: 'user',
    });
    maskVersionId = ver.id;
  }
  if (knobs.protectRect !== undefined) {
    const r = knobs.protectRect;
    const alpha = new Uint8Array(PAGE_W * PAGE_H);
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) alpha[y * PAGE_W + x] = 255;
    }
    insertMaskDocument(db, {
      id: 'mdoc-q10-protect', pageId: PAGE_ID, regionId: REGION_ID, kind: 'protect',
      imageHash: pageHash, width: PAGE_W, height: PAGE_H,
    });
    insertMaskVersion(db, dir, {
      documentId: 'mdoc-q10-protect', version: 1,
      png: encodeAlphaMaskPng(PAGE_W, PAGE_H, alpha),
      width: PAGE_W, height: PAGE_H,
      sourceImageHash: pageHash, sourceWidth: PAGE_W, sourceHeight: PAGE_H,
      strokes: [], paintedPx: r.w * r.h, author: 'user',
    });
  }
  if (knobs.protectGarbage === true) {
    insertMaskDocument(db, {
      id: 'mdoc-q10-protect', pageId: PAGE_ID, regionId: REGION_ID, kind: 'protect',
      imageHash: pageHash, width: PAGE_W, height: PAGE_H,
    });
    insertMaskVersion(db, dir, {
      documentId: 'mdoc-q10-protect', version: 1,
      png: new Uint8Array(Buffer.from('GARBAGE — ليس ملف PNG إطلاقاً (قنبلة Q10)')),
      width: PAGE_W, height: PAGE_H,
      sourceImageHash: pageHash, sourceWidth: PAGE_W, sourceHeight: PAGE_H,
      strokes: [], paintedPx: 1, author: 'user',
    });
  }

  const snapshot: Record<string, unknown> = {
    zone: 'region',
    regionId: REGION_ID,
    regionType: 'sfx',
    bbox: { ...BASE_REGION },
    polygon: null,
    locked: false,
    maskDocumentId: knobs.attachCopyMask !== undefined ? 'mdoc-q10-copy' : null,
    maskVersion: knobs.attachCopyMask !== undefined ? 1 : null,
    bounds: { ...TWIN_BOUNDS },
    engineVersion: COMPOSITION_ENGINE_VERSION,
    method: 'traditional',
  };
  if (knobs.snapshotRaw !== undefined) {
    insertCleanupJob(db, {
      id: JOB_ID, projectId: 'prj-q10', pageId: PAGE_ID, scope: 'region',
      regionIds: [REGION_ID], intent: 'background-restoration', method: 'traditional',
      imageHash: pageHash,
    });
    db.prepare(`UPDATE cleanup_jobs SET request = ? WHERE id = ?`).run(knobs.snapshotRaw, JOB_ID);
  } else {
    insertCleanupJob(db, {
      id: JOB_ID, projectId: 'prj-q10', pageId: PAGE_ID, scope: 'region',
      regionIds: [REGION_ID], intent: 'background-restoration', method: 'traditional',
      imageHash: pageHash, request: snapshot,
    });
  }
  setCleanupJobStatus(db, JOB_ID, 'READY');
  setCleanupJobStatus(db, JOB_ID, 'RUNNING');
  const candidatePng = knobs.candidatePng ?? encodeRgbaPng(PAGE_W, PAGE_H, candidateRgba, [0]);
  const art = storeCleanupArtifact(db, dir, {
    jobId: JOB_ID, pageId: PAGE_ID, regionId: REGION_ID, role: 'clean',
    png: candidatePng,
    width: knobs.recordW ?? PAGE_W,
    height: knobs.recordH ?? PAGE_H,
    inputHash: pageHash, maskVersionId, providerId: null,
  });
  setCleanupJobStatus(db, JOB_ID, 'CANDIDATE');
  if (knobs.promoteReview ?? true) setCleanupJobStatus(db, JOB_ID, 'REVIEW_REQUIRED');

  if (knobs.ghostArtifact === true) db.prepare('DELETE FROM cleanup_artifacts WHERE id = ?').run(art.id);
  if (knobs.ghostRegion === true) db.prepare('DELETE FROM regions WHERE id = ?').run(REGION_ID);
  if (knobs.artifactMime !== undefined) {
    db.prepare('UPDATE cleanup_artifacts SET mime = ? WHERE id = ?').run(knobs.artifactMime, art.id);
  }
  if (knobs.artifactW !== undefined) {
    db.prepare('UPDATE cleanup_artifacts SET width = ? WHERE id = ?').run(knobs.artifactW, art.id);
  }
  if (knobs.artifactH !== undefined) {
    db.prepare('UPDATE cleanup_artifacts SET height = ? WHERE id = ?').run(knobs.artifactH, art.id);
  }
  if (knobs.deleteMaskVersion === true && art.maskVersionId !== null) {
    db.prepare('DELETE FROM mask_versions WHERE id = ?').run(art.maskVersionId);
  }
  if (knobs.tamperPage === true) {
    const pb = readFileSync(join(dir, pageRel));
    pb[pb.length - 1] = (pb[pb.length - 1]! ^ 0x5a) & 0xff;
    writeFileSync(join(dir, pageRel), pb);
  }

  return {
    db,
    dir,
    dbPath,
    pageAbs: join(dir, pageRel),
    pageHash,
    candidateAbs: join(dir, 'assets', 'cleanup', 'candidates', JOB_ID, `${PAGE_ID}.png`),
    artifactId: art.id,
    maskVersionId: art.maskVersionId,
    dispose: () => {
      db.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

/** نداء قبول + تحرّي رفض مصنَّف بصفر كتابة (بصمة قاعدة+شجرة+صفحة قبل≡بعد). */
function expectRefusalZeroWrite(f: BombFixture, wantExact: string): void {
  const before = { db: sha256File(f.dbPath), tree: treeFingerprint(f.dir), page: sha256File(f.pageAbs) };
  expect(() =>
    runCompositionAccept(f.db, f.dir, f.artifactId, FUZZ_INPUT, { writeHistory: makeHistoryInjector().writeHistory }),
  ).toThrow(wantExact);
  const after = { db: sha256File(f.dbPath), tree: treeFingerprint(f.dir), page: sha256File(f.pageAbs) };
  expect(after.db).toBe(before.db);
  expect(after.tree).toBe(before.tree);
  expect(after.page).toBe(before.page);
  expect(collectTmpDebris(f.dir)).toEqual([]);
}

// ═══════════════════════════════════════════════════════════════════════════
// A2 — سباقات التزامن (نمط bubble-adversarial A7 — قبولان/ثلاثة متزامنة)
// ═══════════════════════════════════════════════════════════════════════════

interface RaceArmDef {
  tag: string;
  pageId: string;
  role: 'clean' | 'repair' | 'mask';
}

interface RaceProject {
  db: Database.Database;
  dir: string;
  pageAbs: Record<string, string>;
  pageSha: Record<string, string>;
  arms: Array<{ tag: string; pageId: string; role: string; jobId: string; artifactId: string; candidateAbs: string }>;
  dispose: () => void;
}

/** مشروع متعدد الأذرع: صفحة لكل pageId مميز + منطقة + مهمة بدورة كاملة + مصنوع بكل ذراع. */
function setupRaceProject(defs: RaceArmDef[]): RaceProject {
  const dir = mkdtempSync(join(tmpdir(), 'q10-race-'));
  mkdirSync(join(dir, 'pages'), { recursive: true });
  const dbPath = join(dir, 'project.db');
  const db = new Database(dbPath);
  db.exec(SCHEMA_SQL);
  db.prepare('INSERT INTO chapters (id, title, sort_order, mode) VALUES (?, ?, 0, NULL)').run(CHAPTER_ID, 'Q10 سباقات');
  const pageAbs: Record<string, string> = {};
  const pageSha: Record<string, string> = {};
  const arms: RaceProject['arms'] = [];
  const pageIds = [...new Set(defs.map((d) => d.pageId))];
  for (const pageId of pageIds) {
    const pageRgba = honestPageRgba(false);
    const candRgba = new Uint8Array(pageRgba);
    for (let y = BASE_REGION.y; y < BASE_REGION.y + BASE_REGION.h; y++) {
      for (let x = BASE_REGION.x; x < BASE_REGION.x + BASE_REGION.w; x++) {
        const o = (y * PAGE_W + x) * 4;
        candRgba[o] = 140;
        candRgba[o + 1] = 140;
        candRgba[o + 2] = 140;
        candRgba[o + 3] = 255;
      }
    }
    const png = encodeRgbaPng(PAGE_W, PAGE_H, pageRgba, [0]);
    const rel = `pages/${pageId}.png`;
    writeFileSync(join(dir, rel), png);
    const pageHash = sha256Bytes(png);
    db.prepare(
      'INSERT INTO pages (id, chapter_id, sort_order, file_name, original_path, width, height, hash, mode, status) ' +
        'VALUES (?, ?, 0, ?, ?, ?, ?, ?, NULL, ?)',
    ).run(pageId, CHAPTER_ID, `${pageId}.png`, rel, PAGE_W, PAGE_H, pageHash, 'imported');
    db.prepare(
      'INSERT INTO regions (id, page_id, type, bbox, polygon, direction, script, orientation, language, bubble_id, confidence, locked, edit_status, proc_status) ' +
        "VALUES (?, ?, 'sfx', ?, NULL, 'rtl', 'arabic', 'horizontal', 'ar', NULL, 0.9, 0, 'new', 'pending')",
    ).run(`${pageId}:rg`, pageId, JSON.stringify(BASE_REGION));
    pageAbs[pageId] = join(dir, rel);
    pageSha[pageId] = pageHash;
    // كل ذراع فوق هذه الصفحة: مهمة ومصنوع مستقلان
    for (const def of defs.filter((d) => d.pageId === pageId)) {
      const jobId = `job-${def.tag}`;
      insertCleanupJob(db, {
        id: jobId, projectId: 'prj-q10', pageId, scope: 'region',
        regionIds: [`${pageId}:rg`], intent: 'background-restoration', method: 'traditional',
        imageHash: pageHash,
        request: {
          zone: 'region', regionId: `${pageId}:rg`, regionType: 'sfx',
          bbox: { ...BASE_REGION }, polygon: null, locked: false,
          maskDocumentId: null, maskVersion: null, bounds: { ...TWIN_BOUNDS },
          engineVersion: COMPOSITION_ENGINE_VERSION, method: 'traditional',
        },
      });
      setCleanupJobStatus(db, jobId, 'READY');
      setCleanupJobStatus(db, jobId, 'RUNNING');
      const art = storeCleanupArtifact(db, dir, {
        jobId, pageId, regionId: `${pageId}:rg`, role: def.role,
        png: encodeRgbaPng(PAGE_W, PAGE_H, candRgba, [0]),
        width: PAGE_W, height: PAGE_H, inputHash: pageHash, maskVersionId: null, providerId: null,
      });
      setCleanupJobStatus(db, jobId, 'CANDIDATE');
      setCleanupJobStatus(db, jobId, 'REVIEW_REQUIRED');
      arms.push({
        tag: def.tag,
        pageId,
        role: def.role,
        jobId,
        artifactId: art.id,
        candidateAbs: join(dir, 'assets', 'cleanup', 'candidates', jobId, `${pageId}.png`),
      });
    }
  }
  return {
    db,
    dir,
    pageAbs,
    pageSha,
    arms,
    dispose: () => {
      db.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

describe('A2 · سباقات التزامن — قبولات متزامنة عبر Promise.all (Q10 · مرآة bubble-adversarial A7)', () => {
  it('race-pair-separate-pages: قبولان متزامنان فوق صفحتين منفصلتين في مشروع واحد — كلاهما يستقر مقبولاً، المعرفات والمسارات مميزة، لا حطام .tmp، والصفحتان لم تُمسّا', async () => {
    const proj = setupRaceProject([
      { tag: 'a', pageId: 'pg-a', role: 'clean' },
      { tag: 'b', pageId: 'pg-b', role: 'clean' },
    ]);
    try {
      const unhandled: unknown[] = [];
      const onUnhandled = (reason: unknown): void => {
        unhandled.push(reason);
      };
      process.on('unhandledRejection', onUnhandled);
      const injector = makeHistoryInjector();
      const callAccept = async (artifactId: string): Promise<ReturnType<typeof runCompositionAccept>> => {
        await Promise.resolve(); // حدّ المهام الدقيقة — السباق عند حدود الاستقرار
        return runCompositionAccept(proj.db, proj.dir, artifactId, FUZZ_INPUT, { writeHistory: injector.writeHistory });
      };
      let results: Array<ReturnType<typeof runCompositionAccept>>;
      try {
        results = await Promise.all([callAccept(proj.arms[0]!.artifactId), callAccept(proj.arms[1]!.artifactId)]);
      } finally {
        process.off('unhandledRejection', onUnhandled);
      }
      expect(unhandled).toEqual([]);
      expect(results).toHaveLength(2);
      for (const r of results) {
        expect(r.review.decision).toBe('ACCEPTED');
        expect(r.report.outsidePx).toBe(0);
        expect(r.report.identityProven).toBe(true);
        expect(r.previousAcceptedArtifactId).toBeNull();
      }
      // المعرفات والمسارات جميعها مميزة
      expect(new Set(proj.arms.map((a) => a.jobId)).size).toBe(2);
      expect(new Set(proj.arms.map((a) => a.artifactId)).size).toBe(2);
      expect(new Set(proj.arms.map((a) => a.candidateAbs)).size).toBe(2);
      expect(new Set(results.map((r) => r.report.artifactId)).size).toBe(2);
      // ملفات المقبولين موجودة ≡ مرشحيهما بتّياً
      for (const arm of proj.arms) {
        const acc = join(proj.dir, 'assets', 'cleanup', 'accepted', arm.pageId, `${arm.artifactId}.png`);
        expect(existsSync(acc)).toBe(true);
        expect(bytesEqual(new Uint8Array(readFileSync(acc)), new Uint8Array(readFileSync(arm.candidateAbs)))).toBe(true);
        // حيّ ACCEPTED واحد حصراً لكل (صفحة، دور)
        const live = proj.db
          .prepare(
            `SELECT COUNT(*) AS c FROM cleanup_artifacts WHERE page_id = ? AND role = ? AND UPPER(status) = 'ACCEPTED' AND superseded_by IS NULL`,
          )
          .get(arm.pageId, arm.role) as { c: number };
        expect(live.c).toBe(1);
      }
      expect(injector.calls()).toBe(2);
      expect(collectTmpDebris(proj.dir)).toEqual([]);
      expect(sha256File(proj.pageAbs['pg-a']!)).toBe(proj.pageSha['pg-a']!);
      expect(sha256File(proj.pageAbs['pg-b']!)).toBe(proj.pageSha['pg-b']!);
    } finally {
      proj.dispose();
    }
  }, 60000);

  it('race-triple-same-page-three-roles: ثلاثة قبولات متزامنة فوق صفحة واحدة بأدوار clean/repair/mask — الثلاثة تستقر مقبولة، ثلاثة أحياء ACCEPTED (واحد لكل دور)، لا تصادم ولا حطام', async () => {
    const proj = setupRaceProject([
      { tag: 'c1', pageId: 'pg-x', role: 'clean' },
      { tag: 'c2', pageId: 'pg-x', role: 'repair' },
      { tag: 'c3', pageId: 'pg-x', role: 'mask' },
    ]);
    try {
      const unhandled: unknown[] = [];
      const onUnhandled = (reason: unknown): void => {
        unhandled.push(reason);
      };
      process.on('unhandledRejection', onUnhandled);
      const injector = makeHistoryInjector();
      const callAccept = async (artifactId: string): Promise<ReturnType<typeof runCompositionAccept>> => {
        await Promise.resolve();
        return runCompositionAccept(proj.db, proj.dir, artifactId, FUZZ_INPUT, { writeHistory: injector.writeHistory });
      };
      let results: Array<ReturnType<typeof runCompositionAccept>>;
      try {
        results = await Promise.all([
          callAccept(proj.arms[0]!.artifactId),
          callAccept(proj.arms[1]!.artifactId),
          callAccept(proj.arms[2]!.artifactId),
        ]);
      } finally {
        process.off('unhandledRejection', onUnhandled);
      }
      expect(unhandled).toEqual([]);
      expect(results).toHaveLength(3);
      expect(new Set(proj.arms.map((a) => a.jobId)).size).toBe(3);
      expect(new Set(proj.arms.map((a) => a.artifactId)).size).toBe(3);
      expect(new Set(proj.arms.map((a) => a.candidateAbs)).size).toBe(3);
      for (const r of results) {
        expect(r.review.decision).toBe('ACCEPTED');
        expect(r.report.outsidePx).toBe(0);
        expect(r.previousAcceptedArtifactId).toBeNull(); // أدوار مختلفة — لا إزاحة
      }
      for (const role of ['clean', 'repair', 'mask'] as const) {
        const live = proj.db
          .prepare(
            `SELECT COUNT(*) AS c FROM cleanup_artifacts WHERE page_id = ? AND role = ? AND UPPER(status) = 'ACCEPTED' AND superseded_by IS NULL`,
          )
          .get('pg-x', role) as { c: number };
        expect(live.c, `role ${role}`).toBe(1);
      }
      expect(injector.calls()).toBe(3);
      expect(collectTmpDebris(proj.dir)).toEqual([]);
      expect(sha256File(proj.pageAbs['pg-x']!)).toBe(proj.pageSha['pg-x']!);
    } finally {
      proj.dispose();
    }
  }, 60000);

  it('race-same-role-pair-one-live: زوج قبولات متزامنة على نفس (page,role) — كلاهما يستقر، وبعد الاستقرار حيّ ACCEPTED واحد حصراً (الفهرس الجزئي) مع إزاحة الأول بسلسلة superseded_by وpreviousAcceptedArtifactId', async () => {
    const proj = setupRaceProject([
      { tag: 's1', pageId: 'pg-y', role: 'clean' },
      { tag: 's2', pageId: 'pg-y', role: 'clean' },
    ]);
    try {
      const unhandled: unknown[] = [];
      const onUnhandled = (reason: unknown): void => {
        unhandled.push(reason);
      };
      process.on('unhandledRejection', onUnhandled);
      const injector = makeHistoryInjector();
      const callAccept = async (artifactId: string): Promise<ReturnType<typeof runCompositionAccept>> => {
        await Promise.resolve();
        return runCompositionAccept(proj.db, proj.dir, artifactId, FUZZ_INPUT, { writeHistory: injector.writeHistory });
      };
      let results: Array<ReturnType<typeof runCompositionAccept>>;
      try {
        results = await Promise.all([callAccept(proj.arms[0]!.artifactId), callAccept(proj.arms[1]!.artifactId)]);
      } finally {
        process.off('unhandledRejection', onUnhandled);
      }
      expect(unhandled).toEqual([]);
      expect(results).toHaveLength(2);
      expect(new Set(proj.arms.map((a) => a.jobId)).size).toBe(2);
      expect(new Set(proj.arms.map((a) => a.artifactId)).size).toBe(2);
      expect(new Set(proj.arms.map((a) => a.candidateAbs)).size).toBe(2);
      // كلا القبولين نجح — الإزاحة تمت داخل معاملة الثاني (ترتيب المهام الدقيقة FIFO)
      for (const r of results) {
        expect(r.review.decision).toBe('ACCEPTED');
        expect(r.report.outsidePx).toBe(0);
      }
      expect(results[0]!.previousAcceptedArtifactId).toBeNull();
      expect(results[1]!.previousAcceptedArtifactId).toBe(results[0]!.report.artifactId);
      // الفهرس الجزئي: حيّ واحد حصراً بعد الاستقرار
      const live = proj.db
        .prepare(
          `SELECT COUNT(*) AS c FROM cleanup_artifacts WHERE page_id = ? AND role = 'clean' AND UPPER(status) = 'ACCEPTED' AND superseded_by IS NULL`,
        )
        .get('pg-y') as { c: number };
      expect(live.c).toBe(1);
      // سلسلة الإزاحة: الأول superseded_by = الثاني
      const firstRow = proj.db
        .prepare(`SELECT superseded_by, status FROM cleanup_artifacts WHERE id = ?`)
        .get(results[0]!.report.artifactId) as { superseded_by: string | null; status: string };
      expect(firstRow.superseded_by).toBe(results[1]!.report.artifactId);
      expect(firstRow.status).toBe('ACCEPTED'); // يظل مقبولاً — لكن مُزاحاً (لا حيّ)
      // كلا ملفي القبول باقيان (الإزاحة لا تحذف القرص)
      for (const artId of results.map((r) => r.report.artifactId)) {
        expect(existsSync(join(proj.dir, 'assets', 'cleanup', 'accepted', 'pg-y', `${artId}.png`))).toBe(true);
      }
      expect(injector.calls()).toBe(2);
      expect(collectTmpDebris(proj.dir)).toEqual([]);
      expect(sha256File(proj.pageAbs['pg-y']!)).toBe(proj.pageSha['pg-y']!);
    } finally {
      proj.dispose();
    }
  }, 60000);
});

// ═══════════════════════════════════════════════════════════════════════════
// A3 — المسح الساكن: العمليات المحرّمة + العزل + صفر شبكة + الساعة + الاتحاد
// ═══════════════════════════════════════════════════════════════════════════

describe('A3 · المسح الساكن لمصدر المحرك — الحظر والعزل والساعة واتحاد الأكواد (Q10)', () => {
  it('forbidden-ops-isolation-scan: لا feather/edge-blend/blur/gaussian في كود المحرك، لا أثر للمحركات الثلاث، لا setCleanupJobStatus إطلاقاً (لا ترقية ذاتية)، وسطح الواردات مجمد بالقائمة التساعية', () => {
    // (10-6/A3-1 مرآة عائلة): التعليقات العربية تذكر المحظورات توثيقاً فالفحص على الكود المنزوع
    expect(ENGINE_CODE.includes('feather'), 'feather محرّمة').toBe(false);
    expect(ENGINE_CODE.includes('edge-blend'), 'edge-blend محرّمة').toBe(false);
    expect(ENGINE_CODE.includes('gaussian'), 'gaussian محرّم').toBe(false);
    expect(ENGINE_CODE.includes('blur'), 'blur محرّم').toBe(false);
    // عزل المحركات الثلاث (قانون 5 في ترويسة المحرك)
    expect(ENGINE_CODE.includes('textRemoval'), 'عزل: لا textRemoval').toBe(false);
    expect(ENGINE_CODE.includes('bubbleCleanup'), 'عزل: لا bubbleCleanup').toBe(false);
    expect(ENGINE_CODE.includes('backgroundRestoration'), 'عزل: لا backgroundRestoration').toBe(false);
    // لا ترقية ذاتية (قانون 3): المحرك لا يرقّي المهمات — الخام كله لا يحمل الاسم إطلاقاً
    expect(ENGINE_SRC.includes('setCleanupJobStatus'), 'المحرك لا يستدعي setCleanupJobStatus إطلاقاً').toBe(false);
    // السطح المتجري الشرعي الوحيد: recordCleanupReview (معاملة المتجر تصبح savepoint)
    expect(ENGINE_CODE.includes("import { recordCleanupReview } from './cleanupStore'")).toBe(true);
    // allowlist الواردات المجمدة — 9 محددات حصراً (لا شبكة ولا محركات ولا أي زيادة)
    const specifiers = [...ENGINE_CODE.matchAll(/from '([^']+)'/g)].map((m) => m[1]!);
    expect([...new Set(specifiers)].sort()).toEqual([
      '../../../shared/cleaning/composition',
      '../security/containment',
      './cleanupStore',
      './maskEditor',
      'better-sqlite3',
      'node:crypto',
      'node:fs',
      'node:path',
      'node:zlib',
    ]);
  });

  it('zero-network-rng-clock-scan: لا fetch(/http/require(/WebSocket/XMLHttpRequest في المحرك ولا العقد، لا Math.random في أي منهما، وDate.now مرة واحدة بالضبط (سطر السجل ts — قانون 7) ولا ساعة أخرى', () => {
    for (const [name, code] of [['engine', ENGINE_CODE], ['contract', CONTRACT_CODE]] as const) {
      expect(code.includes('fetch('), `${name}: fetch(`).toBe(false);
      expect(code.includes('http'), `${name}: http`).toBe(false);
      expect(code.includes('require('), `${name}: require(`).toBe(false);
      expect(code.includes('WebSocket'), `${name}: WebSocket`).toBe(false);
      expect(code.includes('XMLHttpRequest'), `${name}: XMLHttpRequest`).toBe(false);
      expect(code.includes('Math.random'), `${name}: Math.random`).toBe(false);
    }
    expect(ENGINE_SRC.includes('Math.random'), 'الخام: Math.random').toBe(false);
    expect(CONTRACT_SRC.includes('Math.random'), 'العقد الخام: Math.random').toBe(false);
    // الساعة: مرة واحدة بالضبط في الكود — سطر سجل القبول (قانون 7: «Date.now مرة
    // واحدة في سطر سجل القبول (ts) لا غير»). الخام يحملها مرتين (واحدة في تعليق
    // الترويسة) — بعد نزع التعليقات تبقى واحدة بالضبط.
    const clockCalls = ENGINE_CODE.match(/Date\.now\(\)/g) ?? [];
    expect(clockCalls.length, 'Date.now بالضبط مرة واحدة في الكود').toBe(1);
    expect(ENGINE_CODE.includes('const ts = Date.now()'), 'النداء الوحيد هو سطر السجل ts').toBe(true);
    expect(ENGINE_CODE.includes('new Date('), 'لا ساعة أخرى').toBe(false);
    expect(ENGINE_CODE.includes('performance.now'), 'لا performance.now').toBe(false);
    expect(ENGINE_CODE.includes('process.env'), 'لا process.env').toBe(false);
    expect(CONTRACT_CODE.includes('Date.now'), 'العقد لا يحمل ساعة').toBe(false);
    expect(CONTRACT_CODE.includes('new Date('), 'العقد لا يحمل ساعة جديدة').toBe(false);
  });

  it('refuse-literal-allowlist: مواضع refuse(\'…\') في كود المحرك ≡ اتحاد السبعة عشر بالضبط (لا زيادة ولا نقصان)، والعقد يصرّح بالسبعة عشر كلها حرفياً — وCOMPOSITE_IDENTITY_BROKEN غائب التفعيل بنيوياً (backstop دفاعي معلَن)', () => {
    const sites = [...ENGINE_CODE.matchAll(/\brefuse\(\s*'([A-Z][A-Z_]+)'/g)].map((m) => m[1]!);
    expect(sites.length).toBeGreaterThanOrEqual(17); // 28 موضعاً (بوابات متعددة الفروع)
    const unique = [...new Set(sites)].sort();
    expect(unique, 'مواضع الرفض تساوي الاتحاد المجمد حرفياً').toEqual([...REFUSAL_CODES].slice().sort());
    for (const code of REFUSAL_CODES) {
      expect(CONTRACT_CODE.includes(`'${code}'`), `العقد يصرّح بـ${code}`).toBe(true);
    }
    // مدخل فاسد: تصنيف مستوى المدخل خارج الاتحاد بامتياز — حاضر حرفياً
    expect(ENGINE_CODE.includes('COMPOSITION_INVALID')).toBe(true);
    // البوابة 15 (backstop): خارجPx=0 يجعل compositeBand ≡ candidate بنيوياً
    // (compositeBand يأخذ بايتات المرشح داخل النطاق وبايتات الأساس خارجه؛
    // وبوابة 14 ترفض أي فرق خارج النطاق قبلها) — فالوصول إليها عبر الباب
    // الأمامي محال، وموضعها في الاتحاد حارس صدق دفاعي معلَن (مرآة سابقة
    // gradient-degenerate في P11). عدّاد التغطية يعتمد هذا الاستدلال البنيوي.
    expect(ENGINE_CODE.includes("'COMPOSITE_IDENTITY_BROKEN'"), 'موضع البوابة 15 حاضر في الكود').toBe(true);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// A4 — حدود وقنابل: PNG مفخخ، أصناف غريبة، أبعاد كاذبة، تخطٍّ صاخب، وذرّية
// ═══════════════════════════════════════════════════════════════════════════

describe('A4 · قنابل الحاوية والمفك والأبعاد والصفوف — رفض مصنَّف لا انفجار (Q10)', () => {
  it('png-container-bombs: IHDR بأبعاد هائلة (rowBytes ضخمة) وIDAT مبتور ومرشح مجهول 5 وAdam7 (interlace=1) — الأربعة رفض COMPOSITION_DECODE_FAILED مصنَّفاً بصفر كتابة، لا انفجار ولا كتابة جزئية', () => {
    // (أ) توقيع صحيح + IHDR 60000×60000 وIDAT ضئيل ⇒ raw.length ≠ expectedRaw
    const hugeRaw = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7]);
    const hugePng = assemblePng(60000, 60000, 8, 2, 0, [], hugeRaw);
    const f1 = setupBombCase({ candidatePng: hugePng });
    try {
      expectRefusalZeroWrite(f1, `COMPOSITION_DECODE_FAILED:${f1.artifactId}`);
    } finally {
      f1.dispose();
    }
    // (ب) IDAT مبتور — قطع ذيل PNG الصالح داخل القطع
    const validPng = encodeRgbaPng(8, 8, new Uint8Array(8 * 8 * 4).fill(200), [0]);
    const truncated = validPng.subarray(0, validPng.length - 15);
    const f2 = setupBombCase({ candidatePng: new Uint8Array(truncated) });
    try {
      expectRefusalZeroWrite(f2, `COMPOSITION_DECODE_FAILED:${f2.artifactId}`);
    } finally {
      f2.dispose();
    }
    // (ج) مرشح مجهول (5) بالصف الأول — فك المرشحات يشتعل قبل أي بكسل
    const f5Raw = new Uint8Array(8 * (1 + 8 * 3));
    for (let y = 0; y < 8; y++) f5Raw[y * (1 + 24)] = y === 0 ? 5 : 0; // صف0: مرشح 5
    const filterPng = assemblePng(8, 8, 8, 2, 0, [], f5Raw);
    const f3 = setupBombCase({ candidatePng: filterPng });
    try {
      expectRefusalZeroWrite(f3, `COMPOSITION_DECODE_FAILED:${f3.artifactId}`);
    } finally {
      f3.dispose();
    }
    // (د) Adam7 — interlace=1 يُرفض قبل أي فك (قيد مفك هذا الطور)
    const adam7Png = assemblePng(8, 8, 8, 2, 1, [], new Uint8Array([0, 0, 0]));
    const f4 = setupBombCase({ candidatePng: adam7Png });
    try {
      expectRefusalZeroWrite(f4, `COMPOSITION_DECODE_FAILED:${f4.artifactId}`);
    } finally {
      f4.dispose();
    }
  }, 60000);

  it('exotic-decoder-parity: مفك المحرك المتزامن (د3) يطابق فك sharp المرجعي بتّياً على رمادي 1-بت ولوح 2-بت+tRNS أقصر من الجدول وRGB 16-بت — التقرير ≡ التوأن فوق فك sharp، والمقبول ≡ المرشح بايت-ببايت', async () => {
    // ══ (1) رمادي 1-بت: الصفحة بيضاء النقاء (1-بت لا يجيد إلا 0/255 — خارج
    //        النطاق يجب أن يكون قابلاً لإعادة الإنتاج حرفياً) + بقع ملونة داخل
    //        النطاق؛ المرشح 1-بت بأسود عند مستطيل داخل النطاق — توسيع 1-بت
    //        ⇒ 0/255 (بدونه ينهار maxChannelErr)
    {
      const pageRgba = new Uint8Array(PAGE_W * PAGE_H * 4);
      for (let i = 0; i < PAGE_W * PAGE_H; i++) {
        pageRgba[i * 4] = 255;
        pageRgba[i * 4 + 1] = 255;
        pageRgba[i * 4 + 2] = 255;
        pageRgba[i * 4 + 3] = 255;
      }
      for (const rect of [{ x: 24, y: 20, w: 10, h: 6 }, { x: 40, y: 30, w: 8, h: 8 }]) {
        for (let y = rect.y; y < rect.y + rect.h; y++) {
          for (let x = rect.x; x < rect.x + rect.w; x++) {
            const o = (y * PAGE_W + x) * 4;
            pageRgba[o] = 40;
            pageRgba[o + 1] = 90;
            pageRgba[o + 2] = 200;
            pageRgba[o + 3] = 255;
          }
        }
      }
      const grayVals = new Uint8Array(PAGE_W * PAGE_H).fill(1); // أبيض في كل مكان
      for (let y = 24; y < 28; y++) {
        for (let x = 30; x < 42; x++) grayVals[y * PAGE_W + x] = 0; // أسود داخل النطاق
      }
      const rowBytes = Math.ceil(PAGE_W / 8);
      const raw = new Uint8Array(PAGE_H * (1 + rowBytes));
      for (let y = 0; y < PAGE_H; y++) {
        raw[y * (1 + rowBytes)] = 0;
        for (let x = 0; x < PAGE_W; x++) {
          const bit = grayVals[y * PAGE_W + x]!;
          const shift = 7 - (x & 7);
          const bi = y * (1 + rowBytes) + 1 + (x >> 3);
          raw[bi] = (raw[bi]! | (bit << shift)) & 0xff;
        }
      }
      const grayPng = assemblePng(PAGE_W, PAGE_H, 1, 0, 0, [], raw);
      const f = setupBombCase({ pageRgba, candidatePng: grayPng });
      try {
        // العرّافة بالتوأن فوق فك sharp المرجعي (مرآة رباعية مستقلة عن المحرك)
        const sharpPage = await sharpDecodeRgba(new Uint8Array(readFileSync(f.pageAbs)));
        const sharpCand = await sharpDecodeRgba(grayPng);
        const band = twinBand(PAGE_W, PAGE_H, { polygon: null, bboxRect: { ...BASE_REGION }, maskAlpha: null });
        const stats = twinChangedPixels(sharpPage, sharpCand, PAGE_W, PAGE_H, band);
        let bandPx = 0;
        for (let i = 0; i < band.length; i++) if (band[i] === 255) bandPx++;
        expect(stats.outsideCount).toBe(0);
        expect(stats.count).toBeGreaterThan(0);
        expect(stats.maxChannelErr).toBe(255); // أسود(0) مقابل أبيض(255) — توسيع 1-بت حقيقي
        const result = runCompositionAccept(f.db, f.dir, f.artifactId, FUZZ_INPUT, { writeHistory: makeHistoryInjector().writeHistory });
        expect(result.report.affectedPx).toBe(stats.count);
        expect(result.report.bandPx).toBe(bandPx);
        expect(result.report.outsidePx).toBe(0);
        expect(result.report.maxChannelErr).toBe(stats.maxChannelErr);
        expect(result.report.changedBbox).toEqual(stats.bbox);
        const acc = join(f.dir, 'assets', 'cleanup', 'accepted', PAGE_ID, `${f.artifactId}.png`);
        expect(bytesEqual(new Uint8Array(readFileSync(acc)), grayPng)).toBe(true); // حاوية 1-بت تنجو حرفياً
      } finally {
        f.dispose();
      }
    }
    // ══ (2) لوح 2-بت + tRNS بطول 3 (المؤشر 3 خارج الجدول ⇒ alpha=255):
    //        خارج النطاق مؤشر 0 مطابق للصفحة؛ داخل النطاق مؤشرات 1 (alpha 128)
    //        و2 (alpha 0) و3 (لون الصفحة نفسه بألفا 255 — برهان ما وراء tRNS:
    //        لو أعطى المفك ألفا ≠ 255 لانكشف العدّ فوراً)
    {
      const pageRgba = new Uint8Array(PAGE_W * PAGE_H * 4);
      for (let i = 0; i < PAGE_W * PAGE_H; i++) {
        pageRgba[i * 4] = 200;
        pageRgba[i * 4 + 1] = 200;
        pageRgba[i * 4 + 2] = 200;
        pageRgba[i * 4 + 3] = 255;
      }
      for (let y = 36; y < 40; y++) {
        for (let x = 50; x < 56; x++) {
          const o = (y * PAGE_W + x) * 4;
          pageRgba[o] = 90;
          pageRgba[o + 1] = 60;
          pageRgba[o + 2] = 30;
          pageRgba[o + 3] = 255;
        }
      }
      const palette = new Uint8Array([200, 200, 200, 255, 0, 0, 0, 255, 0, 90, 60, 30]);
      const trns = new Uint8Array([255, 128, 0]); // المؤشر 3 خارج الجدول عمداً
      const idxMap = new Uint8Array(PAGE_W * PAGE_H); // 0 في كل مكان
      for (let y = 20; y < 26; y++) {
        for (let x = 24; x < 34; x++) idxMap[y * PAGE_W + x] = 1; // alpha 128
      }
      for (let y = 30; y < 34; y++) {
        for (let x = 40; x < 48; x++) idxMap[y * PAGE_W + x] = 2; // alpha 0
      }
      for (let y = 36; y < 40; y++) {
        for (let x = 50; x < 56; x++) idxMap[y * PAGE_W + x] = 3; // (90,60,30) alpha 255 — مطابق للصفحة
      }
      const rowBytes = Math.ceil((PAGE_W * 2) / 8);
      const raw = new Uint8Array(PAGE_H * (1 + rowBytes));
      for (let y = 0; y < PAGE_H; y++) {
        raw[y * (1 + rowBytes)] = 0;
        for (let x = 0; x < PAGE_W; x++) {
          const idx = idxMap[y * PAGE_W + x]!;
          const bitOff = x * 2;
          const shift = 6 - (bitOff & 7);
          const bi = y * (1 + rowBytes) + 1 + (bitOff >> 3);
          raw[bi] = (raw[bi]! | (idx << shift)) & 0xff;
        }
      }
      const palPng = assemblePng(PAGE_W, PAGE_H, 2, 3, 0, [['PLTE', palette], ['tRNS', trns]], raw);
      const f = setupBombCase({ pageRgba, candidatePng: palPng });
      try {
        const sharpPage = await sharpDecodeRgba(new Uint8Array(readFileSync(f.pageAbs)));
        const sharpCand = await sharpDecodeRgba(palPng);
        const band = twinBand(PAGE_W, PAGE_H, { polygon: null, bboxRect: { ...BASE_REGION }, maskAlpha: null });
        const stats = twinChangedPixels(sharpPage, sharpCand, PAGE_W, PAGE_H, band);
        expect(stats.outsideCount).toBe(0);
        // المتغيّر: 10×6 (ألفا 255→128) + 8×4 (ألفا 255→0) = 92 — ومؤشر 3
        // (ما وراء tRNS) مطابق للصفحة فلا يُحسب: لو أخطأ المفك الألفا انكشف
        expect(stats.count).toBe(10 * 6 + 8 * 4);
        expect(stats.maxChannelErr).toBe(255); // الألفا 0 مقابل 255
        const result = runCompositionAccept(f.db, f.dir, f.artifactId, FUZZ_INPUT, { writeHistory: makeHistoryInjector().writeHistory });
        expect(result.report.affectedPx).toBe(stats.count);
        expect(result.report.outsidePx).toBe(0);
        expect(result.report.maxChannelErr).toBe(stats.maxChannelErr);
        expect(result.report.changedBbox).toEqual(stats.bbox);
        const acc = join(f.dir, 'assets', 'cleanup', 'accepted', PAGE_ID, `${f.artifactId}.png`);
        expect(bytesEqual(new Uint8Array(readFileSync(acc)), palPng)).toBe(true);
      } finally {
        f.dispose();
      }
    }
    // ══ (3) RGB 16-بت: خارج النطاق بايتات عليا مطابقة وبايتات دنيا مشوّشة
    //        (اقتطاع 16→8 للبايت الأعلى يتجاهل الدنيا — وإلا انفجر خارج النطاق)؛
    //        داخل النطاق فرق بايت أعلى واحد (maxChannelErr=1 دقيق) وفرق كامل
    {
      const pageRgba = new Uint8Array(PAGE_W * PAGE_H * 4);
      for (let i = 0; i < PAGE_W * PAGE_H; i++) {
        pageRgba[i * 4] = 100;
        pageRgba[i * 4 + 1] = 150;
        pageRgba[i * 4 + 2] = 200;
        pageRgba[i * 4 + 3] = 255;
      }
      const rowBytes = PAGE_W * 3 * 2;
      const raw = new Uint8Array(PAGE_H * (1 + rowBytes));
      for (let y = 0; y < PAGE_H; y++) {
        raw[y * (1 + rowBytes)] = 0;
        for (let x = 0; x < PAGE_W; x++) {
          const o = y * (1 + rowBytes) + 1 + x * 6;
          // القيم 16-بت: عليا من الصفحة + دنيا مشوّشة (تُقتطع)
          let hi = [100, 150, 200];
          if (y >= 20 && y < 26 && x >= 24 && x < 34) hi = [101, 150, 200]; // فرق 1 بالأحمر
          if (y >= 30 && y < 34 && x >= 40 && x < 48) hi = [200, 100, 50]; // فرق كامل
          const lo = [0x37, 0x91, 0x11];
          for (let c = 0; c < 3; c++) {
            raw[o + c * 2] = hi[c]!;
            raw[o + c * 2 + 1] = lo[c]!;
          }
        }
      }
      const rgb16Png = assemblePng(PAGE_W, PAGE_H, 16, 2, 0, [], raw);
      const f = setupBombCase({ pageRgba, candidatePng: rgb16Png });
      try {
        const sharpPage = await sharpDecodeRgba(new Uint8Array(readFileSync(f.pageAbs)));
        const sharpCand = await sharpDecodeRgba(rgb16Png);
        const band = twinBand(PAGE_W, PAGE_H, { polygon: null, bboxRect: { ...BASE_REGION }, maskAlpha: null });
        const stats = twinChangedPixels(sharpPage, sharpCand, PAGE_W, PAGE_H, band);
        expect(stats.outsideCount).toBe(0); // البايتات الدنيا اختفت في الاثنين معاً
        expect(stats.count).toBe(10 * 6 + 8 * 4);
        expect(stats.maxChannelErr).toBe(150); // |50-200| = 150
        const result = runCompositionAccept(f.db, f.dir, f.artifactId, FUZZ_INPUT, { writeHistory: makeHistoryInjector().writeHistory });
        expect(result.report.affectedPx).toBe(stats.count);
        expect(result.report.outsidePx).toBe(0);
        expect(result.report.maxChannelErr).toBe(stats.maxChannelErr);
        expect(result.report.changedBbox).toEqual(stats.bbox);
        const acc = join(f.dir, 'assets', 'cleanup', 'accepted', PAGE_ID, `${f.artifactId}.png`);
        expect(bytesEqual(new Uint8Array(readFileSync(acc)), rgb16Png)).toBe(true);
      } finally {
        f.dispose();
      }
    }
  }, 60000);

  it('dims-lies-all-directions: مفكوك≠مسجل (96x80vs95x80) ومسجل≠صفحة (95x80vs96x80) وصفحة محرفة العمودين (96x80vs95x80) — الاتجاهات الثلاثة رفض COMPOSITION_DIMS_MISMATCH بالتفصيل الحرفي وصفر كتابة', () => {
    // (أ) مفكوك(96×80) ≠ مسجل(95×80) — تحديث العمود بعد التخزين
    const f1 = setupBombCase({ artifactW: 95 });
    try {
      expectRefusalZeroWrite(f1, 'COMPOSITION_DIMS_MISMATCH:96x80vs95x80');
    } finally {
      f1.dispose();
    }
    // (ب) مفكوك(95×80) = مسجل(95×80) ≠ صفحة(96×80) — مرشح بأبعاد مغايرة حقيقية
    const smallCand = encodeRgbaPng(95, 80, new Uint8Array(95 * 80 * 4).fill(180), [0]);
    const f2 = setupBombCase({ candidatePng: smallCand, recordW: 95, recordH: 80 });
    try {
      expectRefusalZeroWrite(f2, 'COMPOSITION_DIMS_MISMATCH:95x80vs96x80');
    } finally {
      f2.dispose();
    }
    // (ج) صفحة محرفة العمودين — المسجل يطابق المفكوك، الصفحة كذبت
    const f3 = setupBombCase({});
    try {
      f3.db.prepare(`UPDATE pages SET width = 95 WHERE id = ?`).run(PAGE_ID);
      expectRefusalZeroWrite(f3, 'COMPOSITION_DIMS_MISMATCH:96x80vs95x80');
    } finally {
      f3.dispose();
    }
  }, 60000);

  it('corrupt-protect-loud-skip: مستند protect فاسد PNG يُتخطى بصوت (console.warn) ولا يوقف القبول — «الحماية السيئة لا توقف التنظيف» مرآة حرفية', () => {
    const f = setupBombCase({ protectGarbage: true });
    try {
      const warns: string[] = [];
      const spy = vi.spyOn(console, 'warn').mockImplementation((msg?: unknown) => {
        warns.push(String(msg));
      });
      try {
        const result = runCompositionAccept(f.db, f.dir, f.artifactId, FUZZ_INPUT, { writeHistory: makeHistoryInjector().writeHistory });
        expect(result.review.decision).toBe('ACCEPTED');
        expect(result.report.outsidePx).toBe(0);
        expect(result.report.protectOverlapPx).toBe(0);
        expect(result.report.identityProven).toBe(true);
      } finally {
        spy.mockRestore();
      }
      expect(
        warns.some((w) => w.includes('[composition]') && w.includes('protect asset not decodable')),
        `تحذير صاخب متوقع — المسموع: ${JSON.stringify(warns)}`,
      ).toBe(true);
      const acc = join(f.dir, 'assets', 'cleanup', 'accepted', PAGE_ID, `${f.artifactId}.png`);
      expect(existsSync(acc)).toBe(true);
      expect(collectTmpDebris(f.dir)).toEqual([]);
      expect(sha256File(f.pageAbs)).toBe(f.pageHash);
    } finally {
      f.dispose();
    }
  }, 60000);

  it('neighbor-corrupt-geometry-loud-skip: جار مقفل بهندسة JSON فاسدة (bbox خردة) يُتخطى بصوت لا رفض — فساد بيانات الجار لا يوقف قبولاً سليماً', () => {
    const f = setupBombCase({ neighborBadGeometry: true });
    try {
      const warns: string[] = [];
      const spy = vi.spyOn(console, 'warn').mockImplementation((msg?: unknown) => {
        warns.push(String(msg));
      });
      try {
        const result = runCompositionAccept(f.db, f.dir, f.artifactId, FUZZ_INPUT, { writeHistory: makeHistoryInjector().writeHistory });
        expect(result.review.decision).toBe('ACCEPTED');
        expect(result.report.outsidePx).toBe(0);
      } finally {
        spy.mockRestore();
      }
      expect(
        warns.some((w) => w.includes('[composition]') && w.includes('locked neighbor geometry unreadable')),
        `تحذير صاخب متوقع — المسموع: ${JSON.stringify(warns)}`,
      ).toBe(true);
      expect(sha256File(f.pageAbs)).toBe(f.pageHash);
    } finally {
      f.dispose();
    }
  }, 60000);

  it('unparseable-snapshot-refusal: لقطة إعادة غير قابلة للJSON.parse (طلب خام خردة) ⇒ REGION_CHANGED_AT_ACCEPT — لا إثبات للثبات = غير مطابقة بامتياز', () => {
    const f = setupBombCase({ snapshotRaw: '{{{nope — ليس JSON' });
    try {
      expectRefusalZeroWrite(f, `REGION_CHANGED_AT_ACCEPT:${REGION_ID}`);
    } finally {
      f.dispose();
    }
  }, 60000);

  it('store-state-bombs: مصنوع شبح ⇒ ARTIFACT_NOT_FOUND، ومهمة تُركت CANDIDATE ⇒ JOB_NOT_IN_REVIEW، وmime محرف ⇒ COMPOSITION_FORMAT_INVALID، ومنطقة شبح ⇒ REGION_NOT_FOUND — الكل مصنَّف بصفر كتابة', () => {
    const f1 = setupBombCase({ ghostArtifact: true });
    try {
      // المصنوع الشبح: معرف لا وجود له — القبول بلا مصنوع محال
      const before = { db: sha256File(f1.dbPath), tree: treeFingerprint(f1.dir) };
      expect(() =>
        runCompositionAccept(f1.db, f1.dir, 'cart-ghost-404', FUZZ_INPUT, { writeHistory: makeHistoryInjector().writeHistory }),
      ).toThrow('ARTIFACT_NOT_FOUND:cart-ghost-404');
      const after = { db: sha256File(f1.dbPath), tree: treeFingerprint(f1.dir) };
      expect(after.db).toBe(before.db);
      expect(after.tree).toBe(before.tree);
    } finally {
      f1.dispose();
    }
    const f2 = setupBombCase({ promoteReview: false });
    try {
      expectRefusalZeroWrite(f2, `JOB_NOT_IN_REVIEW:${JOB_ID}:CANDIDATE`);
    } finally {
      f2.dispose();
    }
    const f3 = setupBombCase({ artifactMime: 'image/jpeg' });
    try {
      expectRefusalZeroWrite(f3, 'COMPOSITION_FORMAT_INVALID:image/jpeg');
    } finally {
      f3.dispose();
    }
    const f4 = setupBombCase({ ghostRegion: true });
    try {
      expectRefusalZeroWrite(f4, `REGION_NOT_FOUND:${REGION_ID}`);
    } finally {
      f4.dispose();
    }
  }, 60000);

  it('anchor-mask-input-bombs: مرساة متقادمة (تحوير ملف الصفحة) ⇒ ANCHOR_STALE، وبصمة دخل مغايرة لصفحة ⇒ INPUT_EVOLVED، ونسخة قناع محذوفة ⇒ MASK_VERSION_NOT_FOUND، ونسخة قناع بأبعاد 95×80 ⇒ MASK_DIMS_MISMATCH:95x80vs96x80 — الكل مصنَّف بصفر كتابة', () => {
    const f1 = setupBombCase({ tamperPage: true });
    try {
      expectRefusalZeroWrite(f1, `ANCHOR_STALE:${PAGE_ID}`);
    } finally {
      f1.dispose();
    }
    // بصمة الدخل ≠ عمود pages.hash (تحكيم 13-5/N05) — قلب بايت سداسي سليم الشكل
    const f2 = setupBombCase({});
    try {
      const flipped = (f2.pageHash[0] === '0' ? '1' : '0') + f2.pageHash.slice(1);
      f2.db.prepare(`UPDATE cleanup_artifacts SET input_hash = ? WHERE id = ?`).run(flipped, f2.artifactId);
      expectRefusalZeroWrite(f2, `INPUT_EVOLVED:${PAGE_ID}`);
    } finally {
      f2.dispose();
    }
    const f3 = setupBombCase({ attachCopyMask: { w: PAGE_W, h: PAGE_H }, deleteMaskVersion: true });
    try {
      expectRefusalZeroWrite(f3, `MASK_VERSION_NOT_FOUND:${f3.maskVersionId}`);
    } finally {
      f3.dispose();
    }
    const f4 = setupBombCase({ attachCopyMask: { w: 95, h: PAGE_H } });
    try {
      expectRefusalZeroWrite(f4, 'MASK_DIMS_MISMATCH:95x80vs96x80');
    } finally {
      f4.dispose();
    }
  }, 60000);

  it('protect-neighbor-detail-honesty: تفاصيل العدّ صادقة تحليلياً — PROTECTED_TOUCHED:12 وNEIGHBOR_LOCKED:rg-nb:12 على نفس الاثني عشر بكسلاً، والأولى تشتعل قبل الثانية، وCOMPOSITION_OUT_OF_SCOPE:5 خارج النطاق', () => {
    // (أ) اثنا عشر بكسلاً متغيّرة (صف y=20، x∈[20,32)) داخل النطاق، وقناع حماية
    //     يغطيها بالضبط ⇒ PROTECTED_TOUCHED بتفصيل "12" (عدّ التوأن المطابق)
    const f1 = setupBombCase({ change: 'row12', protectRect: { x: 20, y: 20, w: 12, h: 1 } });
    try {
      expectRefusalZeroWrite(f1, 'PROTECTED_TOUCHED:12');
    } finally {
      f1.dispose();
    }
    // (ب) الجار المقفل بنفس الهندسة ⇒ NEIGHBOR_LOCKED بتفصيل "rg-nb:12"
    const f2 = setupBombCase({ change: 'row12', neighborRect: { x: 20, y: 20, w: 12, h: 1 } });
    try {
      expectRefusalZeroWrite(f2, 'NEIGHBOR_LOCKED:rg-nb:12');
    } finally {
      f2.dispose();
    }
    // (ج) كلاهما معاً ⇒ الحماية أولاً (البوابة 12 قبل 13 — أول اشتعال يفوز)
    const f3 = setupBombCase({
      change: 'row12',
      protectRect: { x: 20, y: 20, w: 12, h: 1 },
      neighborRect: { x: 20, y: 20, w: 12, h: 1 },
    });
    try {
      expectRefusalZeroWrite(f3, 'PROTECTED_TOUCHED:12');
    } finally {
      f3.dispose();
    }
    // (د) خمسة بكسلات خارج النطاق (x∈[70,75), y=60) ⇒ OUT_OF_SCOPE بتفصيل "5"
    const f4 = setupBombCase({ change: 'outside5' });
    try {
      expectRefusalZeroWrite(f4, 'COMPOSITION_OUT_OF_SCOPE:5');
    } finally {
      f4.dispose();
    }
  }, 60000);

  it('accept-atomicity-rollback: حقنة writeHistory رامية بعد الإدراج ⇒ تراجع المعاملة كاملاً — لا صف تاريخ ولا مراجعة ولا ملف مقبول ولا حطام، والمصنوع والمهمة كما كانا', () => {
    const f = setupBombCase({});
    try {
      const throwingWriteHistory: AcceptCompositionDeps['writeHistory'] = (db, entry) => {
        db.prepare(
          `INSERT INTO history (id, page_id, kind, payload, inverse, label, actor, provider_id, ts, revision)
           VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
        ).run(
          'hist-q10-throw', entry.pageId, entry.kind, JSON.stringify(entry.payload),
          JSON.stringify(entry.inverse), entry.label, entry.actor, entry.ts, entry.revision,
        );
        throw new Error('INJECTED-HISTORY-FAILURE: Q10 atomicity probe');
      };
      const candShaBefore = sha256File(f.candidateAbs);
      expect(() => runCompositionAccept(f.db, f.dir, f.artifactId, FUZZ_INPUT, { writeHistory: throwingWriteHistory }))
        .toThrow('INJECTED-HISTORY-FAILURE: Q10 atomicity probe');
      // التراجع ابتلع كل شيء: لا تاريخ ولا مراجعة ولا ترقية
      expect((f.db.prepare(`SELECT COUNT(*) AS c FROM history`).get() as { c: number }).c).toBe(0);
      expect((f.db.prepare(`SELECT COUNT(*) AS c FROM cleanup_reviews`).get() as { c: number }).c).toBe(0);
      const artRow = f.db
        .prepare(`SELECT status FROM cleanup_artifacts WHERE id = ?`)
        .get(f.artifactId) as { status: string };
      expect(artRow.status).toBe('CANDIDATE');
      const jobRow = f.db.prepare(`SELECT status FROM cleanup_jobs WHERE id = ?`).get(JOB_ID) as { status: string };
      expect(jobRow.status).toBe('REVIEW_REQUIRED');
      // لا ملف مقبول ولا حطام — والمرشح والصفحة لم يُمسّا
      expect(existsSync(join(f.dir, 'assets', 'cleanup', 'accepted', PAGE_ID, `${f.artifactId}.png`))).toBe(false);
      expect(collectTmpDebris(f.dir)).toEqual([]);
      expect(sha256File(f.candidateAbs)).toBe(candShaBefore);
      expect(sha256File(f.pageAbs)).toBe(f.pageHash);
      // وبعد الفشل: نفس المصنوع قابل للقبول فوراً (المعاملة المتراجعة لا تسمّم)
      const result = runCompositionAccept(f.db, f.dir, f.artifactId, FUZZ_INPUT, { writeHistory: makeHistoryInjector().writeHistory });
      expect(result.review.decision).toBe('ACCEPTED');
      expect(result.report.outsidePx).toBe(0);
    } finally {
      f.dispose();
    }
  }, 60000);
});

// ═══════════════════════════════════════════════════════════════════════════
// A5 — حدود tripwire: القيم الثلاث الحرفية
// ═══════════════════════════════════════════════════════════════════════════

describe('A5 · حدود tripwire — COMPOSITION_BOUNDS الثلاثة الحرفية (Q10)', () => {
  it('bounds-frozen-literals: maskAlphaThreshold=128 وguardPx=0 وmaxNeighborsReported=8 مثبتة بالمسح الساكن للعقد (خاماً ومنزوع التعليقات) وبالتشغيل ومع التوأم — تغييرها يكسر العقد', () => {
    const literals = ['maskAlphaThreshold: 128', 'guardPx: 0', 'maxNeighborsReported: 8'];
    for (const literal of literals) {
      expect(CONTRACT_CODE.includes(literal), `الكود المنزوع يحمل حرفياً: ${literal}`).toBe(true);
      expect(CONTRACT_SRC.includes(literal), `الخام يحمل حرفياً: ${literal}`).toBe(true);
    }
    expect(COMPOSITION_BOUNDS).toEqual({ maskAlphaThreshold: 128, guardPx: 0, maxNeighborsReported: 8 });
    expect(TWIN_BOUNDS).toEqual(COMPOSITION_BOUNDS); // التوأم القياسي يطابق العقد
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// A6 — الخناق الختامي (تأكيد الإغلاق)
// ═══════════════════════════════════════════════════════════════════════════

describe('A6 · الخناق الختامي — صفر شبكة (Q10)', () => {
  it('strangler-armed-closing: بعد كل ما سبق globalThis.fetch ما زال يرمي ZERO-NETWORK والعدّاد صفر — البطارية لم تلمس الشبكة إطلاقاً', () => {
    expect(strangleCalls).toBe(0); // ولم يُحاول أصلاً
    expect(() => globalThis.fetch('https://never.example/q10')).toThrow(
      /ZERO-NETWORK: composition adversarial battery never touches the network/,
    );
  });
});
