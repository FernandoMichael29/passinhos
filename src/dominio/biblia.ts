import livros from '../dados/biblia.json'
import { diferencaDias, type Dia } from './datas'

export interface Livro {
  id: string
  nome: string
  /** Versículos de cada capítulo. */
  versiculos: number[]
}

/** 66 livros na versificação tradicional da King James: 1.189 capítulos e 31.102 versículos. */
export const LIVROS: readonly Livro[] = livros
export const LIVRO = new Map(LIVROS.map((l) => [l.id, l]))
export const VERSICULOS_DA_BIBLIA = LIVROS.reduce((s, l) => s + total(l), 0)
export const antigoTestamento = (l: Livro): boolean => Number(l.id) <= 39

function total(l: Livro): number {
  return l.versiculos.reduce((a, b) => a + b, 0)
}

/** Trecho contínuo dentro de um livro, com as duas pontas incluídas. */
export interface TrechoBiblico {
  livro: string
  deCap: number
  deVer: number
  ateCap: number
  ateVer: number
}

export interface LeituraBiblia extends TrechoBiblico {
  id: string
  /** `null` = lido antes de usar o app: conta no progresso, mas não em um dia. */
  dia: Dia | null
  /** Registro criado no hábito ligado à Bíblia. */
  registroId: string | null
  criadoEm: number
}

export interface EstadoLivro {
  /** Código do livro. */
  id: string
  estado: 'foco' | 'pulado'
}

/** Posição do versículo contando do início do livro, a partir de 0. */
function posicao(l: Livro, cap: number, ver: number): number {
  let n = ver - 1
  for (let c = 0; c < cap - 1; c++) n += l.versiculos[c]!
  return n
}

export function trechoValido(t: TrechoBiblico): boolean {
  const l = LIVRO.get(t.livro)
  if (!l) return false
  const existe = (c: number, v: number) =>
    Number.isInteger(c) && Number.isInteger(v) && c >= 1 && c <= l.versiculos.length && v >= 1 && v <= l.versiculos[c - 1]!
  return existe(t.deCap, t.deVer) && existe(t.ateCap, t.ateVer) && posicao(l, t.deCap, t.deVer) <= posicao(l, t.ateCap, t.ateVer)
}

export function versiculosDoTrecho(t: TrechoBiblico): number {
  const l = LIVRO.get(t.livro)!
  return posicao(l, t.ateCap, t.ateVer) - posicao(l, t.deCap, t.deVer) + 1
}

/** Marca de lido por versículo. Releitura cai no mesmo lugar, então não soma. */
function lidos(l: Livro, leituras: readonly TrechoBiblico[]): Uint8Array {
  const marcas = new Uint8Array(total(l))
  for (const t of leituras) if (t.livro === l.id) marcas.fill(1, posicao(l, t.deCap, t.deVer), posicao(l, t.ateCap, t.ateVer) + 1)
  return marcas
}

export interface ProgressoLivro {
  livro: Livro
  lidos: number
  total: number
  /** Versículos lidos em cada capítulo. */
  porCapitulo: number[]
}

export function progressoDoLivro(l: Livro, leituras: readonly TrechoBiblico[]): ProgressoLivro {
  const marcas = lidos(l, leituras)
  let i = 0
  const porCapitulo = l.versiculos.map((n) => {
    let soma = 0
    for (let v = 0; v < n; v++) soma += marcas[i++]!
    return soma
  })
  return { livro: l, lidos: porCapitulo.reduce((a, b) => a + b, 0), total: marcas.length, porCapitulo }
}

export type SituacaoLivro = 'concluido' | 'andamento' | 'foco' | 'pulado' | 'naoIniciado'

/** Livro terminado é sempre concluído. Depois vale a marca dela e, por fim, o que já foi lido. */
export function situacao(p: Pick<ProgressoLivro, 'lidos' | 'total'>, marca: EstadoLivro['estado'] | undefined): SituacaoLivro {
  if (p.lidos === p.total) return 'concluido'
  if (marca) return marca
  return p.lidos > 0 ? 'andamento' : 'naoIniciado'
}

/** Percentual com uma casa, sempre para baixo: 100% só quando terminou. */
export const porcentoLido = (feito: number, todo: number): number => Math.floor((feito * 1000) / todo) / 10

/** Versículos por dia para terminar até `prazo`, contando hoje. `null` = prazo passou. */
export function ritmoNecessario(restantes: number, hoje: Dia, prazo: Dia): { versiculos: number; dias: number } | null {
  const dias = diferencaDias(hoje, prazo) + 1
  return dias < 1 ? null : { versiculos: Math.ceil(restantes / dias), dias }
}

export function descreverTrecho(t: TrechoBiblico): string {
  const l = LIVRO.get(t.livro)!
  const inteiroNoFim = t.ateVer === l.versiculos[t.ateCap - 1]
  if (t.deVer === 1 && inteiroNoFim) {
    if (t.deCap === 1 && t.ateCap === l.versiculos.length) return `${l.nome}, livro inteiro`
    return t.deCap === t.ateCap ? `${l.nome} ${t.deCap}` : `${l.nome} ${t.deCap} a ${t.ateCap}`
  }
  if (t.deCap !== t.ateCap) return `${l.nome} ${t.deCap}:${t.deVer} a ${t.ateCap}:${t.ateVer}`
  return t.deVer === t.ateVer ? `${l.nome} ${t.deCap}:${t.deVer}` : `${l.nome} ${t.deCap}:${t.deVer}-${t.ateVer}`
}

/** Primeiro capítulo ainda não terminado, para sugerir a próxima leitura. */
export function proximoCapitulo(p: ProgressoLivro): number {
  const i = p.porCapitulo.findIndex((n, c) => n < p.livro.versiculos[c]!)
  return i < 0 ? 1 : i + 1
}

/** Capítulos seguidos viram um trecho só. */
export function juntarCapitulos(livro: Livro, capitulos: ReadonlySet<number>): TrechoBiblico[] {
  const saida: TrechoBiblico[] = []
  for (const c of [...capitulos].sort((a, b) => a - b)) {
    const fim = { ateCap: c, ateVer: livro.versiculos[c - 1]! }
    const ultimo = saida.at(-1)
    if (ultimo?.ateCap === c - 1) Object.assign(ultimo, fim)
    else saida.push({ livro: livro.id, deCap: c, deVer: 1, ...fim })
  }
  return saida
}
