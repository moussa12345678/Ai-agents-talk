import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@shared': r('./src/shared'),
      '@main': r('./src/main'),
      '@renderer': r('./src/renderer'),
    },
  },
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    environment: 'node',
    testTimeout: 30000,
    hookTimeout: 90000,
    reporters: ['default'],
    // بيئة sandbox: worker_threads أكثر استقراراً من forks هنا (تجنب SIGABRT)
    pool: 'threads',
    fileParallelism: false,
  },
});
