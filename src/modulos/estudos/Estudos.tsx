import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useAgora, useHoje } from '../../app/ganchos'
import { alternarEstudo, iniciarEstudo, irParaApresentacao, terminarEstudo } from '../../banco/acoesEstudo'
import { banco } from '../../banco/banco'
import { TEMAS } from '../../dados/temas'
import { dataCurta } from '../../dominio/datas'
import {
  categoriaDoDia,
  CATEGORIAS_ESTUDO,
  INFO_ESTUDO,
  juntarTemas,
  recordeDeDias,
  SEGUNDOS_DA_FASE,
  sequenciaDeDias,
  type CategoriaEstudo,
  type EstudoAtivo,
  type SessaoEstudo,
  type Tema,
} from '../../dominio/estudos'
import { formatarTempo, relogio } from '../../dominio/formato'
import { estaRodando, segundosDecorridos } from '../../dominio/tempo'
import { varsDaCor } from '../../ui/cores'
import { Confirmar } from '../../ui/Folha'
import { Barras, Numeros } from '../../ui/Graficos'
import { Icone } from '../../ui/Icone'
import { ListaTemas } from './ListaTemas'
import { Roleta } from './Roleta'

const dias = (n: number) => `${n} ${n === 1 ? 'dia' : 'dias'}`

function Estudando({ ativo, detalhe }: { ativo: EstudoAtivo; detalhe: string }) {
  const [nota, setNota] = useState('')
  const [sair, setSair] = useState(false)
  const rodando = estaRodando(ativo.trechos)
  const agora = useAgora(rodando)
  const passou = segundosDecorridos(ativo.trechos, agora)
  const resta = SEGUNDOS_DA_FASE[ativo.fase] - passou
  const pesquisa = ativo.fase === 'pesquisa'
  return (
    <>
      <section className="resumo" style={varsDaCor(INFO_ESTUDO[ativo.categoria].cor)}>
        <p>
          {pesquisa ? 'Etapa 1 de 2: 10 minutos de pesquisa' : 'Etapa 2 de 2: 1 minuto para apresentar'}
        </p>
        <p className="resumo-valor">{ativo.titulo}</p>
        {detalhe && <p>{detalhe}</p>}
        <p className="cronometro-relogio" role="timer">
          {resta >= 0 ? relogio(resta) : `+${relogio(-resta)}`}
        </p>
        <p aria-live="polite">{resta <= 0 ? (pesquisa ? 'Tempo de pesquisa completo!' : 'Minuto completo!') : rodando ? '' : 'Pausado'}</p>
        <div className="linha-botoes">
          <button type="button" className="botao claro" onClick={() => void alternarEstudo(banco)}>
            {rodando ? 'Pausar' : 'Continuar'}
          </button>
          {pesquisa ? (
            <button type="button" className="botao" onClick={() => void irParaApresentacao(banco)}>
              Apresentar
            </button>
          ) : (
            <button type="button" className="botao" onClick={() => void terminarEstudo(banco, nota.trim(), true)}>
              Concluir estudo
            </button>
          )}
        </div>
        <button type="button" className="botao texto" onClick={() => setSair(true)}>
          Encerrar sem concluir
        </button>
        <p className="suave">O tempo continua certo com a tela bloqueada, mas o app não toca alarme.</p>
      </section>
      <section className="bloco">
        <label className="campo">
          <span>O que você aprendeu? (opcional)</span>
          <textarea rows={4} maxLength={2000} value={nota} onChange={(e) => setNota(e.target.value)} />
        </label>
        <p className="suave">A anotação é guardada quando você conclui ou encerra.</p>
      </section>
      {sair && (
        <Confirmar
          titulo="Encerrar sem concluir?"
          texto={<p>O estudo fica no histórico como não concluído, e o tema volta para a roleta.</p>}
          confirmar="Encerrar"
          aoCancelar={() => setSair(false)}
          aoConfirmar={() => void terminarEstudo(banco, nota.trim(), false)}
        />
      )}
    </>
  )
}

/** Desce até o tema sorteado, que fica abaixo da roleta. */
function mostrar(el: HTMLElement | null) {
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches
  el?.scrollIntoView({ block: 'center', behavior: calmo ? 'auto' : 'smooth' })
}

export function Estudos() {
  const hoje = useHoje()
  const [escolhida, setEscolhida] = useState<CategoriaEstudo | null>(null)
  const [tema, setTema] = useState<Tema | null>(null)
  const [lista, setLista] = useState(false)
  const [apagar, setApagar] = useState<SessaoEstudo | null>(null)
  const dados = useLiveQuery(async () => ({
    dela: await banco.temas.toArray(),
    sessoes: await banco.sessoesEstudo.toArray(),
    ativo: await banco.estudoAtivo.get('ativo'),
  }))
  const temas = useMemo(() => juntarTemas(TEMAS, dados?.dela ?? []), [dados?.dela])
  if (!dados) return null

  const categoria = escolhida ?? categoriaDoDia(hoje)
  const info = INFO_ESTUDO[categoria]
  const concluidas = dados.sessoes.filter((s) => s.concluida)
  const vistos = new Set(concluidas.map((s) => s.temaId))
  const contar = (c: CategoriaEstudo) => {
    const daCategoria = temas.filter((t) => t.categoria === c && (!t.oculto || vistos.has(t.id)))
    return { feitos: daCategoria.filter((t) => vistos.has(t.id)).length, total: daCategoria.length }
  }
  const datas = concluidas.map((s) => s.dia)
  const daCategoria = temas.filter((t) => t.categoria === categoria)
  const historico = [...dados.sessoes].sort((a, b) => b.criadoEm - a.criadoEm).slice(0, 30)

  return (
    <>
      <header className="topo">
        <h1 className="titulo">Estudos</h1>
        {!dados.ativo && (
          <button type="button" className="botao claro pequeno" onClick={() => setLista(true)}>
            Ver temas
          </button>
        )}
      </header>

      {dados.ativo ? (
        <Estudando key={dados.ativo.temaId} ativo={dados.ativo} detalhe={temas.find((t) => t.id === dados.ativo!.temaId)?.detalhe ?? ''} />
      ) : (
        <>
          <div className="filtros" role="group" aria-label="Categoria">
            {CATEGORIAS_ESTUDO.map((c) => (
              <button
                key={c}
                type="button"
                className="ficha"
                aria-pressed={c === categoria}
                onClick={() => {
                  setEscolhida(c)
                  setTema(null)
                }}
              >
                {INFO_ESTUDO[c].emoji} {INFO_ESTUDO[c].dia}
              </button>
            ))}
          </div>
          <section className="bloco">
            <h2 className="subtitulo">{info.nome}</h2>
            <Roleta key={categoria} temas={daCategoria} vistos={vistos} evitar={tema?.id ?? null} aoSair={setTema} />
            {!daCategoria.some((t) => !t.oculto) && <p>Todos os temas daqui estão fora da roleta. Toque em Ver temas para trazer algum.</p>}
          </section>
          {tema && (
            <section key={tema.id} ref={mostrar} className="resumo" style={varsDaCor(info.cor)} aria-live="polite">
              <p className="resumo-valor">{tema.titulo}</p>
              {tema.detalhe && <p>{tema.detalhe}</p>}
              {vistos.has(tema.id) && <p>Você já estudou este tema.</p>}
              <button
                type="button"
                className="botao"
                onClick={() => {
                  void iniciarEstudo(banco, tema)
                  void navigator.storage?.persist?.()
                  setTema(null)
                  window.scrollTo(0, 0)
                }}
              >
                Começar 10 + 1
              </button>
              <p className="suave">10 minutos para pesquisar e 1 para contar o que aprendeu.</p>
            </section>
          )}
        </>
      )}

      <section className="bloco">
        <Numeros
          itens={[
            { nome: 'Sequência', valor: dias(sequenciaDeDias(new Set(datas), hoje)) },
            { nome: 'Recorde', valor: dias(recordeDeDias(datas)) },
            { nome: 'Estudos concluídos', valor: concluidas.length },
            { nome: 'Conclusão', valor: dados.sessoes.length ? `${Math.floor((concluidas.length / dados.sessoes.length) * 100)}%` : '–', nota: 'do que você começou' },
          ]}
        />
        <Barras
          itens={CATEGORIAS_ESTUDO.map((c) => {
            const n = contar(c)
            return { id: c, nome: `${INFO_ESTUDO[c].emoji} ${INFO_ESTUDO[c].nome}`, valor: n.total ? n.feitos / n.total : 0, texto: `${n.feitos}/${n.total}` }
          })}
          maximo={1}
        />
      </section>

      {historico.length > 0 && (
        <section className="bloco">
          <h2 className="subtitulo">Histórico</h2>
          <ul className="registros">
            {historico.map((s) => (
              <li key={s.id} className="registro registro-linha">
                <span className="registro-texto">
                  <strong>
                    {INFO_ESTUDO[s.categoria].emoji} {s.titulo}
                  </strong>
                  <span className="suave">
                    {dataCurta(s.dia)}, {formatarTempo(s.pesquisa + s.apresentacao)}
                    {!s.concluida && ', não concluído'}
                  </span>
                  {s.nota && <span className="registro-memo">{s.nota}</span>}
                </span>
                <button type="button" className="redondo" aria-label={`Apagar estudo de ${s.titulo}`} onClick={() => setApagar(s)}>
                  <Icone nome="lixeira" tamanho={20} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {lista && (
        <ListaTemas
          categoria={categoria}
          temas={daCategoria}
          vistos={vistos}
          aoEscolher={(t) => {
            setTema(t)
            setLista(false)
          }}
          aoFechar={() => setLista(false)}
        />
      )}
      {apagar && (
        <Confirmar
          titulo="Apagar do histórico?"
          texto={<p>“{apagar.titulo}” sai das suas contagens, com a anotação. Não dá para desfazer.</p>}
          confirmar="Apagar"
          perigo
          aoCancelar={() => setApagar(null)}
          aoConfirmar={() => {
            void banco.sessoesEstudo.delete(apagar.id)
            setApagar(null)
          }}
        />
      )}
    </>
  )
}
