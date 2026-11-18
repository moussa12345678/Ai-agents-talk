// SettingsService — إعدادات التطبيق (تخزين في app DB) (PHASE 12/19)
// STAGE 06 · PHASE 05 (FR-T6-015 · S6-N): مفتاح autonomy هنا هو «الافتراضي
// للمشاريع الجديدة» حصراً (يستهلكه projectService.defaultAutonomy عند
// الإنشاء) — ليس مصدر سلوك أي تشغيل؛ مصدر الحقيقة الوحيد للمستوى هو صف
// المشروع (project_index.autonomy).
import type BetterSqlite3 from 'better-sqlite3';
import type { AppSettings } from '@shared/contracts/ipc';
import { normalizeAutonomyLevel } from '@shared/domain/types';

const DEFAULTS: AppSettings = {
  locale: 'ar',
  autonomy: 'L0',
  budgetUsd: null,
  maxRequestsPerRun: null,
  // STAGE 06 · PHASE 06 (FR-T6-016 · L10 · S6-O): سقف ميزانية الفصل — null
  // افتراضاً (fail-closed: مسار سحابي حقيقي بلا سقف ⇒ رفض قبل الشبكة).
  // الدمج الرجعي في get() يكمّل القواعد القديمة بلا هجرة (نمط digitPolicy).
  chapterBudgetUsd: null,
  defaultMode: 'editing',
  devMockProvider: true,
  // P15 (C01-3 · B01-4): سياسة الأرقام الافتراضية — الغياب = امتناع (FR-T4-011).
  // كفاية وحدها للتوافق الرجعي: دمج get() {...DEFAULTS, ...stored} يكمّل القواعد القديمة (هجرة صفرية).
  digitPolicy: 'preserve',
};

export class SettingsService {
  constructor(private appDb: BetterSqlite3.Database) {}

  get(): AppSettings {
    const rows = this.appDb.prepare(`SELECT key, value FROM app_settings`).all() as {
      key: string;
      value: string;
    }[];
    const stored: Record<string, unknown> = {};
    for (const r of rows) {
      try {
        stored[r.key] = JSON.parse(r.value);
      } catch {
        /* تجاهل */
      }
    }
    // STAGE 06 · PHASE 05 (FR-T6-015): تطبيع الافتراضي عند القراءة — قيمة
    // قديمة (manual/ai-assisted/full-auto) في قاعدة موجودة تُسقط على
    // L0/L1/L3 قبل أي استهلاك؛ المخزن نفسه لا يُلمس (كتابة جديدة تحل محله).
    const merged = { ...DEFAULTS, ...stored } as AppSettings;
    return { ...merged, autonomy: normalizeAutonomyLevel(merged.autonomy) };
  }

  set(patch: Partial<AppSettings>): AppSettings {
    const current = this.get();
    const next = { ...current, ...patch };
    // STAGE 06 · PHASE 05 (W14-D/م3): العائد مطبَّع كالقراءة — لا قيمة قديمة
    // خام تعبر حدود IPC من قناة الكتابة (تماثل مع get وقائمة سماح المشاريع)
    const normalized: AppSettings = { ...next, autonomy: normalizeAutonomyLevel(next.autonomy) };
    const upsert = this.appDb.prepare(
      `INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = ?`,
    );
    for (const [k, v] of Object.entries(patch)) {
      const json = JSON.stringify(v);
      upsert.run(k, json, json);
    }
    return normalized;
  }
}
