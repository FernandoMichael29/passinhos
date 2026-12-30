import { diaLocal, type Dia } from '../dominio/datas'
import { estaRodando, pausar, retomar, segundosDecorridos } from '../dominio/tempo'
import type { Frequencia, Habito, PeriodoMeta, Registro } from '../dominio/tipos'
import { novoId, type Banco } from './banco'

export type DadosHabito = Omit<Habito, 'id' | 'ordem' | 'arquivadoEm' | 'criadoEm'>
export interface DadosRegra {
  frequencia: Frequencia
  periodoMeta: PeriodoMeta
  meta: number
}

/** Cria ou edita. Se a regra mudou, ela vale de hoje em diante e o histórico fica como estava. */
export async function salvarHabito(
  db: Banco,
  id: string | null,
  dados: DadosHabito,
  regra: DadosRegra,
  hoje: Dia = diaLocal(),
): Promise<string> {
  return db.transaction('rw', db.habitos, db.regrasHabito, async () => {
    if (id === null) {
      const novo = novoId()
      const ultimo = await db.habitos.orderBy('ordem').last()
      await db.habitos.add({ ...dados, id: novo, ordem: (ultimo?.ordem ?? 0) + 1, arquivadoEm: null, criadoEm: Date.now() })
      await db.regrasHabito.add({ ...regra, id: novoId(), habitoId: novo, validaDe: dados.inicio })
      return novo
    }
    await db.habitos.update(id, dados)
    const regras = await db.regrasHabito.where('habitoId').equals(id).sortBy('validaDe')
    const atual = regras.at(-1)
    const igual =
      atual &&
      atual.meta === regra.meta &&
      atual.periodoMeta === regra.periodoMeta &&
      JSON.stringify(atual.frequencia) === JSON.stringify(regra.frequencia)
    if (!igual) {
      // Hábito que ainda não começou: a regra futura é substituída, não empilhada.
      if (atual && atual.validaDe >= hoje) await db.regrasHabito.put({ ...regra, id: atual.id, habitoId: id, validaDe: atual.validaDe })
      else await db.regrasHabito.add({ ...regra, id: novoId(), habitoId: id, validaDe: hoje })
    }
    return id
  })
}

export async function excluirHabito(db: Banco, id: string): Promise<void> {
  await db.transaction('rw', db.habitos, db.regrasHabito, db.registros, db.cronometroAtivo, async () => {
    await db.registros.where('habitoId').equals(id).delete()
    await db.regrasHabito.where('habitoId').equals(id).delete()
    await db.cronometroAtivo.filter((c) => c.habitoId === id).delete()
    await db.habitos.delete(id)
  })
}

/** Troca a posição com o vizinho na lista informada. */
export async function trocarOrdem(db: Banco, a: Habito, b: Habito): Promise<void> {
  await db.transaction('rw', db.habitos, async () => {
    await db.habitos.update(a.id, { ordem: b.ordem })
    await db.habitos.update(b.id, { ordem: a.ordem })
  })
}

export async function excluirCategoria(db: Banco, id: string): Promise<void> {
  await db.transaction('rw', db.categorias, db.habitos, async () => {
    await db.habitos.where('categoriaId').equals(id).modify({ categoriaId: null })
    await db.categorias.delete(id)
  })
}

export async function criarCategoria(db: Banco, nome: string): Promise<string> {
  const id = novoId()
  const ultima = await db.categorias.orderBy('ordem').last()
  await db.categorias.add({ id, nome, ordem: (ultima?.ordem ?? 0) + 1 })
  return id
}

export async function registrar(
  db: Banco,
  dados: Pick<Registro, 'habitoId' | 'dia' | 'valor' | 'origem'> & Partial<Pick<Registro, 'trechos' | 'memo'>>,
): Promise<string> {
  const agora = Date.now()
  const id = novoId()
  await db.registros.add({ trechos: [], memo: '', ...dados, id, criadoEm: agora, atualizadoEm: agora })
  return id
}

/** Valor editado à mão deixa de corresponder aos trechos do cronômetro, então eles saem. */
export async function editarRegistro(db: Banco, r: Registro, valor: number, memo: string): Promise<void> {
  await db.registros.update(r.id, {
    memo,
    atualizadoEm: Date.now(),
    ...(valor === r.valor ? {} : { valor, origem: 'manual' as const, trechos: [] }),
  })
}

/** Inicia o cronômetro. Se havia outro ativo, ele é concluído antes: só um roda por vez. */
export async function iniciarCronometro(db: Banco, habitoId: string, agora = Date.now()): Promise<void> {
  await db.transaction('rw', db.cronometroAtivo, db.registros, async () => {
    await concluirCronometro(db, agora)
    await db.cronometroAtivo.put({ id: 'ativo', habitoId, dia: diaLocal(new Date(agora)), trechos: [{ inicio: agora, fim: null }] })
  })
}

export async function alternarPausa(db: Banco, agora = Date.now()): Promise<void> {
  await db.transaction('rw', db.cronometroAtivo, async () => {
    const c = await db.cronometroAtivo.get('ativo')
    if (!c) return
    await db.cronometroAtivo.put({ ...c, trechos: estaRodando(c.trechos) ? pausar(c.trechos, agora) : retomar(c.trechos, agora) })
  })
}

/** Transforma o cronômetro em registro do dia em que começou. Menos de 1 segundo é descartado. */
export async function concluirCronometro(db: Banco, agora = Date.now()): Promise<string | null> {
  return db.transaction('rw', db.cronometroAtivo, db.registros, async () => {
    const c = await db.cronometroAtivo.get('ativo')
    if (!c) return null
    const trechos = pausar(c.trechos, agora)
    const valor = segundosDecorridos(trechos, agora)
    await db.cronometroAtivo.delete('ativo')
    if (valor < 1) return null
    return registrar(db, { habitoId: c.habitoId, dia: c.dia, valor, origem: 'cronometro', trechos })
  })
}

export const descartarCronometro = (db: Banco): Promise<void> => db.cronometroAtivo.delete('ativo')

/** Quando ela guardou a primeira coisa, em qualquer parte do app. `null` = nada ainda. */
export async function primeiroDado(db: Banco): Promise<number | null> {
  const partes = await Promise.all(
    [db.habitos, db.metas, db.leiturasBiblia, db.sessoesEstudo, db.sessoesFoco, db.eventos, db.ciclos].map(async (t) => {
      let menor = Infinity
      await db.table(t.name).each((l: { criadoEm: number }) => {
        menor = Math.min(menor, l.criadoEm)
      })
      return menor
    }),
  )
  const primeiro = Math.min(...partes)
  return primeiro === Infinity ? null : primeiro
}
