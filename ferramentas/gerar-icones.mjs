// Gera os PNG do app a partir de public/icone.svg, usando o Edge do Windows.
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'

const svg = readFileSync('public/icone.svg', 'utf8')
const navegador = await chromium.launch({ channel: 'msedge' })
for (const [nome, lado] of [['icone-192', 192], ['icone-512', 512], ['apple-touch-icon', 180]]) {
  const pagina = await navegador.newPage({ viewport: { width: lado, height: lado } })
  await pagina.setContent(`<style>body{margin:0}svg{display:block;width:${lado}px;height:${lado}px}</style>${svg}`)
  await pagina.screenshot({ path: `public/${nome}.png` })
}
await navegador.close()
