import Dexie, { type EntityTable } from 'dexie'
import type { Deposito, Meta, PassoMeta } from '../dominio/metas'
import type {
  Ajuste,
  Categoria,
  CopiaSeguranca,
  CronometroAtivo,
  Habito,
  Registro,
  RegraHabito,
} from '../dominio/tipos'

/**
 * Regras para nunca perder dados:
 * - versão publicada não muda; mudança de estrutura entra como nova `version(n)`;
 * - migração só acrescenta ou converte campos, nunca usa `null` para apagar tabela;
 * - ao subir a versão, subir também VERSAO_SCHEMA em backup.ts e guardar um backup de exemplo.
 */
export class Banco extends Dexie {
  categorias!: EntityTable<Categoria, 'id'>
  habitos!: EntityTable<Habito, 'id'>
  regrasHabito!: EntityTable<RegraHabito, 'id'>
  registros!: EntityTable<Registro, 'id'>
  cronometroAtivo!: EntityTable<CronometroAtivo, 'id'>
  ajustes!: EntityTable<Ajuste, 'chave'>
  copiasSeguranca!: EntityTable<CopiaSeguranca, 'id'>
  metas!: EntityTable<Meta, 'id'>
  passosMeta!: EntityTable<PassoMeta, 'id'>
  depositos!: EntityTable<Deposito, 'id'>

  /** Nome antigo do app. Não mudar: trocar criaria um banco vazio. */
  constructor(nome = 'passinhos') {
    super(nome)
    this.version(1).stores({
      categorias: 'id, ordem',
      habitos: 'id, ordem, categoriaId',
      regrasHabito: 'id, habitoId, &[habitoId+validaDe]',
      registros: 'id, habitoId, dia, [habitoId+dia]',
      cronometroAtivo: 'id',
      ajustes: 'chave',
      copiasSeguranca: 'id, criadaEm',
    })
    this.version(2).stores({
      metas: 'id, ordem',
      passosMeta: 'id, metaId, ordem',
      depositos: 'id, metaId',
    })
  }
}

export const banco = new Banco()

export const novoId = (): string => crypto.randomUUID()
