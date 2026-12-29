import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

export default defineConfig({
  root: __dirname,
  plugins: [react()],
  server: { fs: { allow: [resolve(__dirname, '..')] } },
  build: {
    outDir: resolve(__dirname, '../dist-demo'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: resolve(__dirname, 'index.html'),
        react: resolve(__dirname, 'react.html'),
        site: resolve(__dirname, 'site.html'),
        landing: resolve(__dirname, 'landing.html'),
        article: resolve(__dirname, 'article.html'),
        blog: resolve(__dirname, 'blog.html'),
        about: resolve(__dirname, 'about.html'),
        docs: resolve(__dirname, 'docs.html'),
        screens: resolve(__dirname, 'screens.html'),
        forms: resolve(__dirname, 'forms.html'),
        lists: resolve(__dirname, 'lists.html'),
        overlays: resolve(__dirname, 'overlays.html'),
        passwords: resolve(__dirname, 'passwords.html'),
        scheduler: resolve(__dirname, 'scheduler.html'),
        chat: resolve(__dirname, 'chat.html'),
        tasks: resolve(__dirname, 'tasks.html'),
        receipt: resolve(__dirname, 'receipt.html'),
        pickup: resolve(__dirname, 'pickup.html'),
        breakdown: resolve(__dirname, 'breakdown.html'),
        phone: resolve(__dirname, 'phone.html'),
        cards: resolve(__dirname, 'cards.html'),
        kb: resolve(__dirname, 'kb.html'),
        org: resolve(__dirname, 'org.html'),
        mobile: resolve(__dirname, 'mobile.html'),
        touch: resolve(__dirname, 'touch.html'),
      },
    },
  },
});
