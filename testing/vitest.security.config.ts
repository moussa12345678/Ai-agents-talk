// STAGE 06 · PHASE 18 — حزمة العدوانية الأمنية (بروتوكول المالك · تحكيم 03-3)
// حزمة مستقلة قابلة للتشغيل الحيّ بأمر واحد ولا تعطل حزمة التطبيق اليومية:
//   npm run test:adversarial   → testing/security فقط
//   npm run test:performance   → testing/performance فقط
// بلا تعطيل، بلا continue-on-error، بلا || true — فشلُها فشلٌ حقيقي ظاهر.
import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

export default defineConfig({
  root,
  resolve: {
    alias: {
      '@shared': `${root}/src/shared`,
      '@main': `${root}/src/main`,
    },
  },
  test: {
    include: ['testing/security/**/*.test.ts', 'testing/performance/**/*.test.ts'],
    environment: 'node',
    testTimeout: 600000,
    hookTimeout: 300000,
    reporters: ['default'],
    pool: 'threads',
    fileParallelism: false,
  },
});
