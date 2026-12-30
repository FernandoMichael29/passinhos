import { novoId, type Banco } from '../banco/banco'
import { trechoValido, type TrechoBiblico } from '../dominio/biblia'
import { diaValido } from '../dominio/datas'
import { CATEGORIAS_ESTUDO } from '../dominio/estudos'
import { CORES } from '../dominio/tipos'

/** Nome antigo do app. Não mudar: os backups já exportados usam este valor. */
export const FORMATO = 'passinhos-backup'
export const VERSAO_SCHEMA = 3
export const DIAS_PARA_AVISO = 7
const COPIAS_GUARDADAS = 3

/** Tabelas do backup. `copiasSeguranca` fica de fora: são cópias destas mesmas. */
export const TABELAS = [
  'categorias',
  'habitos',
  'regrasHabito',
  'registros',
  'cronometroAtivo',
  'ajustes',
  'metas',
  'passosMeta',
  'depositos',
  'leiturasBiblia',
  'estadoLivros',
  'temas',
  'sessoesEstudo',
  'estudoAtivo',
  'materias',
  'subtemas',
  'sessoesFoco',
  'focoAtivo',
  'eventos',
  'ciclos',
] as const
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
const MIGRACOES: ((dados: Backup['dados']) => Backup['dados'])[] = [
  // 1 para 2: metas não existiam.
  (dados) => ({ ...dados, metas: [], passosMeta: [], depositos: [] }),
  // 2 para 3: Bíblia, Estudos, Foco, Contador e Ciclo não existiam.
  (dados) => ({
    ...dados,
    leiturasBiblia: [],
    estadoLivros: [],
    temas: [],
    sessoesEstudo: [],
    estudoAtivo: [],
    materias: [],
    subtemas: [],
    sessoesFoco: [],
    focoAtivo: [],
    eventos: [],
    ciclos: [],
  }),
]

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

const hora: Teste = (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v)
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
    lembrete: ou(objeto({ hora, uid: id, sequencia: inteiro(0, 1e9) })),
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
    origem: um('manual', 'atalho', 'cronometro', 'biblia'),
    trechos,
    memo: texto,
    criadoEm: num,
    atualizadoEm: num,
  },
  cronometroAtivo: { id: um('ativo'), habitoId: id, dia, trechos },
  metas: {
    id,
    ano: inteiro(2000, 9999),
    nome: texto,
    descricao: texto,
    emoji: texto,
    cor: um(...CORES),
    tipo: um('plano', 'financeira'),
    alvoCentavos: ou(inteiro(1, Number.MAX_SAFE_INTEGER)),
    prazo: ou(dia),
    concluidaEm: ou(num),
    ordem: num,
    criadoEm: num,
  },
  passosMeta: { id, metaId: id, texto, feitoEm: ou(num), ordem: num },
  depositos: {
    id,
    metaId: id,
    dia,
    centavos: inteiro(-Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER),
    nota: texto,
    criadoEm: num,
  },
  leiturasBiblia: { id, livro: id, deCap: num, deVer: num, ateCap: num, ateVer: num, dia: ou(dia), registroId: ou(id), criadoEm: num },
  estadoLivros: { id, estado: um('foco', 'pulado') },
  temas: { id, categoria: um(...CATEGORIAS_ESTUDO), titulo: id, detalhe: texto, oculto: logico },
  sessoesEstudo: {
    id,
    temaId: id,
    categoria: um(...CATEGORIAS_ESTUDO),
    titulo: texto,
    dia,
    pesquisa: naoNegativo,
    apresentacao: naoNegativo,
    concluida: logico,
    nota: texto,
    criadoEm: num,
  },
  estudoAtivo: {
    id: um('ativo'),
    temaId: id,
    categoria: um(...CATEGORIAS_ESTUDO),
    titulo: texto,
    dia,
    fase: um('pesquisa', 'apresentacao'),
    pesquisa: naoNegativo,
    trechos,
  },
  materias: { id, nome: texto, emoji: texto, cor: um(...CORES), metaSemanal: ou(positivo), ordem: num, arquivadaEm: ou(num) },
  subtemas: { id, materiaId: id, nome: texto, ordem: num },
  sessoesFoco: { id, materiaId: id, subtemaId: ou(id), dia, segundos: positivo, trechos, nota: texto, criadoEm: num },
  focoAtivo: {
    id: um('ativo'),
    materiaId: id,
    subtemaId: ou(id),
    dia,
    trechos,
    pomodoro: ou(objeto({ foco: inteiro(60, 36_000), pausa: inteiro(60, 36_000) })),
  },
  eventos: {
    id,
    nome: texto,
    dia,
    hora: ou(hora),
    categoria: texto,
    emoji: texto,
    cor: um(...CORES),
    foto: ou((v) => typeof v === 'string' && v.startsWith('data:image/')),
    repeticao: um('nunca', 'mensal', 'anual'),
    modo: um('completo', 'resumido'),
    seguirContando: logico,
    arquivadoEm: ou(num),
    criadoEm: num,
  },
  ciclos: { id, inicio: dia, fim: ou(dia), criadoEm: num },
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
  exigir(typeof bruto === 'object' && bruto !== null, 'Este arquivo não é um backup do Pinheiro.')
  const b = bruto as Backup
  exigir(b.formato === FORMATO, 'Este arquivo não é um backup do Pinheiro.')
  exigir(Number.isInteger(b.versaoSchema) && b.versaoSchema >= 1, 'O backup não informa uma versão válida.')
  exigir(b.versaoSchema <= VERSAO_SCHEMA, 'Este backup foi feito em uma versão mais nova do app. Atualize o Pinheiro e tente de novo.')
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
  const metas = new Set(dados.metas.map((m) => m.id))
  exigir(
    [...dados.passosMeta, ...dados.depositos].every((l) => metas.has(l.metaId)),
    'O backup tem passos ou depósitos de uma meta que não existe. Nada foi alterado.',
  )
  exigir(
    dados.metas.every((m) => m.tipo !== 'financeira' || m.alvoCentavos !== null),
    'O backup tem um cofrinho sem valor alvo. Nada foi alterado.',
  )
  exigir(
    dados.leiturasBiblia.every((l) => trechoValido(l as unknown as TrechoBiblico)),
    'O backup tem uma leitura com capítulo ou versículo que não existe. Nada foi alterado.',
  )
  const materias = new Set(dados.materias.map((m) => m.id))
  const subtemas = new Set(dados.subtemas.map((s) => s.id))
  exigir(
    [...dados.subtemas, ...dados.sessoesFoco, ...dados.focoAtivo].every((l) => materias.has(l.materiaId)) &&
      [...dados.sessoesFoco, ...dados.focoAtivo].every((l) => l.subtemaId === null || subtemas.has(l.subtemaId)),
    'O backup tem uma sessão de foco sem matéria. Nada foi alterado.',
  )
  return { ...b, versaoSchema: VERSAO_SCHEMA, dados }
}

/** O que conta como conteúdo dela, com o nome que aparece na tela. */
const CONTEUDO: [Tabela, string, string][] = [
  ['habitos', 'hábito', 'hábitos'],
  ['registros', 'registro', 'registros'],
  ['categorias', 'categoria', 'categorias'],
  ['metas', 'meta', 'metas'],
  ['leiturasBiblia', 'leitura da Bíblia', 'leituras da Bíblia'],
  ['sessoesEstudo', 'estudo', 'estudos'],
  ['temas', 'tema editado', 'temas editados'],
  ['materias', 'matéria', 'matérias'],
  ['sessoesFoco', 'sessão de foco', 'sessões de foco'],
  ['eventos', 'evento', 'eventos'],
  ['ciclos', 'ciclo', 'ciclos'],
]

/** Ex.: "2 hábitos, 1 registro e 1 meta". */
export function resumir(b: Pick<Backup, 'dados'>): string {
  const partes = CONTEUDO.flatMap(([t, um, varios]) => {
    const n = b.dados[t].length
    return n ? [`${n} ${n === 1 ? um : varios}`] : []
  })
  return partes.length ? new Intl.ListFormat('pt-BR').format(partes) : 'nada'
}

export const temDados = (b: Pick<Backup, 'dados'>): boolean => CONTEUDO.some(([t]) => b.dados[t].length > 0)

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
    if (temDados(atual)) {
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

/** Avisar? Conta desde o último backup ou, se nunca houve, desde o primeiro dado guardado. */
export function backupAtrasado(ultimoBackup: number | null, primeiroItem: number | null, agora = Date.now()): boolean {
  const base = ultimoBackup ?? primeiroItem
  return base !== null && agora - base > DIAS_PARA_AVISO * 86_400_000
}

export const nomeDoArquivo = (diaHoje: string): string => `pinheiro-backup-${diaHoje}.json`
