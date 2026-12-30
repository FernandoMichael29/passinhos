import type { Dia } from '../dominio/datas'
import { somarCentavos, type Meta } from '../dominio/metas'
import { novoId, type Banco } from './banco'

export type DadosMeta = Omit<Meta, 'id' | 'ordem' | 'criadoEm' | 'concluidaEm'>

export async function salvarMeta(db: Banco, id: string | null, dados: DadosMeta): Promise<string> {
  return db.transaction('rw', db.metas, async () => {
    if (id !== null) {
      await db.metas.update(id, dados)
      return id
    }
    const novo = novoId()
    const ultima = await db.metas.orderBy('ordem').last()
    await db.metas.add({ ...dados, id: novo, ordem: (ultima?.ordem ?? 0) + 1, concluidaEm: null, criadoEm: Date.now() })
    return novo
  })
}

export async function excluirMeta(db: Banco, id: string): Promise<void> {
  await db.transaction('rw', db.metas, db.passosMeta, db.depositos, async () => {
    await db.passosMeta.where('metaId').equals(id).delete()
    await db.depositos.where('metaId').equals(id).delete()
    await db.metas.delete(id)
  })
}

export async function adicionarPasso(db: Banco, metaId: string, texto: string): Promise<void> {
  await db.transaction('rw', db.passosMeta, async () => {
    const passos = await db.passosMeta.where('metaId').equals(metaId).toArray()
    const ordem = Math.max(0, ...passos.map((p) => p.ordem)) + 1
    await db.passosMeta.add({ id: novoId(), metaId, texto, feitoEm: null, ordem })
  })
}

export class SaldoInsuficiente extends Error {}

/** Centavos positivos guardam, negativos retiram. O saldo nunca fica abaixo de zero. */
export async function movimentar(db: Banco, metaId: string, centavos: number, dia: Dia, nota: string): Promise<void> {
  await db.transaction('rw', db.depositos, async () => {
    const saldo = somarCentavos(await db.depositos.where('metaId').equals(metaId).toArray())
    if (saldo + centavos < 0) throw new SaldoInsuficiente()
    await db.depositos.add({ id: novoId(), metaId, dia, centavos, nota, criadoEm: Date.now() })
  })
}

export async function apagarMovimento(db: Banco, id: string): Promise<void> {
  await db.transaction('rw', db.depositos, async () => {
    const d = await db.depositos.get(id)
    if (!d) return
    const saldo = somarCentavos(await db.depositos.where('metaId').equals(d.metaId).toArray())
    if (saldo - d.centavos < 0) throw new SaldoInsuficiente()
    await db.depositos.delete(id)
  })
}
