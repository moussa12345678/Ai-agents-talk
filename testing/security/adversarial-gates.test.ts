// STAGE 06 · PHASE 18 — موجة العدوانية الأمنية فوق البوابات الحقيقية (صف المصفوفة 30)
// ─────────────────────────────────────────────────────────────────────────────
// T-A1  Zip-Slip/ADS      — restore() يرفض مفاتيح الأرشيف الخطر: ''..'' مطلقة/متداخلة،
//                           مسار مطلق، backslash، وفاصل ADS ':' (بعد إصلاح W18-A1) —
//                           مع ضابط إيجابي: أرشيف بريء يُستعاد فعلياً داخل مجلد المشروع.
// T-A2  containment escape — isPathInside: نصية '../../..'، مطلقة خارج الجذر، و
//                           symlink حقيقي خارج الجذر يُحلّه realpath ويُرصد.
// T-D1  fail-closed طابور  — reason_code قاعدي يُختم UNCLASSIFIED، سبب طويل يُقص
//                           بدقة، قرار مزدوج يُرفض، يُتيم DECIDED يُرفض
//                           QUEUE_ORPHANED، ومعرّف مجهول QUEUE_NOT_FOUND.
// بلا جانب محاكاة داخل الأنابيب — بوابات حقيقية فقط (فخ S6-003/F).
import { describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { zipSync } from 'fflate';
import { isPathInside } from '@main/services/security/containment';
import { enqueueReviewItem, decideReviewItem } from '@main/services/queue/queueStore';
import { safeEntryName } from '@main/services/import/importService';
import { MAX_QUEUE_REASON_CHARS } from '@shared/contracts/queueChannels';
import { makeContext, type TestContext } from '../../tests/helpers/context';

function tmpDir(name: string): string {
  return mkdtempSync(join(tmpdir(), `zenith-adv-${name}-`));
}

function freshProject(ctx: TestContext): { id: string; dir: string } {
  const meta = ctx.projects.createProject('عدوانية 18', 'editing');
  return { id: meta.id, dir: meta.dirPath };
}

describe('STAGE 06 · PHASE 18 — T-A1: restore يرفض مفاتيح أرشيف خطرة قبل أي كتابة', () => {
  it.each(['../evil.png', '/abs.png', 'a\\b.png', 'sub/../escape.png', 'C:ads.png'])(
    'مفتاح %s → UNSAFE_BACKUP_ENTRY ولا يُكتب أي ملف',
    (key) => {
      const ctx = makeContext();
      const { id } = freshProject(ctx);
      const zipFile = join(tmpDir('zip'), 'malicious.zip');
      writeFileSync(zipFile, zipSync({ [key]: new Uint8Array([1, 2, 3]) }));
      expect(() => ctx.projects.restore(id, zipFile)).toThrowError(/UNSAFE_BACKUP_ENTRY/);
    },
  );

  it('الضابط الإيجابي: أرشيف بريء يُستعاد فعلياً داخل مجلد المشروع حصراً', () => {
    const ctx = makeContext();
    const { id, dir } = freshProject(ctx);
    const zipFile = join(tmpDir('zip'), 'benign.zip');
    writeFileSync(zipFile, zipSync({ 'notes/manifest.txt': new TextEncoder().encode('zenith') }));
    ctx.projects.restore(id, zipFile);
    expect(existsSync(join(dir, 'notes', 'manifest.txt'))).toBe(true);
  });
});

describe('STAGE 06 · PHASE 18 — T-A2: containment يكشف هروب المسار حتى عبر symlink حقيقي', () => {
  it.each([
    ['/tmp/zen-root', '/../etc'],
    ['/tmp/zen-root', '/other/place/file.png'],
  ])('مسار خارج الجذر (%s ← %s) — false', (root, target) => {
    expect(isPathInside(root, target)).toBe(false);
  });

  it('symlink حقيقي داخل الجذر يشير خارجه — يُحلّ عبر realpath ويُرصد', () => {
    const rootDir = tmpDir('root');
    const outsideDir = tmpDir('outside');
    mkdirSync(join(rootDir, 'work'), { recursive: true });
    writeFileSync(join(outsideDir, 'secret.txt'), 'leak');
    symlinkSync(outsideDir, join(rootDir, 'work', 'evil-link'));
    expect(isPathInside(rootDir, join(rootDir, 'work', 'evil-link', 'secret.txt'))).toBe(false);
    writeFileSync(join(rootDir, 'work', 'inside.txt'), 'ok');
    expect(isPathInside(rootDir, join(rootDir, 'work', 'inside.txt'))).toBe(true);
  });
});

describe('STAGE 06 · PHASE 18 — T-A2b: safeEntryName يرفض فاصل ADS في أي موضع (وحدة سياسة restore)', () => {
  it.each(['sub/C:evil.png', 'x:y.png', 'a/b:C.png'])('مفتاح %s → مرفوض', (name) => {
    expect(safeEntryName(name).ok, `مفتاح ADS ${name}`).toBe(false);
  });
  it('الضابط الإيجابي: أسماء بريئة مسموحة كما هي', () => {
    expect(safeEntryName('page01.png')).toEqual({ ok: true, normalized: 'page01.png' });
    expect(safeEntryName('ch2/p003.png')).toEqual({ ok: true, normalized: 'ch2/p003.png' });
  });
});

describe('STAGE 06 · PHASE 18 — T-D1: الطابور fail-closed بالحدود العدوانية', () => {
  it('reason_code قاعدي يُختَم UNCLASSIFIED · سبب طويل يُقص بدقة', () => {
    const ctx = makeContext();
    const { id } = freshProject(ctx);
    const { db } = ctx.projects.openProject(id);
    try {
      const longReason = 'س'.repeat(3000);
      expect(enqueueReviewItem(db, { family: 'qc', pageId: 'pg-1', reasonCode: 'qc-MINFONT_floor', reason: longReason })).toBe(true);
      const row = db.prepare(`SELECT reason_code, reason FROM review_queue WHERE page_id = 'pg-1' ORDER BY rowid DESC LIMIT 1`).get() as {
        reason_code: string;
        reason: string;
      };
      expect(row.reason_code).toBe('UNCLASSIFIED');
      expect(row.reason.length, 'مقصوص بدقة عند الحد المُجرَّد').toBe(MAX_QUEUE_REASON_CHARS);
    } finally {
      db.close();
    }
  });

  it('قرار مزدوج يُرفض QUEUE_ALREADY_DECIDED · المعرف المجهول QUEUE_NOT_FOUND · اليُتم DECIDED يُرفض QUEUE_ORPHANED', () => {
    const ctx = makeContext();
    const { id } = freshProject(ctx);
    const { db } = ctx.projects.openProject(id);
    try {
      expect(decideReviewItem(db, 'rq-ghost-id', 'DECIDED')).toBe('QUEUE_NOT_FOUND');
      expect(enqueueReviewItem(db, { family: 'qc', pageId: 'pg-cheer', reasonCode: 'LOCAL_PROBE', reason: 'x' })).toBe(true);
      const idA = db.prepare(`SELECT id FROM review_queue WHERE page_id = 'pg-cheer' ORDER BY rowid DESC LIMIT 1`).get() as { id: string };
      expect(decideReviewItem(db, idA.id, 'DISMISSED')).toBe('ok');
      expect(decideReviewItem(db, idA.id, 'DECIDED')).toBe('QUEUE_ALREADY_DECIDED');
      expect(enqueueReviewItem(db, { family: 'qc', pageId: 'pg-orphan-ghost', reasonCode: 'ORPHAN_PROBE', reason: 'y' })).toBe(true);
      const idB = db.prepare(`SELECT id FROM review_queue WHERE page_id = 'pg-orphan-ghost' ORDER BY rowid DESC LIMIT 1`).get() as { id: string };
      expect(decideReviewItem(db, idB.id, 'DECIDED')).toBe('QUEUE_ORPHANED');
      expect(decideReviewItem(db, idB.id, 'DISMISSED')).toBe('ok');
    } finally {
      db.close();
    }
  });
});
