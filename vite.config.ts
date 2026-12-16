import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/random-lit-feed/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        id: '/random-lit-feed/',
        scope: '/random-lit-feed/',
        lang: 'zh-CN',
        name: '断章取义 · RandomLitFeed',
        short_name: '断章取义',
        description: '在自己的书中随机漫游、点赞和写书评',
        theme_color: '#fafafa',
        background_color: '#fafafa',
        display: 'standalone',
        start_url: '/random-lit-feed/',
        icons: [
          {
            src: '/random-lit-feed/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        navigateFallback: '/random-lit-feed/index.html',
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
      },
    }),
  ],
});