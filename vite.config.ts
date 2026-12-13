import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'keep-hero-image-url',
        apply: 'build',
        closeBundle(): void {
          // Vite rewrites the hero path inside index.html to a hashed file.
          // The <img> keeps /src/assets/images/..., so restore that URL in
          // the published HTML and drop the unused hashed copy.
          const href = '/src/assets/images/ha_leather_atelier_hero_1795881330765.jpg';
          const distDir = path.resolve(__dirname, 'dist');
          const indexFile = path.join(distDir, 'index.html');
          if (fs.existsSync(indexFile)) {
            const html = fs.readFileSync(indexFile, 'utf8');
            const restored = html.replace(
              /\/assets\/ha_leather_atelier_hero_[^"']+\.jpg/g,
              href,
            );
            if (restored !== html) fs.writeFileSync(indexFile, restored);
          }
          const hashedDir = path.join(distDir, 'assets');
          if (!fs.existsSync(hashedDir)) return;
          for (const name of fs.readdirSync(hashedDir)) {
            if (name.startsWith('ha_leather_atelier_hero_') && name.endsWith('.jpg')) {
              fs.unlinkSync(path.join(hashedDir, name));
            }
          }
        },
      },
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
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
