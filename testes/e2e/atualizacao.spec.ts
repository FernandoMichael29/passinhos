import { createServer, type Server } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'

// Servidor próprio: serve o dist e troca o sw.js no meio do teste, como uma publicação faz.
const TIPOS: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
}
let servidor: Server
let url = ''
let trocar: (sw: string) => string

test.beforeEach(async () => {
  trocar = (sw) => sw
  servidor = createServer((req, res) => {
    const caminho = new URL(req.url!, 'http://x').pathname.replace(/^\/passinhos\//, '') || 'index.html'
    readFile(join('dist', caminho)).then(
      (corpo) => {
        res.setHeader('Content-Type', TIPOS[extname(caminho)] ?? 'application/octet-stream')
        res.end(caminho === 'sw.js' ? trocar(corpo.toString()) : corpo)
      },
      () => {
        res.statusCode = 404
        res.end()
      },
    )
  })
  await new Promise<void>((ok) => servidor.listen(0, 'localhost', ok))
  const e = servidor.address()
  url = `http://localhost:${typeof e === 'object' && e ? e.port : 0}/passinhos/`
})

test.afterEach(() => {
  servidor.closeAllConnections()
  servidor.close()
})

const publicar = async (page: Page) => {
  trocar = (sw) => `${sw}\n// versão nova`
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())!.update())
}

/** Toca em Atualizar e confere que a tela recarregou de verdade e o aviso sumiu. */
async function atualizar(page: Page) {
  await expect(page.getByText('Há uma versão nova')).toBeVisible()
  await page.evaluate(() => Object.assign(window, { telaAntiga: true }))
  await page.getByRole('button', { name: 'Atualizar' }).click()
  await expect.poll(() => page.evaluate(() => 'telaAntiga' in window).catch(() => true), { timeout: 10_000 }).toBe(false)
  await expect(page.getByRole('heading', { name: 'Hoje' })).toBeVisible()
  await page.waitForTimeout(500)
  await expect(page.getByText('Há uma versão nova')).toHaveCount(0)
}

test('atualiza o app aberto desde a primeira vez, sem nunca ter sido fechado', async ({ page }) => {
  await page.goto(url)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await publicar(page)
  await atualizar(page)
})

test('atualiza o app que já foi reaberto', async ({ page }) => {
  await page.goto(url)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await publicar(page)
  await atualizar(page)
})

test('atualiza mesmo se a versão nova não responder ao pedido', async ({ page }) => {
  trocar = (sw) => `self.addEventListener('message', (e) => e.stopImmediatePropagation());\n${sw}`
  await page.goto(url)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  const antes = trocar
  trocar = (sw) => `${antes(sw)}\n// versão nova`
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())!.update())
  await atualizar(page)
})
