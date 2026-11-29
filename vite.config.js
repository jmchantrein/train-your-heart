import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Intègre le JS et le CSS dans index.html : la page fonctionne aussi ouverte depuis le disque
// (double-clic, file://), où les navigateurs bloquent le chargement de scripts séparés.
const inlineAssets = () => ({
  name: 'inline-assets',
  enforce: 'post',
  generateBundle(_, bundle) {
    const html = bundle['index.html'];
    for (const [file, item] of Object.entries(bundle)) {
      const escaped = file.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (file.endsWith('.js')) {
        // « </script » dans le code fermerait la balise : on l'échappe (équivalent en JS).
        const code = item.code.replace(/<\/script/gi, '<\\/script');
        html.source = html.source.replace(new RegExp(`<script[^>]*src="[^"]*${escaped}"[^>]*></script>`), () => `<script type="module">${code}</script>`);
        delete bundle[file];
      } else if (file.endsWith('.css')) {
        html.source = html.source.replace(new RegExp(`<link[^>]*href="[^"]*${escaped}"[^>]*>`), () => `<style>${item.source}</style>`);
        delete bundle[file];
      }
    }
  },
});

export default defineConfig({
  plugins: [react(), tailwindcss(), inlineAssets()],
  base: './',
  build: {
    outDir: 'dist',
    modulePreload: false,
  },
});
