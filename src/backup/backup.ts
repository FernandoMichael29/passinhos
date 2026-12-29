import { novoId, type Banco } from '../banco/banco'
import { diaValido } from '../dominio/datas'
import { CORES } from '../dominio/tipos'

export const FORMATO = 'passinhos-backup'
export const VERSAO_SCHEMA = 1
export const DIAS_PARA_AVISO = 7
const COPIAS_GUARDADAS = 3

/** Tabelas do backup. `copiasSeguranca` fica de fora: são cópias destas mesmas. */
export const TABELAS = ['categorias', 'habitos', 'regrasHabito', 'registros', 'cronometroAtivo', 'ajustes'] as const
type Tabela = (typeof TABELAS)[number]
type Linha = Record<string, unknown>

export interface Backup {
  formato: typeof FORMATO
  versaoSchema: number
  versaoApp: string
  exportadoEm: string
  dados: Record<Tabela, Linha[]>
}

export class ErroBackup extends Error {}

/** Converte backups antigos: a posição n leva da versão n+1 para a n+2. */
const MIGRACOES: ((dados: Backup['dados']) => Backup['dados'])[] = []

export async function gerarBackup(db: Banco, versaoApp: string, agora = new Date()): Promise<Backup> {
  return db.transaction('r', TABELAS.map((t) => db.table(t)), async () => {
    const dados = {} as Backup['dados']
    for (const t of TABELAS) dados[t] = await db.table(t).toArray()
    return { formato: FORMATO, versaoSchema: VERSAO_SCHEMA, versaoApp, exportadoEm: agora.toISOString(), dados }
  })
}

// --- Validação ---

type Teste = (v: unknown) => boolean
const texto: Teste = (v) => typeof v === 'string'
const id: Teste = (v) => typeof v === 'string' && v.length > 0
const num: Teste = (v) => typeof v === 'number' && Number.isFinite(v)
const positivo: Teste = (v) => num(v) && (v as number) > 0
const naoNegativo: Teste = (v) => num(v) && (v as number) >= 0
const logico: Teste = (v) => typeof v === 'boolean'
const dia: Teste = (v) => diaValido(v)
const ou = (t: Teste): Teste => (v) => v === null || t(v)
const um = (...opcoes: readonly unknown[]): Teste => (v) => opcoes.includes(v)
const lista = (t: Teste): Teste => (v) => Array.isArray(v) && v.every(t)
const inteiro = (min: number, max: number): Teste => (v) => Number.isInteger(v) && (v as number) >= min && (v as number) <= max
const objeto = (campos: Record<string, Teste>): Teste => (v) =>
  typeof v === 'object' && v !== null && !Array.isArray(v) && Object.entries(campos).every(([c, t]) => t((v as Linha)[c]))
const cheia = (t: Teste): Teste => (v) => lista(t)(v) && (v as unknown[]).length > 0

const frequencia: Teste = (v) =>
  [
    objeto({ tipo: um('todos') }),
    objeto({ tipo: um('diasSemana'), dias: cheia(inteiro(0, 6)) }),
    objeto({ tipo: um('vezesSemana'), vezes: inteiro(1, 7) }),
    objeto({ tipo: um('diasMes'), dias: cheia(inteiro(1, 31)) }),
    objeto({ tipo: um('vezesMes'), vezes: inteiro(1, 31) }),
    objeto({ tipo: um('aCada'), intervalo: inteiro(1, 365) }),
  ].some((t) => t(v))

const trechos = lista(objeto({ inicio: num, fim: ou(num) }))

const CAMPOS: Record<Tabela, Record<string, Teste>> = {
  categorias: { id, nome: texto, ordem: num },
  habitos: {
    id,
    nome: texto,
    descricao: texto,
    emoji: texto,
    cor: um(...CORES),
    categoriaId: ou(id),
    tipo: um('quantidade', 'tempo'),
    unidade: texto,
    atalhos: lista(objeto({ rotulo: texto, valor: positivo })),
    periodoDoDia: um('qualquer', 'manha', 'tarde', 'noite'),
    lembrete: ou(objeto({ hora: (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v), uid: id, sequencia: inteiro(0, 1e9) })),
    memoAoConcluir: logico,
    inicio: dia,
    fim: ou(dia),
    ordem: num,
    arquivadoEm: ou(num),
    criadoEm: num,
  },
  regrasHabito: { id, habitoId: id, validaDe: dia, frequencia, periodoMeta: um('dia', 'semana', 'mes'), meta: positivo },
  registros: {
    id,
    habitoId: id,
    dia,
    valor: naoNegativo,
    origem: um('manual', 'atalho', 'cronometro'),
    trechos,
    memo: texto,
    criadoEm: num,
    atualizadoEm: num,
  },
  cronometroAtivo: { id: um('ativo'), habitoId: id, dia, trechos },
  ajustes: { chave: id, valor: (v) => v === null || ['string', 'number', 'boolean'].includes(typeof v) },
}

function exigir(condicao: boolean, mensagem: string): asserts condicao {
  if (!condicao) throw new ErroBackup(mensagem)
}

/** Lê e confere o arquivo inteiro antes de qualquer gravação. Lança ErroBackup com texto para a tela. */
export function lerBackup(conteudo: string): Backup {
  let bruto: unknown
  try {
    bruto = JSON.parse(conteudo)
  } catch {
    throw new ErroBackup('Este arquivo não é um JSON válido. Ele pode estar incompleto.')
  }
  exigir(typeof bruto === 'object' && bruto !== null, 'Este arquivo não é um backup do Passinhos.')
  const b = bruto as Backup
  exigir(b.formato === FORMATO, 'Este arquivo não é um backup do Passinhos.')
  exigir(Number.isInteger(b.versaoSchema) && b.versaoSchema >= 1, 'O backup não informa uma versão válida.')
  exigir(b.versaoSchema <= VERSAO_SCHEMA, 'Este backup foi feito em uma versão mais nova do app. Atualize o Passinhos e tente de novo.')
  exigir(typeof b.exportadoEm === 'string' && !Number.isNaN(Date.parse(b.exportadoEm)), 'O backup não informa uma data válida.')
  exigir(typeof b.dados === 'object' && b.dados !== null, 'O backup está sem os dados.')

  let dados = b.dados
  for (let v = b.versaoSchema; v < VERSAO_SCHEMA; v++) dados = MIGRACOES[v - 1]!(dados)

  for (const tabela of TABELAS) {
    const linhas = dados[tabela]
    exigir(Array.isArray(linhas), `O backup está sem a parte "${tabela}".`)
    const testar = objeto(CAMPOS[tabela])
    const chave = tabela === 'ajustes' ? 'chave' : 'id'
    const vistos = new Set<unknown>()
    linhas.forEach((linha, i) => {
      exigir(testar(linha), `Há um dado inválido em "${tabela}", item ${i + 1}. Nada foi alterado.`)
      exigir(!vistos.has(linha[chave]), `Há um item repetido em "${tabela}". Nada foi alterado.`)
      vistos.add(linha[chave])
    })
  }
  const habitos = new Set(dados.habitos.map((h) => h.id))
  const comRegra = new Set(dados.regrasHabito.map((r) => r.habitoId))
  exigir(
    [...dados.regrasHabito, ...dados.registros, ...dados.cronometroAtivo].every((l) => habitos.has(l.habitoId)),
    'O backup tem registros de um hábito que não existe. Nada foi alterado.',
  )
  exigir([...habitos].every((h) => comRegra.has(h)), 'O backup tem um hábito sem meta. Nada foi alterado.')
  return { ...b, versaoSchema: VERSAO_SCHEMA, dados }
}

export const resumir = (b: Pick<Backup, 'dados'>) => ({
  habitos: b.dados.habitos.length,
  registros: b.dados.registros.length,
  categorias: b.dados.categorias.length,
})

/** Troca tudo em uma única transação: ou entra inteiro, ou nada muda. Guarda antes uma cópia do estado atual. */
export async function restaurar(
  db: Banco,
  backup: Backup,
  versaoApp: string,
  origem: 'arquivo' | 'copiaInterna' = 'arquivo',
): Promise<void> {
  const motivo = origem === 'arquivo' ? 'Antes de restaurar um backup' : 'Antes de voltar para uma cópia'
  const tabelas = [...TABELAS.map((t) => db.table(t)), db.copiasSeguranca]
  await db.transaction('rw', tabelas, async () => {
    const atual = await gerarBackup(db, versaoApp)
    if (atual.dados.habitos.length > 0) {
      await db.copiasSeguranca.add({ id: novoId(), criadaEm: Date.now(), motivo, conteudo: JSON.stringify(atual) })
      const antigas = await db.copiasSeguranca.orderBy('criadaEm').reverse().offset(COPIAS_GUARDADAS).primaryKeys()
      await db.copiasSeguranca.bulkDelete(antigas)
    }
    for (const t of TABELAS) {
      await db.table(t).clear()
      await db.table(t).bulkAdd(backup.dados[t])
    }
    // Cópia interna não é um arquivo guardado por ela, então não conta como backup recente.
    if (origem === 'arquivo') await db.ajustes.put({ chave: 'ultimoBackup', valor: Date.parse(backup.exportadoEm) })
  })
}

export async function apagarTudo(db: Banco): Promise<void> {
  const tabelas = [...TABELAS.map((t) => db.table(t)), db.copiasSeguranca]
  await db.transaction('rw', tabelas, async () => {
    for (const t of tabelas) await t.clear()
  })
}

/** Avisar? Conta desde o último backup ou, se nunca houve, desde o primeiro hábito. */
export function backupAtrasado(ultimoBackup: number | null, primeiroHabito: number | null, agora = Date.now()): boolean {
  const base = ultimoBackup ?? primeiroHabito
  return base !== null && agora - base > DIAS_PARA_AVISO * 86_400_000
}

export const nomeDoArquivo = (diaHoje: string): string => `passinhos-backup-${diaHoje}.json`
