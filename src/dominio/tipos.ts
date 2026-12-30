import type { Dia } from './datas'

export const CORES = ['rosa', 'lilas', 'azul', 'menta', 'pessego', 'amarelo', 'coral', 'lavanda'] as const
export type Cor = (typeof CORES)[number]

export interface Categoria {
  id: string
  nome: string
  ordem: number
}

export type TipoHabito = 'quantidade' | 'tempo'
export type PeriodoDoDia = 'qualquer' | 'manha' | 'tarde' | 'noite'

export interface Atalho {
  rotulo: string
  /** Na unidade do hábito. */
  valor: number
}

export interface Lembrete {
  /** HH:MM */
  hora: string
  /** Identificador do evento no Calendário. */
  uid: string
  sequencia: number
}

export interface Habito {
  id: string
  nome: string
  descricao: string
  emoji: string
  cor: Cor
  categoriaId: string | null
  tipo: TipoHabito
  /** Quantidade: texto livre ('' = sem unidade). Tempo: 's', 'min' ou 'h'. */
  unidade: string
  atalhos: Atalho[]
  periodoDoDia: PeriodoDoDia
  lembrete: Lembrete | null
  memoAoConcluir: boolean
  inicio: Dia
  fim: Dia | null
  ordem: number
  arquivadoEm: number | null
  criadoEm: number
}

export type Frequencia =
  | { tipo: 'todos' }
  | { tipo: 'diasSemana'; dias: number[] }
  | { tipo: 'vezesSemana'; vezes: number }
  | { tipo: 'diasMes'; dias: number[] }
  | { tipo: 'vezesMes'; vezes: number }
  | { tipo: 'aCada'; intervalo: number }

export type PeriodoMeta = 'dia' | 'semana' | 'mes'

/** A regra vale de `validaDe` em diante, até a próxima regra do mesmo hábito. */
export interface RegraHabito {
  id: string
  habitoId: string
  validaDe: Dia
  frequencia: Frequencia
  periodoMeta: PeriodoMeta
  /** Tempo em segundos; quantidade na unidade do hábito. */
  meta: number
}

export interface Trecho {
  inicio: number
  fim: number | null
}

export interface Registro {
  id: string
  habitoId: string
  dia: Dia
  /** Tempo em segundos; quantidade na unidade do hábito. */
  valor: number
  origem: 'manual' | 'atalho' | 'cronometro' | 'biblia'
  trechos: Trecho[]
  memo: string
  criadoEm: number
  atualizadoEm: number
}

export interface CronometroAtivo {
  id: 'ativo'
  habitoId: string
  dia: Dia
  trechos: Trecho[]
}

export interface Ajuste {
  chave: string
  valor: string | number | boolean | null
}

export interface CopiaSeguranca {
  id: string
  criadaEm: number
  motivo: string
  conteudo: string
}
