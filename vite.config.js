import { defineConfig } from 'vite';

// O HTML é renderizado pelo servidor. O Vite só empacota JS/CSS e grava o
// manifesto que server/lib/assets.js usa para descobrir os nomes com hash.
export default defineConfig({
  appType: 'custom',
  build: {
    outDir: 'dist',
    manifest: 'manifest.json',
    target: 'es2022',
    chunkSizeWarningLimit: 900,
    rolldownOptions: {
      input: { site: 'client/site/main.js', admin: 'client/admin/main.js' },
    },
  },
});
