import type { Dia } from '../dominio/datas'
import type { TrechoBiblico } from '../dominio/biblia'
import { registrar } from './acoes'
import { novoId, type Banco } from './banco'

/** Chave em ajustes com o id do hábito que a leitura marca. */
export const HABITO_BIBLIA = 'habitoBiblia'

/** Guarda a leitura e, se houver hábito ligado, soma o valor nele no mesmo dia. */
export async function registrarLeitura(
  db: Banco,
  trechos: readonly TrechoBiblico[],
  dia: Dia | null,
  marcar: { habitoId: string; valor: number } | null,
): Promise<void> {
  await db.transaction('rw', db.leiturasBiblia, db.registros, async () => {
    const registroId = dia && marcar ? await registrar(db, { ...marcar, dia, origem: 'biblia' }) : null
    const agora = Date.now()
    await db.leiturasBiblia.bulkAdd(
      trechos.map(({ livro, deCap, deVer, ateCap, ateVer }) => ({ id: novoId(), livro, deCap, deVer, ateCap, ateVer, dia, registroId, criadoEm: agora })),
    )
  })
}

/** Apaga a leitura e o registro que ela criou, se nenhuma outra leitura depende dele. */
export async function apagarLeitura(db: Banco, id: string): Promise<void> {
  await db.transaction('rw', db.leiturasBiblia, db.registros, async () => {
    const l = await db.leiturasBiblia.get(id)
    if (!l) return
    await db.leiturasBiblia.delete(id)
    if (l.registroId && (await db.leiturasBiblia.where('registroId').equals(l.registroId).count()) === 0) {
      await db.registros.delete(l.registroId)
    }
  })
}
