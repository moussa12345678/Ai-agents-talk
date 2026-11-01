// احتواء المسارات — فحوصات أمنية نقية قابلة للاختبار مباشرة (بوابة ما قبل الطبقة 3)
// PL3-177: resolve() المعجمي لا يرى الـ symlinks — مسار داخل مجلد المشاريع قد يشير
// خارجه فعلياً (PoC حي مرتين في P21-08/P22-07). الاحتواء الحقيقي يتطلب realpath.
// PL3-067: originalPath مسموم في قاعدة بيانات مستعادة يفتح سلسلة تسريب ملفات
// المستخدم إلى PNG المصدَّر — الاحتواء هنا يقطع السلسلة عند الطرفين (استعادة + تصدير).
import { existsSync, mkdirSync, realpathSync, rmSync } from 'node:fs';
import { isAbsolute, relative, resolve, dirname, basename, join } from 'node:path';

/**
 * هل «target» داخل «root» فعلياً؟
 * يستخدم realpath لل(existing) — symlink يُحل إلى هدفه الحقيقي قبل المقارنة.
 * للمسارات غير الموجودة: نصعد إلى أقرب سلف موجود ونحله realpath ثم نلحق البقية —
 * بهذا يُكشف الرمز في أي عمق من المسار حتى لو الهدف النهائي غير موجود بعد.
 */
export function isPathInside(root: string, target: string): boolean {
  let rootReal: string;
  try {
    rootReal = existsSync(root) ? realpathSync(root) : resolve(root);
  } catch {
    return false;
  }
  const absTarget = isAbsolute(target) ? target : resolve(rootReal, target);
  let targetReal: string;
  try {
    if (existsSync(absTarget)) {
      targetReal = realpathSync(absTarget);
    } else {
      // اصعد لأقرب سلف موجود، حلّه، ثم ألحق البقية كما هي
      let dir = dirname(absTarget);
      let rest = basename(absTarget);
      while (!existsSync(dir)) {
        const parent = dirname(dir);
        if (parent === dir) break; // وصلنا الجذر
        rest = join(basename(dir), rest);
        dir = parent;
      }
      targetReal = join(realpathSync(dir), rest);
    }
  } catch {
    return false;
  }
  const rel = relative(rootReal, targetReal);
  return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel);
}

/**
 * PL3-177: احتواء وجهة التصدير — طبقتان:
 * 1) فحص معجمي سريع (يوقف ../ والأسماء المطلقة قبل أي إنشاء).
 * 2) إنشاء المجلد ثم فحص realpath — symlink داخل مجلد المشاريع يشير خارجه
 *    يُكشف هنا؛ ما أنشأناه نتيجة ذلك يُنظَّف قبل رفض الطلب.
 */
export function assertExportContainment(projectsRoot: string, targetDir: string): void {
  const rel = relative(resolve(projectsRoot), resolve(targetDir));
  if (rel.startsWith('..') || isAbsolute(rel)) {
    throw new Error('EXPORT_PATH_MUST_BE_INSIDE_PROJECTS');
  }
  const existed = existsSync(targetDir);
  mkdirSync(targetDir, { recursive: true });
  const realRoot = realpathSync(projectsRoot);
  const realTarget = realpathSync(targetDir);
  const relReal = relative(realRoot, realTarget);
  if (relReal.startsWith('..') || isAbsolute(relReal)) {
    if (!existed) {
      // نظّف ما أنشأناه للتو عبر الرمز — لا نترك أثراً خارج الحاوية
      try {
        rmSync(realTarget, { recursive: true, force: true });
      } catch {
        /* أفضل جهد */
      }
    }
    throw new Error(`EXPORT_PATH_SYMLINK_ESCAPE:${realTarget}`);
  }
}
