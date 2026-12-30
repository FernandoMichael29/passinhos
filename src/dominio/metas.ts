import type { Dia } from './datas'
import { lerNumero } from './formato'
import type { Cor } from './tipos'

export interface Meta {
  id: string
  ano: number
  nome: string
  descricao: string
  emoji: string
  cor: Cor
  tipo: 'plano' | 'financeira'
  /** Só na financeira, em centavos. */
  alvoCentavos: number | null
  prazo: Dia | null
  /** Marcação manual; só vale para meta comum sem passos. */
  concluidaEm: number | null
  ordem: number
  criadoEm: number
}

export interface PassoMeta {
  id: string
  metaId: string
  texto: string
  feitoEm: number | null
  ordem: number
}

export interface Deposito {
  id: string
  metaId: string
  dia: Dia
  /** Em centavos inteiros. Negativo = retirada. */
  centavos: number
  nota: string
  criadoEm: number
}

export const PRIMEIRO_ANO = 2027

export const anoPadrao = (hoje: Dia): number => Math.max(PRIMEIRO_ANO, Number(hoje.slice(0, 4)))

export const somarCentavos = (depositos: readonly Pick<Deposito, 'centavos'>[]): number =>
  depositos.reduce((soma, d) => soma + d.centavos, 0)

export interface ProgressoMeta {
  /** 0 a 1. */
  fracao: number
  /** Inteiro, arredondado para baixo: só mostra 100 quando terminou mesmo. */
  porcento: number
  completa: boolean
}

export function progressoDaMeta(
  meta: Pick<Meta, 'tipo' | 'alvoCentavos' | 'concluidaEm'>,
  passos: readonly Pick<PassoMeta, 'feitoEm'>[],
  depositos: readonly Pick<Deposito, 'centavos'>[],
): ProgressoMeta {
  let feito: number
  let total: number
  if (meta.tipo === 'financeira') {
    feito = somarCentavos(depositos)
    total = meta.alvoCentavos ?? 0
  } else if (passos.length > 0) {
    feito = passos.filter((p) => p.feitoEm !== null).length
    total = passos.length
  } else {
    feito = meta.concluidaEm === null ? 0 : 1
    total = 1
  }
  const fracao = total > 0 ? Math.min(1, Math.max(0, feito / total)) : 0
  return { fracao, porcento: total > 0 ? Math.floor(Math.min(100, Math.max(0, (feito * 100) / total))) : 0, completa: fracao === 1 }
}

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
export const formatarCentavos = (c: number): string => moeda.format(c / 100)

/** Lê "1.234,56" ou "R$ 50" em centavos inteiros. */
export function lerCentavos(texto: string): number | null {
  const n = lerNumero(texto.replace(/^\s*R\$\s*/i, ''))
  return n === null ? null : Math.round(n * 100)
}
