import {
  diferencaDias,
  fimDoMes,
  inicioDaSemana,
  inicioDoMes,
  somarDias,
  somarMeses,
  type Dia,
} from './datas'
import { agendadoEm, conclusaoDoDia, limitesDoPeriodo, regraEm, somaEntre, unidadeCumprida, unidadeDaRegra, type Totais } from './habitos'
import type { Habito, RegraHabito } from './tipos'

export interface ItemHabito {
  habito: Habito
  regras: RegraHabito[]
  totais: Totais
}

const FIM_DOS_TEMPOS = '9999-12-31'
const menor = (...d: Dia[]) => d.reduce((a, b) => (a < b ? a : b))
const maior = (a: Dia, b: Dia) => (a > b ? a : b)

/** Cada vez que o hábito foi cobrado (dia, semana ou mês) com fim entre `de` e `ate`, sem passar de hoje. */
function cobrancas({ habito, regras, totais }: ItemHabito, de: Dia, ate: Dia, hoje: Dia) {
  const saida: { cumprida: boolean; aberta: boolean; unidade: string }[] = []
  const limite = menor(hoje, habito.fim ?? hoje, ate)
  let cursor = maior(de, habito.inicio)
  while (cursor <= limite) {
    const regra = regraEm(regras, cursor)
    if (!regra) break
    const unidade = unidadeDaRegra(regra)
    const [, fim] = limitesDoPeriodo(unidade, cursor)
    if (fim <= ate && (unidade !== 'dia' || agendadoEm(habito, regra, cursor))) {
      saida.push({ cumprida: unidadeCumprida(regra, totais, cursor), aberta: fim >= hoje, unidade })
    }
    cursor = somarDias(fim, 1)
  }
  return saida
}

export interface Taxa {
  feitas: number
  previstas: number
}

/** Quantas cobranças foram cumpridas. O que ainda está em andamento só entra se já foi cumprido. */
export function taxa(itens: readonly ItemHabito[], de: Dia, ate: Dia, hoje: Dia): Taxa {
  let feitas = 0
  let previstas = 0
  for (const item of itens) {
    for (const c of cobrancas(item, de, ate, hoje)) {
      if (c.cumprida) feitas++
      if (c.cumprida || !c.aberta) previstas++
    }
  }
  return { feitas, previstas }
}

/** Percentual inteiro para baixo; `null` = nada previsto. */
export const porcento = (t: Taxa): number | null => (t.previstas === 0 ? null : Math.floor((t.feitas * 100) / t.previstas))

/** Maior sequência já feita. Recomeça quando a cobrança muda de unidade. */
export function recorde(item: ItemHabito, hoje: Dia): number {
  let melhor = 0
  let atual = 0
  let unidade = ''
  for (const c of cobrancas(item, item.habito.inicio, FIM_DOS_TEMPOS, hoje)) {
    if (c.unidade !== unidade) atual = 0
    unidade = c.unidade
    if (c.cumprida) melhor = Math.max(melhor, ++atual)
    else if (!c.aberta) atual = 0
  }
  return melhor
}

/** Dias com tudo o que estava previsto em 100%. Dia sem nada previsto é neutro. */
export function diasPerfeitos(itens: readonly ItemHabito[], de: Dia, ate: Dia, hoje: Dia): { total: number; atual: number; recorde: number } {
  let total = 0
  let atual = 0
  let melhor = 0
  if (itens.length === 0) return { total, atual, recorde: melhor }
  const inicio = maior(de, menor(...itens.map((i) => i.habito.inicio)))
  for (let d = inicio; d <= menor(ate, hoje); d = somarDias(d, 1)) {
    const f = conclusaoDoDia(itens, d)
    if (f === null) continue
    if (f >= 1) {
      total++
      melhor = Math.max(melhor, ++atual)
    } else if (d < hoje) atual = 0
  }
  return { total, atual, recorde: melhor }
}

export interface Volume {
  total: number
  /** Por dia corrido, desde o início do hábito ou do período. */
  media: number
}

export function volume({ habito, totais }: ItemHabito, de: Dia, ate: Dia, hoje: Dia): Volume {
  const total = somaEntre(totais, de, ate)
  const dias = diferencaDias(maior(de, habito.inicio), menor(ate, hoje, habito.fim ?? hoje)) + 1
  return { total, media: dias > 0 ? total / dias : 0 }
}

export type Janela = 'semana' | 'mes' | 'ano'

/** O período atual até hoje e a mesma parte do período anterior, para a comparação ser justa. */
export function janelas(janela: Janela, hoje: Dia): { atual: [Dia, Dia]; anterior: [Dia, Dia] } {
  if (janela === 'semana') {
    const de = inicioDaSemana(hoje)
    return { atual: [de, hoje], anterior: [somarDias(de, -7), somarDias(hoje, -7)] }
  }
  const meses = janela === 'mes' ? 1 : 12
  const de = janela === 'mes' ? inicioDoMes(hoje) : `${hoje.slice(0, 4)}-01-01`
  return { atual: [de, hoje], anterior: [somarMeses(de, -meses), menor(somarMeses(hoje, -meses), fimDoMes(somarMeses(hoje, -meses)))] }
}

/** Fração concluída por dia do ano, para o mapa anual. `null` = nada previsto ou futuro. */
export function mapaAnual(itens: readonly ItemHabito[], ano: number, hoje: Dia): { dia: Dia; fracao: number | null }[] {
  const saida: { dia: Dia; fracao: number | null }[] = []
  for (let d = `${ano}-01-01`; d <= `${ano}-12-31`; d = somarDias(d, 1)) {
    saida.push({ dia: d, fracao: d > hoje ? null : conclusaoDoDia(itens, d) })
  }
  return saida
}
