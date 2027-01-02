import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import { createHash } from 'node:crypto';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(({command}) => {
  const story = '/cafe/story-web.glb';
  const source = path.join(import.meta.dirname, 'public', story);
  // Provide content-addressed static files for hosts that filter large .glb requests.
  const parts: {url: string; bytes: Buffer}[] = [];
  if (command === 'build') {
    const model = fs.readFileSync(source);
    if (model.toString('ascii', 0, 4) !== 'glTF' || model.readUInt32LE(8) !== model.length) {
      throw new Error('Missing or incomplete web café export. Run the café packer before deploying.');
    }
    const size = 2 * 1024 * 1024;
    for (let offset = 0; offset < model.length; offset += size) {
      const bytes = model.subarray(offset, offset + size);
      const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 16);
      parts.push({url: '/assets/cafe-' + hash + '.bin', bytes});
    }
  }
  return {
    define: {
      'import.meta.env.CAFE_PARTS': JSON.stringify(
        parts.map(({url, bytes}) => ({url, size: bytes.length})),
      ),
      'import.meta.env.BUNDLED_CAFE_STORY': JSON.stringify(
        fs.existsSync(source) ? story : '',
      ),
    },
    plugins: [
      {
        name: 'cafe-static-parts',
        apply: 'build',
        buildStart() {
          for (const part of parts) {
            this.emitFile({type: 'asset', fileName: part.url.slice(1), source: part.bytes});
          }
        },
      },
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
          const distDir = path.resolve(import.meta.dirname, 'dist');
          // Keep the 191 MiB Blender master in LFS, off the production CDN.
          const master = path.join(distDir, 'cafe/ReviewFlow-Busy-Cafe-Story.glb');
          if (fs.existsSync(master)) fs.unlinkSync(master);
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    build: {
      target: ['chrome87', 'edge88', 'firefox78', 'safari14'],
      sourcemap: false,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('/three/')) return 'vendor-cafe';
            if (id.includes('firebase')) return 'vendor-firebase';
            if (id.includes('jspdf') || id.includes('html2canvas') || id.includes('canvg') || id.includes('qrcode')) {
              return 'vendor-pdf';
            }
            if (id.includes('/motion') || id.includes('framer-motion')) return 'vendor-motion';
            if (id.includes('lucide-react')) return 'vendor-icons';
            return 'vendor';
          },
        },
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
