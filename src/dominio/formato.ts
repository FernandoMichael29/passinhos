import type { Unidade } from './habitos'
import type { Frequencia, Habito, PeriodoMeta, RegraHabito } from './tipos'
import { SEMANA_CURTA } from './datas'

const numero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })

export const UNIDADES = ['', 'vezes', 'passos', 'm', 'km', 'ml', 'copos', 'g', 'mg', 'kcal', 'páginas'] as const
export const UNIDADES_TEMPO = { s: 1, min: 60, h: 3600 } as const
export type UnidadeTempo = keyof typeof UNIDADES_TEMPO

export const formatarNumero = (n: number): string => numero.format(n)

/** Lê número digitado em português: "1.500,5", "0,5" e também "2.5". */
export function lerNumero(texto: string): number | null {
  let t = texto.trim()
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replaceAll('.', '')
  t = t.replace(',', '.')
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : null
}

export function formatarTempo(segundos: number): string {
  const s = Math.round(segundos)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const resto = s % 60
  const partes: string[] = []
  if (h) partes.push(`${h} h`)
  if (m) partes.push(`${m} min`)
  if (resto || partes.length === 0) partes.push(`${resto} s`)
  return partes.join(' ')
}

/** Relógio do cronômetro: 05:09 ou 1:05:09. */
export function relogio(segundos: number): string {
  const p = (n: number) => String(n).padStart(2, '0')
  const h = Math.floor(segundos / 3600)
  const m = Math.floor((segundos % 3600) / 60)
  return `${h ? `${h}:` : ''}${p(m)}:${p(segundos % 60)}`
}

const SINGULAR: Record<string, string> = { vezes: 'vez', passos: 'passo', copos: 'copo', 'páginas': 'página' }

export function formatarValor(h: Pick<Habito, 'tipo' | 'unidade'>, valor: number): string {
  if (h.tipo === 'tempo') return formatarTempo(valor)
  const unidade = valor <= 1 ? (SINGULAR[h.unidade] ?? h.unidade) : h.unidade
  return unidade ? `${formatarNumero(valor)} ${unidade}` : formatarNumero(valor)
}

export function formatarProgresso(h: Pick<Habito, 'tipo' | 'unidade'>, valor: number, meta: number): string {
  return h.tipo === 'tempo'
    ? `${formatarTempo(valor)} de ${formatarTempo(meta)}`
    : `${formatarNumero(valor)} de ${formatarValor(h, meta)}`
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

export function formatarSequencia(total: number, unidade: Unidade): string {
  if (unidade === 'semana') return plural(total, 'semana', 'semanas')
  if (unidade === 'mes') return plural(total, 'mês', 'meses')
  return plural(total, 'dia', 'dias')
}

export function descreverFrequencia(f: Frequencia): string {
  switch (f.tipo) {
    case 'todos':
      return 'todos os dias'
    case 'diasSemana':
      return [...f.dias].sort((a, b) => a - b).map((d) => SEMANA_CURTA[d]).join(', ')
    case 'vezesSemana':
      return `${plural(f.vezes, 'dia', 'dias')} por semana`
    case 'diasMes':
      return `${f.dias.length === 1 ? 'dia' : 'dias'} ${[...f.dias].sort((a, b) => a - b).join(', ')} do mês`
    case 'vezesMes':
      return `${plural(f.vezes, 'dia', 'dias')} por mês`
    case 'aCada':
      return f.intervalo === 1 ? 'todos os dias' : `a cada ${f.intervalo} dias`
  }
}

const POR: Record<PeriodoMeta, string> = { dia: 'por dia', semana: 'por semana', mes: 'por mês' }

export function descreverRegra(h: Pick<Habito, 'tipo' | 'unidade'>, r: Pick<RegraHabito, 'meta' | 'periodoMeta' | 'frequencia'>): string {
  const meta = `${formatarValor(h, r.meta)} ${POR[r.periodoMeta]}`
  return r.periodoMeta === 'dia' ? `${meta}, ${descreverFrequencia(r.frequencia)}` : meta
}

const DIAS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo']

/** O que marcar em "Repetir" no Relógio do iPhone, que só repete por dia da semana. `null` = não dá para representar. */
export function repeticaoNoRelogio({ periodoMeta, frequencia: f }: Pick<RegraHabito, 'periodoMeta' | 'frequencia'>): string | null {
  if (periodoMeta !== 'dia') return 'os 7 dias da semana'
  if (f.tipo === 'diasMes' || (f.tipo === 'aCada' && f.intervalo > 1)) return null
  if (f.tipo !== 'diasSemana' || f.dias.length === 7) return 'os 7 dias da semana'
  return new Intl.ListFormat('pt-BR').format([...f.dias].sort((a, b) => a - b).map((d) => DIAS[d]!))
}
