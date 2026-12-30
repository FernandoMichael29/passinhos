import { diaDaSemana, diaLocal, type Dia } from './datas'
import { segundosDecorridos } from './tempo'
import type { Cor, Trecho } from './tipos'

export interface Materia {
  id: string
  nome: string
  emoji: string
  cor: Cor
  /** Meta por semana, em segundos. */
  metaSemanal: number | null
  ordem: number
  arquivadaEm: number | null
}

export interface Subtema {
  id: string
  materiaId: string
  nome: string
  ordem: number
}

export interface SessaoFoco {
  id: string
  materiaId: string
  subtemaId: string | null
  dia: Dia
  segundos: number
  trechos: Trecho[]
  nota: string
  criadoEm: number
}

/** Em segundos. */
export interface Pomodoro {
  foco: number
  pausa: number
}

export interface FocoAtivo {
  id: 'ativo'
  materiaId: string
  subtemaId: string | null
  dia: Dia
  trechos: Trecho[]
  pomodoro: Pomodoro | null
}

/** Fase do Pomodoro para um tempo decorrido. Vem só da conta, então continua certa com o app fechado. */
export function faseDoPomodoro(decorrido: number, p: Pomodoro): { fase: 'foco' | 'pausa'; resta: number; ciclo: number } {
  const volta = p.foco + p.pausa
  const nesta = decorrido % volta
  const ciclo = Math.floor(decorrido / volta) + 1
  return nesta < p.foco ? { fase: 'foco', resta: p.foco - nesta, ciclo } : { fase: 'pausa', resta: volta - nesta, ciclo }
}

/** Tira dos trechos as pausas do Pomodoro, deixando só o tempo de foco. Trecho aberto conta até `agora`. */
export function trechosDeFoco(trechos: readonly Trecho[], p: Pomodoro | null, agora: number): Trecho[] {
  const fechados = trechos.map((t) => ({ inicio: t.inicio, fim: Math.max(t.inicio, t.fim ?? agora) }))
  if (!p) return fechados
  const foco = p.foco * 1000
  const volta = (p.foco + p.pausa) * 1000
  const saida: Trecho[] = []
  let passado = 0
  for (const t of fechados) {
    let cursor = t.inicio
    while (cursor < t.fim) {
      const nesta = passado % volta
      const emFoco = nesta < foco
      const passo = Math.min((emFoco ? foco : volta) - nesta, t.fim - cursor)
      if (emFoco) saida.push({ inicio: cursor, fim: cursor + passo })
      cursor += passo
      passado += passo
    }
  }
  return saida
}

export const segundosDeFoco = (a: Pick<FocoAtivo, 'trechos' | 'pomodoro'>, agora: number): number =>
  segundosDecorridos(trechosDeFoco(a.trechos, a.pomodoro, agora), agora)

export const FAIXAS = 12

/** Segundos por dia da semana (0 = segunda) e faixa de 2 horas. Só sessões cronometradas têm horário. */
export function mapaDeHorarios(sessoes: readonly Pick<SessaoFoco, 'trechos'>[]): number[][] {
  const mapa = Array.from({ length: 7 }, () => Array<number>(FAIXAS).fill(0))
  for (const s of sessoes) {
    for (const t of s.trechos) {
      let cursor = t.inicio
      const fim = t.fim ?? t.inicio
      while (cursor < fim) {
        const d = new Date(cursor)
        const faixa = Math.floor(d.getHours() / 2)
        const limite = new Date(d.getFullYear(), d.getMonth(), d.getDate(), faixa * 2 + 2).getTime()
        const ate = Math.min(fim, limite > cursor ? limite : cursor + 3_600_000)
        mapa[diaDaSemana(diaLocal(d))]![faixa]! += (ate - cursor) / 1000
        cursor = ate
      }
    }
  }
  return mapa
}

export const somarSegundos = (sessoes: readonly Pick<SessaoFoco, 'dia' | 'segundos'>[], de: Dia, ate: Dia): number =>
  sessoes.reduce((s, x) => (x.dia >= de && x.dia <= ate ? s + x.segundos : s), 0)

/** Tempo por matéria, da maior para a menor. */
export function porMateria(sessoes: readonly SessaoFoco[]): { materiaId: string; segundos: number }[] {
  const m = new Map<string, number>()
  for (const s of sessoes) m.set(s.materiaId, (m.get(s.materiaId) ?? 0) + s.segundos)
  return [...m].map(([materiaId, segundos]) => ({ materiaId, segundos })).sort((a, b) => b.segundos - a.segundos)
}
