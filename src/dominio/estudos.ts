import { diaDaSemana, somarDias, type Dia } from './datas'
import type { Cor, Trecho } from './tipos'

export const CATEGORIAS_ESTUDO = ['design', 'politica', 'biblia', 'eua', 'curiosidades', 'ingles'] as const
export type CategoriaEstudo = (typeof CATEGORIAS_ESTUDO)[number]

export const INFO_ESTUDO: Record<CategoriaEstudo, { nome: string; dia: string; emoji: string; cor: Cor }> = {
  design: { nome: 'Design de Interiores e Arquitetura', dia: 'Segunda', emoji: '🛋️', cor: 'pessego' },
  politica: { nome: 'Política e Atualidades', dia: 'Terça', emoji: '🏛️', cor: 'azul' },
  biblia: { nome: 'Aprendizados Bíblicos', dia: 'Quarta', emoji: '📖', cor: 'menta' },
  eua: { nome: 'Arquitetura dos EUA', dia: 'Quinta', emoji: '🗽', cor: 'coral' },
  curiosidades: { nome: 'Curiosidades', dia: 'Sexta', emoji: '💡', cor: 'amarelo' },
  ingles: { nome: 'Expressões em Inglês', dia: 'Sábado e domingo', emoji: '💬', cor: 'lilas' },
}

export const categoriaDoDia = (dia: Dia): CategoriaEstudo => CATEGORIAS_ESTUDO[Math.min(5, diaDaSemana(dia))]!

/** `id` nunca muda: é ele que liga o tema às sessões já feitas. */
export interface Tema {
  id: string
  categoria: CategoriaEstudo
  titulo: string
  detalhe: string
  /** Escondido da roleta. */
  oculto: boolean
}

export interface SessaoEstudo {
  id: string
  temaId: string
  categoria: CategoriaEstudo
  /** Cópia do título, para o histórico não depender do tema. */
  titulo: string
  dia: Dia
  pesquisa: number
  apresentacao: number
  /** Pesquisa e apresentação feitas. */
  concluida: boolean
  nota: string
  criadoEm: number
}

export interface EstudoAtivo {
  id: 'ativo'
  temaId: string
  categoria: CategoriaEstudo
  titulo: string
  dia: Dia
  fase: 'pesquisa' | 'apresentacao'
  /** Segundos de pesquisa já fechados, preenchido ao passar para a apresentação. */
  pesquisa: number
  trechos: Trecho[]
}

export const SEGUNDOS_DA_FASE = { pesquisa: 600, apresentacao: 60 } as const

/** Temas do app com as edições dela por cima, mais os que ela criou. */
export function juntarTemas(base: readonly Tema[], dela: readonly Tema[]): Tema[] {
  const edicoes = new Map(dela.map((t) => [t.id, t]))
  const ids = new Set(base.map((t) => t.id))
  return [...base.map((t) => edicoes.get(t.id) ?? t), ...dela.filter((t) => !ids.has(t.id))]
}

export const FATIAS = 8

/**
 * Sorteia até 8 temas para a roleta e diz qual ganhou. Só entram temas já vistos
 * quando faltam novos, e o tema que acabou de sair só volta se for o único.
 */
export function sortear(
  temas: readonly Tema[],
  vistos: ReadonlySet<string>,
  evitar: string | null,
  aleatorio: () => number = Math.random,
): { fatias: Tema[]; vencedor: number } | null {
  const visiveis = temas.filter((t) => !t.oculto)
  const livres = visiveis.length > 1 ? visiveis.filter((t) => t.id !== evitar) : visiveis
  if (livres.length === 0) return null
  const embaralhar = (lista: Tema[]) => {
    for (let i = lista.length - 1; i > 0; i--) {
      const j = Math.floor(aleatorio() * (i + 1))
      ;[lista[i], lista[j]] = [lista[j]!, lista[i]!]
    }
    return lista
  }
  const novos = embaralhar(livres.filter((t) => !vistos.has(t.id)))
  const fatias = (novos.length ? novos : embaralhar([...livres])).slice(0, FATIAS)
  return { fatias, vencedor: Math.floor(aleatorio() * fatias.length) }
}

/** Dias seguidos com estudo concluído. Hoje ainda em aberto não quebra. */
export function sequenciaDeDias(dias: ReadonlySet<Dia>, hoje: Dia): number {
  let cursor = dias.has(hoje) ? hoje : somarDias(hoje, -1)
  let n = 0
  while (dias.has(cursor)) {
    n++
    cursor = somarDias(cursor, -1)
  }
  return n
}

export function recordeDeDias(dias: Iterable<Dia>): number {
  let melhor = 0
  let atual = 0
  let anterior: Dia | null = null
  for (const d of [...new Set(dias)].sort()) {
    atual = anterior !== null && somarDias(anterior, 1) === d ? atual + 1 : 1
    melhor = Math.max(melhor, atual)
    anterior = d
  }
  return melhor
}
