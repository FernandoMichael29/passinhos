import {
  diaDaSemana,
  diaDoMes,
  diasNoMes,
  diferencaDias,
  fimDaSemana,
  fimDoMes,
  inicioDaSemana,
  inicioDoMes,
  somarDias,
  type Dia,
} from './datas'
import type { Habito, Registro, RegraHabito } from './tipos'

export type Unidade = 'dia' | 'semana' | 'mes'

/** Totais por dia de um hábito. */
export type Totais = ReadonlyMap<Dia, number>

export function totaisPorDia(registros: readonly Registro[], habitoId: string): Totais {
  const totais = new Map<Dia, number>()
  for (const r of registros) {
    if (r.habitoId === habitoId) totais.set(r.dia, (totais.get(r.dia) ?? 0) + r.valor)
  }
  return totais
}

/** Regra em vigor no dia. Antes da primeira regra, vale a primeira. */
export function regraEm(regras: readonly RegraHabito[], dia: Dia): RegraHabito | undefined {
  let atual: RegraHabito | undefined
  let primeira: RegraHabito | undefined
  for (const r of regras) {
    if (!primeira || r.validaDe < primeira.validaDe) primeira = r
    if (r.validaDe <= dia && (!atual || r.validaDe > atual.validaDe)) atual = r
  }
  return atual ?? primeira
}

/** Em que unidade o hábito é cobrado: por dia, semana ou mês. */
export function unidadeDaRegra(regra: RegraHabito): Unidade {
  if (regra.periodoMeta !== 'dia') return regra.periodoMeta
  if (regra.frequencia.tipo === 'vezesSemana') return 'semana'
  if (regra.frequencia.tipo === 'vezesMes') return 'mes'
  return 'dia'
}

export const dentroDoPrazo = (h: Pick<Habito, 'inicio' | 'fim'>, dia: Dia): boolean =>
  dia >= h.inicio && (h.fim === null || dia <= h.fim)

/** O hábito aparece neste dia? Hábitos "X vezes" aparecem todos os dias. */
export function agendadoEm(h: Pick<Habito, 'inicio' | 'fim'>, regra: RegraHabito, dia: Dia): boolean {
  if (!dentroDoPrazo(h, dia)) return false
  if (regra.periodoMeta !== 'dia') return true
  const f = regra.frequencia
  switch (f.tipo) {
    case 'todos':
    case 'vezesSemana':
    case 'vezesMes':
      return true
    case 'diasSemana':
      return f.dias.includes(diaDaSemana(dia))
    case 'diasMes': {
      // Dia 31 em mês curto cai no último dia do mês.
      const ultimo = diasNoMes(dia)
      return f.dias.some((d) => Math.min(d, ultimo) === diaDoMes(dia))
    }
    case 'aCada':
      return diferencaDias(h.inicio, dia) % f.intervalo === 0
  }
}

export function limitesDoPeriodo(unidade: Unidade, dia: Dia): [Dia, Dia] {
  if (unidade === 'semana') return [inicioDaSemana(dia), fimDaSemana(dia)]
  if (unidade === 'mes') return [inicioDoMes(dia), fimDoMes(dia)]
  return [dia, dia]
}

export function somaEntre(totais: Totais, inicio: Dia, fim: Dia): number {
  if (inicio === fim) return totais.get(inicio) ?? 0
  let soma = 0
  for (const [dia, valor] of totais) if (dia >= inicio && dia <= fim) soma += valor
  return soma
}

// Evita que 0,1 + 0,2 deixe uma meta de 0,3 em 99,99%.
const atingiu = (valor: number, meta: number) => valor >= meta - 1e-9

export interface Progresso {
  valor: number
  meta: number
  /** 0 em diante; passa de 1 quando ultrapassa a meta. */
  fracao: number
  completo: boolean
}

/** Progresso da meta no dia (ou na semana/mês do dia, se a meta for por período). */
export function progressoEm(regra: RegraHabito, totais: Totais, dia: Dia): Progresso {
  const [inicio, fim] = limitesDoPeriodo(regra.periodoMeta, dia)
  const valor = somaEntre(totais, inicio, fim)
  return { valor, meta: regra.meta, fracao: valor / regra.meta, completo: atingiu(valor, regra.meta) }
}

/** Para "X vezes por semana/mês": quantos dias já bateram a meta no período. */
export function vezesNoPeriodo(regra: RegraHabito, totais: Totais, dia: Dia): { feitas: number; alvo: number } | null {
  const f = regra.frequencia
  if (regra.periodoMeta !== 'dia' || (f.tipo !== 'vezesSemana' && f.tipo !== 'vezesMes')) return null
  const [inicio, fim] = limitesDoPeriodo(unidadeDaRegra(regra), dia)
  let feitas = 0
  for (const [d, valor] of totais) if (d >= inicio && d <= fim && atingiu(valor, regra.meta)) feitas++
  return { feitas, alvo: f.vezes }
}

export function unidadeCumprida(regra: RegraHabito, totais: Totais, dia: Dia): boolean {
  const vezes = vezesNoPeriodo(regra, totais, dia)
  return vezes ? vezes.feitas >= vezes.alvo : progressoEm(regra, totais, dia).completo
}

export interface Sequencia {
  total: number
  unidade: Unidade
}

/**
 * Sequência atual. Só conta período com 100% da meta. Dia não agendado é neutro,
 * e o período em andamento só quebra a sequência depois que termina.
 * Se o hábito mudou de cobrança (por dia, semana ou mês), a contagem recomeça ali.
 */
export function sequenciaAtual(
  habito: Pick<Habito, 'inicio' | 'fim'>,
  regras: readonly RegraHabito[],
  totais: Totais,
  hoje: Dia,
): Sequencia {
  const ultimo = habito.fim !== null && habito.fim < hoje ? habito.fim : hoje
  const regraFinal = regraEm(regras, ultimo)
  if (!regraFinal) return { total: 0, unidade: 'dia' }
  const unidade = unidadeDaRegra(regraFinal)
  let total = 0
  let cursor = ultimo
  while (cursor >= habito.inicio) {
    const regra = regraEm(regras, cursor)!
    if (unidadeDaRegra(regra) !== unidade) break
    const [inicio, fim] = limitesDoPeriodo(unidade, cursor)
    if (unidade !== 'dia' || agendadoEm(habito, regra, cursor)) {
      if (unidadeCumprida(regra, totais, cursor)) total++
      else if (fim < hoje) break
    }
    cursor = somarDias(inicio, -1)
  }
  return { total, unidade }
}

/**
 * Média de conclusão do dia, para o anel da semana. Hábitos cobrados por semana
 * ou mês só entram nos dias em que tiveram registro. `null` = nada agendado.
 */
export function conclusaoDoDia(
  itens: readonly { habito: Habito; regras: readonly RegraHabito[]; totais: Totais }[],
  dia: Dia,
): number | null {
  let soma = 0
  let quantos = 0
  for (const { habito, regras, totais } of itens) {
    const regra = regraEm(regras, dia)
    if (!regra || !agendadoEm(habito, regra, dia)) continue
    if (unidadeDaRegra(regra) !== 'dia' && !totais.has(dia)) continue
    soma += Math.min(1, progressoEm(regra, totais, dia).fracao)
    quantos++
  }
  return quantos === 0 ? null : soma / quantos
}
