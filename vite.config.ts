import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

const ROOT_DIR = import.meta.dirname;

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(ROOT_DIR, 'dist');
          const srcAssets = path.resolve(ROOT_DIR, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      {
        name: 'serve-and-copy-pdfjs-assets',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distPdfjsDir = path.resolve(ROOT_DIR, 'dist/pdfjs');
          const cmapsSrc = path.resolve(ROOT_DIR, 'node_modules/pdfjs-dist/cmaps');
          const fontsSrc = path.resolve(ROOT_DIR, 'node_modules/pdfjs-dist/standard_fonts');
          if (fs.existsSync(cmapsSrc)) {
            fs.cpSync(cmapsSrc, path.join(distPdfjsDir, 'cmaps'), {recursive: true, force: true});
          }
          if (fs.existsSync(fontsSrc)) {
            fs.cpSync(fontsSrc, path.join(distPdfjsDir, 'standard_fonts'), {recursive: true, force: true});
          }
        },
        configureServer(server) {
          server.middlewares.use('/pdfjs', (req, res, next) => {
            const rel = (req.url || '').split('?')[0].replace(/^\/+/, '');
            if (!rel.startsWith('cmaps/') && !rel.startsWith('standard_fonts/')) {
              next();
              return;
            }
            const safePath = path.resolve(ROOT_DIR, 'node_modules/pdfjs-dist', rel);
            const allowedRoot = path.resolve(ROOT_DIR, 'node_modules/pdfjs-dist');
            if (!safePath.startsWith(allowedRoot + path.sep) || !fs.existsSync(safePath)) {
              next();
              return;
            }
            const ext = path.extname(safePath).toLowerCase();
            const mime =
              ext === '.bcmap'
                ? 'application/octet-stream'
                : ext === '.ttf'
                  ? 'font/ttf'
                  : 'application/octet-stream';
            res.setHeader('Content-Type', mime);
            fs.createReadStream(safePath).pipe(res);
          });
        },
      },
      {
        name: 'redirect-admin-trailing-slash',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            if (req.url === '/admin' || req.url?.startsWith('/admin?')) {
              const query = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
              res.writeHead(302, { Location: `/admin/${query}` });
              res.end();
              return;
            }
            next();
          });
        },
        configurePreviewServer(server) {
          server.middlewares.use((req, res, next) => {
            if (req.url === '/admin' || req.url?.startsWith('/admin?')) {
              const query = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
              res.writeHead(302, { Location: `/admin/${query}` });
              res.end();
              return;
            }
            next();
          });
        },
      },
    ],
    build: {
      rollupOptions: {
        input: {
          main: path.resolve(ROOT_DIR, 'index.html'),
          admin: path.resolve(ROOT_DIR, 'admin/index.html'),
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(ROOT_DIR, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
