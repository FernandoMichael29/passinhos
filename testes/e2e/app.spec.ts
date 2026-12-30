import { expect, test, type Page } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'

const FOTOS = process.env.FOTOS

async function foto(page: Page, nome: string) {
  if (FOTOS) await page.screenshot({ path: `${FOTOS}/${nome}.png`, animations: 'disabled' })
}

async function criar(page: Page, h: { nome: string; meta: string; tempo?: boolean; atalho?: [string, string]; cor?: string; categoria?: string }) {
  await page.getByRole('button', { name: 'Novo hábito' }).click()
  await page.getByLabel('Nome', { exact: true }).fill(h.nome)
  if (h.tempo) await page.getByRole('button', { name: 'Tempo', exact: true }).click()
  await page.getByLabel('Valor', { exact: true }).fill(h.meta)
  if (h.cor) await page.getByRole('button', { name: h.cor, exact: true }).click()
  if (h.categoria) {
    await page.getByRole('combobox', { name: /^Categoria/ }).selectOption('__nova__')
    await page.getByLabel('Nome da categoria').fill(h.categoria)
  }
  if (h.atalho) {
    await page.getByRole('combobox', { name: /^Unidade/ }).selectOption('ml')
    await page.getByRole('button', { name: 'Adicionar atalho' }).click()
    await page.getByLabel('Nome', { exact: true }).nth(1).fill(h.atalho[0])
    await page.getByLabel('Valor', { exact: true }).nth(1).fill(h.atalho[1])
  }
  await page.getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

const cartao = (page: Page, nome: string) => page.locator('.cartao', { hasText: nome })

test.beforeEach(async ({ page }) => {
  // Força o caminho de download; a folha de compartilhar só existe no aparelho.
  await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: undefined }))
})

test('começa vazio, mostra parcial e destaca 100%', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByText('Um dia de cada vez')).toBeVisible()
  await foto(page, '1-vazio')
  await criar(page, { nome: 'Água', meta: '1.000', atalho: ['Garrafa', '500'], cor: 'Azul' })
  const agua = cartao(page, 'Água')
  await expect(agua).toContainText('0 de 1.000 ml')
  await page.getByRole('button', { name: 'Registrar Água' }).click()
  await expect(agua).toContainText('50%')
  await expect(agua).not.toHaveClass(/completo/)
  await page.getByRole('button', { name: 'Registrar Água' }).click()
  await expect(agua).toHaveClass(/completo/)
  await expect(agua).toContainText('Concluído')
  await page.getByRole('button', { name: 'Desfazer' }).click()
  await expect(agua).toContainText('50%')
  await page.reload()
  await expect(agua).toContainText('500 de 1.000 ml')
})

test('valida o cadastro e muda a meta sem mexer no passado', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Novo hábito' }).click()
  await page.getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveText('Dê um nome ao hábito.')
  await foto(page, '2-cadastro')
  await page.getByRole('button', { name: 'Fechar' }).click()
  await criar(page, { nome: 'Ler', meta: '2' })
  await cartao(page, 'Ler').locator('.cartao-corpo').click()
  await page.getByRole('button', { name: 'Editar hábito' }).click()
  await page.getByLabel('Valor', { exact: true }).fill('4')
  await page.getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(page.locator('.resumo-valor')).toHaveText('0 de 4 vezes')
})

test('cronômetro continua certo com o app fechado', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-05T10:00:00-03:00') })
  await page.goto('./')
  await criar(page, { nome: 'Inglês', meta: '30', tempo: true, cor: 'Lilás' })
  await page.getByRole('button', { name: 'Iniciar cronômetro de Inglês' }).click()
  await expect(page.getByRole('button', { name: 'Pausar Inglês' })).toBeVisible()
  await page.goto('about:blank')
  await page.clock.setSystemTime(new Date('2027-01-05T10:20:00-03:00'))
  await page.goto('./')
  await expect(page.getByRole('button', { name: 'Pausar Inglês' })).toContainText('20:0')
  await page.getByRole('button', { name: 'Pausar Inglês' }).click()
  await page.clock.setSystemTime(new Date('2027-01-05T12:00:00-03:00'))
  await cartao(page, 'Inglês').locator('.cartao-corpo').click()
  await foto(page, '3-cronometro')
  await page.getByRole('button', { name: 'Concluir' }).click()
  await expect(page.locator('.resumo-valor')).toContainText('20 min')
  await page.getByLabel('Minutos').fill('15')
  await page.getByRole('button', { name: 'Adicionar', exact: true }).click()
  await expect(page.locator('.resumo')).toContainText('Meta concluída')
})

test('cronômetro que passou da meia-noite aparece e fica no dia anterior', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-31T23:50:00-03:00') })
  await page.goto('./')
  await criar(page, { nome: 'Estudo', meta: '10', tempo: true })
  await page.getByRole('button', { name: 'Iniciar cronômetro de Estudo' }).click()
  await expect(page.getByRole('button', { name: 'Pausar Estudo' })).toBeVisible()
  await page.clock.setSystemTime(new Date('2027-01-01T00:10:00-03:00'))
  await page.reload()
  await expect(page.getByText('Cronômetro de quinta, 31 de dezembro')).toBeVisible()
  await page.getByRole('button', { name: 'Concluir' }).click()
  await expect(cartao(page, 'Estudo')).toContainText('0 s de 10 min')
  await page.getByRole('button', { name: /quinta, 31 de dezembro, 100%/ }).click()
  await expect(cartao(page, 'Estudo')).toHaveClass(/completo/)
})

test('funciona offline depois da primeira visita', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await criar(page, { nome: 'Offline', meta: '1' })
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('button', { name: 'Registrar Offline' }).click()
  await expect(cartao(page, 'Offline')).toHaveClass(/completo/)
  await page.reload()
  await expect(cartao(page, 'Offline')).toHaveClass(/completo/)
})

test('backup: exportar, apagar tudo e restaurar pela tela', async ({ page }) => {
  await page.goto('./')
  await criar(page, { nome: 'Caminhada', meta: '3', categoria: 'Saúde' })
  await page.getByRole('button', { name: 'Registrar Caminhada' }).click()
  await expect(cartao(page, 'Caminhada')).toContainText('1 de 3')

  await page.goto('./#/mais/backup')
  const espera = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exportar backup' }).click()
  const arquivo = await (await espera).path()
  await expect(page.getByText('Último backup')).toBeVisible()
  const dados = JSON.parse(readFileSync(arquivo, 'utf8'))
  expect(dados).toMatchObject({ formato: 'passinhos-backup', versaoSchema: 3 })

  await page.goto('./#/mais/ajustes')
  await page.getByRole('button', { name: 'Apagar tudo' }).click()
  const confirmacao = page.getByRole('dialog')
  await confirmacao.getByRole('button', { name: 'Apagar tudo' }).click()
  await expect(confirmacao).toBeVisible()
  await confirmacao.getByLabel('Confirmação').fill('apagar')
  await confirmacao.getByRole('button', { name: 'Apagar tudo' }).click()
  await page.goto('./#/hoje')
  await expect(page.getByText('Um dia de cada vez')).toBeVisible()

  await page.goto('./#/mais/backup')
  const campo = page.locator('input[type=file]')
  await campo.setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"format":"pz-drawings"}') })
  await expect(page.getByRole('alert')).toContainText('não é um backup')
  await campo.setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: readFileSync(arquivo) })
  await expect(page.getByRole('dialog')).toContainText('1 hábito, 1 registro e 1 categoria')
  await foto(page, '4-restaurar')
  await page.getByRole('button', { name: 'Substituir' }).click()
  await expect(page.getByText('Tudo restaurado.')).toBeVisible()
  await page.goto('./#/hoje')
  await expect(cartao(page, 'Caminhada')).toContainText('1 de 3')
})

test('avisa quando o backup tem mais de 7 dias', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-05T10:00:00-03:00') })
  await page.goto('./')
  await criar(page, { nome: 'Ler', meta: '1' })
  await expect(page.getByText('Hora do backup')).toHaveCount(0)
  await page.clock.setSystemTime(new Date('2027-01-13T10:00:00-03:00'))
  await page.reload()
  await expect(page.getByText('Hora do backup')).toBeVisible()
})

test('lembrete gera arquivo de calendário', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Novo hábito' }).click()
  await page.getByLabel('Nome', { exact: true }).fill('Remédio')
  await page.getByLabel('Valor', { exact: true }).fill('1')
  await page.getByRole('switch', { name: /Lembrete/ }).check()
  await page.getByLabel('Horário').fill('21:30')
  await page.getByRole('button', { name: 'Salvar', exact: true }).click()
  await cartao(page, 'Remédio').locator('.cartao-corpo').click()
  await expect(page.getByRole('listitem').filter({ hasText: 'Repetir' })).toContainText('os 7 dias da semana')
  await page.getByText('Prefere um aviso discreto').scrollIntoViewIfNeeded()
  await foto(page, '9-lembrete')
  await page.getByText('Prefere um aviso discreto').click()
  const espera = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Adicionar ao Calendário' }).click()
  const ics = readFileSync(await (await espera).path(), 'utf8')
  expect(ics).toContain('T213000')
  expect(ics).toContain('RRULE:FREQ=DAILY')
})

test('atualizar o app mantém os dados', async ({ page }) => {
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await criar(page, { nome: 'Fica', meta: '1' })
  const original = readFileSync('dist/sw.js', 'utf8')
  try {
    writeFileSync('dist/sw.js', `${original}\n// versao nova`)
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())!.update())
    await expect(page.getByText('Há uma versão nova')).toBeVisible()
    await page.getByRole('button', { name: 'Atualizar' }).click()
    await expect(page.getByText('Há uma versão nova')).toHaveCount(0)
    await expect(cartao(page, 'Fica')).toBeVisible()
  } finally {
    writeFileSync('dist/sw.js', original)
  }
})

test('metas: plano de ação, cofrinho, filtro e uso offline', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await context.setOffline(true)
  await page.goto('./#/mais')
  await page.getByRole('link', { name: /Metas 20/ }).click()
  await expect(page.getByText('Nenhuma meta em')).toBeVisible()

  const nova = async (nome: string, alvo?: string) => {
    await page.getByRole('button', { name: 'Nova meta' }).click()
    await page.getByLabel('Nome', { exact: true }).fill(nome)
    if (alvo) {
      await page.getByRole('button', { name: 'Cofrinho' }).click()
      await page.getByLabel('Valor alvo (R$)').fill(alvo)
    }
    await page.getByRole('button', { name: 'Salvar', exact: true }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
  const meta = (nome: string) => page.locator('.meta', { hasText: nome })
  await nova('Ler mais')
  await nova('Viagem', '1.000')
  await nova('Organizar fotos')

  await meta('Ler mais').getByRole('button', { name: /Ler mais/ }).click()
  for (const p of ['Escolher livros', 'Separar horário']) {
    await page.getByLabel('Novo passo').fill(p)
    await page.getByRole('button', { name: 'Adicionar passo' }).click()
    await expect(page.getByRole('checkbox', { name: p })).toBeVisible()
  }
  await page.getByRole('checkbox', { name: 'Escolher livros' }).click()
  await expect(page.getByRole('checkbox', { name: 'Escolher livros' })).toBeChecked()
  await expect(meta('Ler mais')).toContainText('50%')
  await foto(page, '7-metas')
  await page.getByRole('checkbox', { name: 'Separar horário' }).click()
  await expect(page.getByRole('checkbox', { name: 'Separar horário' })).toBeChecked()
  await expect(meta('Ler mais')).toContainText('Concluída')

  await meta('Viagem').getByRole('button', { name: /Viagem/ }).click()
  await page.getByLabel('Valor (R$)').fill('250,50')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(meta('Viagem')).toContainText('25%')
  await page.getByLabel('Valor (R$)').fill('300')
  await page.getByRole('button', { name: 'Retirar' }).click()
  await expect(page.getByRole('alert')).toContainText('Só há')
  await foto(page, '8-cofrinho')

  await page.getByRole('button', { name: 'Sem plano de ação', exact: true }).click()
  await expect(page.locator('.meta')).toHaveCount(2)
  await page.reload()
  await expect(meta('Ler mais')).toContainText('Concluída')
  await expect(page.getByText('1 de 3 concluídas')).toBeVisible()
  await page.getByRole('button', { name: 'Próximo ano' }).click()
  await expect(page.locator('.meta')).toHaveCount(0)
})

test('nada estoura a largura e os toques têm 44 px', async ({ page }) => {
  await page.goto('./')
  await criar(page, { nome: 'Um nome de hábito bem comprido para testar a quebra', meta: '3000', atalho: ['Copo', '200'], cor: 'Verde', categoria: 'Saúde' })
  await criar(page, { nome: 'Bíblia', meta: '1', cor: 'Rosa', categoria: 'Fé' })
  await criar(page, { nome: 'Estudar', meta: '30', tempo: true, cor: 'Pêssego' })
  await page.getByRole('button', { name: 'Registrar Bíblia' }).click()
  await page.getByRole('button', { name: /Registrar Um nome/ }).click()
  await foto(page, '5-hoje')
  for (const tela of ['hoje', 'mais', 'mais/metas', 'mais/backup', 'mais/ajustes', 'mais/estatisticas', 'mais/dias', 'mais/ciclo', 'biblia', 'estudos', 'foco']) {
    await page.goto(`./#/${tela}`)
    await expect(page.locator('h1')).toBeVisible()
    if (tela.startsWith('mais')) await foto(page, `6-${tela.replace('/', '-')}`)
    const problemas = await page.evaluate(() => {
      const ruins: string[] = []
      if (document.documentElement.scrollWidth > innerWidth) ruins.push('rolagem horizontal')
      for (const e of document.querySelectorAll('button, main a, nav a, select')) {
        const r = e.getBoundingClientRect()
        if (r.width && (r.height < 43.5 || r.width < 43.5)) ruins.push(`${e.textContent || e.getAttribute('aria-label')} ${r.width}x${r.height}`)
      }
      return ruins
    })
    expect(problemas, tela).toEqual([])
  }
})