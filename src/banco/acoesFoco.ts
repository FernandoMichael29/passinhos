import { diaLocal, type Dia } from '../dominio/datas'
import { segundosDeFoco, trechosDeFoco, type Materia, type Pomodoro, type SessaoFoco } from '../dominio/foco'
import { estaRodando, pausar, retomar } from '../dominio/tempo'
import { novoId, type Banco } from './banco'

export async function salvarMateria(db: Banco, id: string | null, dados: Pick<Materia, 'nome' | 'emoji' | 'cor' | 'metaSemanal'>): Promise<string> {
  return db.transaction('rw', db.materias, async () => {
    if (id !== null) {
      await db.materias.update(id, dados)
      return id
    }
    const novo = novoId()
    const ultima = await db.materias.orderBy('ordem').last()
    await db.materias.add({ ...dados, id: novo, ordem: (ultima?.ordem ?? 0) + 1, arquivadaEm: null })
    return novo
  })
}

export async function excluirMateria(db: Banco, id: string): Promise<void> {
  await db.transaction('rw', db.materias, db.subtemas, db.sessoesFoco, db.focoAtivo, async () => {
    await db.subtemas.where('materiaId').equals(id).delete()
    await db.sessoesFoco.where('materiaId').equals(id).delete()
    await db.focoAtivo.filter((f) => f.materiaId === id).delete()
    await db.materias.delete(id)
  })
}

export async function criarSubtema(db: Banco, materiaId: string, nome: string): Promise<void> {
  await db.transaction('rw', db.subtemas, async () => {
    const ordens = (await db.subtemas.where('materiaId').equals(materiaId).toArray()).map((s) => s.ordem)
    await db.subtemas.add({ id: novoId(), materiaId, nome, ordem: Math.max(0, ...ordens) + 1 })
  })
}

/** As sessões continuam na matéria, sem subtema. */
export async function excluirSubtema(db: Banco, id: string): Promise<void> {
  await db.transaction('rw', db.subtemas, db.sessoesFoco, db.focoAtivo, async () => {
    await db.sessoesFoco.where('subtemaId').equals(id).modify({ subtemaId: null })
    await db.focoAtivo.filter((f) => f.subtemaId === id).modify({ subtemaId: null })
    await db.subtemas.delete(id)
  })
}

export async function iniciarFoco(db: Banco, materiaId: string, subtemaId: string | null, pomodoro: Pomodoro | null, agora = Date.now()): Promise<void> {
  await db.transaction('rw', db.focoAtivo, db.sessoesFoco, async () => {
    await concluirFoco(db, agora)
    await db.focoAtivo.put({ id: 'ativo', materiaId, subtemaId, dia: diaLocal(new Date(agora)), trechos: [{ inicio: agora, fim: null }], pomodoro })
  })
}

export async function alternarFoco(db: Banco, agora = Date.now()): Promise<void> {
  await db.transaction('rw', db.focoAtivo, async () => {
    const f = await db.focoAtivo.get('ativo')
    if (f) await db.focoAtivo.put({ ...f, trechos: estaRodando(f.trechos) ? pausar(f.trechos, agora) : retomar(f.trechos, agora) })
  })
}

/** Guarda a sessão no dia em que começou, sem as pausas. Menos de 1 segundo é descartado. */
export async function concluirFoco(db: Banco, agora = Date.now()): Promise<string | null> {
  return db.transaction('rw', db.focoAtivo, db.sessoesFoco, async () => {
    const f = await db.focoAtivo.get('ativo')
    if (!f) return null
    const segundos = segundosDeFoco(f, agora)
    await db.focoAtivo.delete('ativo')
    if (segundos < 1) return null
    const id = novoId()
    const trechos = trechosDeFoco(f.trechos, f.pomodoro, agora).filter((t) => t.fim! > t.inicio)
    await db.sessoesFoco.add({ id, materiaId: f.materiaId, subtemaId: f.subtemaId, dia: f.dia, segundos, trechos, nota: '', criadoEm: agora })
    return id
  })
}

/** Cria ou edita à mão. Tempo mudado à mão deixa de ter horário, então os trechos saem. */
export async function salvarSessaoFoco(
  db: Banco,
  atual: SessaoFoco | null,
  dados: { materiaId: string; subtemaId: string | null; dia: Dia; segundos: number; nota: string },
): Promise<void> {
  if (!atual) await db.sessoesFoco.add({ ...dados, id: novoId(), trechos: [], criadoEm: Date.now() })
  else {
    const mudou = dados.segundos !== atual.segundos || dados.dia !== atual.dia
    await db.sessoesFoco.update(atual.id, { ...dados, ...(mudou ? { trechos: [] } : {}) })
  }
}
