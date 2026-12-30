import Dexie, { type EntityTable } from 'dexie'
import type { EstadoLivro, LeituraBiblia } from '../dominio/biblia'
import type { Ciclo } from '../dominio/ciclo'
import type { EstudoAtivo, SessaoEstudo, Tema } from '../dominio/estudos'
import type { Evento } from '../dominio/eventos'
import type { FocoAtivo, Materia, SessaoFoco, Subtema } from '../dominio/foco'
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
  leiturasBiblia!: EntityTable<LeituraBiblia, 'id'>
  estadoLivros!: EntityTable<EstadoLivro, 'id'>
  temas!: EntityTable<Tema, 'id'>
  sessoesEstudo!: EntityTable<SessaoEstudo, 'id'>
  estudoAtivo!: EntityTable<EstudoAtivo, 'id'>
  materias!: EntityTable<Materia, 'id'>
  subtemas!: EntityTable<Subtema, 'id'>
  sessoesFoco!: EntityTable<SessaoFoco, 'id'>
  focoAtivo!: EntityTable<FocoAtivo, 'id'>
  eventos!: EntityTable<Evento, 'id'>
  ciclos!: EntityTable<Ciclo, 'id'>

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
    this.version(3).stores({
      leiturasBiblia: 'id, livro, registroId',
      estadoLivros: 'id',
      temas: 'id',
      sessoesEstudo: 'id, temaId, dia',
      estudoAtivo: 'id',
      materias: 'id, ordem',
      subtemas: 'id, materiaId, ordem',
      sessoesFoco: 'id, materiaId, subtemaId, dia',
      focoAtivo: 'id',
      eventos: 'id',
      ciclos: 'id, inicio',
    })
  }
}

export const banco = new Banco()

export const novoId = (): string => crypto.randomUUID()
