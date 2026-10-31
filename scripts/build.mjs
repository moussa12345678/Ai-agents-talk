// Zenith build script — esbuild bundles (main CJS / preload CJS / renderer IIFE)
import { build } from 'esbuild';
import { cp, mkdir } from 'node:fs/promises';

const nativeExternals = ['electron', 'better-sqlite3', 'sharp', 'harfbuzzjs'];

await mkdir('dist', { recursive: true });

await build({
  entryPoints: ['src/main/main.ts'],
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  outfile: 'dist/main.cjs',
  external: nativeExternals,
  sourcemap: true,
  logLevel: 'info',
});

await build({
  entryPoints: ['src/main/preload.ts'],
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  outfile: 'dist/preload.cjs',
  external: ['electron'],
  sourcemap: true,
  logLevel: 'info',
});

await build({
  entryPoints: ['src/renderer/main.tsx'],
  bundle: true,
  platform: 'browser',
  target: 'es2022',
  format: 'iife',
  outfile: 'dist/renderer.js',
  define: { 'process.env.NODE_ENV': '"production"' },
  sourcemap: true,
  logLevel: 'info',
});

await cp('src/renderer/index.html', 'dist/index.html');
await cp('src/renderer/styles.css', 'dist/styles.css');
console.log('✓ Zenith build complete → dist/');
