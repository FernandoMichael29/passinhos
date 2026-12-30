import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { apagarTudo, backupAtrasado, gerarBackup, lerBackup, restaurar, TABELAS } from '../../src/backup/backup'
import {
  alternarPausa,
  concluirCronometro,
  criarCategoria,
  editarRegistro,
  excluirHabito,
  iniciarCronometro,
  primeiroDado,
  registrar,
  salvarHabito,
  type DadosHabito,
} from '../../src/banco/acoes'
import { adicionarPasso, apagarMovimento, excluirMeta, movimentar, SaldoInsuficiente, salvarMeta } from '../../src/banco/acoesMetas'
import { apagarLeitura, registrarLeitura } from '../../src/banco/acoesBiblia'
import { iniciarEstudo, irParaApresentacao, terminarEstudo } from '../../src/banco/acoesEstudo'
import { concluirFoco, criarSubtema, excluirMateria, excluirSubtema, iniciarFoco, salvarMateria } from '../../src/banco/acoesFoco'
import { Banco } from '../../src/banco/banco'
import { somarCentavos } from '../../src/dominio/metas'
import { dobrar, gerarIcs } from '../../src/calendario/ics'
import type { Frequencia, Habito, RegraHabito } from '../../src/dominio/tipos'

const HABITO: DadosHabito = {
  nome: 'Água',
  descricao: '',
  emoji: '💧',
  cor: 'azul',
  categoriaId: null,
  tipo: 'quantidade',
  unidade: 'ml',
  atalhos: [{ rotulo: 'Copo', valor: 200 }],
  periodoDoDia: 'qualquer',
  lembrete: { hora: '08:00', uid: 'abc', sequencia: 0 },
  memoAoConcluir: false,
  inicio: '2026-12-01',
  fim: null,
}
const REGRA = { frequencia: { tipo: 'todos' } as Frequencia, periodoMeta: 'dia' as const, meta: 3000 }

let db: Banco
let n = 0
beforeEach(() => {
  db = new Banco(`teste-${n++}`)
})
afterEach(async () => {
  await db.delete()
})

async function popular() {
  const cat = await criarCategoria(db, 'Saúde')
  const id = await salvarHabito(db, null, { ...HABITO, categoriaId: cat }, REGRA, '2026-12-01')
  await salvarHabito(db, id, { ...HABITO, categoriaId: cat }, { ...REGRA, meta: 2000 }, '2026-12-10')
  await registrar(db, { habitoId: id, dia: '2026-12-29', valor: 200, origem: 'atalho', memo: 'olá "mundo" 🌷' })
  await iniciarCronometro(db, id)
  await db.ajustes.put({ chave: 'ultimoBackup', valor: 1 })
  return id
}

const semUltimoBackup = (dados: Record<string, Record<string, unknown>[]>) => ({
  ...dados,
  ajustes: dados.ajustes!.filter((a) => a.chave !== 'ultimoBackup'),
})

describe('hábitos', () => {
  it('mudar a meta cria regra nova e preserva a antiga', async () => {
    const id = await popular()
    const regras = await db.regrasHabito.where('habitoId').equals(id).sortBy('validaDe')
    expect(regras.map((r) => [r.validaDe, r.meta])).toEqual([['2026-12-01', 3000], ['2026-12-10', 2000]])
    await salvarHabito(db, id, { ...HABITO, nome: 'Outro' }, { ...REGRA, meta: 2000 }, '2026-12-20')
    expect(await db.regrasHabito.count()).toBe(2)
    await salvarHabito(db, id, HABITO, { ...REGRA, meta: 2500 }, '2026-12-10')
    expect(await db.regrasHabito.count()).toBe(2)
  })
  it('excluir leva junto registros, regras e cronômetro', async () => {
    await excluirHabito(db, await popular())
    for (const t of [db.habitos, db.regrasHabito, db.registros, db.cronometroAtivo]) expect(await t.count()).toBe(0)
  })
})

describe('cronômetro', () => {
  it('sessão que passa da meia-noite fica no dia em que começou', async () => {
    const id = await salvarHabito(db, null, { ...HABITO, tipo: 'tempo', unidade: 'min' }, REGRA)
    const inicio = new Date(2026, 11, 31, 23, 50).getTime()
    await iniciarCronometro(db, id, inicio)
    await alternarPausa(db, inicio + 300_000)
    await alternarPausa(db, inicio + 900_000)
    await concluirCronometro(db, inicio + 1_200_000)
    expect((await db.registros.toArray())[0]).toMatchObject({ dia: '2026-12-31', valor: 600, origem: 'cronometro' })
  })
  it('só um por vez: iniciar outro conclui o anterior', async () => {
    const a = await salvarHabito(db, null, HABITO, REGRA)
    const b = await salvarHabito(db, null, HABITO, REGRA)
    await iniciarCronometro(db, a, 1_800_000_000_000)
    await iniciarCronometro(db, b, 1_800_000_060_000)
    expect(await db.cronometroAtivo.toArray()).toHaveLength(1)
    expect((await db.registros.toArray())[0]).toMatchObject({ habitoId: a, valor: 60 })
  })
  it('editar só o memo mantém os trechos; editar o valor os remove', async () => {
    const a = await salvarHabito(db, null, HABITO, REGRA)
    await iniciarCronometro(db, a, 1_800_000_000_000)
    await concluirCronometro(db, 1_800_000_060_000)
    const r = (await db.registros.toArray())[0]!
    await editarRegistro(db, r, 60, 'bom')
    expect((await db.registros.get(r.id))!.trechos).toHaveLength(1)
    await editarRegistro(db, r, 90, 'bom')
    expect(await db.registros.get(r.id)).toMatchObject({ valor: 90, trechos: [], origem: 'manual' })
  })
})

describe('backup', () => {
  it('exportar, apagar e restaurar devolve tudo igual', async () => {
    await popular()
    const antes = await gerarBackup(db, '1')
    const arquivo = JSON.stringify(antes)
    await apagarTudo(db)
    for (const t of TABELAS) expect(await db.table(t).count()).toBe(0)
    await restaurar(db, lerBackup(arquivo), '1')
    const depois = await gerarBackup(db, '1')
    expect(semUltimoBackup(depois.dados)).toEqual(semUltimoBackup(antes.dados))
    expect((await db.ajustes.get('ultimoBackup'))!.valor).toBe(Date.parse(antes.exportadoEm))
  })
  it('guarda cópia do estado atual e permite voltar', async () => {
    await popular()
    const antes = await gerarBackup(db, '1')
    const vazio = { ...antes, dados: Object.fromEntries(TABELAS.map((t) => [t, []])) as never }
    await restaurar(db, lerBackup(JSON.stringify(vazio)), '1')
    expect(await db.habitos.count()).toBe(0)
    const copia = (await db.copiasSeguranca.toArray())[0]!
    await restaurar(db, lerBackup(copia.conteudo), '1', 'copiaInterna')
    expect((await gerarBackup(db, '1')).dados).toEqual(antes.dados)
  })
  it('guarda no máximo 3 cópias', async () => {
    await popular()
    const b = await gerarBackup(db, '1')
    for (let i = 0; i < 5; i++) await restaurar(db, b, '1')
    expect(await db.copiasSeguranca.count()).toBe(3)
  })
  it('falha no meio da restauração não altera nada', async () => {
    await popular()
    const antes = await gerarBackup(db, '1')
    const ruim = structuredClone(antes)
    ruim.dados.registros.push({ ...ruim.dados.registros[0]! })
    await expect(restaurar(db, ruim, '1')).rejects.toThrow()
    expect((await gerarBackup(db, '1')).dados).toEqual(antes.dados)
  })
  it('recusa arquivos inválidos', async () => {
    await popular()
    const bom = await gerarBackup(db, '1')
    const com = (muda: (b: any) => void) => {
      const b = structuredClone(bom)
      muda(b)
      return () => lerBackup(JSON.stringify(b))
    }
    expect(() => lerBackup('{"formato":')).toThrow(/JSON válido/)
    expect(() => lerBackup('null')).toThrow(/não é um backup/)
    expect(() => lerBackup('{"format":"pz-drawings","version":1}')).toThrow(/não é um backup/)
    expect(com((b) => (b.versaoSchema = 99))).toThrow(/mais nova/)
    expect(com((b) => delete b.dados.registros)).toThrow(/registros/)
    expect(com((b) => (b.dados.registros[0].valor = '200'))).toThrow(/inválido/)
    expect(com((b) => (b.dados.registros[0].dia = '2027-02-29'))).toThrow(/inválido/)
    expect(com((b) => (b.dados.registros[0].habitoId = 'x'))).toThrow(/não existe/)
    expect(com((b) => (b.dados.regrasHabito = []))).toThrow(/sem meta/)
    expect(com((b) => (b.dados.habitos[0].cor = 'preto'))).toThrow(/inválido/)
  })
  it.each([1, 2, 3])('backup de exemplo da versão %i continua abrindo', async (v) => {
    const arquivo = readFileSync(new URL(`../exemplos/exemplo-v${v}.json`, import.meta.url), 'utf8')
    await restaurar(db, lerBackup(arquivo), '1')
    expect(await db.habitos.count()).toBe(2)
    expect(await db.registros.count()).toBe(v === 3 ? 3 : 2)
    expect(await db.leiturasBiblia.count()).toBe(v === 3 ? 2 : 0)
    expect(await db.metas.count()).toBe(v === 1 ? 0 : 2)
  })
  it('todas as tabelas vão e voltam iguais', async () => {
    const v3 = lerBackup(readFileSync(new URL('../exemplos/exemplo-v3.json', import.meta.url), 'utf8'))
    for (const t of TABELAS) if (t !== 'cronometroAtivo') expect(v3.dados[t].length, t).toBeGreaterThan(0)
    await restaurar(db, v3, '1')
    const arquivo = JSON.stringify(await gerarBackup(db, '1'))
    await apagarTudo(db)
    await restaurar(db, lerBackup(arquivo), '1')
    const volta = (await gerarBackup(db, '1')).dados
    for (const t of TABELAS) if (t !== 'ajustes') expect(volta[t], t).toEqual([...v3.dados[t]].sort((a, b) => (String(a.id) < String(b.id) ? -1 : 1)))
    expect(volta.ajustes).toContainEqual({ chave: 'habitoBiblia', valor: 'h2' })
  })
  it('recusa dados quebrados das partes novas', () => {
    const v3 = readFileSync(new URL('../exemplos/exemplo-v3.json', import.meta.url), 'utf8')
    const com = (a: string, b: string) => {
      expect(v3).toContain(a)
      return () => lerBackup(v3.replace(a, b))
    }
    expect(com('"ateCap":2,"ateVer":23', '"ateCap":2,"ateVer":24')).toThrow(/não existe/)
    expect(com('"subtemaId":"s1"', '"subtemaId":"x"')).toThrow(/sem matéria/)
    expect(com('data:image/jpeg', 'https://exemplo')).toThrow(/inválido/)
    expect(com('"hora":"18:30"', '"hora":"25:30"')).toThrow(/inválido/)
  })
  it('avisa depois de 7 dias', () => {
    const DIA = 86_400_000
    expect(backupAtrasado(null, null, 100 * DIA)).toBe(false)
    expect(backupAtrasado(null, 0, 8 * DIA)).toBe(true)
    expect(backupAtrasado(93 * DIA, 0, 100 * DIA)).toBe(false)
    expect(backupAtrasado(92 * DIA, 0, 100 * DIA)).toBe(true)
  })
})

const V1 = {
  categorias: 'id, ordem',
  habitos: 'id, ordem, categoriaId',
  regrasHabito: 'id, habitoId, &[habitoId+validaDe]',
  registros: 'id, habitoId, dia, [habitoId+dia]',
  cronometroAtivo: 'id',
  ajustes: 'chave',
  copiasSeguranca: 'id, criadaEm',
}
const VAZIAS = Object.fromEntries(TABELAS.map((t) => [t, []]))

describe('migração', () => {
  it('quem já usa a versão 2 mantém tudo ao abrir a versão nova', async () => {
    await db.delete()
    const v2 = JSON.parse(readFileSync(new URL('../exemplos/exemplo-v2.json', import.meta.url), 'utf8'))
    const antigo = new Dexie(db.name)
    antigo.version(1).stores(V1)
    antigo.version(2).stores({ metas: 'id, ordem', passosMeta: 'id, metaId, ordem', depositos: 'id, metaId' })
    for (const [tabela, linhas] of Object.entries(v2.dados)) await antigo.table(tabela).bulkAdd(linhas as never[])
    antigo.close()
    db = new Banco(db.name)
    expect((await gerarBackup(db, '3')).dados).toEqual({ ...VAZIAS, ...v2.dados })
  })
  it('quem já usa a versão 1 mantém tudo ao abrir a versão nova', async () => {
    await db.delete()
    const v1 = JSON.parse(readFileSync(new URL('../exemplos/exemplo-v1.json', import.meta.url), 'utf8'))
    const antigo = new Dexie(db.name)
    antigo.version(1).stores(V1)
    for (const [tabela, linhas] of Object.entries(v1.dados)) await antigo.table(tabela).bulkAdd(linhas as never[])
    antigo.close()
    db = new Banco(db.name)
    expect((await gerarBackup(db, '2')).dados).toEqual({ ...VAZIAS, ...v1.dados })
  })
})

describe('metas', () => {
  const META = { ano: 2027, nome: 'Viagem', descricao: '', emoji: '✈️', cor: 'azul' as const, tipo: 'financeira' as const, alvoCentavos: 100000, prazo: null }

  it('cofrinho não aceita saldo negativo', async () => {
    const id = await salvarMeta(db, null, META)
    await movimentar(db, id, 5000, '2027-01-01', '')
    await expect(movimentar(db, id, -5001, '2027-01-02', '')).rejects.toThrow(SaldoInsuficiente)
    await movimentar(db, id, -2000, '2027-01-02', '')
    const [deposito] = await db.depositos.filter((d) => d.centavos > 0).toArray()
    await expect(apagarMovimento(db, deposito!.id)).rejects.toThrow(SaldoInsuficiente)
    expect(somarCentavos(await db.depositos.toArray())).toBe(3000)
  })
  it('entram no backup e excluir leva passos e depósitos', async () => {
    const id = await salvarMeta(db, null, META)
    await adicionarPasso(db, id, 'Pesquisar')
    await movimentar(db, id, 1, '2027-01-01', 'nota')
    const antes = await gerarBackup(db, '2')
    await excluirMeta(db, id)
    for (const t of [db.metas, db.passosMeta, db.depositos]) expect(await t.count()).toBe(0)
    await restaurar(db, lerBackup(JSON.stringify(antes)), '2')
    expect((await gerarBackup(db, '2')).dados).toMatchObject({ metas: antes.dados.metas, passosMeta: antes.dados.passosMeta, depositos: antes.dados.depositos })
  })
  it('só com metas também guarda cópia antes de restaurar', async () => {
    await salvarMeta(db, null, META)
    await restaurar(db, await gerarBackup(db, '2'), '2')
    expect(await db.copiasSeguranca.count()).toBe(1)
  })
  it('recusa depósito de meta que não existe e centavo quebrado', () => {
    const v2 = readFileSync(new URL('../exemplos/exemplo-v2.json', import.meta.url), 'utf8')
    expect(() => lerBackup(v2)).not.toThrow()
    expect(() => lerBackup(v2.replace('"metaId": "m2"', '"metaId": "x"'))).toThrow(/não existe/)
    expect(() => lerBackup(v2.replace('5050', '50.5'))).toThrow(/inválido/)
  })
})
describe('lembrete .ics', () => {
  const habito = { ...HABITO, id: 'h', nome: 'Ler, orar; amar', ordem: 1, arquivadoEm: null, criadoEm: 0 } as Habito
  const regra = (frequencia: Frequencia): RegraHabito => ({ ...REGRA, id: 'r', habitoId: 'h', validaDe: '2026-12-01', frequencia })
  const ics = (f: Frequencia, h = habito) => gerarIcs(h, regra(f), '2026-12-29', new Date('2026-12-29T12:00:00Z'))!

  it('gera evento recorrente com alerta e horário local', () => {
    const t = ics({ tipo: 'diasSemana', dias: [4, 0] })
    expect(t).toContain('DTSTART:20270101T080000\r\n')
    expect(t).toContain('RRULE:FREQ=WEEKLY;WKST=MO;BYDAY=MO,FR\r\n')
    expect(t).toContain('SUMMARY:💧 Ler\\, orar\\; amar\r\n')
    expect(t).toContain('BEGIN:VALARM')
    expect(t.endsWith('END:VCALENDAR\r\n')).toBe(true)
  })
  it('trata dias do mês, intervalo e data final', () => {
    const mes = ics({ tipo: 'diasMes', dias: [31, 5] })
    expect(mes.match(/BEGIN:VEVENT/g)).toHaveLength(2)
    expect(mes).toContain('BYMONTHDAY=-1')
    expect(ics({ tipo: 'aCada', intervalo: 3 })).toContain('DTSTART:20261231T080000')
    expect(ics({ tipo: 'todos' }, { ...habito, fim: '2027-01-10' })).toContain('UNTIL=20270110T235959')
    expect(gerarIcs({ ...habito, fim: '2026-12-10' }, regra({ tipo: 'todos' }), '2026-12-29')).toBeNull()
  })
  it('dobra linhas longas em até 75 bytes', () => {
    const linhas = dobrar(`SUMMARY:${'🌷ã'.repeat(40)}`).split('\r\n')
    for (const l of linhas) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75)
    expect(linhas.map((l, i) => (i ? l.slice(1) : l)).join('')).toBe(`SUMMARY:${'🌷ã'.repeat(40)}`)
  })
})

describe('Bíblia e hábito', () => {
  const trecho = { livro: '08', deCap: 1, deVer: 1, ateCap: 1, ateVer: 22 }
  it('leitura marca o hábito do dia e apagar desfaz os dois', async () => {
    const habitoId = await salvarHabito(db, null, HABITO, REGRA)
    await registrarLeitura(db, [trecho, { ...trecho, deCap: 3, ateCap: 3, ateVer: 18 }], '2026-12-29', { habitoId, valor: 2 })
    expect((await db.registros.toArray())[0]).toMatchObject({ habitoId, dia: '2026-12-29', valor: 2, origem: 'biblia' })
    const [a, b] = await db.leiturasBiblia.toArray()
    await apagarLeitura(db, a!.id)
    expect(await db.registros.count()).toBe(1)
    await apagarLeitura(db, b!.id)
    expect(await db.registros.count()).toBe(0)
  })
  it('leitura antiga ou sem hábito não cria registro', async () => {
    const habitoId = await salvarHabito(db, null, HABITO, REGRA)
    await registrarLeitura(db, [trecho], null, { habitoId, valor: 1 })
    await registrarLeitura(db, [trecho], '2026-12-29', null)
    expect(await db.registros.count()).toBe(0)
    expect(await db.leiturasBiblia.count()).toBe(2)
  })
})

describe('foco e estudos', () => {
  const T = new Date(2026, 11, 29, 10).getTime()
  it('sessão guarda só o foco, e excluir subtema mantém a sessão', async () => {
    const m = await salvarMateria(db, null, { nome: 'M', emoji: '📚', cor: 'azul', metaSemanal: null })
    await criarSubtema(db, m, 'S')
    const s = (await db.subtemas.toArray())[0]!
    await iniciarFoco(db, m, s.id, { foco: 1500, pausa: 300 }, T)
    await concluirFoco(db, T + 40 * 60_000)
    expect((await db.sessoesFoco.toArray())[0]).toMatchObject({ dia: '2026-12-29', segundos: 35 * 60, subtemaId: s.id })
    await excluirSubtema(db, s.id)
    expect((await db.sessoesFoco.toArray())[0]!.subtemaId).toBeNull()
    await excluirMateria(db, m)
    expect(await db.sessoesFoco.count()).toBe(0)
  })
  it('estudo só conclui depois da apresentação', async () => {
    const tema = { id: 't', categoria: 'design' as const, titulo: 'T', detalhe: '', oculto: false }
    await iniciarEstudo(db, tema, T)
    await irParaApresentacao(db, T + 600_000)
    await terminarEstudo(db, 'nota', true, T + 655_000)
    await iniciarEstudo(db, tema, T)
    await terminarEstudo(db, '', true, T + 60_000)
    const [a, b] = (await db.sessoesEstudo.toArray()).sort((x, y) => y.criadoEm - x.criadoEm)
    expect(a).toMatchObject({ pesquisa: 600, apresentacao: 55, concluida: true, nota: 'nota' })
    expect(b).toMatchObject({ pesquisa: 60, apresentacao: 0, concluida: false })
    expect(await db.estudoAtivo.count()).toBe(0)
  })
  it('primeiro dado vem de qualquer parte', async () => {
    expect(await primeiroDado(db)).toBeNull()
    await db.ciclos.add({ id: 'c', inicio: '2026-12-01', fim: null, criadoEm: 5 })
    expect(await primeiroDado(db)).toBe(5)
  })
})
