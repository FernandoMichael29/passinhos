import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

const FOTOS = process.env.FOTOS
const foto = async (page: Page, nome: string, inteira = false) => {
  if (FOTOS) await page.screenshot({ path: `${FOTOS}/${nome}.png`, animations: 'disabled', fullPage: inteira })
}

/** Nada pode estourar a largura, e todo toque precisa de 44 px. Vale também para a folha aberta. */
async function conferir(page: Page, onde: string) {
  const problemas = await page.evaluate(() => {
    const ruins: string[] = []
    const folha = document.querySelector('dialog[open]')
    const raiz = folha ?? document.documentElement
    if (raiz.scrollWidth > raiz.clientWidth) ruins.push(`rolagem horizontal ${raiz.scrollWidth} > ${raiz.clientWidth}`)
    for (const e of (folha ?? document).querySelectorAll('button, main a, nav a, select, input:not([type=checkbox]):not([type=file]), summary')) {
      const r = e.getBoundingClientRect()
      if (r.width && (r.height < 43.5 || r.width < 43.5)) ruins.push(`${e.textContent || e.getAttribute('aria-label')} ${r.width}x${r.height}`)
    }
    return ruins
  })
  expect(problemas, onde).toEqual([])
}

/** Abre uma vez com internet e segue sem ela, como o app instalado. */
async function offline(page: Page, context: BrowserContext) {
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await context.setOffline(true)
}

const DIA = 86_400_000
const dia = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Backup fictício com cerca de quatro meses de uso, terminando em `hoje`. */
function backupCheio(hoje: Date) {
  const b = JSON.parse(readFileSync('testes/exemplos/exemplo-v3.json', 'utf8'))
  const d = b.dados
  const em = (n: number) => dia(new Date(hoje.getTime() - n * DIA))
  const T = hoje.getTime() - 120 * DIA
  const habito = (id: string, nome: string, emoji: string, cor: string, ordem: number, extra = {}) => ({
    ...d.habitos[0], id, nome, emoji, cor, ordem, inicio: em(120), criadoEm: T, categoriaId: null, lembrete: null, atalhos: [], unidade: 'vezes', ...extra,
  })
  d.habitos = [
    habito('a', 'Água', '💧', 'azul', 1, { unidade: 'ml', atalhos: [{ rotulo: 'Copo', valor: 500 }] }),
    habito('b', 'Bíblia', '📖', 'pessego', 2, { unidade: 'capítulos' }),
    habito('c', 'Caminhada', '🚶', 'menta', 3),
  ]
  d.regrasHabito = [
    { id: 'ra', habitoId: 'a', validaDe: em(120), frequencia: { tipo: 'todos' }, periodoMeta: 'dia', meta: 2000 },
    { id: 'rb', habitoId: 'b', validaDe: em(120), frequencia: { tipo: 'todos' }, periodoMeta: 'dia', meta: 1 },
    { id: 'rc', habitoId: 'c', validaDe: em(120), frequencia: { tipo: 'vezesSemana', vezes: 3 }, periodoMeta: 'dia', meta: 1 },
  ]
  const reg = (id: string, habitoId: string, n: number, valor: number, memo = '') => ({
    id, habitoId, dia: em(n), valor, origem: 'manual', trechos: [], memo, criadoEm: T, atualizadoEm: T,
  })
  d.registros = []
  for (let n = 0; n <= 120; n++) {
    d.registros.push(reg(`a${n}`, 'a', n, n % 5 === 3 ? 1000 : 2000))
    if (n % 7 !== 4) d.registros.push(reg(`b${n}`, 'b', n, 1, n === 2 ? 'Li com calma e gostei muito.' : ''))
    if (n % 2) d.registros.push(reg(`c${n}`, 'c', n, 1))
  }
  d.cronometroAtivo = []
  d.estudoAtivo = []
  d.focoAtivo = []
  d.ajustes = [{ chave: 'ultimoBackup', valor: null }, { chave: 'habitoBiblia', valor: 'b' }]
  const leitura = (id: string, livro: string, ateCap: number, ateVer: number, n: number) => ({ id, livro, deCap: 1, deVer: 1, ateCap, ateVer, dia: em(n), registroId: null, criadoEm: hoje.getTime() - n * DIA })
  d.leiturasBiblia = [leitura('1', '08', 4, 22, 40), leitura('2', '01', 20, 18, 12), leitura('3', '43', 3, 18, 2), leitura('4', '65', 1, 25, 70)]
  d.estadoLivros = [{ id: '19', estado: 'foco' }, { id: '03', estado: 'pulado' }]
  d.sessoesEstudo = Array.from({ length: 14 }, (_, i) => ({ ...d.sessoesEstudo[0], id: `e${i}`, temaId: `design-0${String(i + 10)}`, titulo: `Tema ${i + 1}`, dia: em(i < 4 ? i : i + 3), nota: i ? '' : 'Aprendi bastante.', concluida: i !== 6, criadoEm: hoje.getTime() - i * DIA }))
  d.materias = [
    { ...d.materias[0], id: 'm1', nome: 'Matemática', emoji: '🧮', cor: 'azul' },
    { ...d.materias[0], id: 'm2', nome: 'Português', emoji: '✏️', cor: 'rosa', ordem: 2, metaSemanal: null },
  ]
  d.subtemas = [{ id: 's1', materiaId: 'm1', nome: 'Porcentagem', ordem: 1 }]
  d.sessoesFoco = Array.from({ length: 40 }, (_, i) => {
    const n = i * 2
    const inicio = new Date(hoje.getTime() - n * DIA)
    inicio.setHours(8 + ((i * 5) % 13), 0, 0, 0)
    const s = 1500 + ((i * 700) % 3600)
    return { id: `f${i}`, materiaId: i % 3 ? 'm1' : 'm2', subtemaId: i % 3 ? 's1' : null, dia: em(n), segundos: s, trechos: [{ inicio: inicio.getTime(), fim: inicio.getTime() + s * 1000 }], nota: '', criadoEm: inicio.getTime() }
  })
  d.ciclos = [118, 89, 61, 32, 4].map((n, i) => ({ id: `k${i}`, inicio: em(n), fim: n === 4 ? null : em(n - 4 - (i % 2)), criadoEm: T }))
  b.versaoSchema = 3
  return Buffer.from(JSON.stringify(b))
}

async function carregar(page: Page, hoje: Date) {
  await page.goto('./#/mais/backup')
  await page.locator('input[type=file]').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: backupCheio(hoje) })
  await page.getByRole('button', { name: 'Substituir' }).click()
  await expect(page.getByText('Tudo restaurado.')).toBeVisible()
}

test('Bíblia: capítulos, trecho, releitura e hábito do dia, offline', async ({ page, context }) => {
  await offline(page, context)
  await page.getByRole('button', { name: 'Novo hábito' }).click()
  await page.getByLabel('Nome', { exact: true }).fill('Devocional')
  await page.getByLabel('Valor', { exact: true }).fill('1')
  await page.getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await page.goto('./#/biblia')
  await expect(page.locator('.livro')).toHaveCount(66)
  await expect(page.getByText('0% concluída')).toBeVisible()
  await page.getByRole('button', { name: 'Opções da Bíblia' }).click()
  await expect(page.locator('option', { hasText: 'Devocional' })).toHaveCount(1)
  await page.getByLabel('Hábito marcado pela leitura').selectOption({ index: 1 })
  await conferir(page, 'opções da Bíblia')
  await page.getByRole('button', { name: 'Fechar' }).click()

  await page.locator('.livro', { hasText: 'Rute' }).click()
  await page.getByRole('button', { name: 'Capítulo 1', exact: true }).click()
  await page.getByRole('button', { name: 'Capítulo 2', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Registrar leitura' }).click()
  await expect(page.getByRole('status')).toContainText('somada em Devocional')
  await expect(page.locator('.resumo-valor').last()).toHaveText('52,9%')
  // Releitura: guarda, mas não muda a porcentagem.
  await page.getByRole('button', { name: /^Capítulo 1, lido/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Registrar leitura' }).click()
  await expect(page.getByRole('button', { name: /Apagar leitura/ })).toHaveCount(2)
  await expect(page.locator('.resumo-valor').last()).toHaveText('52,9%')
  await page.getByRole('button', { name: 'Trecho exato' }).click()
  await page.getByLabel('Capítulo inicial').selectOption('3')
  await page.getByLabel('Capítulo final').selectOption('4')
  await expect(page.getByText('Rute 3 a 4')).toBeVisible()
  await conferir(page, 'folha do livro')
  await foto(page, 'b1-livro')
  await page.getByRole('dialog').getByRole('button', { name: 'Registrar leitura' }).click()
  await expect(page.locator('.resumo-valor').last()).toHaveText('100%')
  await page.getByRole('button', { name: 'Fechar' }).click()
  await expect(page.locator('.livro', { hasText: 'Rute' })).toHaveClass(/concluido/)
  await page.goto('./#/hoje')
  await expect(page.locator('.cartao', { hasText: 'Devocional' })).toHaveClass(/completo/)
})

test('Estudos: roleta, 10 + 1, nota e X/100', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-04T10:00:00-03:00') })
  await page.goto('./#/estudos')
  await expect(page.getByRole('heading', { name: /Design/ })).toBeVisible()
  await foto(page, 'e1-roleta')
  await page.getByRole('button', { name: 'Girar a roleta' }).click()
  await expect(page.getByRole('button', { name: 'Começar 10 + 1' })).toBeVisible({ timeout: 10_000 })
  await expect(page.getByRole('button', { name: 'Começar 10 + 1' })).toBeInViewport({ ratio: 1 })
  const primeiro = await page.locator('.resumo-valor').innerText()
  await foto(page, 'e2-sorteado', true)
  await page.getByRole('button', { name: 'Girar de novo' }).click()
  await expect(page.locator('.resumo-valor')).not.toHaveText(primeiro, { timeout: 10_000 })
  await conferir(page, 'estudos')
  await page.getByRole('button', { name: 'Começar 10 + 1' }).click()
  await expect(page.getByRole('timer')).toContainText(/9:5|10:00/)
  await page.goto('about:blank')
  await page.clock.setSystemTime(new Date('2027-01-04T10:12:00-03:00'))
  await page.goto('./#/estudos')
  await expect(page.getByText('Tempo de pesquisa completo!')).toBeVisible()
  await page.getByRole('button', { name: 'Apresentar' }).click()
  await page.getByLabel(/O que você aprendeu/).fill('Nota de teste')
  await conferir(page, 'estudando')
  await foto(page, 'e3-apresentar')
  await page.getByRole('button', { name: 'Concluir estudo' }).click()
  await expect(page.getByText('1/100')).toBeVisible()
  await expect(page.getByText('Nota de teste')).toBeVisible()

  await page.getByRole('button', { name: 'Ver temas' }).click()
  await page.getByRole('button', { name: 'Novo tema' }).click()
  await page.getByLabel('Tema', { exact: true }).fill('Tema só dela')
  await page.getByRole('button', { name: 'Salvar tema' }).click()
  await page.getByLabel('Buscar tema').fill('so dela')
  await conferir(page, 'lista de temas')
  await page.getByRole('dialog').getByRole('button', { name: /^Tema só dela/ }).click()
  await expect(page.locator('.resumo-valor')).toHaveText('Tema só dela')
  await expect(page.getByText('1/101')).toBeVisible()
})

test('Foco: matéria, subtema, Pomodoro com o app fechado, resumo e anotação', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-05T10:00:00-03:00') })
  await page.goto('./#/foco')
  await page.getByRole('button', { name: 'Criar matéria' }).click()
  await page.getByLabel('Nome', { exact: true }).fill('Matemática')
  await page.getByLabel('Horas').fill('2')
  await page.getByLabel('Novo subtema').fill('Frações')
  await conferir(page, 'matéria')
  await foto(page, 'f1-materia')
  await page.getByRole('button', { name: 'Salvar', exact: true }).click()
  await page.getByRole('button', { name: 'Frações' }).click()
  await page.getByRole('switch', { name: /Pomodoro/ }).check()
  await conferir(page, 'foco')
  await page.getByRole('button', { name: 'Começar foco' }).click()
  await expect(page.getByText('Foco, volta 1')).toBeVisible()
  await page.goto('about:blank')
  await page.clock.setSystemTime(new Date('2027-01-05T10:27:00-03:00'))
  await page.goto('./#/foco')
  await expect(page.getByText('Pausa da volta 1')).toBeVisible()
  await foto(page, 'f2-pomodoro')
  await page.clock.setSystemTime(new Date('2027-01-05T10:35:05-03:00'))
  await page.getByRole('button', { name: 'Concluir' }).click()
  await expect(page.getByRole('dialog')).toContainText('Resumo da sessão')
  await expect(page.locator('dialog .resumo-valor')).toContainText('30 min')
  await expect(page.locator('dialog').getByLabel('Minutos')).toHaveValue('30')
  await expect(page.locator('dialog').getByLabel('Subtema').locator('option:checked')).toHaveText('Frações')
  await conferir(page, 'resumo da sessão')
  await foto(page, 'f3-resumo')
  await page.getByLabel('Nota (opcional)').fill('Rendeu')
  await page.getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('Rendeu')).toBeVisible()
  await page.getByRole('button', { name: 'Anotar sessão à mão' }).click()
  await page.getByLabel('Minutos').fill('30')
  await page.getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(page.getByText('1 h de 2 h, 50%')).toBeVisible()
})

test('Contador: foto, repetição, arquivar e "É hoje!"', async ({ page, context }) => {
  await page.clock.install({ time: new Date('2027-01-05T10:00:00-03:00') })
  await offline(page, context)
  await page.goto('./#/mais/dias')
  await page.getByRole('button', { name: 'Criar evento' }).click()
  await page.getByLabel('Nome', { exact: true }).fill('Viagem')
  await page.getByLabel('Data').fill('2028-03-10')
  const grande = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 3000
    c.height = 2000
    const x = c.getContext('2d')!
    const g = x.createLinearGradient(0, 0, 3000, 2000)
    g.addColorStop(0, '#8fb3a0')
    g.addColorStop(1, '#f1c9a5')
    x.fillStyle = g
    x.fillRect(0, 0, 3000, 2000)
    return c.toDataURL('image/png').split(',')[1]!
  })
  await page.locator('input[type=file]').setInputFiles({ name: 'f.png', mimeType: 'image/png', buffer: Buffer.from(grande, 'base64') })
  const capa = page.getByAltText('Foto escolhida')
  await expect(capa).toBeVisible()
  expect(await capa.evaluate((i: HTMLImageElement) => [i.naturalWidth, i.naturalHeight, i.src.slice(0, 15)])).toEqual([1000, 667, 'data:image/jpeg'])
  await conferir(page, 'evento')
  await foto(page, 'd1-form')
  await page.getByRole('button', { name: 'Salvar', exact: true }).click()
  const viagem = page.locator('.evento', { hasText: 'Viagem' })
  await expect(viagem).toContainText('1 ano, 2 meses e 4 dias')
  await expect(viagem).toContainText('430 dias corridos')

  await page.getByRole('button', { name: 'Novo evento' }).click()
  await page.getByLabel('Nome', { exact: true }).fill('Aniversário')
  await page.getByLabel('Data').fill('2000-01-05')
  await page.getByRole('button', { name: 'Todo ano' }).click()
  await page.getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(page.locator('.evento').first()).toContainText('É hoje!')
  await conferir(page, 'contador')
  await foto(page, 'd2-contador')
  await page.getByRole('button', { name: 'Editar Aniversário' }).click()
  await page.getByRole('button', { name: 'Arquivar' }).click()
  await expect(page.locator('.evento')).toHaveCount(1)
  await page.reload()
  await expect(viagem.locator('img')).toBeVisible()
})

test('Ciclo: marcar, corrigir, prever e avisar', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-05T10:00:00-03:00') })
  await page.goto('./#/mais/ciclo')
  await expect(page.getByText('Não serve como método contraceptivo')).toBeVisible()
  await page.getByRole('button', { name: 'Começou hoje' }).click()
  await expect(page.getByText('Dia 1 do ciclo')).toBeVisible()
  await expect(page.getByText(/em cerca de 28 dias/)).toBeVisible()
  await page.getByRole('button', { name: 'Marcar outras datas' }).click()
  await page.getByLabel('Primeiro dia').fill('2026-12-07')
  await page.getByRole('switch', { name: 'Já terminou' }).check()
  await page.getByLabel('Último dia').fill('2026-12-05')
  await page.getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await page.getByLabel('Último dia').fill('2026-12-11')
  await conferir(page, 'marcar ciclo')
  await page.getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(page.getByText(/em cerca de 29 dias/)).toBeVisible()
  await page.getByRole('button', { name: 'Terminou hoje' }).click()
  await expect(page.getByRole('button', { name: 'Terminou hoje' })).toHaveCount(0)
})

test('com meses de uso: restaura tudo, estatísticas e resumos', async ({ page }) => {
  const hoje = new Date('2027-01-05T10:00:00-03:00')
  await page.clock.install({ time: hoje })
  await page.goto('./')
  await carregar(page, hoje)

  await page.goto('./#/hoje')
  await expect(page.getByText('Sua retrospectiva de 2026')).toBeVisible()
  await expect(page.getByText('Seu resumo de dezembro')).toBeVisible()
  await conferir(page, 'hoje com avisos')
  // O anel cheio não pode cobrir o número do dia.
  expect(await page.locator('.dia-numero:has(.cheio)').first().evaluate((e) => getComputedStyle(e).isolation + getComputedStyle(e.querySelector('svg')!).zIndex)).toBe('isolate-1')
  await foto(page, 'g1-hoje')
  await page.getByRole('button', { name: /^.*Sua retrospectiva de 2026/ }).first().click()
  await foto(page, 'g2-retro')
  await page.getByRole('button', { name: 'Próxima', exact: true }).click()
  await expect(page.locator('.slides-pontos .atual')).toHaveCount(1)
  await page.waitForTimeout(700)
  await foto(page, 'g3-retro2')
  await conferir(page, 'retrospectiva')
  await page.getByRole('button', { name: 'Fechar' }).first().click()
  await expect(page.getByText('Sua retrospectiva de 2026')).toHaveCount(0)
  await page.getByRole('button', { name: /Dispensar: Seu resumo/ }).click()
  await expect(page.locator('.convite')).toHaveCount(0)

  for (const [tela, nome] of [
    ['mais/estatisticas', 'g4-estatisticas'],
    ['biblia', 'g5-biblia'],
    ['estudos', 'g6-estudos'],
    ['foco', 'g7-foco'],
    ['mais/dias', 'g8-dias'],
    ['mais/ciclo', 'g9-ciclo'],
  ] as const) {
    await page.goto(`./#/${tela}`)
    await expect(page.locator('h1')).toBeVisible()
    if (tela === 'foco') await page.getByRole('button', { name: 'Mês', exact: true }).click()
    await conferir(page, tela)
    await foto(page, nome, true)
  }
  await page.goto('./#/mais/estatisticas')
  await page.getByRole('button', { name: /Água/ }).click()
  await expect(page.getByText('Total geral')).toBeVisible()
  await conferir(page, 'estatísticas por hábito')
  await foto(page, 'g10-agua', true)
})
