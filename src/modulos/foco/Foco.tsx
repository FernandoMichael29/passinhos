import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useAgora, useHoje } from '../../app/ganchos'
import { alternarFoco, concluirFoco, iniciarFoco } from '../../banco/acoesFoco'
import { banco } from '../../banco/banco'
import { dataCurta, fimDaSemana, inicioDaSemana, SEMANA_CURTA } from '../../dominio/datas'
import { janelas, type Janela } from '../../dominio/estatisticas'
import {
  FAIXAS,
  faseDoPomodoro,
  mapaDeHorarios,
  porMateria,
  segundosDeFoco,
  somarSegundos,
  type FocoAtivo,
  type Materia,
  type Pomodoro,
  type SessaoFoco,
  type Subtema,
} from '../../dominio/foco'
import { formatarTempo, relogio } from '../../dominio/formato'
import { estaRodando, segundosDecorridos } from '../../dominio/tempo'
import { Chave, Escolha } from '../../ui/Campos'
import { PALETA, varsDaCor } from '../../ui/cores'
import { Confirmar } from '../../ui/Folha'
import { Barras, LegendaEscala, tomDaEscala } from '../../ui/Graficos'
import { Icone } from '../../ui/Icone'
import { JANELAS } from '../estatisticas/Estatisticas'
import { FormMateria } from './FormMateria'
import { FormSessao } from './FormSessao'

/** Tempo sem segundos, para totais. */
export const tempoCurto = (s: number): string => formatarTempo(s < 60 ? s : Math.floor(s / 60) * 60)
const hora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })
const RITMOS: { valor: string; nome: string; p: Pomodoro }[] = [
  { valor: '25', nome: '25 + 5 min', p: { foco: 1500, pausa: 300 } },
  { valor: '50', nome: '50 + 10 min', p: { foco: 3000, pausa: 600 } },
]

function Rodando({ ativo, materia, subtema, aoConcluir }: { ativo: FocoAtivo; materia: Materia; subtema?: Subtema; aoConcluir: (id: string | null) => void }) {
  const [descartar, setDescartar] = useState(false)
  const rodando = estaRodando(ativo.trechos)
  const agora = useAgora(rodando)
  const foco = segundosDeFoco(ativo, agora)
  const fase = ativo.pomodoro && faseDoPomodoro(segundosDecorridos(ativo.trechos, agora), ativo.pomodoro)
  return (
    <section className="resumo" style={varsDaCor(materia.cor)}>
      <p>
        {materia.emoji} <strong>{materia.nome}</strong>
        {subtema && `, ${subtema.nome}`}
      </p>
      <p className="cronometro-relogio" role="timer">
        {fase ? relogio(fase.resta) : relogio(foco)}
      </p>
      {fase && (
        <p>
          {fase.fase === 'foco' ? `Foco, volta ${fase.ciclo}` : `Pausa da volta ${fase.ciclo}`}. Total de foco: {relogio(foco)}
        </p>
      )}
      {!rodando && <p>Pausado</p>}
      <div className="linha-botoes">
        <button type="button" className="botao claro" onClick={() => void alternarFoco(banco)}>
          {rodando ? 'Pausar' : 'Continuar'}
        </button>
        <button type="button" className="botao" onClick={() => void concluirFoco(banco).then(aoConcluir)}>
          Concluir
        </button>
      </div>
      <button type="button" className="botao texto" onClick={() => setDescartar(true)}>
        Descartar sessão
      </button>
      <p className="suave">O tempo continua certo com a tela bloqueada, mas o app não toca alarme.</p>
      {descartar && (
        <Confirmar
          titulo="Descartar esta sessão?"
          texto={<p>{formatarTempo(foco)} de foco não serão guardados.</p>}
          confirmar="Descartar"
          perigo
          aoCancelar={() => setDescartar(false)}
          aoConfirmar={() => void banco.focoAtivo.delete('ativo')}
        />
      )}
    </section>
  )
}

function Iniciar({ materias, subtemas, aoEditar }: { materias: Materia[]; subtemas: Subtema[]; aoEditar: (id: string | null) => void }) {
  const [escolhida, setEscolhida] = useState<string | null>(null)
  const [subtema, setSubtema] = useState<string | null>(null)
  const [comPomodoro, setComPomodoro] = useState(false)
  const [ritmo, setRitmo] = useState('25')
  const materia = materias.find((m) => m.id === escolhida) ?? materias[0]!
  const meus = subtemas.filter((s) => s.materiaId === materia.id)
  return (
    <section className="bloco">
      <div className="campo" role="group" aria-label="Matéria">
        <span>Matéria</span>
        <div className="fichas">
          {materias.map((m) => (
            <button
              key={m.id}
              type="button"
              className="ficha"
              aria-pressed={m.id === materia.id}
              onClick={() => {
                setEscolhida(m.id)
                setSubtema(null)
              }}
            >
              {m.emoji} {m.nome}
            </button>
          ))}
          <button type="button" className="ficha" onClick={() => aoEditar(null)}>
            + Nova
          </button>
        </div>
      </div>
      {meus.length > 0 && (
        <div className="campo" role="group" aria-label="Subtema">
          <span>Subtema (opcional)</span>
          <div className="fichas">
            {meus.map((s) => (
              <button key={s.id} type="button" className="ficha" aria-pressed={s.id === subtema} onClick={() => setSubtema(s.id === subtema ? null : s.id)}>
                {s.nome}
              </button>
            ))}
          </div>
        </div>
      )}
      <Chave nome="Pomodoro" ajuda="Alterna foco e pausa" ligada={comPomodoro} aoMudar={setComPomodoro} />
      {comPomodoro && <Escolha legenda="Ritmo" valor={ritmo} aoMudar={setRitmo} opcoes={RITMOS} />}
      <button
        type="button"
        className="botao"
        onClick={() => {
          void iniciarFoco(banco, materia.id, meus.some((s) => s.id === subtema) ? subtema : null, comPomodoro ? RITMOS.find((r) => r.valor === ritmo)!.p : null)
          void navigator.storage?.persist?.()
        }}
      >
        Começar foco
      </button>
      <button type="button" className="botao texto pequeno" onClick={() => aoEditar(materia.id)}>
        Editar {materia.nome}
      </button>
    </section>
  )
}

function MapaDeHorarios({ sessoes }: { sessoes: SessaoFoco[] }) {
  const mapa = mapaDeHorarios(sessoes)
  const max = Math.max(...mapa.flat())
  if (max === 0) return <p className="suave">Aparece quando você usa o cronômetro. Tempo anotado à mão não tem horário.</p>
  return (
    <>
      <div className="mapa-horas">
        <span />
        {Array.from({ length: FAIXAS }, (_, h) => (
          <span key={h} className="mapa-hora" aria-hidden="true">
            {h % 3 === 0 ? `${h * 2}h` : ''}
          </span>
        ))}
        {mapa.map((linha, d) => [
          <span key={`n${d}`} className="mapa-dia">
            {SEMANA_CURTA[d]}
          </span>,
          ...linha.map((s, h) => (
            <span
              key={`${d}-${h}`}
              className="mapa-celula"
              role="img"
              aria-label={`${SEMANA_CURTA[d]}, das ${h * 2}h às ${h * 2 + 2}h: ${tempoCurto(s)}`}
              title={`${SEMANA_CURTA[d]}, das ${h * 2}h às ${h * 2 + 2}h: ${tempoCurto(s)}`}
              style={{ background: tomDaEscala(s / max) }}
            />
          )),
        ])}
      </div>
      <LegendaEscala de="0 min" ate={tempoCurto(max)} />
    </>
  )
}

export function Foco() {
  const hoje = useHoje()
  const [janela, setJanela] = useState<Janela>('semana')
  const [materia, setMateria] = useState<{ id: string | null } | null>(null)
  const [sessao, setSessao] = useState<{ id: string | null; nova?: boolean } | null>(null)
  const [limite, setLimite] = useState(20)
  const dados = useLiveQuery(async () => {
    const [materias, subtemas, sessoes, ativo] = await Promise.all([
      banco.materias.orderBy('ordem').toArray(),
      banco.subtemas.orderBy('ordem').toArray(),
      banco.sessoesFoco.toArray(),
      banco.focoAtivo.get('ativo'),
    ])
    return { materias, subtemas, sessoes, ativo }
  })
  if (!dados) return null
  const { subtemas, sessoes, ativo } = dados
  const ativas = dados.materias.filter((m) => m.arquivadaEm === null)
  const mat = new Map(dados.materias.map((m) => [m.id, m]))
  const sub = new Map(subtemas.map((s) => [s.id, s]))
  const j = JANELAS.find((x) => x.valor === janela)!
  const datas = janelas(janela, hoje)
  const doPeriodo = sessoes.filter((s) => s.dia >= datas.atual[0] && s.dia <= datas.atual[1])
  const agoraTotal = somarSegundos(sessoes, ...datas.atual)
  const antesTotal = somarSegundos(sessoes, ...datas.anterior)
  const comMeta = ativas.filter((m) => m.metaSemanal !== null)
  const linha = [...doPeriodo].sort((a, b) => b.dia.localeCompare(a.dia) || b.criadoEm - a.criadoEm)
  const arquivadas = dados.materias.filter((m) => m.arquivadaEm !== null)

  return (
    <>
      <header className="topo">
        <h1 className="titulo">Foco</h1>
        {ativas.length > 0 && (
          <button type="button" className="redondo destaque" aria-label="Anotar sessão à mão" onClick={() => setSessao({ id: null })}>
            <Icone nome="adicionar" />
          </button>
        )}
      </header>

      {ativo && mat.has(ativo.materiaId) ? (
        <Rodando
          ativo={ativo}
          materia={mat.get(ativo.materiaId)!}
          subtema={ativo.subtemaId ? sub.get(ativo.subtemaId) : undefined}
          aoConcluir={(id) => id && setSessao({ id, nova: true })}
        />
      ) : ativas.length > 0 ? (
        <Iniciar materias={ativas} subtemas={subtemas} aoEditar={(id) => setMateria({ id })} />
      ) : (
        <div className="vazio">
          <p className="vazio-titulo">No que você quer se concentrar?</p>
          <p>Crie uma matéria, com subtemas se quiser, e comece o cronômetro.</p>
          <button type="button" className="botao" onClick={() => setMateria({ id: null })}>
            Criar matéria
          </button>
        </div>
      )}

      {comMeta.length > 0 && (
        <section className="bloco">
          <h2 className="subtitulo">Metas da semana</h2>
          <ul className="barras">
            {comMeta.map((m) => {
              const feito = somarSegundos(sessoes.filter((s) => s.materiaId === m.id), inicioDaSemana(hoje), fimDaSemana(hoje))
              const f = feito / m.metaSemanal!
              return (
                <li key={m.id}>
                  <span className="barras-nome">
                    {m.emoji} {m.nome}
                  </span>
                  <span className="barras-valor">
                    {f >= 1 && <Icone nome="feito" tamanho={16} />} {tempoCurto(feito)} de {tempoCurto(m.metaSemanal!)}, {Math.floor(f * 100)}%
                  </span>
                  <span className="barras-trilho" aria-hidden="true">
                    <span style={{ width: `${Math.min(100, f * 100)}%` }} />
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {sessoes.length > 0 && (
        <>
          <div className="fichas" role="group" aria-label="Período">
            {JANELAS.map((x) => (
              <button key={x.valor} type="button" className="ficha" aria-pressed={x.valor === janela} onClick={() => setJanela(x.valor)}>
                {x.nome}
              </button>
            ))}
          </div>
          <section className="bloco">
            <h2 className="subtitulo">Tempo de foco</h2>
            <Barras
              itens={[
                { id: 'a', nome: j.atual, valor: agoraTotal, texto: tempoCurto(agoraTotal) },
                { id: 'b', nome: j.anterior, valor: antesTotal, texto: tempoCurto(antesTotal) },
              ]}
            />
          </section>
          {doPeriodo.length > 0 && (
            <>
              <section className="bloco">
                <h2 className="subtitulo">Por matéria</h2>
                <Barras
                  itens={porMateria(doPeriodo).map(({ materiaId, segundos }) => {
                    const m = mat.get(materiaId)
                    return {
                      id: materiaId,
                      nome: `${m?.emoji} ${m?.nome}`,
                      valor: segundos,
                      texto: `${tempoCurto(segundos)}, ${Math.round((segundos / agoraTotal) * 100)}%`,
                      cor: m && PALETA[m.cor].forte,
                    }
                  })}
                />
              </section>
              <section className="bloco">
                <h2 className="subtitulo">Horários</h2>
                <MapaDeHorarios sessoes={doPeriodo} />
              </section>
              <section className="bloco">
                <h2 className="subtitulo">Linha do tempo</h2>
                <ul className="registros">
                  {linha.slice(0, limite).map((s, i) => {
                    const m = mat.get(s.materiaId)
                    const primeiro = s.trechos[0]
                    const ultimo = s.trechos.at(-1)
                    return (
                      <li key={s.id} className="registro">
                        {linha[i - 1]?.dia !== s.dia && <p className="linha-dia">{dataCurta(s.dia)}</p>}
                        <div className="registro-linha">
                          <span className="ponto" style={{ background: m && PALETA[m.cor].forte }} aria-hidden="true" />
                          <span className="registro-texto">
                            <strong>{m?.nome}</strong>
                            {s.subtemaId && <span>{sub.get(s.subtemaId)?.nome}</span>}
                            <span className="suave">
                              {formatarTempo(s.segundos)}
                              {primeiro && ultimo ? `, das ${hora.format(primeiro.inicio)} às ${hora.format(ultimo.fim!)}` : ', anotado'}
                            </span>
                            {s.nota && <span className="registro-memo">{s.nota}</span>}
                          </span>
                          <button type="button" className="redondo" aria-label={`Editar sessão de ${m?.nome}`} onClick={() => setSessao({ id: s.id })}>
                            <Icone nome="editar" tamanho={20} />
                          </button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
                {linha.length > limite && (
                  <button type="button" className="botao claro" onClick={() => setLimite(limite + 50)}>
                    Mostrar mais
                  </button>
                )}
              </section>
            </>
          )}
        </>
      )}

      {arquivadas.length > 0 && (
        <details className="bloco ajuda">
          <summary>Matérias arquivadas</summary>
          <ul className="registros">
            {arquivadas.map((m) => (
              <li key={m.id} className="registro registro-linha">
                <span className="registro-texto">
                  {m.emoji} {m.nome}
                </span>
                <button type="button" className="botao claro pequeno" onClick={() => void banco.materias.update(m.id, { arquivadaEm: null })}>
                  Trazer de volta
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}

      {materia && (
        <FormMateria
          materia={dados.materias.find((m) => m.id === materia.id)}
          subtemas={subtemas.filter((s) => s.materiaId === materia.id)}
          aoFechar={() => setMateria(null)}
        />
      )}
      {/* Uma sessão recém-concluída só abre depois de chegar do banco, senão o formulário começaria vazio. */}
      {sessao && (sessao.id === null || sessoes.some((s) => s.id === sessao.id)) && (
        <FormSessao
          key={sessao.id}
          sessao={sessoes.find((s) => s.id === sessao.id)}
          recemConcluida={!!sessao.nova}
          materias={dados.materias}
          subtemas={subtemas}
          sessoes={sessoes}
          hoje={hoje}
          aoFechar={() => setSessao(null)}
        />
      )}
    </>
  )
}
