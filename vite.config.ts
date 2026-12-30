import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: '/passinhos/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      // O registro e a atualização ficam em src/app/atualizacao.ts.
      injectRegister: false,
      includeAssets: ['apple-touch-icon.png', 'icone.svg'],
      workbox: { clientsClaim: true, globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
      manifest: {
        id: '/passinhos/',
        name: 'Pinheiro',
        short_name: 'Pinheiro',
        description: 'Hábitos e organização, um dia de cada vez.',
        lang: 'pt-BR',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#F5F1E6',
        background_color: '#F5F1E6',
        icons: [
          { src: 'icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  define: { __VERSAO__: JSON.stringify(process.env.npm_package_version ?? 'dev') },
  test: { include: ['testes/unidade/**/*.test.ts'], environment: 'node' },
})