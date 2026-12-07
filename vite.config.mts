import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

// 版本號統一取自 package.json，建置時注入前端，避免兩處各自維護
const APP_VERSION = JSON.parse(fs.readFileSync(path.resolve(rootDir, 'package.json'), 'utf-8')).version;

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(APP_VERSION),
  },
  root: path.resolve(rootDir, 'workbench/ui'),
  publicDir: path.resolve(rootDir, 'public'),
  plugins: [
    react(),
    {
      name: 'no-cache-audio',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url?.startsWith('/audio/')) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          }
          next();
        });
      },
    },
  ],
  resolve: {
    dedupe: ['react', 'react-dom', 'remotion', '@remotion/player'],
    alias: {
      '@studio': path.resolve(rootDir, 'src'),
    },
  },
  server: {
    port: 4320,
    strictPort: false,
    fs: {
      allow: [path.resolve(rootDir)],
    },
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:4321',
        changeOrigin: true,
      },
      '/out': {
        target: 'http://127.0.0.1:4321',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: path.resolve(rootDir, 'workbench/ui/dist'),
    emptyOutDir: true,
  },
});
