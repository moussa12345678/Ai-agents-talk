# دليل التطوير — DEVELOPMENT (PHASE 11)

## المتطلبات
- Node.js ≥ 22 (المرجعي: 24) + npm.
- للبناء على Windows: لا متطلبات إضافية (كل الاعتماديات native لها prebuilt لـ win-x64:
  `better-sqlite3`, `sharp`).
- في بيئات CI/Linux بدون حاجة لتشغيل Electron: `ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci`.

## الأوامر
| الأمر | الوظيفة |
|---|---|
| `npm ci` | تثبيت مثبت (package-lock.json ملزم — Dependency Locking) |
| `npm run typecheck` | `tsc --noEmit` صارم على main/shared (node) + renderer (web) |
| `npm run lint` | ESLint (typescript-eslint recommended) |
| `npm run format` | Prettier |
| `npm run build` | esbuild: dist/main.cjs + dist/preload.cjs + dist/renderer.js |
| `npm test` | Vitest (unit + integration) |
| `npm run dev` | بناء + تشغيل Electron |
| `npm run dist:win` | electron-builder → NSIS + Portable (Windows) |
| `npm run smoke:win` | اختبار دخان Windows (بناء/اختبارات/إقلاع/بقاء/إنهاء) |

## استراتيجية الفروع (Branch Strategy)
- `main`: محمي — يُدمج فيه فقط عبر Pull Request بعد نجاح CI (typecheck+lint+build+test).
- فروع ميزات: `layer-1/<scope>`، `feat/<scope>`، `fix/<scope>` — Conventional Commits
  (`feat:` / `fix:` / `docs:` / `test:` / `chore:`).
- لا force-push على main أبداً.

## قواعد معمارية إلزامية للكود
1. **الخدمات في `src/main/services/` لا تستورد `electron` مطلقاً** — تُختبر في Node مباشرة
   (هذا ما يجعل الاختبارات حقيقية وليست شكلية). `main.ts` فقط هو من يوصلها بـ Electron.
2. **Renderer لا يعرف المزودين** — يتحدث عبر `window.zenith` (preload) فقط.
3. **أي نداء AI عبر Gateway** — إضافة مسار شبكي خارج Gateway = مخالفة ADR-0002.
4. **أي كيان نصي يحمل `direction` و`script`** (درس R4 من التدقيق).
5. **لا أسرار في الكود** — حتى لأغراض الاختبار؛ CI يفحص (`ci.yml` secrets scan).

## إضافة مزود AI جديد (Provider Adapter)
1. أنشئ `src/main/services/ai/providers/<name>.ts` منفذاً للقدرات المطلوبة فقط
   (`TranslationProvider` و/أو `OcrProvider` …) من `@shared/contracts/ai`.
2. سجّله في `providerRegistry.ts` مع `capabilities` المعلنة بصدق.
3. المفتاح يُقرأ من `SecureStore` (لا من env/كود) ويسجل `ApiUsage` تلقائياً عبر Gateway.
4. أضف اختباراً بمزود وهمي (fetch mock) — الاختبار الحقيقي يتطلب مفتاح مستخدم ولا يدخل CI.
5. حلل أخطاءه إلى أكواد `AI_*` الموحدة (`errors.ts`) — لا تمرر نصوص خطأ خام للمستخدم.

## قواعد الأمان
- المفاتيح: safeStorage فقط؛ السجلات تمر عبر `redact()` — ممنوع تسجيل أي رأس Authorization.
- الأرشيفات: عبر `safeEntryName()` (رفض `..` و`\` وNUL والمسارات المطلقة) + حدود حجم (ADR/مواصفة KŌMA).
- أي تنفيذ لعمليات ملفات واسعة يمر بـ `BackupService.snapshot()` أولاً (non-destructive).

## الخلفية التاريخية للقرار
انظر `docs/architecture/adr/ADR-0001-to-0007.md` — كل قرار معماري موثق بحالته وبديله المرفوض.
