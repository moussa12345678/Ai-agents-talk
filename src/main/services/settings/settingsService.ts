// SettingsService — إعدادات التطبيق (تخزين في app DB) (PHASE 12/19)
import type BetterSqlite3 from 'better-sqlite3';
import type { AppSettings } from '@shared/contracts/ipc';

const DEFAULTS: AppSettings = {
  locale: 'ar',
  autonomy: 'manual',
  budgetUsd: null,
  maxRequestsPerRun: null,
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
    return { ...DEFAULTS, ...stored } as AppSettings;
  }

  set(patch: Partial<AppSettings>): AppSettings {
    const current = this.get();
    const next = { ...current, ...patch };
    const upsert = this.appDb.prepare(
      `INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = ?`,
    );
    for (const [k, v] of Object.entries(patch)) {
      const json = JSON.stringify(v);
      upsert.run(k, json, json);
    }
    return next;
  }
}
