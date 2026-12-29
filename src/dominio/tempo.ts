import type { Trecho } from './tipos'

/** Segundos somados dos trechos. Trecho aberto conta até `agora`; relógio que voltou não gera tempo negativo. */
export function segundosDecorridos(trechos: readonly Trecho[], agora: number): number {
  const ms = trechos.reduce((soma, t) => soma + Math.max(0, (t.fim ?? agora) - t.inicio), 0)
  return Math.floor(ms / 1000)
}

export const estaRodando = (trechos: readonly Trecho[]): boolean => trechos.at(-1)?.fim === null

export function pausar(trechos: readonly Trecho[], agora: number): Trecho[] {
  return trechos.map((t) => (t.fim === null ? { ...t, fim: Math.max(t.inicio, agora) } : t))
}

export function retomar(trechos: readonly Trecho[], agora: number): Trecho[] {
  return estaRodando(trechos) ? [...trechos] : [...trechos, { inicio: agora, fim: null }]
}
