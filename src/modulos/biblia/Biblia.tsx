import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { guardarAjuste, useAjuste, useHoje } from '../../app/ganchos'
import { HABITO_BIBLIA } from '../../banco/acoesBiblia'
import { banco } from '../../banco/banco'
import {
  antigoTestamento,
  descreverTrecho,
  LIVROS,
  porcentoLido,
  progressoDoLivro,
  proximoCapitulo,
  ritmoNecessario,
  situacao,
  VERSICULOS_DA_BIBLIA,
  type ProgressoLivro,
  type SituacaoLivro,
} from '../../dominio/biblia'
import { dataCurta, diaValido, type Dia } from '../../dominio/datas'
import { formatarNumero } from '../../dominio/formato'
import { anoPadrao } from '../../dominio/metas'
import { Folha } from '../../ui/Folha'
import { Icone } from '../../ui/Icone'
import { FolhaLivro } from './FolhaLivro'

const NOME_SITUACAO: Record<SituacaoLivro, string> = {
  concluido: 'Concluído',
  andamento: 'Em andamento',
  foco: 'Em foco',
  pulado: 'Pulado',
  naoIniciado: 'Não iniciado',
}

const CAPITULOS = LIVROS.reduce((s, l) => s + l.versiculos.length, 0)
const pct = (n: number) => `${formatarNumero(n)}%`

function Grade({ itens, aoAbrir }: { itens: (ProgressoLivro & { situacao: SituacaoLivro })[]; aoAbrir: (id: string) => void }) {
  return (
    <ul className="livros">
      {itens.map((i) => (
        <li key={i.livro.id}>
          <button type="button" className={`livro ${i.situacao}`} onClick={() => aoAbrir(i.livro.id)}>
            <strong>{i.livro.nome}</strong>
            <span className="livro-estado">
              {i.situacao === 'concluido' && <Icone nome="feito" tamanho={14} />}
              {i.situacao === 'andamento' ? pct(porcentoLido(i.lidos, i.total)) : NOME_SITUACAO[i.situacao]}
            </span>
            {i.lidos > 0 && i.lidos < i.total && (
              <span className="livro-barra" aria-hidden="true">
                <span style={{ width: `${(i.lidos / i.total) * 100}%` }} />
              </span>
            )}
          </button>
        </li>
      ))}
    </ul>
  )
}

function Opcoes({ prazo, aoFechar }: { prazo: Dia; aoFechar: () => void }) {
  const habitos = useLiveQuery(() => banco.habitos.orderBy('ordem').toArray()) ?? []
  const ligado = useAjuste<string>(HABITO_BIBLIA)
  return (
    <Folha titulo="Opções da Bíblia" aoFechar={aoFechar}>
      <section className="bloco">
        <label className="campo">
          <span>Hábito marcado pela leitura</span>
          <select
            value={habitos.some((h) => h.id === ligado) ? ligado! : ''}
            onChange={(e) => void guardarAjuste(HABITO_BIBLIA, e.target.value || null)}
          >
            <option value="">Nenhum</option>
            {habitos
              .filter((h) => h.arquivadoEm === null || h.id === ligado)
              .map((h) => (
                <option key={h.id} value={h.id}>
                  {h.emoji} {h.nome}
                </option>
              ))}
          </select>
        </label>
        <p className="suave">
          {habitos.length
            ? 'Ao registrar uma leitura, ela também conta nesse hábito, no mesmo dia.'
            : 'Crie um hábito em Hoje para poder ligar à leitura.'}
        </p>
        <label className="campo">
          <span>Terminar até</span>
          <input type="date" value={prazo} onChange={(e) => diaValido(e.target.value) && void guardarAjuste('prazoBiblia', e.target.value)} />
        </label>
      </section>
      <section className="bloco">
        <h3>Numeração dos versículos</h3>
        <p>
          O app usa a divisão tradicional da King James, com 1.189 capítulos e 31.102 versículos. Em algumas traduções, um capítulo pode ter um
          versículo a mais ou a menos. Isso quase não muda a porcentagem.
        </p>
      </section>
    </Folha>
  )
}

export function Biblia() {
  const hoje = useHoje()
  const [aberto, setAberto] = useState<{ livro: string; capitulo?: number } | null>(null)
  const [opcoes, setOpcoes] = useState(false)
  const [novo, setNovo] = useState(false)
  const prazoSalvo = useAjuste<string>('prazoBiblia')
  const dados = useLiveQuery(async () => ({
    leituras: await banco.leiturasBiblia.toArray(),
    estados: new Map((await banco.estadoLivros.toArray()).map((e) => [e.id, e.estado])),
  }))
  const progresso = useMemo(() => LIVROS.map((l) => progressoDoLivro(l, dados?.leituras ?? [])), [dados])
  if (!dados || prazoSalvo === undefined) return null

  const itens = progresso.map((p) => ({ ...p, situacao: situacao(p, dados.estados.get(p.livro.id)) }))
  const lidos = itens.reduce((s, i) => s + i.lidos, 0)
  const feito = porcentoLido(lidos, VERSICULOS_DA_BIBLIA)
  const restantes = VERSICULOS_DA_BIBLIA - lidos
  const prazo = diaValido(prazoSalvo) ? prazoSalvo : `${anoPadrao(hoje)}-12-31`
  const ritmo = ritmoNecessario(restantes, hoje, prazo)
  const capitulosPorDia = ritmo && Math.ceil((ritmo.versiculos / (VERSICULOS_DA_BIBLIA / CAPITULOS)) * 10) / 10
  const ultima = new Map<string, number>()
  for (const l of dados.leituras) if (l.dia) ultima.set(l.livro, Math.max(ultima.get(l.livro) ?? 0, l.criadoEm))
  const lendo = itens
    .filter((i) => i.situacao === 'foco' || i.situacao === 'andamento')
    .sort(
      (a, b) =>
        Number(b.situacao === 'foco') - Number(a.situacao === 'foco') || (ultima.get(b.livro.id) ?? 0) - (ultima.get(a.livro.id) ?? 0),
    )
  const recentes = dados.leituras
    .filter((l) => l.dia)
    .sort((a, b) => b.criadoEm - a.criadoEm)
    .slice(0, 5)

  return (
    <>
      <header className="topo">
        <h1 className="titulo">Bíblia</h1>
        <button type="button" className="redondo" aria-label="Opções da Bíblia" onClick={() => setOpcoes(true)}>
          <Icone nome="ajustes" />
        </button>
        <button type="button" className="redondo destaque" aria-label="Registrar leitura" onClick={() => setNovo(true)}>
          <Icone nome="adicionar" />
        </button>
      </header>

      <section className="bloco">
        <p className="resumo-valor">{pct(feito)} concluída</p>
        <div
          className="barra trilho"
          role="progressbar"
          aria-label="Bíblia lida"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.floor(feito)}
        >
          <span style={{ transform: `scaleX(${lidos / VERSICULOS_DA_BIBLIA})` }} />
        </div>
        {restantes === 0 ? (
          <p>Você leu a Bíblia inteira!</p>
        ) : (
          <>
            <p>
              Faltam {pct(Math.round((100 - feito) * 10) / 10)}, ou {formatarNumero(restantes)} versículos.
            </p>
            <p className="suave">
              {ritmo
                ? `Para terminar até ${dataCurta(prazo)}: ${formatarNumero(ritmo.versiculos)} versículos por dia, cerca de ${formatarNumero(capitulosPorDia!)} capítulos.`
                : 'O prazo já passou. Escolha outro nas opções.'}
            </p>
          </>
        )}
      </section>

      {lendo.length > 0 && (
        <section className="grupo">
          <h2 className="subtitulo">Lendo agora</h2>
          <ul className="menu">
            {lendo.slice(0, 5).map((i) => {
              const cap = proximoCapitulo(i)
              return (
                <li key={i.livro.id} className="lendo">
                  <button type="button" className="lendo-corpo" onClick={() => setAberto({ livro: i.livro.id })}>
                    <strong>{i.livro.nome}</strong>
                    <span className="suave">
                      {i.situacao === 'foco' && 'Em foco, '}
                      {pct(porcentoLido(i.lidos, i.total))}
                    </span>
                  </button>
                  <button type="button" className="botao claro pequeno" onClick={() => setAberto({ livro: i.livro.id, capitulo: cap })}>
                    Ler capítulo {cap}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {recentes.length > 0 && (
        <section className="bloco">
          <h2 className="subtitulo">Últimas leituras</h2>
          <ul className="registros">
            {recentes.map((l) => (
              <li key={l.id} className="registro registro-linha">
                <span className="registro-texto">{descreverTrecho(l)}</span>
                <span className="suave">{dataCurta(l.dia!)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {[true, false].map((antigo) => {
        const lista = itens.filter((i) => antigoTestamento(i.livro) === antigo)
        return (
          <section key={String(antigo)} className="grupo">
            <h2 className="subtitulo">{antigo ? 'Antigo Testamento' : 'Novo Testamento'}</h2>
            <p className="suave">
              {lista.filter((i) => i.situacao === 'concluido').length} de {lista.length} livros concluídos
            </p>
            <Grade itens={lista} aoAbrir={(livro) => setAberto({ livro })} />
          </section>
        )
      })}

      {novo && (
        <Folha titulo="Qual livro?" aoFechar={() => setNovo(false)}>
          <Grade
            itens={itens}
            aoAbrir={(livro) => {
              setNovo(false)
              setAberto({ livro })
            }}
          />
        </Folha>
      )}
      {aberto && (
        <FolhaLivro
          progresso={itens.find((i) => i.livro.id === aberto.livro)!}
          marca={dados.estados.get(aberto.livro)}
          leituras={dados.leituras.filter((l) => l.livro === aberto.livro)}
          capitulo={aberto.capitulo}
          hoje={hoje}
          aoFechar={() => setAberto(null)}
        />
      )}
      {opcoes && <Opcoes prazo={prazo} aoFechar={() => setOpcoes(false)} />}
    </>
  )
}
