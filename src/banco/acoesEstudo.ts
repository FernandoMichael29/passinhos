import { diaLocal } from '../dominio/datas'
import type { Tema } from '../dominio/estudos'
import { estaRodando, pausar, retomar, segundosDecorridos } from '../dominio/tempo'
import { novoId, type Banco } from './banco'

export async function iniciarEstudo(db: Banco, tema: Tema, agora = Date.now()): Promise<void> {
  await db.estudoAtivo.put({
    id: 'ativo',
    temaId: tema.id,
    categoria: tema.categoria,
    titulo: tema.titulo,
    dia: diaLocal(new Date(agora)),
    fase: 'pesquisa',
    pesquisa: 0,
    trechos: [{ inicio: agora, fim: null }],
  })
}

export async function alternarEstudo(db: Banco, agora = Date.now()): Promise<void> {
  await db.transaction('rw', db.estudoAtivo, async () => {
    const e = await db.estudoAtivo.get('ativo')
    if (e) await db.estudoAtivo.put({ ...e, trechos: estaRodando(e.trechos) ? pausar(e.trechos, agora) : retomar(e.trechos, agora) })
  })
}

export async function irParaApresentacao(db: Banco, agora = Date.now()): Promise<void> {
  await db.transaction('rw', db.estudoAtivo, async () => {
    const e = await db.estudoAtivo.get('ativo')
    if (!e || e.fase !== 'pesquisa') return
    await db.estudoAtivo.put({
      ...e,
      fase: 'apresentacao',
      pesquisa: segundosDecorridos(e.trechos, agora),
      trechos: [{ inicio: agora, fim: null }],
    })
  })
}

/** Guarda o estudo. Para contar como concluído, precisa ter passado pela apresentação. */
export async function terminarEstudo(db: Banco, nota: string, concluir: boolean, agora = Date.now()): Promise<void> {
  await db.transaction('rw', db.estudoAtivo, db.sessoesEstudo, async () => {
    const e = await db.estudoAtivo.get('ativo')
    if (!e) return
    const tempo = segundosDecorridos(e.trechos, agora)
    const apresentou = e.fase === 'apresentacao'
    await db.sessoesEstudo.add({
      id: novoId(),
      temaId: e.temaId,
      categoria: e.categoria,
      titulo: e.titulo,
      dia: e.dia,
      pesquisa: apresentou ? e.pesquisa : tempo,
      apresentacao: apresentou ? tempo : 0,
      concluida: concluir && apresentou,
      nota,
      criadoEm: agora,
    })
    await db.estudoAtivo.delete('ativo')
  })
}
