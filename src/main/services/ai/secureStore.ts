// SecretVault — واجهة تخزين المفاتيح + تطبيقات قابلة للاختبار (ADR-0005)
// الإنتاج: safeStorage (DPAPI) — يُعرَّف في جذر التركيب main.ts (لأنه يستورد electron).
// المفاتيح لا تدخل قاعدة البيانات ولا السجلات — المخزن يحمل keyRef فقط.
import { mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';

export interface SecretVault {
  set(id: string, secret: string): Promise<void>;
  get(id: string): Promise<string | null>;
  delete(id: string): Promise<void>;
  list(): Promise<string[]>;
  /** وصف طريقة التخزين — يظهر في الواجهة بصراحة */
  backendName(): string;
}

/** للذاكرة — اختبارات وجلسات بلا تخزين آمن متاح */
export class MemoryVault implements SecretVault {
  private map = new Map<string, string>();
  async set(id: string, secret: string) {
    this.map.set(id, secret);
  }
  async get(id: string) {
    return this.map.get(id) ?? null;
  }
  async delete(id: string) {
    this.map.delete(id);
  }
  async list() {
    return [...this.map.keys()];
  }
  backendName(): string {
    return 'memory (session only)';
  }
}

/** للبيئات التطويرية فقط — ملفات 0600 مع تحذير صريح؛ الإنتاج يستخدم safeStorageVault */
export class DevFileVault implements SecretVault {
  constructor(private dir: string) {
    mkdirSync(dir, { recursive: true });
  }
  private file(id: string) {
    if (/[\\/\0]/.test(id)) throw new Error('BAD_SECRET_ID');
    return join(this.dir, `${id}.secret`);
  }
  async set(id: string, secret: string) {
    writeFileSync(this.file(id), secret, { mode: 0o600 });
  }
  async get(id: string) {
    return existsSync(this.file(id)) ? readFileSync(this.file(id), 'utf8') : null;
  }
  async delete(id: string) {
    if (existsSync(this.file(id))) rmSync(this.file(id));
  }
  async list() {
    const { readdirSync } = await import('node:fs');
    return readdirSync(this.dir)
      .filter((f) => f.endsWith('.secret'))
      .map((f) => f.replace(/\.secret$/, ''));
  }
  backendName(): string {
    return 'dev-files (NOT for production)';
  }
}
