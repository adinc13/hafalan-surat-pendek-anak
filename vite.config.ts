/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    // Installable on the phone home screen. The app itself works offline; the mp3s stream
    // (not precached: phones seek inside them with range requests).
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/apple-touch-icon.png'],
      manifest: {
        name: 'Hafalan Surat Pendek',
        short_name: 'Hafalan',
        description: 'Murattal per ayat untuk menghafal surat pendek.',
        lang: 'id',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#A9E1FF',
        theme_color: '#6CC8FF',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,png,woff2}'], globIgnores: ['__frame.html'] },
    }),
  ],
  test: { environment: 'jsdom', include: ['src/**/*.test.ts', 'scripts/**/*.test.mjs'] },
})
