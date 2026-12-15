import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/RandomLitReels/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        id: '/RandomLitReels/',
        scope: '/RandomLitReels/',
        lang: 'zh-CN',
        name: '断章取义 · RandomLitReels',
        short_name: '断章取义',
        description: '在自己的书中随机漫游、点赞和写书评',
        theme_color: '#fafafa',
        background_color: '#fafafa',
        display: 'standalone',
        start_url: '/RandomLitReels/',
        icons: [
          {
            src: '/RandomLitReels/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        navigateFallback: '/RandomLitReels/index.html',
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
      },
    }),
  ],
});