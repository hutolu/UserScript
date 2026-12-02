import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

const DIR = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  root: DIR,
  plugins: [vue()],
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
    'process.env.VITE_LOGGER_ENABLED': JSON.stringify('false'),
  },
  build: {
    // packages/core -> main/.build/core（中间产物唯一目录，文件名与产物一致）
    outDir: path.resolve(DIR, '../../.build/core'),
    emptyOutDir: true,
    target: 'es2022',
    minify: 'oxc',
    cssCodeSplit: false,
    lib: {
      entry: path.resolve(DIR, 'src/vendor/index.ts'),
      name: 'HTLVendor',
      formats: ['iife'],
      fileName: () => 'core.min.js',
      cssFileName: 'core.min',
    },
  },
})
