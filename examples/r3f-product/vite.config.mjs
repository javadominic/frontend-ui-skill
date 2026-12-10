import { defineConfig } from 'vite';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
export default defineConfig({
  root,
  base: './',
  publicDir: resolve(root, '../experiences/assets'),
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1', port: 4173 },
  build: { outDir: resolve(root, 'dist'), emptyOutDir: true, target: 'es2022' }
});
