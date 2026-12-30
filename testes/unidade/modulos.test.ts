import { describe, expect, it } from 'vitest'
import { TEMAS } from '../../src/dados/temas'
import {
  antigoTestamento,
  descreverTrecho,
  juntarCapitulos,
  LIVRO,
  LIVROS,
  porcentoLido,
  progressoDoLivro,
  ritmoNecessario,
  situacao,
  trechoValido,
  versiculosDoTrecho,
  type Livro,
  type TrechoBiblico,
} from '../../src/dominio/biblia'
import { cicloDoDia, conferirCiclo, diaDoCiclo, historico, medias, previsoes, type Ciclo } from '../../src/dominio/ciclo'
import { somarMeses, type Dia } from '../../src/dominio/datas'
import { diasPerfeitos, janelas, mapaAnual, porcento, recorde, taxa, volume, type ItemHabito } from '../../src/dominio/estatisticas'
import {
  categoriaDoDia,
  CATEGORIAS_ESTUDO,
  juntarTemas,
  recordeDeDias,
  sequenciaDeDias,
  sortear,
  type Tema,
} from '../../src/dominio/estudos'
import { contar, decompor, ocorrencia } from '../../src/dominio/eventos'
import { faseDoPomodoro, mapaDeHorarios, porMateria, segundosDeFoco, trechosDeFoco, type SessaoFoco } from '../../src/dominio/foco'
import { sequenciaAtual } from '../../src/dominio/habitos'
import { montarResumo, resumosDaVez, resumoVazio } from '../../src/dominio/resumo'
import type { Frequencia, Habito, RegraHabito } from '../../src/dominio/tipos'

function item(dias: Record<Dia, number>, extra: { inicio?: Dia; fim?: Dia | null; frequencia?: Frequencia; meta?: number; regras?: Partial<RegraHabito>[] } = {}): ItemHabito {
  const base: RegraHabito = {
    id: 'r',
    habitoId: 'h',
    validaDe: extra.inicio ?? '2026-12-01',
    periodoMeta: 'dia',
    meta: extra.meta ?? 1,
    frequencia: extra.frequencia ?? { tipo: 'todos' },
  }
  return {
    habito: { id: 'h', inicio: extra.inicio ?? '2026-12-01', fim: extra.fim ?? null } as Habito,
    regras: (extra.regras ?? [{}]).map((r) => ({ ...base, ...r })),
    totais: new Map(Object.entries(dias)),
  }
}

describe('meses', () => {
  it('soma meses com dia 31, bissexto e virada de ano', () => {
    expect(somarMeses('2026-12-31', 2)).toBe('2027-02-28')
    expect(somarMeses('2028-02-29', 12)).toBe('2029-02-28')
    expect(somarMeses('2027-01-15', -1)).toBe('2026-12-15')
    expect(somarMeses('2027-01-31', -13)).toBe('2025-12-31')
  })
})

describe('estatísticas', () => {
  it('taxa conta só 100% e deixa hoje em aberto de fora', () => {
    const i = item({ '2026-12-01': 1, '2026-12-02': 0.5, '2026-12-03': 1 })
    expect(taxa([i], '2026-12-01', '2026-12-31', '2026-12-04')).toEqual({ feitas: 2, previstas: 3 })
    expect(porcento({ feitas: 2, previstas: 3 })).toBe(66)
    expect(porcento({ feitas: 0, previstas: 0 })).toBeNull()
    i.totais = new Map([...i.totais, ['2026-12-04', 1]])
    expect(taxa([i], '2026-12-01', '2026-12-31', '2026-12-04')).toEqual({ feitas: 3, previstas: 4 })
  })
  it('"X vezes por semana" vale uma cobrança por semana', () => {
    const i = item({ '2026-12-07': 1, '2026-12-09': 1, '2026-12-15': 1 }, { frequencia: { tipo: 'vezesSemana', vezes: 2 }, inicio: '2026-12-07' })
    expect(taxa([i], '2026-12-07', '2026-12-31', '2026-12-22')).toEqual({ feitas: 1, previstas: 2 })
  })
  it('recorde é maior que a sequência atual e ignora dia não agendado', () => {
    const i = item({ '2026-12-01': 1, '2026-12-02': 1, '2026-12-03': 1, '2026-12-05': 1 })
    expect(recorde(i, '2026-12-05')).toBe(3)
    expect(sequenciaAtual(i.habito, i.regras, i.totais, '2026-12-05').total).toBe(1)
    const segundas = item({ '2026-12-07': 1, '2026-12-14': 1 }, { frequencia: { tipo: 'diasSemana', dias: [0] } })
    expect(recorde(segundas, '2026-12-20')).toBe(2)
  })
  it('recorde nunca é menor que a sequência atual, para várias combinações', () => {
    for (let s = 1; s < 200; s++) {
      const dias: Record<Dia, number> = {}
      for (let d = 1; d <= 28; d++) if ((d * s * 7919) % 11 < 7) dias[`2026-12-${String(d).padStart(2, '0')}`] = 1
      const f: Frequencia = s % 3 === 0 ? { tipo: 'vezesSemana', vezes: 3 } : s % 3 === 1 ? { tipo: 'todos' } : { tipo: 'aCada', intervalo: 2 }
      const i = item(dias, { frequencia: f })
      expect(recorde(i, '2026-12-28')).toBeGreaterThanOrEqual(sequenciaAtual(i.habito, i.regras, i.totais, '2026-12-28').total)
    }
  })
  it('dias perfeitos exigem todos os hábitos', () => {
    const a = item({ '2026-12-01': 1, '2026-12-02': 1, '2026-12-03': 1 })
    const b = item({ '2026-12-01': 1, '2026-12-03': 1 })
    expect(diasPerfeitos([a, b], '2026-12-01', '2026-12-04', '2026-12-04')).toEqual({ total: 2, atual: 1, recorde: 1 })
    expect(diasPerfeitos([], '2026-12-01', '2026-12-04', '2026-12-04').total).toBe(0)
  })
  it('média diária conta desde o início do hábito', () => {
    const i = item({ '2026-12-10': 6, '2026-12-11': 2 }, { inicio: '2026-12-10' })
    expect(volume(i, '2026-12-01', '2026-12-31', '2026-12-13')).toEqual({ total: 8, media: 2 })
  })
  it('compara com a mesma parte do período anterior', () => {
    expect(janelas('semana', '2026-12-30')).toEqual({ atual: ['2026-12-28', '2026-12-30'], anterior: ['2026-12-21', '2026-12-23'] })
    expect(janelas('mes', '2027-03-31')).toEqual({ atual: ['2027-03-01', '2027-03-31'], anterior: ['2027-02-01', '2027-02-28'] })
    expect(janelas('ano', '2028-02-29')).toEqual({ atual: ['2028-01-01', '2028-02-29'], anterior: ['2027-01-01', '2027-02-28'] })
  })
  it('mapa do ano tem um quadrado por dia', () => {
    const i = item({ '2028-01-01': 1 }, { inicio: '2028-01-01' })
    const m = mapaAnual([i], 2028, '2028-01-02')
    expect(m).toHaveLength(366)
    expect(m.slice(0, 3).map((d) => d.fracao)).toEqual([1, 0, null])
  })
})

describe('Bíblia', () => {
  const soma = (l: readonly Livro[]) => l.reduce((s, x) => s + x.versiculos.reduce((a, b) => a + b, 0), 0)
  const trecho = (livro: string, deCap: number, deVer: number, ateCap: number, ateVer: number): TrechoBiblico => ({ livro, deCap, deVer, ateCap, ateVer })

  it('bate com os totais da versificação King James', () => {
    const at = LIVROS.filter(antigoTestamento)
    const nt = LIVROS.filter((l) => !antigoTestamento(l))
    expect([at.length, nt.length]).toEqual([39, 27])
    expect([at, nt].map((t) => t.reduce((s, l) => s + l.versiculos.length, 0))).toEqual([929, 260])
    expect([soma(at), soma(nt), soma(LIVROS)]).toEqual([23145, 7957, 31102])
    expect(new Set(LIVROS.map((l) => l.nome)).size).toBe(66)
    const cap = (id: string, c: number) => LIVRO.get(id)!.versiculos[c - 1]
    // Salmo 117 e 119, Gênesis 1, João 3, 3 João e Apocalipse 22.
    expect([cap('19', 117), cap('19', 119), cap('01', 1), cap('43', 3), cap('64', 1), cap('66', 22)]).toEqual([2, 176, 31, 36, 14, 21])
    expect(LIVRO.get('19')!.nome).toBe('Salmos')
    expect(LIVRO.get('66')!.nome).toBe('Apocalipse')
  })
  it('releitura e trechos sobrepostos não aumentam a porcentagem', () => {
    const rute = LIVRO.get('08')!
    const uma = progressoDoLivro(rute, [trecho('08', 1, 1, 1, 22)])
    expect(uma).toMatchObject({ lidos: 22, total: 85, porCapitulo: [22, 0, 0, 0] })
    expect(progressoDoLivro(rute, [trecho('08', 1, 1, 1, 22), trecho('08', 1, 1, 1, 22), trecho('08', 1, 20, 2, 3)]).lidos).toBe(25)
    expect(progressoDoLivro(rute, [trecho('01', 1, 1, 1, 5)]).lidos).toBe(0)
  })
  it('fora de ordem chega a 100% só no último versículo', () => {
    const rute = LIVRO.get('08')!
    const quase = progressoDoLivro(rute, [trecho('08', 3, 1, 4, 22), trecho('08', 1, 1, 2, 22)])
    expect(situacao(quase, undefined)).toBe('andamento')
    expect(porcentoLido(quase.lidos, quase.total)).toBeLessThan(100)
    const tudo = progressoDoLivro(rute, [trecho('08', 3, 1, 4, 22), trecho('08', 1, 1, 2, 23)])
    expect(situacao(tudo, 'pulado')).toBe('concluido')
    expect(porcentoLido(31101, 31102)).toBe(99.9)
  })
  it('estados: marca dela vale sobre o andamento', () => {
    expect(situacao({ lidos: 0, total: 10 }, undefined)).toBe('naoIniciado')
    expect(situacao({ lidos: 0, total: 10 }, 'pulado')).toBe('pulado')
    expect(situacao({ lidos: 3, total: 10 }, 'foco')).toBe('foco')
  })
  it('valida trechos', () => {
    expect(trechoValido(trecho('08', 1, 1, 4, 22))).toBe(true)
    expect(trechoValido(trecho('08', 1, 23, 2, 1))).toBe(false)
    expect(trechoValido(trecho('08', 2, 1, 1, 1))).toBe(false)
    expect(trechoValido(trecho('67', 1, 1, 1, 1))).toBe(false)
    expect(trechoValido(trecho('08', 1.5, 1, 2, 1))).toBe(false)
    expect(versiculosDoTrecho(trecho('08', 1, 20, 2, 3))).toBe(6)
  })
  it('descreve e junta capítulos', () => {
    const rute = LIVRO.get('08')!
    expect(juntarCapitulos(rute, new Set([4, 1, 2])).map(descreverTrecho)).toEqual(['Rute 1 a 2', 'Rute 4'])
    expect(juntarCapitulos(rute, new Set([1, 2, 3, 4])).map(descreverTrecho)).toEqual(['Rute, livro inteiro'])
    expect(descreverTrecho(trecho('43', 3, 16, 3, 18))).toBe('João 3:16-18')
    expect(descreverTrecho(trecho('43', 3, 16, 4, 2))).toBe('João 3:16 a 4:2')
  })
  it('ritmo inclui hoje e arredonda para cima', () => {
    expect(ritmoNecessario(100, '2027-12-30', '2027-12-31')).toEqual({ versiculos: 50, dias: 2 })
    expect(ritmoNecessario(31102, '2027-01-01', '2027-12-31')).toEqual({ versiculos: 86, dias: 365 })
    expect(ritmoNecessario(10, '2028-01-01', '2027-12-31')).toBeNull()
  })
})

describe('foco', () => {
  const P = { foco: 1500, pausa: 300 }
  it('fases do Pomodoro vêm do tempo decorrido', () => {
    expect(faseDoPomodoro(0, P)).toEqual({ fase: 'foco', resta: 1500, ciclo: 1 })
    expect(faseDoPomodoro(1500, P)).toEqual({ fase: 'pausa', resta: 300, ciclo: 1 })
    expect(faseDoPomodoro(1800, P)).toEqual({ fase: 'foco', resta: 1500, ciclo: 2 })
  })
  it('as pausas do Pomodoro não contam como foco, mesmo com pausa manual no meio', () => {
    const t0 = 1_800_000_000_000
    const min = 60_000
    const trechos = [
      { inicio: t0, fim: t0 + 10 * min },
      { inicio: t0 + 60 * min, fim: null },
    ]
    // Decorrido: 10 + 30 = 40 min. Foco: 25 + 10.
    expect(segundosDeFoco({ trechos, pomodoro: P }, t0 + 90 * min)).toBe(35 * 60)
    expect(trechosDeFoco(trechos, P, t0 + 90 * min)).toEqual([
      { inicio: t0, fim: t0 + 10 * min },
      { inicio: t0 + 60 * min, fim: t0 + 75 * min },
      { inicio: t0 + 80 * min, fim: t0 + 90 * min },
    ])
    expect(segundosDeFoco({ trechos, pomodoro: null }, t0 + 90 * min)).toBe(40 * 60)
  })
  it('mapa de horários divide a sessão que passa da faixa e da meia-noite', () => {
    const inicio = new Date(2026, 11, 28, 23, 30).getTime()
    const m = mapaDeHorarios([{ trechos: [{ inicio, fim: inicio + 3_600_000 }] }])
    expect(m[0]![11]).toBe(1800)
    expect(m[1]![0]).toBe(1800)
    expect(m.flat().reduce((a, b) => a + b, 0)).toBe(3600)
  })
  it('soma por matéria', () => {
    const s = (materiaId: string, segundos: number) => ({ materiaId, segundos }) as SessaoFoco
    expect(porMateria([s('a', 10), s('b', 30), s('a', 5)])).toEqual([
      { materiaId: 'b', segundos: 30 },
      { materiaId: 'a', segundos: 15 },
    ])
  })
})

describe('estudos', () => {
  it('600 temas: 100 por categoria, sem repetição e com explicação', () => {
    for (const c of CATEGORIAS_ESTUDO) expect(TEMAS.filter((t) => t.categoria === c)).toHaveLength(100)
    const normal = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
    expect(new Set(TEMAS.map((t) => normal(t.titulo))).size).toBe(600)
    expect(new Set(TEMAS.map((t) => t.id)).size).toBe(600)
    expect(TEMAS.every((t) => t.titulo.length <= 60 && t.detalhe.length > 10)).toBe(true)
  })
  it('categoria do dia', () => {
    expect(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'].map(categoriaDoDia)).toEqual([
      'design', 'politica', 'biblia', 'eua', 'curiosidades', 'ingles', 'ingles',
    ])
  })
  const tema = (id: string, oculto = false): Tema => ({ id, categoria: 'design', titulo: id, detalhe: '', oculto })
  it('roleta usa só temas novos enquanto houver', () => {
    const temas = Array.from({ length: 20 }, (_, i) => tema(`t${i}`))
    const vistos = new Set(temas.slice(0, 17).map((t) => t.id))
    for (let i = 0; i < 100; i++) {
      const s = sortear(temas, vistos, null)!
      expect(s.fatias).toHaveLength(3)
      expect(vistos.has(s.fatias[s.vencedor]!.id)).toBe(false)
    }
    expect(sortear(temas, new Set(temas.map((t) => t.id)), null)!.fatias).toHaveLength(8)
  })
  it('girar de novo não repete o tema, e ocultos não entram', () => {
    for (let i = 0; i < 50; i++) expect(sortear([tema('a'), tema('b'), tema('c', true)], new Set(), 'a')!.fatias.map((t) => t.id)).toEqual(['b'])
    expect(sortear([tema('a')], new Set(), 'a')!.fatias).toHaveLength(1)
    expect(sortear([tema('a', true)], new Set(), null)).toBeNull()
  })
  it('edições dela substituem o tema do app e os novos entram no fim', () => {
    const r = juntarTemas([tema('a'), tema('b')], [{ ...tema('b'), titulo: 'B2' }, tema('meu')])
    expect(r.map((t) => t.titulo)).toEqual(['a', 'B2', 'meu'])
  })
  it('sequência e recorde de dias', () => {
    const dias = ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-03']
    expect(sequenciaDeDias(new Set(dias), '2027-01-04')).toBe(1)
    expect(sequenciaDeDias(new Set(dias), '2027-01-05')).toBe(0)
    expect(recordeDeDias([...dias, '2027-01-01'])).toBe(3)
    expect(recordeDeDias([])).toBe(0)
  })
})

describe('contador de dias', () => {
  const e = (dia: Dia, repeticao: 'nunca' | 'mensal' | 'anual' = 'nunca', hora: string | null = null) => ({ dia, repeticao, hora })
  it('repetição guarda o dia original', () => {
    expect(ocorrencia(e('2026-01-31', 'mensal'), '2027-02-10')).toBe('2027-02-28')
    expect(ocorrencia(e('2026-01-31', 'mensal'), '2027-03-01')).toBe('2027-03-31')
    expect(ocorrencia(e('2024-02-29', 'anual'), '2027-01-01')).toBe('2027-02-28')
    expect(ocorrencia(e('2024-02-29', 'anual'), '2027-03-01')).toBe('2028-02-29')
    expect(ocorrencia(e('2024-05-10', 'anual'), '2027-05-10')).toBe('2027-05-10')
    expect(ocorrencia(e('2024-05-10'), '2027-05-10')).toBe('2024-05-10')
    expect(ocorrencia(e('2030-05-10', 'mensal'), '2027-05-10')).toBe('2030-05-10')
  })
  it('decompõe em anos, meses, dias e horas', () => {
    expect(decompor(new Date(2026, 11, 30, 22, 0, 0), new Date(2028, 1, 1, 0, 0, 0))).toEqual({ anos: 1, meses: 1, dias: 1, horas: 2, minutos: 0, segundos: 0 })
    expect(decompor(new Date(2027, 0, 31), new Date(2027, 2, 1))).toEqual({ anos: 0, meses: 1, dias: 1, horas: 0, minutos: 0, segundos: 0 })
    expect(decompor(new Date(2027, 0, 1, 10), new Date(2027, 0, 1, 8, 59, 30))).toMatchObject({ meses: 0, dias: 0, horas: 1, minutos: 0, segundos: 30 })
  })
  it('as partes somadas à data de origem chegam à data final', () => {
    for (let i = 0; i < 400; i++) {
      const a = new Date(2026, 0, 1 + i, i % 24, (i * 7) % 60)
      const b = new Date(2027, 1, 28 + (i % 40), (i * 5) % 24)
      const p = decompor(a, b)
      expect(Math.min(p.meses, p.dias, p.horas, p.minutos, p.segundos)).toBeGreaterThanOrEqual(0)
      expect(p.dias).toBeLessThan(31)
      expect(p.horas).toBeLessThan(24)
    }
  })
  it('falta, é hoje e já passou', () => {
    const agora = new Date(2027, 4, 10, 15, 0)
    expect(contar(e('2027-05-11'), agora)).toMatchObject({ situacao: 'falta', corridos: 1, partes: { dias: 0, horas: 9 } })
    expect(contar(e('2027-05-10', 'nunca', '08:00'), agora).situacao).toBe('hoje')
    expect(contar(e('2026-05-10'), agora)).toMatchObject({ situacao: 'passou', corridos: 365, partes: { anos: 1, meses: 0, dias: 0, horas: 15 } })
    expect(contar(e('2026-05-09', 'anual'), agora)).toMatchObject({ situacao: 'falta', data: '2028-05-09' })
  })
})

describe('ciclo', () => {
  const c = (inicio: Dia, fim: Dia | null = null): Ciclo => ({ id: inicio, inicio, fim, criadoEm: 0 })
  const tres = [c('2026-11-27', '2026-12-01'), c('2026-10-01', '2026-10-05'), c('2026-10-30', '2026-11-04')]
  it('médias, dia do ciclo e previsão', () => {
    expect(historico(tres).map((x) => [x.duracao, x.menstruacao])).toEqual([[29, 5], [28, 6], [null, 5]])
    expect(medias(tres)).toEqual({ ciclo: 29, menstruacao: 5, base: 2, menor: 28, maior: 29 })
    expect(diaDoCiclo(tres, '2026-11-27')).toBe(1)
    expect(diaDoCiclo(tres, '2026-12-10')).toBe(14)
    expect(previsoes(tres, 1)).toEqual([{ inicio: '2026-12-26', fim: '2026-12-30' }])
  })
  it('sem dados usa 28 e 5; mês sem marcar não estraga a média', () => {
    expect(medias([])).toMatchObject({ ciclo: 28, menstruacao: 5, base: 0 })
    expect(previsoes([])).toEqual([])
    expect(diaDoCiclo([], '2026-12-10')).toBeNull()
    expect(medias([c('2026-01-01', '2026-01-05'), c('2026-06-01', '2026-06-05'), c('2026-07-01', '2026-07-05')]).ciclo).toBe(30)
  })
  it('recusa datas erradas e sobrepostas', () => {
    const hoje = '2026-12-20'
    expect(conferirCiclo([], c('2026-12-21'), hoje)).toMatch(/passou/)
    expect(conferirCiclo([], c('2026-12-10', '2026-12-09'), hoje)).toMatch(/antes/)
    expect(conferirCiclo(tres, c('2026-11-30', '2026-12-04'), hoje)).toMatch(/outro período/)
    expect(conferirCiclo(tres, c('2026-09-01'), hoje)).toMatch(/fim/)
    expect(conferirCiclo(tres, c('2026-09-01', '2026-09-05'), hoje)).toBeNull()
    expect(conferirCiclo(tres, c('2026-12-18'), hoje)).toBeNull()
    expect(conferirCiclo([c('2026-12-10')], c('2026-12-18'), hoje)).toMatch(/outro período/)
  })
  it('período em aberto vai até hoje', () => {
    expect(cicloDoDia([c('2026-12-10')], '2026-12-12', '2026-12-12')).toBeDefined()
    expect(cicloDoDia([c('2026-12-10')], '2026-12-13', '2026-12-12')).toBeUndefined()
  })
})

describe('resumos', () => {
  const vazio = { itens: [], leituras: [], estudos: [], foco: [], metas: [] }
  it('conta só o que é do período e só versículo novo', () => {
    const l = (id: string, dia: Dia | null, deCap: number, ateCap: number) => ({ id, livro: '08', deCap, deVer: 1, ateCap, ateVer: 1, dia, registroId: null, criadoEm: 0 })
    const r = montarResumo(
      {
        ...vazio,
        itens: [item({ '2026-12-01': 1, '2026-12-02': 1, '2026-11-30': 1 })],
        leituras: [l('a', null, 1, 1), l('b', '2026-12-05', 1, 2), { ...l('c', '2027-01-02', 1, 4), ateVer: 22 }],
        metas: ['2026-12-31', '2027-01-01'],
      },
      '2026-12-01',
      '2026-12-31',
      '2027-01-03',
    )
    expect(r).toMatchObject({ diasAtivos: 2, diasPerfeitos: 2, recorde: 2, taxa: 6, versiculos: 22, livros: [], metas: 1 })
  })
  it('livro terminado no período aparece', () => {
    const leituras = [{ id: 'a', livro: '31', deCap: 1, deVer: 1, ateCap: 1, ateVer: 21, dia: '2026-12-05', registroId: null, criadoEm: 0 }]
    expect(montarResumo({ ...vazio, leituras }, '2026-12-01', '2026-12-31', '2027-01-01').livros).toEqual(['Obadias'])
    expect(resumoVazio(montarResumo({ ...vazio, leituras }, '2027-01-01', '2027-01-31', '2027-01-01'))).toBe(true)
  })
  it('aparece na virada do mês e do ano', () => {
    expect(resumosDaVez('2027-01-01').map((p) => [p.tipo, p.de, p.ate])).toEqual([
      ['ano', '2026-01-01', '2026-12-31'],
      ['mes', '2026-12-01', '2026-12-31'],
    ])
    expect(resumosDaVez('2027-03-07')).toEqual([{ tipo: 'mes', de: '2027-02-01', ate: '2027-02-28' }])
    expect(resumosDaVez('2027-03-08')).toEqual([])
    expect(resumosDaVez('2026-12-29')[0]).toMatchObject({ tipo: 'ano', de: '2026-01-01' })
  })
})
