// بطارية سلامة الاستمرارية — PHASE 18 · دليل معيار القبول #17 «Save/Load sound»
// (round-trip + crash-recovery + migration tests). بنفس حصيلة project-roundtrip القائمة:
// خدمات حقيقية (ProjectService + ImportService على أدلة مؤقتة) — بلا محاكاة وهمية.
//
// الحالات:
//  1) WAL crash-recovery — طوران صادقان:
//     (أ) اتصال better-sqlite3 مباشر يلتزم UPDATE ويبقى مفتوحاً (لا close/checkpoint) —
//         وأثناء انفتاحه يفتح اتصال خدمة جديد ويقرأ الالتزام (رؤية WAL الحية بين اتصالين).
//     (ب) عملية Node ابنة حقيقية تلتزم (UPDATE + صف history بعقد ipc.ts historyPush حرفياً)
//         ثم تُقتل بـ SIGKILL قبل أي close — محاكاة موت عملية بلا checkpoint — والفتح التالي
//         عبر الخدمة يسترد الالتزام من ملف ‎-wal.
//     ملاحظة صدق: SIGKILL يحاكي موت العملية (لا انقطاع الطاقة) — إطارات WAL الملتزمة تكفي
//     للاسترداد هنا لأنها في ملف ‎-wal على القرص؛ محاكاة انقطاع الطاقة تتطلب fsync وهمياً
//     وليست ضمن ما تقيسه هذه الحصيلة.
//  2) Migration preservation — مشروع كامل يُختم user_version إلى V-1 (اتصال مباشر، بلا مسّ
//     للأعمدة) ثم إعادة الفتح عبر الخدمة: المُشغّل يرقّي والنصوص/الأنماط بالبايت كما كانت.
//  3) History durability (جسر D4) — تعديلات موثقة (upsertTextBlock + historyPush بعقد
//     ipc.ts:439-455 حرفياً) تبقى كاملة وبالترتيب الزمني بعد الإغلاق وإعادة الفتح.
//  4) Round-trip موسّع — طبقتان وكتلتان بنص عربي مختلط ونمط كامل + منطقة بمضلع: مقارنة
//     JSON حرفية بعد إعادة الفتح (الطوابع المولدة مستثناة بصراحة — كل قيمة زمنية في
//     المقارنة ثابتة تحت تحكم الاختبار: renderedAt قيمتان ثابتتان، ts السجل قيمة ثابتة).
import { describe, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeContext, makeProjectWithPages } from '../helpers/context';
import type { TestContext } from '../helpers/context';
import { ProjectService } from '@main/services/projects/projectService';
import { DEFAULT_TEXT_STYLE } from '@shared/domain/types';
import type { TextStyle } from '@shared/domain/types';

/**
 * كتاب الانهيار (CommonJS — يُكتب إلى دليل tmp عند التشغيل ويُنفَّذ بعملية Node ابنة).
 * يفتح قاعدة المشروع مباشرة (better-sqlite3 خام)، يتحقق أن WAL مفعّل، يلتزم في معاملة
 * واحدة: UPDATE نص الكتلة + صف history بعقد ipc.ts historyPush حرفياً
 * (ts=Date.now()، revision=COALESCE(MAX(revision),0)+1)، يكتب ملف «جاهز»، ثم يقتل نفسه
 * بـ SIGKILL — لا close() ولا checkpoint: محاكاة موت العملية أثناء الجلسة.
 */
const CRASH_WRITER = `const Database = require('better-sqlite3');
const fs = require('node:fs');
const argv = process.argv.slice(2);
const dbFile = argv[0];
const pageId = argv[1];
const layerId = argv[2];
const newText = argv[3];
const oldText = argv[4];
const readyFile = argv[5];
try {
  const db = new Database(dbFile);
  const mode = db.pragma('journal_mode', { simple: true });
  if (mode !== 'wal') {
    fs.writeFileSync(readyFile, 'NOT_WAL:' + mode);
    process.exit(3);
  }
  const rev = db.prepare('SELECT COALESCE(MAX(revision), 0) r FROM history').get().r;
  const write = db.transaction(() => {
    db.prepare('UPDATE text_blocks SET text = ? WHERE layer_id = ?').run(newText, layerId);
    db.prepare(
      'INSERT INTO history (id, page_id, kind, payload, inverse, label, actor, provider_id, ts, revision) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    ).run(
      'h-crash',
      pageId,
      'text:edit',
      JSON.stringify({ layerId: layerId, text: newText }),
      JSON.stringify({ layerId: layerId, text: oldText }),
      'تحرير قبيل الانهيار',
      'user',
      null,
      Date.now(),
      rev + 1,
    );
  });
  write();
  fs.writeFileSync(readyFile, 'COMMITTED');
} catch (e) {
  fs.writeFileSync(readyFile, 'ERROR:' + String((e && e.message) || e));
  process.exit(4);
}
process.kill(process.pid, 'SIGKILL');
`;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** لقطة حالة صفحة عبر قراءات الخدمة الحقيقية (نفس القارئ قبل/بعد ⇒ ترتيب مفاتيح ثابت) */
function readPageState(
  projects: TestContext['projects'],
  db: Database.Database,
  chapterId: string,
  pageId: string,
) {
  return {
    pages: projects.listPages(db, chapterId),
    layers: projects.getLayers(db, pageId),
    textBlocks: projects.getTextBlocks(db, pageId),
    regions: projects.getRegions(db, pageId),
  };
}

/** البايتات الخام كما تُخزَّن فعلاً (نص + نمط JSON) — للمقارنة الحرفية بعد الهجرة */
function readStoredTextBlockBytes(dbFile: string) {
  const raw = new Database(dbFile);
  try {
    return raw.prepare('SELECT id, text, style FROM text_blocks ORDER BY id ASC').all() as {
      id: string;
      text: string;
      style: string;
    }[];
  } finally {
    raw.close();
  }
}

describe('Persistence soundness (acceptance #17 — PHASE 18)', () => {
  it('wal-crash-recovery: التزام قبل موت العملية (SIGKILL بلا close/checkpoint) يسترده الفتح التالي', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1 });

    const PRE_CRASH_TEXT = 'نص ما قبل الانهيار';
    const LIVE_TEXT = 'نص الاتصال الثاني الحي ٤٢';
    const CRASH_TEXT = 'نص التزم قبل موت العملية ١٢٣٫٥ «你好»';

    // حالة ما قبل الانهيار — خدمات حقيقية ثم إغلاق نظيف (يُدمج WAL في الملف الرئيس)
    const { db } = ctx.projects.openProject(meta.id);
    const page = ctx.projects.listPages(db, chapterId)[0]!;
    const layerId = `${page.id}:L1`;
    ctx.projects.upsertLayer(db, {
      id: layerId,
      pageId: page.id,
      kind: 'text',
      name: 'حوار',
      order: 1,
      visible: true,
      opacity: 1,
      origin: 'user',
      bbox: { x: 5, y: 5, w: 200, h: 80 },
    });
    ctx.projects.upsertTextBlock(db, {
      id: `tb:${layerId}`,
      layerId,
      regionId: null,
      text: PRE_CRASH_TEXT,
      style: { ...DEFAULT_TEXT_STYLE },
      renderedAt: null,
    });
    ctx.projects.addHistory(db, {
      projectId: meta.id,
      pageId: page.id,
      kind: 'layer:add',
      payload: { layerId },
      inverse: { layerId },
      label: 'إضافة طبقة',
      actor: 'user',
      providerId: null,
      ts: 1000, // قيمة ثابتة — ترتيب زمني حتمي مقابل صف الانهيار
      revision: 1,
    });
    db.close();
    ctx.projects.saveProject(meta.id);

    const dbFile = join(meta.dirPath, 'zenith.db');

    // ---- الطور (أ): التزام اتصال مباشر حيّ يقرؤه اتصال خدمة جديد والكاتب ما زال مفتوحاً ----
    const liveWriter = new Database(dbFile);
    try {
      // WAL مفعّل فعلاً على قاعدة المشروع — تحقق PRAGMA journal_mode عبر الاتصال المباشر
      // (خاصية دائمة في ترويسة الملف يضبطها openProjectDb في كل فتح)
      expect(liveWriter.pragma('journal_mode', { simple: true })).toBe('wal');
      // التزام صادق (better-sqlite3: كل .run() معاملته الخاصة) — ثم لا close
      liveWriter
        .prepare('UPDATE text_blocks SET text = ? WHERE layer_id = ?')
        .run(LIVE_TEXT, layerId);
      // دليل أن الالتزام لم يصل الملف الرئيس: نسخة من zenith.db وحدها (بلا ‎-wal) ترى النص القديم
      const mainOnlyLive = join(ctx.root, 'mainfile-only-live.db');
      copyFileSync(dbFile, mainOnlyLive);
      const cLive = new Database(mainOnlyLive);
      try {
        expect(
          cLive.prepare('SELECT text FROM text_blocks WHERE layer_id = ?').get(layerId),
        ).toEqual({ text: PRE_CRASH_TEXT });
      } finally {
        cLive.close();
      }
      // اتصال خدمة جديد (quick_check + المخطط + الهجرات) يقرأ التزام الكاتب الحيّ من WAL
      const liveReader = ctx.projects.openProject(meta.id);
      try {
        const blocks = ctx.projects.getTextBlocks(liveReader.db, page.id);
        expect(blocks).toHaveLength(1);
        expect(blocks[0]!.text).toBe(LIVE_TEXT);
      } finally {
        liveReader.db.close();
      }
    } finally {
      liveWriter.close(); // الإغلاق النظيف بعد التحقق — آخر اتصال ⇒ checkpoint هنا
    }

    // ---- الطور (ب): انهيار حقيقي — عملية ابنة تلتزم ثم تموت بـ SIGKILL قبل أي close ----
    const scriptFile = join(ctx.root, 'crash-writer.cjs');
    writeFileSync(scriptFile, CRASH_WRITER, 'utf8');
    const readyFile = join(ctx.root, 'crash-ready.txt');
    const res = spawnSync(
      process.execPath,
      [scriptFile, dbFile, page.id, layerId, CRASH_TEXT, LIVE_TEXT, readyFile],
      {
        env: { ...process.env, NODE_PATH: join(process.cwd(), 'node_modules') },
        encoding: 'utf8',
        timeout: 20000,
      },
    );
    // الانهيار حقيقي: الإشارة SIGKILL — لو خرجت العملية نظيفة لتولى close عمل checkpoint
    // ولصار القياس قياس close لا قياس crash-recovery.
    // P22/NEW-22-WIN-01: على ويندوز لا إشارات POSIX — process.kill(SIGKILL) يُطبَّق بـ
    // TerminateProcess فتكون الإشارة المبلَّغة null ورمز الخروج غير صفري. دلالة «موت
    // عنيف بلا close» محفوظة بالمنصة، وكل فحوص الاسترداد اللاحقة كما هي بالبايت.
    const hardKilled =
      process.platform === 'win32'
        ? res.signal === null && res.status !== 0 && res.status !== null
        : res.signal === 'SIGKILL';
    expect(hardKilled, `crash-writer stderr: ${res.stderr} status=${res.status}`).toBe(true);
    expect(readFileSync(readyFile, 'utf8')).toBe('COMMITTED'); // الالتزام تمّ قبل الموت
    expect(existsSync(`${dbFile}-wal`)).toBe(true); // الالتزام يسكن ملف WAL

    // الملف الرئيس وحده (نسخة بلا ‎-wal) يرى آخر حالة مدمجة — لا التزام المنهار
    const mainOnlyCrash = join(ctx.root, 'mainfile-only-crash.db');
    copyFileSync(dbFile, mainOnlyCrash);
    const cCrash = new Database(mainOnlyCrash);
    try {
      expect(
        cCrash.prepare('SELECT text FROM text_blocks WHERE layer_id = ?').get(layerId),
      ).toEqual({ text: LIVE_TEXT });
    } finally {
      cCrash.close();
    }

    // الاسترداد: فتح جديد عبر الخدمة يقرأ التزام العملية المنهارة من WAL
    const recovered = ctx.projects.openProject(meta.id);
    try {
      const blocks = ctx.projects.getTextBlocks(recovered.db, page.id);
      expect(blocks).toHaveLength(1);
      expect(blocks[0]!.text).toBe(CRASH_TEXT);
      expect(blocks[0]!.style).toEqual({ ...DEFAULT_TEXT_STYLE }); // النمط لم يمسّه الانهيار
    } finally {
      recovered.db.close();
    }

    // سجل التراجع: صف الانهيار باقٍ بكل حقوله (جسر D4) وبعد صف ما قبل الانهيار زمنياً
    const hist = ctx.projects.listHistory(meta.id);
    expect(hist).toHaveLength(2);
    expect(hist[0]!.ts).toBeLessThan(hist[1]!.ts);
    expect(hist[0]!.kind).toBe('layer:add');
    expect(hist[1]!.id).toBe('h-crash');
    expect(hist[1]!.projectId).toBe(meta.id);
    expect(hist[1]!.pageId).toBe(page.id);
    expect(hist[1]!.kind).toBe('text:edit');
    expect(hist[1]!.payload).toEqual({ layerId, text: CRASH_TEXT });
    expect(hist[1]!.inverse).toEqual({ layerId, text: LIVE_TEXT });
    expect(hist[1]!.label).toBe('تحرير قبيل الانهيار');
    expect(hist[1]!.actor).toBe('user');
    expect(hist[1]!.providerId).toBeNull();
    expect(hist[1]!.revision).toBe(2); // COALESCE(MAX,0)+1 فوق صف revision=1

    // الإغلاق النظيف بعد الاسترداد يدمج WAL في الملف الرئيس (checkpoint) — الاسترداد نفسه دائم
    const mainOnlyAfter = join(ctx.root, 'mainfile-only-after-recovery.db');
    copyFileSync(dbFile, mainOnlyAfter);
    const cAfter = new Database(mainOnlyAfter);
    try {
      expect(
        cAfter.prepare('SELECT text FROM text_blocks WHERE layer_id = ?').get(layerId),
      ).toEqual({ text: CRASH_TEXT });
    } finally {
      cAfter.close();
    }
  });

  it('migration-preservation: ختم القاعدة إلى V-1 ثم فتح الخدمة يرقّي — النص والنمط بالبايت كما كانا', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 2 });

    const STYLE_A: TextStyle = {
      fontFamily: 'Noto Sans Arabic',
      fontSize: 24.5,
      bold: true,
      italic: false,
      align: 'end',
      color: '#202020',
      outlineColor: '#ffffff',
      outlineWidth: 1.5,
      lineHeight: 2.1,
      letterSpacing: 0.05,
      direction: 'rtl',
      autofit: false,
      minFontSize: 12,
    };
    const STYLE_B: TextStyle = {
      ...DEFAULT_TEXT_STYLE,
      fontFamily: 'Amiri',
      fontSize: 31,
      italic: true,
      align: 'start',
      color: '#000000',
      outlineWidth: 3,
      lineHeight: 'normal',
      letterSpacing: -0.25,
      direction: 'ltr',
      autofit: true,
      minFontSize: 9,
    };
    const TEXT_A = 'الأول: السعر 42 و ١٢٣٫٥ ثم «你好»';
    const TEXT_B = 'الثاني — مزيج ŝǵŭن weird#007 @تجربة';

    // مشروع كامل عبر الواجهة القائمة: طبقتان + كتلتان بنمطين مختلفين + منطقة بمضلع + سجل
    const { db } = ctx.projects.openProject(meta.id);
    const page = ctx.projects.listPages(db, chapterId)[0]!;
    const layerA = `${page.id}:LA`;
    const layerB = `${page.id}:LB`;
    ctx.projects.upsertLayer(db, {
      id: layerA,
      pageId: page.id,
      kind: 'text',
      name: 'حوار',
      order: 3,
      visible: true,
      opacity: 1,
      origin: 'user',
      bbox: { x: 10, y: 20, w: 300, h: 100 },
    });
    ctx.projects.upsertLayer(db, {
      id: layerB,
      pageId: page.id,
      kind: 'text',
      name: 'تأثيرات صوتية',
      order: 8,
      visible: false,
      opacity: 0.55,
      origin: 'user',
      bbox: { x: 1.5, y: 2.25, w: 90, h: 40 },
    });
    ctx.projects.upsertTextBlock(db, {
      id: `tb:${layerA}`,
      layerId: layerA,
      regionId: null,
      text: TEXT_A,
      style: STYLE_A,
      renderedAt: null,
    });
    ctx.projects.upsertTextBlock(db, {
      id: `tb:${layerB}`,
      layerId: layerB,
      regionId: null,
      text: TEXT_B,
      style: STYLE_B,
      renderedAt: '2026-02-06T10:00:00.000Z', // قيمة ثابتة — لا طابع مولد في المقارنة
    });
    ctx.projects.upsertRegion(db, {
      id: `${page.id}:r:mig`,
      pageId: page.id,
      type: 'dialogue',
      bbox: { x: 10, y: 20, w: 300, h: 100 },
      polygon: [
        [11, 22],
        [33, 44],
        [55, 66],
        [11, 22],
      ],
      direction: 'rtl',
      script: 'arabic',
      orientation: 'horizontal',
      language: 'ar',
      bubbleId: null,
      confidence: 0.91,
      locked: false,
      editStatus: 'new',
      procStatus: 'pending',
    });
    ctx.projects.addHistory(db, {
      projectId: meta.id,
      pageId: page.id,
      kind: 'layer:add',
      payload: { layerId: layerA },
      inverse: { layerId: layerA },
      label: 'إضافة طبقة الحوار',
      actor: 'user',
      providerId: null,
      ts: 5000, // قيمة ثابتة
      revision: 1,
    });
    const before = readPageState(ctx.projects, db, chapterId, page.id);
    db.close();
    ctx.projects.upsertFontProfile(meta.id, {
      name: 'حوار',
      family: 'Noto Naskh Arabic',
      size: 21,
      fallbackChain: ['Noto Sans Arabic'],
    });

    const dbFile = join(meta.dirPath, 'zenith.db');
    const beforeHistory = ctx.projects.listHistory(meta.id);
    const beforeFonts = ctx.projects.listFontProfiles(meta.id);
    const beforeBytes = readStoredTextBlockBytes(dbFile);

    // خفض user_version إلى V-1 عبر اتصال مباشر — بلا مسّ للأعمدة أو البيانات.
    // صدق التصميم (محدّث STAGE 06 · PHASE 05 — W14-D/م2): السلسلة اختلطت
    // الآن أنماطها — v2 فارغة، v3/v4 جداول جديدة بDDL وذن، وv5 عمود ALTER
    // بشرط وجودي `when` — الخفض الساذج إلى 1 يترك قاعدة أعمدها أغنى من قاعدة
    // v1 حقيقية (عمود level موجود) لكن الشرط الوجودي يمتص عدم التماثل عند
    // إعادة الفتح (when=false ⇒ تخطى ALTER وختم فقط) فالترقية idempotent
    // والنتيجة النهائية متطابقة. (إن نمت السلسلة بهجرة DDL على جدول قائم
    // بلا شرط وجودي فالخفض الساذج لم يعد آمناً — تعطّل هذا التوكيد عمداً
    // كحارس يلزم إعادة النظر.)
    {
      const raw = new Database(dbFile);
      try {
        const v = raw.pragma('user_version', { simple: true }) as number;
        expect(v).toBe(9) // v9: جداول الذاكرة المعلَّمة (FR-T6-018 · الفازة 15-16); // v8: فهرس عدّاد الطابور — P08 (حركة أرضية موثقة); // STAGE 06 · PHASE 07: v7 (review_queue) — v6 محجوزة لFR-T6-018 · PHASE 14: v4 (working_images) + STAGE 06 · PHASE 05: v5 (agent_decisions.level)
        raw.pragma('user_version = 1');
        expect(raw.pragma('user_version', { simple: true })).toBe(1);
      } finally {
        raw.close();
      }
    }

    // إعادة الفتح عبر الخدمة — مُشغّل الهجرات (runProjectMigrations) يعمل ويرقّي
    const reopened = ctx.projects.openProject(meta.id);
    try {
      expect(reopened.db.pragma('user_version', { simple: true })).toBe(9) // v9: جداول الذاكرة المعلَّمة (FR-T6-018 · الفازة 15-16); // v8: فهرس عدّاد الطابور — P08 (حركة أرضية موثقة); // PHASE 14: v4 (working_images) + STAGE 06 · PHASE 05: v7 (agent_decisions.level)
      const after = readPageState(ctx.projects, reopened.db, chapterId, page.id);
      expect(JSON.stringify(after.pages)).toBe(JSON.stringify(before.pages));
      expect(JSON.stringify(after.layers)).toBe(JSON.stringify(before.layers));
      expect(JSON.stringify(after.textBlocks)).toBe(JSON.stringify(before.textBlocks));
      expect(JSON.stringify(after.regions)).toBe(JSON.stringify(before.regions));
      // النمطان كما كُتبا حرفياً (وليس فقط «قريبان»)
      expect(after.textBlocks[0]!.style).toEqual(STYLE_A);
      expect(after.textBlocks[1]!.style).toEqual(STYLE_B);
    } finally {
      reopened.db.close();
    }
    const afterHistory = ctx.projects.listHistory(meta.id);
    const afterFonts = ctx.projects.listFontProfiles(meta.id);
    expect(JSON.stringify(afterHistory)).toBe(JSON.stringify(beforeHistory));
    expect(JSON.stringify(afterFonts)).toBe(JSON.stringify(beforeFonts));

    // البايتات الخام المخزنة (نص + نمط JSON) حرفياً كما كانت قبل الهجرة
    const afterBytes = readStoredTextBlockBytes(dbFile);
    expect(JSON.stringify(afterBytes)).toBe(JSON.stringify(beforeBytes));
  });

  it('history-durability: التعديلات الموثقة (عقد ipc.ts historyPush) تبقى كاملة وبالترتيب الزمني بعد إعادة الفتح', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1 });

    const TEXT_V1 = 'النص الأول';
    const TEXT_V2 = 'النص الثاني: السعر 42';
    const TEXT_V3 = 'النص الثالث «你好» النهائي';

    const { db } = ctx.projects.openProject(meta.id);
    const page = ctx.projects.listPages(db, chapterId)[0]!;
    const layerId = `${page.id}:L1`;
    ctx.projects.upsertLayer(db, {
      id: layerId,
      pageId: page.id,
      kind: 'text',
      name: 'حوار',
      order: 1,
      visible: true,
      opacity: 1,
      origin: 'user',
      bbox: { x: 8, y: 8, w: 220, h: 90 },
    });
    ctx.projects.upsertTextBlock(db, {
      id: `tb:${layerId}`,
      layerId,
      regionId: null,
      text: TEXT_V1,
      style: { ...DEFAULT_TEXT_STYLE },
      renderedAt: null,
    });

    // عقد ipc.ts:439-455 (historyPush) حرفياً: revision=COALESCE(MAX(revision),0)+1 و
    // ts=Date.now() — لا توجد واجهة خدمة أعلى من addHistory (تحقق: historyPush|pushHistory
    // بلا نتائج في src/main/services/projects/)؛ نكرر منطق معالج ipc هنا بوفائه.
    const pushLikeRenderer = (
      kind: string,
      payload: unknown,
      inverse: unknown,
      label: string,
      actor: 'user' | 'agent',
      providerId: string | null,
    ) => {
      const rev = (
        db.prepare('SELECT COALESCE(MAX(revision), 0) r FROM history').get() as { r: number }
      ).r;
      return ctx.projects.addHistory(db, {
        projectId: meta.id,
        pageId: page.id,
        kind,
        payload,
        inverse,
        label,
        actor,
        providerId,
        ts: Date.now(),
        revision: rev + 1,
      });
    };

    // تعديل موثق: نص جديد + أثر تراجع يحمل القديم (نمط CommandStack في الواجهة)
    ctx.projects.upsertTextBlock(db, {
      id: `tb:${layerId}`,
      layerId,
      regionId: null,
      text: TEXT_V2,
      style: { ...DEFAULT_TEXT_STYLE },
      renderedAt: null,
    });
    const e1 = pushLikeRenderer(
      'text:edit',
      { layerId, text: TEXT_V2 },
      { layerId, text: TEXT_V1 },
      'تحرير النص (2)',
      'user',
      null,
    );
    await sleep(5); // ts متمايزة قطعياً — الترتيب الزمني حتمي
    ctx.projects.upsertTextBlock(db, {
      id: `tb:${layerId}`,
      layerId,
      regionId: null,
      text: TEXT_V3,
      style: { ...DEFAULT_TEXT_STYLE },
      renderedAt: null,
    });
    const e2 = pushLikeRenderer(
      'text:edit',
      { layerId, text: TEXT_V3 },
      { layerId, text: TEXT_V2 },
      'تحرير النص (3)',
      'user',
      null,
    );
    await sleep(5);
    const e3 = pushLikeRenderer(
      'provider:translate',
      { segments: 3, model: 'gpt-x' },
      { segments: 0 },
      'ترجمة آلية',
      'agent',
      'prov-openai',
    );
    db.close();
    ctx.projects.saveProject(meta.id);

    // إعادة الفتح — listHistory يفتح اتصاله الخاص على القرص
    const hist = ctx.projects.listHistory(meta.id);
    expect(hist).toHaveLength(3);
    // الترتيب الزمني (تصاعدي ts — listHistory يقرأ DESC ثم يعكس)
    expect(hist[0]!.ts).toBeLessThan(hist[1]!.ts);
    expect(hist[1]!.ts).toBeLessThan(hist[2]!.ts);
    // كل حقول كل صف كما دُفعت — بلا استثناءات فضفاضة
    const rows = [hist[0]!, hist[1]!, hist[2]!];
    const pushed = [e1, e2, e3];
    for (let i = 0; i < rows.length; i++) {
      expect(rows[i]!.id).toBe(pushed[i]!.id);
      expect(rows[i]!.projectId).toBe(meta.id);
      expect(rows[i]!.pageId).toBe(page.id);
      expect(rows[i]!.kind).toBe(pushed[i]!.kind);
      expect(rows[i]!.payload).toEqual(pushed[i]!.payload);
      expect(rows[i]!.inverse).toEqual(pushed[i]!.inverse);
      expect(rows[i]!.label).toBe(pushed[i]!.label);
      expect(rows[i]!.actor).toBe(pushed[i]!.actor);
      expect(rows[i]!.providerId).toBe(pushed[i]!.providerId);
      expect(rows[i]!.ts).toBe(pushed[i]!.ts);
      expect(rows[i]!.revision).toBe(i + 1); // 1، 2، 3 بعقد ipc
    }
    expect(hist[2]!.actor).toBe('agent');
    expect(hist[2]!.providerId).toBe('prov-openai');

    // والحالة النهائية للنص = آخر تعديل موثق
    const reopened = ctx.projects.openProject(meta.id);
    try {
      expect(ctx.projects.getTextBlocks(reopened.db, page.id)[0]!.text).toBe(TEXT_V3);
    } finally {
      reopened.db.close();
    }
  });

  it('roundtrip-extended: طبقتان وكتلتان بنص عربي مختلط ونمط كامل → JSON حرفي بعد إعادة الفتح', async () => {
    const ctx = makeContext();
    const { meta, chapterId } = await makeProjectWithPages(ctx, { count: 1 });

    const MIXED_TEXT = 'السعر 42 و ١٢٣٫٥ ثم «你好»';
    const SFX_TEXT = 'SFX: ドドン⁉ — تأثير صوتي';
    const FULL_STYLE: TextStyle = {
      fontFamily: 'Noto Sans Arabic',
      fontSize: 26.5,
      bold: true,
      italic: true,
      align: 'end',
      color: '#1a1a1a',
      outlineColor: '#fefefe',
      outlineWidth: 2.25,
      lineHeight: 1.9,
      letterSpacing: 0.125,
      direction: 'rtl',
      autofit: false,
      minFontSize: 11,
    };

    const { db } = ctx.projects.openProject(meta.id);
    const page = ctx.projects.listPages(db, chapterId)[0]!;
    const layer1 = `${page.id}:L1`;
    const layer2 = `${page.id}:L2`;
    const regionId = `${page.id}:r:sfx`;
    ctx.projects.upsertLayer(db, {
      id: layer1,
      pageId: page.id,
      kind: 'text',
      name: 'حوار رئيسي',
      order: 7,
      visible: true,
      opacity: 1,
      origin: 'user',
      bbox: { x: 12, y: 34, w: 260, h: 96 },
    });
    ctx.projects.upsertLayer(db, {
      id: layer2,
      pageId: page.id,
      kind: 'text',
      name: 'تأثيرات صوتية',
      order: 9,
      visible: false,
      opacity: 0.65,
      origin: 'user',
      bbox: { x: 0.5, y: 7.25, w: 120, h: 40 },
    });
    ctx.projects.upsertRegion(db, {
      id: regionId,
      pageId: page.id,
      type: 'sfx',
      bbox: { x: 0.5, y: 7.25, w: 120, h: 40 },
      polygon: [
        [12.5, 30],
        [60, 30],
        [60, 80],
        [12.5, 80],
        [12.5, 30],
      ],
      direction: 'rtl',
      script: 'mixed',
      orientation: 'horizontal',
      language: 'mixed',
      bubbleId: null,
      confidence: 0.87,
      locked: true,
      editStatus: 'new',
      procStatus: 'pending',
    });
    // renderedAt قيمتان تحت تحكم الاختبار (null وISO ثابت) — لا طابع مولد داخل المقارنة
    ctx.projects.upsertTextBlock(db, {
      id: `tb:${layer1}`,
      layerId: layer1,
      regionId: null,
      text: MIXED_TEXT,
      style: FULL_STYLE,
      renderedAt: '2026-02-06T12:30:00.000Z',
    });
    ctx.projects.upsertTextBlock(db, {
      id: `tb:${layer2}`,
      layerId: layer2,
      regionId,
      text: SFX_TEXT,
      style: { ...DEFAULT_TEXT_STYLE, fontSize: 14, direction: 'ltr', letterSpacing: -0.1 },
      renderedAt: null,
    });
    const before = readPageState(ctx.projects, db, chapterId, page.id);
    db.close();
    ctx.projects.saveProject(meta.id);

    // إغلاق ثم فتح عبر مثيل خدمة جديد على نفس القرص (محاكاة إعادة تشغيل التطبيق)
    const restarted = new ProjectService(ctx.appDb, join(ctx.root, 'projects'));
    const reopened = restarted.openProject(meta.id);
    try {
      const after = readPageState(restarted, reopened.db, chapterId, page.id);
      expect(JSON.stringify(after.pages)).toBe(JSON.stringify(before.pages));
      expect(JSON.stringify(after.layers)).toBe(JSON.stringify(before.layers));
      expect(JSON.stringify(after.textBlocks)).toBe(JSON.stringify(before.textBlocks));
      expect(JSON.stringify(after.regions)).toBe(JSON.stringify(before.regions));
      // النص المختلط والنمط الكامل حرفيين — لا تطبيع خفياً في مسار الحفظ
      expect(after.textBlocks[0]!.text).toBe(MIXED_TEXT);
      expect(after.textBlocks[0]!.style).toEqual(FULL_STYLE);
      expect(after.textBlocks[1]!.text).toBe(SFX_TEXT);
      expect(after.textBlocks[1]!.regionId).toBe(regionId);
      expect(after.regions[0]!.polygon).toEqual(before.regions[0]!.polygon);
    } finally {
      reopened.db.close();
    }
  });
});
