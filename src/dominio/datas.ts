/** Dia local no formato AAAA-MM-DD. A aritmética usa UTC só como calendário, sem fuso nem horário de verão. */
export type Dia = string

const MS_DIA = 86_400_000

const dois = (n: number) => String(n).padStart(2, '0')

/** Dia local do aparelho para um instante. */
export function diaLocal(data: Date = new Date()): Dia {
  return `${String(data.getFullYear()).padStart(4, '0')}-${dois(data.getMonth() + 1)}-${dois(data.getDate())}`
}

function paraNumero(dia: Dia): number {
  return Math.round(Date.parse(`${dia}T00:00:00Z`) / MS_DIA)
}

function deNumero(n: number): Dia {
  return new Date(n * MS_DIA).toISOString().slice(0, 10)
}

export function diaValido(valor: unknown): valor is Dia {
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false
  const n = Date.parse(`${valor}T00:00:00Z`)
  return !Number.isNaN(n) && new Date(n).toISOString().slice(0, 10) === valor
}

export const somarDias = (dia: Dia, n: number): Dia => deNumero(paraNumero(dia) + n)

/** Quantos dias de `a` até `b`. */
export const diferencaDias = (a: Dia, b: Dia): number => paraNumero(b) - paraNumero(a)

/** 0 = segunda, 6 = domingo. */
export const diaDaSemana = (dia: Dia): number => (new Date(`${dia}T00:00:00Z`).getUTCDay() + 6) % 7

export const inicioDaSemana = (dia: Dia): Dia => somarDias(dia, -diaDaSemana(dia))
export const fimDaSemana = (dia: Dia): Dia => somarDias(inicioDaSemana(dia), 6)

export const diaDoMes = (dia: Dia): number => Number(dia.slice(8))
export const inicioDoMes = (dia: Dia): Dia => `${dia.slice(0, 7)}-01`

export function diasNoMes(dia: Dia): number {
  return new Date(Date.UTC(Number(dia.slice(0, 4)), Number(dia.slice(5, 7)), 0)).getUTCDate()
}

export const fimDoMes = (dia: Dia): Dia => `${dia.slice(0, 7)}-${dois(diasNoMes(dia))}`

export function intervalo(inicio: Dia, fim: Dia): Dia[] {
  const dias: Dia[] = []
  for (let d = inicio; d <= fim; d = somarDias(d, 1)) dias.push(d)
  return dias
}

export const semanaDe = (dia: Dia): Dia[] => intervalo(inicioDaSemana(dia), fimDaSemana(dia))

export const SEMANA_CURTA = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'] as const
export const SEMANA_LONGA = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'] as const

/** Ex.: "terça, 29 de dezembro". */
export function diaPorExtenso(dia: Dia): string {
  const mes = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' }).format(new Date(`${dia}T00:00:00Z`))
  return `${SEMANA_LONGA[diaDaSemana(dia)]}, ${diaDoMes(dia)} de ${mes}`
}

/** Soma meses; dia que não existe no mês de destino vira o último dia dele. */
export function somarMeses(dia: Dia, n: number): Dia {
  const total = Number(dia.slice(0, 4)) * 12 + Number(dia.slice(5, 7)) - 1 + n
  const alvo = `${String(Math.floor(total / 12)).padStart(4, '0')}-${dois((total % 12) + 1)}-01`
  return `${alvo.slice(0, 7)}-${dois(Math.min(diaDoMes(dia), diasNoMes(alvo)))}`
}

const formatoMes = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' })
/** Ex.: "dezembro". */
export const nomeDoMes = (dia: Dia): string => formatoMes.format(new Date(`${dia}T00:00:00Z`))
/** Ex.: "dezembro de 2026". */
export const mesEAno = (dia: Dia): string => `${nomeDoMes(dia)} de ${dia.slice(0, 4)}`
const formatoCurto = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' })
/** Ex.: "29/12/2026". */
export const dataCurta = (dia: Dia): string => formatoCurto.format(new Date(`${dia}T00:00:00Z`))
