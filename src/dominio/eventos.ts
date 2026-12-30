import { diaLocal, diferencaDias, somarMeses, type Dia } from './datas'
import type { Cor } from './tipos'

export interface Evento {
  id: string
  nome: string
  dia: Dia
  /** HH:MM */
  hora: string | null
  categoria: string
  emoji: string
  cor: Cor
  /** Imagem comprimida, como data URL. */
  foto: string | null
  repeticao: 'nunca' | 'mensal' | 'anual'
  modo: 'completo' | 'resumido'
  /** Depois da data, passa a contar o tempo que já passou. */
  seguirContando: boolean
  arquivadoEm: number | null
  criadoEm: number
}

type Quando = Pick<Evento, 'dia' | 'hora' | 'repeticao'>

/** Data que está valendo: a original ou, se repete, a próxima a partir de hoje. */
export function ocorrencia(e: Quando, hoje: Dia): Dia {
  if (e.repeticao === 'nunca' || e.dia >= hoje) return e.dia
  const passo = e.repeticao === 'mensal' ? 1 : 12
  const meses = (Number(hoje.slice(0, 4)) - Number(e.dia.slice(0, 4))) * 12 + Number(hoje.slice(5, 7)) - Number(e.dia.slice(5, 7))
  // Sempre a partir da data original, para 31 e 29/02 não encolherem para sempre.
  for (let n = Math.floor(meses / passo) * passo; ; n += passo) {
    const d = somarMeses(e.dia, n)
    if (d >= hoje) return d
  }
}

export interface Partes {
  anos: number
  meses: number
  dias: number
  horas: number
  minutos: number
  segundos: number
}

const comoData = (dia: Dia, h = 0, m = 0, s = 0) =>
  new Date(Number(dia.slice(0, 4)), Number(dia.slice(5, 7)) - 1, Number(dia.slice(8)), h, m, s)

/** Diferença em calendário, do mais antigo para o mais novo. */
export function decompor(a: Date, b: Date): Partes {
  const [de, ate] = a <= b ? [a, b] : [b, a]
  const inicio = diaLocal(de)
  const fim = diaLocal(ate)
  const somar = (n: number) => comoData(somarMeses(inicio, n), de.getHours(), de.getMinutes(), de.getSeconds())
  let meses = (Number(fim.slice(0, 4)) - Number(inicio.slice(0, 4))) * 12 + Number(fim.slice(5, 7)) - Number(inicio.slice(5, 7))
  if (somar(meses) > ate) meses--
  const base = somar(meses)
  let dias = diferencaDias(diaLocal(base), fim)
  const comDias = (n: number) =>
    new Date(base.getFullYear(), base.getMonth(), base.getDate() + n, base.getHours(), base.getMinutes(), base.getSeconds())
  if (comDias(dias) > ate) dias--
  const resto = Math.max(0, Math.floor((ate.getTime() - comDias(dias).getTime()) / 1000))
  return {
    anos: Math.floor(meses / 12),
    meses: meses % 12,
    dias,
    horas: Math.floor(resto / 3600),
    minutos: Math.floor((resto % 3600) / 60),
    segundos: resto % 60,
  }
}

export interface Contagem {
  situacao: 'falta' | 'hoje' | 'passou'
  data: Dia
  partes: Partes
  /** Dias corridos até a data ou desde ela. */
  corridos: number
}

export function contar(e: Quando, agora: Date): Contagem {
  const hoje = diaLocal(agora)
  const data = ocorrencia(e, hoje)
  const [h, m] = (e.hora ?? '00:00').split(':').map(Number)
  return {
    situacao: data === hoje ? 'hoje' : data > hoje ? 'falta' : 'passou',
    data,
    partes: decompor(agora, comoData(data, h, m)),
    corridos: Math.abs(diferencaDias(hoje, data)),
  }
}
