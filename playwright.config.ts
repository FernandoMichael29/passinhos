import { defineConfig, devices } from '@playwright/test'

// Usa o Edge do Windows, sem baixar navegador. O Safari de verdade é testado no iPhone.
const { defaultBrowserType: _, ...iphone } = devices['iPhone 15']!

export default defineConfig({
  testDir: 'testes/e2e',
  workers: 1,
  use: {
    ...iphone,
    channel: 'msedge',
    baseURL: 'http://localhost:4173/passinhos/',
    timezoneId: 'America/Sao_Paulo',
    locale: 'pt-BR',
    deviceScaleFactor: 2,
  },
  webServer: { command: 'npm run preview', url: 'http://localhost:4173/passinhos/', reuseExistingServer: false },
})