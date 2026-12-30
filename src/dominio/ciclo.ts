import { diferencaDias, somarDias, type Dia } from './datas'

/** Um período menstrual. `fim` nulo = ainda não terminou. */
export interface Ciclo {
  id: string
  inicio: Dia
  fim: Dia | null
  criadoEm: number
}

export const CICLO_PADRAO = 28
export const MENSTRUACAO_PADRAO = 5
/** Intervalos fora disso quase sempre são um mês sem marcar; não entram na média. */
const CICLO_MIN = 15
const CICLO_MAX = 60
const USADOS_NA_MEDIA = 6

export interface CicloNoHistorico {
  ciclo: Ciclo
  /** Dias até o início do ciclo seguinte; `null` no ciclo atual. */
  duracao: number | null
  menstruacao: number | null
}

const ordenar = (ciclos: readonly Ciclo[]) => [...ciclos].sort((a, b) => (a.inicio < b.inicio ? -1 : 1))

export function historico(ciclos: readonly Ciclo[]): CicloNoHistorico[] {
  const lista = ordenar(ciclos)
  return lista.map((ciclo, i) => ({
    ciclo,
    duracao: lista[i + 1] ? diferencaDias(ciclo.inicio, lista[i + 1]!.inicio) : null,
    menstruacao: ciclo.fim ? diferencaDias(ciclo.inicio, ciclo.fim) + 1 : null,
  }))
}

const media = (v: number[]) => Math.round(v.reduce((a, b) => a + b, 0) / v.length)

export interface Medias {
  ciclo: number
  menstruacao: number
  /** Quantos ciclos completos entraram na conta. 0 = valor padrão. */
  base: number
  menor: number
  maior: number
}

export function medias(ciclos: readonly Ciclo[]): Medias {
  const h = historico(ciclos)
  const duracoes = h.flatMap((c) => (c.duracao !== null && c.duracao >= CICLO_MIN && c.duracao <= CICLO_MAX ? [c.duracao] : [])).slice(-USADOS_NA_MEDIA)
  const fluxos = h.flatMap((c) => (c.menstruacao === null ? [] : [c.menstruacao])).slice(-USADOS_NA_MEDIA)
  return {
    ciclo: duracoes.length ? media(duracoes) : CICLO_PADRAO,
    menstruacao: fluxos.length ? media(fluxos) : MENSTRUACAO_PADRAO,
    base: duracoes.length,
    menor: duracoes.length ? Math.min(...duracoes) : CICLO_PADRAO,
    maior: duracoes.length ? Math.max(...duracoes) : CICLO_PADRAO,
  }
}

/** Dia do ciclo hoje: 1 no primeiro dia da menstruação. */
export function diaDoCiclo(ciclos: readonly Ciclo[], hoje: Dia): number | null {
  const ultimo = ordenar(ciclos).filter((c) => c.inicio <= hoje).at(-1)
  return ultimo ? diferencaDias(ultimo.inicio, hoje) + 1 : null
}

/** Próximas menstruações estimadas pela média. */
export function previsoes(ciclos: readonly Ciclo[], quantas = 3): { inicio: Dia; fim: Dia }[] {
  const ultimo = ordenar(ciclos).at(-1)
  if (!ultimo) return []
  const m = medias(ciclos)
  return Array.from({ length: quantas }, (_, i) => {
    const inicio = somarDias(ultimo.inicio, m.ciclo * (i + 1))
    return { inicio, fim: somarDias(inicio, m.menstruacao - 1) }
  })
}

/** Período que contém o dia. O período em aberto vai até hoje. */
export const cicloDoDia = (ciclos: readonly Ciclo[], dia: Dia, hoje: Dia): Ciclo | undefined =>
  ciclos.find((c) => dia >= c.inicio && dia <= (c.fim ?? (hoje > c.inicio ? hoje : c.inicio)))

/** Mensagem de erro, ou `null` se o período pode ser salvo. */
export function conferirCiclo(ciclos: readonly Ciclo[], novo: Pick<Ciclo, 'id' | 'inicio' | 'fim'>, hoje: Dia): string | null {
  if (novo.inicio > hoje || (novo.fim !== null && novo.fim > hoje)) return 'Escolha um dia que já passou ou hoje.'
  if (novo.fim !== null && novo.fim < novo.inicio) return 'O fim não pode ser antes do início.'
  const outros = ordenar(ciclos).filter((c) => c.id !== novo.id)
  if (novo.fim === null && outros.some((c) => c.inicio > novo.inicio)) return 'Informe também o fim, porque já existe um período depois deste.'
  const fim = novo.fim ?? hoje
  if (outros.some((c) => c.inicio <= fim && (c.fim ?? hoje) >= novo.inicio)) return 'Estes dias já fazem parte de outro período.'
  return null
}
