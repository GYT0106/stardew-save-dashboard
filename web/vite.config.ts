import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  esbuild: {
    // xnb.js 通过类名推导 XNB 类型名（如 Texture2DReader → Texture2D），
    // 一旦压缩改名就会解析失败，因此保留类名。
    keepNames: true,
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    minify: false,
    chunkSizeWarningLimit: 8000,
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:51880',
        changeOrigin: true,
      },
    },
  },
});
