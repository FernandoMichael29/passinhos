import { LIVROS, progressoDoLivro, type LeituraBiblia } from './biblia'
import { fimDoMes, somarMeses, inicioDoMes, type Dia } from './datas'
import { diasPerfeitos, porcento, taxa, type ItemHabito } from './estatisticas'
import type { SessaoEstudo } from './estudos'
import { porMateria, type SessaoFoco } from './foco'

export interface FontesResumo {
  itens: ItemHabito[]
  leituras: LeituraBiblia[]
  estudos: SessaoEstudo[]
  foco: SessaoFoco[]
  /** Dias em que metas foram concluídas. */
  metas: Dia[]
}

export interface Resumo {
  taxa: number | null
  diasPerfeitos: number
  recorde: number
  /** Dias com algum registro de hábito. */
  diasAtivos: number
  melhorHabito: { id: string; taxa: number } | null
  /** Versículos lidos pela primeira vez. */
  versiculos: number
  livros: string[]
  estudos: number
  foco: number
  materia: string | null
  metas: number
}

export function montarResumo(f: FontesResumo, de: Dia, ate: Dia, hoje: Dia): Resumo {
  const dentro = (d: Dia | null): d is Dia => d !== null && d >= de && d <= ate
  const perfeitos = diasPerfeitos(f.itens, de, ate, hoje)
  const porHabito = f.itens
    .flatMap((i) => {
      const t = porcento(taxa([i], de, ate, hoje))
      return t ? [{ id: i.habito.id, taxa: t }] : []
    })
    .sort((a, b) => b.taxa - a.taxa)
  const antes = f.leituras.filter((l) => l.dia === null || l.dia < de)
  const depois = f.leituras.filter((l) => l.dia === null || l.dia <= ate)
  let versiculos = 0
  const livros: string[] = []
  for (const l of LIVROS) {
    if (!depois.some((x) => x.livro === l.id && dentro(x.dia))) continue
    const a = progressoDoLivro(l, antes)
    const b = progressoDoLivro(l, depois)
    versiculos += b.lidos - a.lidos
    if (b.lidos === b.total && a.lidos < a.total) livros.push(l.nome)
  }
  const foco = f.foco.filter((s) => dentro(s.dia))
  return {
    taxa: porcento(taxa(f.itens, de, ate, hoje)),
    diasPerfeitos: perfeitos.total,
    recorde: perfeitos.recorde,
    diasAtivos: new Set(f.itens.flatMap((i) => [...i.totais.keys()].filter(dentro))).size,
    melhorHabito: porHabito[0] ?? null,
    versiculos,
    livros,
    estudos: f.estudos.filter((e) => e.concluida && dentro(e.dia)).length,
    foco: foco.reduce((s, x) => s + x.segundos, 0),
    materia: porMateria(foco)[0]?.materiaId ?? null,
    metas: f.metas.filter(dentro).length,
  }
}

export const resumoVazio = (r: Resumo): boolean => r.diasAtivos + r.versiculos + r.estudos + r.foco + r.metas === 0

export interface Periodo {
  tipo: 'mes' | 'ano'
  de: Dia
  ate: Dia
}

/** O que oferecer hoje: a retrospectiva de 26 de dezembro até o fim de janeiro, e o mês anterior nos 7 primeiros dias. */
export function resumosDaVez(hoje: Dia): Periodo[] {
  const ano = Number(hoje.slice(0, 4))
  const mes = hoje.slice(5, 7)
  const dia = Number(hoje.slice(8))
  const saida: Periodo[] = []
  if (mes === '01') saida.push({ tipo: 'ano', de: `${ano - 1}-01-01`, ate: `${ano - 1}-12-31` })
  else if (mes === '12' && dia >= 26) saida.push({ tipo: 'ano', de: `${ano}-01-01`, ate: `${ano}-12-31` })
  if (dia <= 7) {
    const de = somarMeses(inicioDoMes(hoje), -1)
    saida.push({ tipo: 'mes', de, ate: fimDoMes(de) })
  }
  return saida
}
