import { describe, expect, it } from 'vitest'
import { diaDaSemana, diaLocal, diaValido, fimDoMes, inicioDaSemana, semanaDe, somarDias } from '../../src/dominio/datas'
import { formatarTempo, lerNumero, relogio, repeticaoNoRelogio } from '../../src/dominio/formato'
import { agendadoEm, conclusaoDoDia, progressoEm, regraEm, sequenciaAtual, vezesNoPeriodo } from '../../src/dominio/habitos'
import { anoPadrao, formatarCentavos, lerCentavos, progressoDaMeta } from '../../src/dominio/metas'
import { estaRodando, pausar, retomar, segundosDecorridos } from '../../src/dominio/tempo'
import type { Frequencia, Habito, RegraHabito } from '../../src/dominio/tipos'
import { PALETA, TEXTO } from '../../src/ui/cores'

const prazo = (inicio = '2026-12-01', fim: string | null = null) => ({ inicio, fim })
const regra = (frequencia: Frequencia = { tipo: 'todos' }, extra: Partial<RegraHabito> = {}): RegraHabito => ({
  id: 'r',
  habitoId: 'h',
  validaDe: '2026-12-01',
  periodoMeta: 'dia',
  meta: 10,
  frequencia,
  ...extra,
})
const totais = (...pares: [string, number][]) => new Map(pares)

describe('datas', () => {
  it('atravessa virada de ano e 29 de fevereiro', () => {
    expect(somarDias('2026-12-31', 1)).toBe('2027-01-01')
    expect(somarDias('2028-02-28', 1)).toBe('2028-02-29')
    expect(somarDias('2027-02-28', 1)).toBe('2027-03-01')
    expect(fimDoMes('2028-02-10')).toBe('2028-02-29')
  })
  it('começa a semana na segunda', () => {
    expect(diaDaSemana('2026-12-28')).toBe(0)
    expect(diaDaSemana('2027-01-03')).toBe(6)
    expect(inicioDaSemana('2027-01-03')).toBe('2026-12-28')
    expect(semanaDe('2027-01-01')).toHaveLength(7)
  })
  it('usa o dia local, não o dia em UTC', () => {
    expect(diaLocal(new Date(2027, 0, 1, 0, 5))).toBe('2027-01-01')
    expect(diaLocal(new Date(2027, 0, 1, 23, 55))).toBe('2027-01-01')
  })
  it('recusa datas impossíveis', () => {
    expect(diaValido('2027-02-29')).toBe(false)
    expect(diaValido('2028-02-29')).toBe(true)
    expect(diaValido('01/01/2027')).toBe(false)
  })
})

describe('frequência', () => {
  it('dias da semana', () => {
    const r = regra({ tipo: 'diasSemana', dias: [0, 2] })
    expect(agendadoEm(prazo(), r, '2026-12-28')).toBe(true)
    expect(agendadoEm(prazo(), r, '2026-12-29')).toBe(false)
  })
  it('dia 31 cai no último dia dos meses curtos', () => {
    const r = regra({ tipo: 'diasMes', dias: [31] })
    expect(agendadoEm(prazo(), r, '2027-02-28')).toBe(true)
    expect(agendadoEm(prazo(), r, '2027-01-30')).toBe(false)
    expect(agendadoEm(prazo(), r, '2027-01-31')).toBe(true)
  })
  it('a cada 3 dias, contando do início', () => {
    const r = regra({ tipo: 'aCada', intervalo: 3 })
    expect(agendadoEm(prazo(), r, '2026-12-04')).toBe(true)
    expect(agendadoEm(prazo(), r, '2026-12-05')).toBe(false)
  })
  it('respeita início e fim', () => {
    expect(agendadoEm(prazo('2026-12-10', '2026-12-20'), regra(), '2026-12-09')).toBe(false)
    expect(agendadoEm(prazo('2026-12-10', '2026-12-20'), regra(), '2026-12-20')).toBe(true)
    expect(agendadoEm(prazo('2026-12-10', '2026-12-20'), regra(), '2026-12-21')).toBe(false)
  })
})

describe('progresso', () => {
  it('mostra parcial, completo e acima da meta', () => {
    const t = totais(['2026-12-28', 5], ['2026-12-29', 10], ['2026-12-30', 25])
    expect(progressoEm(regra(), t, '2026-12-28')).toMatchObject({ fracao: 0.5, completo: false })
    expect(progressoEm(regra(), t, '2026-12-29').completo).toBe(true)
    expect(progressoEm(regra(), t, '2026-12-30').fracao).toBe(2.5)
  })
  it('soma decimais sem ficar em 99,99%', () => {
    expect(progressoEm(regra(undefined, { meta: 0.3 }), totais(['2026-12-28', 0.1 + 0.2]), '2026-12-28').completo).toBe(true)
    expect(progressoEm(regra(undefined, { meta: 0.8 }), totais(['2026-12-28', 0.7 + 0.1]), '2026-12-28').completo).toBe(true)
  })
  it('meta semanal soma de segunda a domingo, mesmo na virada do ano', () => {
    const r = regra(undefined, { periodoMeta: 'semana' })
    const t = totais(['2026-12-27', 100], ['2026-12-28', 4], ['2027-01-03', 6], ['2027-01-04', 100])
    expect(progressoEm(r, t, '2027-01-01')).toMatchObject({ valor: 10, completo: true })
  })
  it('mudar a meta não altera o passado', () => {
    const regras = [regra(), regra(undefined, { id: 'r2', validaDe: '2026-12-15', meta: 50 })]
    expect(regraEm(regras, '2026-12-14')!.meta).toBe(10)
    expect(regraEm(regras, '2026-12-15')!.meta).toBe(50)
    expect(regraEm(regras, '2026-11-01')!.meta).toBe(10)
  })
  it('média do dia ignora o que não está agendado', () => {
    const h = { ...prazo() } as Habito
    const itens = [
      { habito: h, regras: [regra()], totais: totais(['2026-12-29', 5]) },
      { habito: h, regras: [regra()], totais: totais(['2026-12-29', 90]) },
      { habito: h, regras: [regra({ tipo: 'diasSemana', dias: [0] })], totais: totais() },
      { habito: h, regras: [regra({ tipo: 'vezesSemana', vezes: 2 })], totais: totais() },
    ]
    expect(conclusaoDoDia(itens, '2026-12-29')).toBe(0.75)
    expect(conclusaoDoDia([], '2026-12-29')).toBeNull()
  })
})

describe('sequência', () => {
  const HOJE = '2027-01-02'
  it('conta só dias com 100% e atravessa o ano', () => {
    const t = totais(['2026-12-29', 9], ['2026-12-30', 10], ['2026-12-31', 11], ['2027-01-01', 10], ['2027-01-02', 10])
    expect(sequenciaAtual(prazo(), [regra()], t, HOJE)).toEqual({ total: 4, unidade: 'dia' })
  })
  it('hoje incompleto não quebra, ontem incompleto quebra', () => {
    expect(sequenciaAtual(prazo(), [regra()], totais(['2027-01-01', 10], ['2027-01-02', 3]), HOJE).total).toBe(1)
    expect(sequenciaAtual(prazo(), [regra()], totais(['2026-12-31', 10], ['2027-01-01', 3]), HOJE).total).toBe(0)
  })
  it('dia sem agendamento não quebra', () => {
    const r = regra({ tipo: 'diasSemana', dias: [0, 4] })
    const t = totais(['2026-12-25', 10], ['2026-12-28', 10], ['2027-01-01', 10])
    expect(sequenciaAtual(prazo('2026-12-25'), [r], t, HOJE).total).toBe(3)
  })
  it('X vezes por semana conta semanas; a semana atual não quebra', () => {
    const r = regra({ tipo: 'vezesSemana', vezes: 2 })
    const t = totais(['2026-12-15', 10], ['2026-12-16', 10], ['2026-12-21', 10], ['2026-12-27', 10], ['2026-12-28', 10])
    expect(sequenciaAtual(prazo(), [r], t, HOJE)).toEqual({ total: 2, unidade: 'semana' })
    expect(vezesNoPeriodo(r, t, HOJE)).toEqual({ feitas: 1, alvo: 2 })
  })
  it('meta mensal conta meses', () => {
    const r = regra(undefined, { periodoMeta: 'mes', validaDe: '2026-10-01' })
    const t = totais(['2026-11-10', 10], ['2026-12-01', 4], ['2026-12-31', 6])
    expect(sequenciaAtual(prazo('2026-10-01'), [r], t, HOJE)).toEqual({ total: 2, unidade: 'mes' })
  })
  it('meta nova não derruba dias antigos já cumpridos', () => {
    const regras = [regra(), regra(undefined, { id: 'r2', validaDe: '2027-01-01', meta: 50 })]
    const t = totais(['2026-12-30', 10], ['2026-12-31', 10], ['2027-01-01', 50])
    expect(sequenciaAtual(prazo(), regras, t, HOJE).total).toBe(3)
  })
  it('recomeça quando a cobrança muda de dia para semana', () => {
    const regras = [regra(), regra({ tipo: 'vezesSemana', vezes: 1 }, { id: 'r2', validaDe: '2026-12-28' })]
    const t = totais(['2026-12-26', 10], ['2026-12-27', 10], ['2026-12-29', 10])
    expect(sequenciaAtual(prazo(), regras, t, HOJE)).toEqual({ total: 1, unidade: 'semana' })
  })
  it('hábito encerrado conserva a sequência do último dia', () => {
    const t = totais(['2026-12-19', 10], ['2026-12-20', 10])
    expect(sequenciaAtual(prazo('2026-12-01', '2026-12-20'), [regra()], t, HOJE).total).toBe(2)
  })
})

describe('cronômetro', () => {
  const T = 1_800_000_000_000
  it('desconta as pausas e continua certo com o app fechado', () => {
    let trechos = [{ inicio: T, fim: null as number | null }]
    trechos = pausar(trechos, T + 60_000)
    expect(segundosDecorridos(trechos, T + 999_000)).toBe(60)
    trechos = retomar(trechos, T + 600_000)
    expect(estaRodando(trechos)).toBe(true)
    // Duas horas com a tela bloqueada.
    expect(segundosDecorridos(trechos, T + 600_000 + 7_200_000)).toBe(7260)
  })
  it('não gera tempo negativo se o relógio voltar', () => {
    expect(segundosDecorridos([{ inicio: T, fim: null }], T - 5000)).toBe(0)
  })
})

describe('formato', () => {
  it('lê números em português', () => {
    expect(lerNumero('3.000')).toBe(3000)
    expect(lerNumero('1.500,5')).toBe(1500.5)
    expect(lerNumero('0,5')).toBe(0.5)
    expect(lerNumero('2.5')).toBe(2.5)
    expect(lerNumero('-1')).toBeNull()
    expect(lerNumero('abc')).toBeNull()
  })
  it('escreve tempos', () => {
    expect(formatarTempo(0)).toBe('0 s')
    expect(formatarTempo(3900)).toBe('1 h 5 min')
    expect(relogio(309)).toBe('05:09')
    expect(relogio(3909)).toBe('1:05:09')
  })
})

describe('metas', () => {
  const plano = { tipo: 'plano' as const, alvoCentavos: null, concluidaEm: null }
  const cofre = { tipo: 'financeira' as const, alvoCentavos: 100000, concluidaEm: null }
  const passos = (...feitos: boolean[]) => feitos.map((f) => ({ feitoEm: f ? 1 : null }))
  it('porcentagem vem dos passos', () => {
    expect(progressoDaMeta(plano, passos(true, false, false), [])).toMatchObject({ porcento: 33, completa: false })
    expect(progressoDaMeta(plano, passos(true, true), [])).toMatchObject({ porcento: 100, completa: true })
  })
  it('sem passos vale a marcação manual, que perde efeito quando há plano', () => {
    expect(progressoDaMeta(plano, [], []).porcento).toBe(0)
    expect(progressoDaMeta({ ...plano, concluidaEm: 1 }, [], []).completa).toBe(true)
    expect(progressoDaMeta({ ...plano, concluidaEm: 1 }, passos(false), []).completa).toBe(false)
  })
  it('cofrinho soma depósitos e retiradas e só chega a 100 no alvo', () => {
    expect(progressoDaMeta(cofre, passos(true), [{ centavos: 60000 }, { centavos: -10000 }]).porcento).toBe(50)
    expect(progressoDaMeta(cofre, [], [{ centavos: 99999 }])).toMatchObject({ porcento: 99, completa: false })
    expect(progressoDaMeta(cofre, [], [{ centavos: 150000 }])).toMatchObject({ porcento: 100, completa: true })
    expect(progressoDaMeta({ ...cofre, alvoCentavos: 10000 }, [], [{ centavos: 2900 }]).porcento).toBe(29)
  })
  it('lê e escreve dinheiro em centavos', () => {
    expect(lerCentavos('1.234,56')).toBe(123456)
    expect(lerCentavos('R$ 0,29')).toBe(29)
    expect(lerCentavos('1.500')).toBe(150000)
    expect(lerCentavos('dez')).toBeNull()
    expect(formatarCentavos(123456).replace(/\s/g, ' ')).toBe('R$ 1.234,56')
  })
  it('abre em 2027 e depois acompanha o ano', () => {
    expect(anoPadrao('2026-12-29')).toBe(2027)
    expect(anoPadrao('2028-01-01')).toBe(2028)
  })
})

describe('alarme no Relógio', () => {
  const r = (frequencia: Frequencia, periodoMeta: 'dia' | 'semana' = 'dia') => repeticaoNoRelogio({ frequencia, periodoMeta })
  it('diz quais dias marcar', () => {
    expect(r({ tipo: 'todos' })).toBe('os 7 dias da semana')
    expect(r({ tipo: 'diasSemana', dias: [4, 0, 2] })).toBe('segunda, quarta e sexta')
    expect(r({ tipo: 'aCada', intervalo: 1 })).toBe('os 7 dias da semana')
    expect(r({ tipo: 'diasMes', dias: [5] }, 'semana')).toBe('os 7 dias da semana')
  })
  it('avisa quando o Relógio não consegue repetir assim', () => {
    expect(r({ tipo: 'aCada', intervalo: 3 })).toBeNull()
    expect(r({ tipo: 'diasMes', dias: [5] })).toBeNull()
  })
})

describe('cores', () => {
  const luz = (hex: string) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!
  }
  it.each(Object.entries(PALETA))('%s tem contraste de texto acima de 4,5', (_nome, { fundo, forte }) => {
    for (const cor of [fundo, forte]) expect((luz(cor) + 0.05) / (luz(TEXTO) + 0.05)).toBeGreaterThan(4.5)
  })
})
