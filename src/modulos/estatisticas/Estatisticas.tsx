import { useMemo, useState } from 'react'
import { useDados, useHoje } from '../../app/ganchos'
import { dataCurta, diaDaSemana, diaPorExtenso, fimDoMes, inicioDoMes, mesEAno, nomeDoMes, type Dia } from '../../dominio/datas'
import { diasPerfeitos, janelas, mapaAnual, porcento, recorde, taxa, volume, type ItemHabito, type Janela } from '../../dominio/estatisticas'
import { formatarSequencia, formatarValor } from '../../dominio/formato'
import { conclusaoDoDia, sequenciaAtual, somaEntre, totaisPorDia } from '../../dominio/habitos'
import { Anel, Barras, Calendario, LegendaEscala, Numeros, tomDaEscala } from '../../ui/Graficos'
import { Voltar } from '../mais/Mais'
import { VerResumo } from './VerResumo'

export const JANELAS: { valor: Janela; nome: string; atual: string; anterior: string }[] = [
  { valor: 'semana', nome: 'Semana', atual: 'Esta semana', anterior: 'Semana passada, até o mesmo dia' },
  { valor: 'mes', nome: 'Mês', atual: 'Este mês', anterior: 'Mês passado, até o mesmo dia' },
  { valor: 'ano', nome: 'Ano', atual: 'Este ano', anterior: 'Ano passado, até o mesmo dia' },
]

const INICIO_DE_TUDO = '0001-01-01'
const pct = (n: number | null) => (n === null ? 'nada previsto' : `${n}%`)
const mesesDoAno = (ano: number) => Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, '0')}-01`)

function MapaDoAno({ itens, ano, hoje }: { itens: ItemHabito[]; ano: number; hoje: Dia }) {
  const mapa = useMemo(() => mapaAnual(itens, ano, hoje), [itens, ano, hoje])
  return (
    <div className="mapa-ano">
      {mesesDoAno(ano).map((m) => {
        const dias = mapa.filter((d) => d.dia.startsWith(m.slice(0, 7)))
        const cheios = dias.filter((d) => d.fracao !== null && d.fracao >= 1).length
        return (
          <div key={m} role="img" aria-label={`${nomeDoMes(m)}: ${cheios} ${cheios === 1 ? 'dia' : 'dias'} em 100%`}>
            <span className="mapa-nome">{nomeDoMes(m).slice(0, 3)}</span>
            <span className="mapa-mes">
              {dias.map((d, i) => (
                <span
                  key={d.dia}
                  title={d.fracao === null ? dataCurta(d.dia) : `${dataCurta(d.dia)}: ${Math.floor(d.fracao * 100)}%`}
                  className={d.fracao === null ? 'sem' : ''}
                  style={{
                    background: d.fracao === null ? undefined : tomDaEscala(d.fracao),
                    gridColumnStart: i === 0 ? diaDaSemana(d.dia) + 1 : undefined,
                  }}
                />
              ))}
            </span>
          </div>
        )
      })}
    </div>
  )
}

function NumerosDoHabito({ item, hoje, mes, cumprido }: { item: ItemHabito; hoje: Dia; mes: Dia; cumprido: number | null }) {
  const { habito, regras, totais } = item
  const s = sequenciaAtual(habito, regras, totais, hoje)
  const mensal = volume(item, mes, fimDoMes(mes), hoje)
  const total = volume(item, INICIO_DE_TUDO, hoje, hoje)
  const valor = (n: number) => formatarValor(habito, n)
  return (
    <Numeros
      itens={[
        { nome: 'Sequência atual', valor: formatarSequencia(s.total, s.unidade) },
        { nome: 'Recorde', valor: formatarSequencia(recorde(item, hoje), s.unidade) },
        { nome: `Cumprido em ${nomeDoMes(mes)}`, valor: pct(cumprido) },
        { nome: `Total em ${nomeDoMes(mes)}`, valor: valor(mensal.total), nota: `${valor(mensal.media)} por dia` },
        { nome: 'Total geral', valor: valor(total.total) },
        { nome: 'Média diária', valor: valor(total.media), nota: 'desde o início' },
      ]}
    />
  )
}

export function Estatisticas() {
  const hoje = useHoje()
  const dados = useDados()
  const [escolhido, setEscolhido] = useState<string | null>(null)
  const [mes, setMes] = useState(() => inicioDoMes(hoje))
  const [janela, setJanela] = useState<Janela>('semana')
  const [resumo, setResumo] = useState<'mes' | 'ano' | null>(null)

  const todos = useMemo<ItemHabito[]>(
    () =>
      (dados?.habitos ?? []).map((habito) => ({
        habito,
        regras: dados!.regras.filter((r) => r.habitoId === habito.id),
        totais: totaisPorDia(dados!.registros, habito.id),
      })),
    [dados],
  )
  const um = todos.find((i) => i.habito.id === escolhido)
  const itens = useMemo(() => (um ? [um] : todos), [um, todos])
  if (!dados) return null

  const ano = Number(mes.slice(0, 4))
  const fim = fimDoMes(mes)
  const nomeMes = nomeDoMes(mes)
  const perfeitos = diasPerfeitos(itens, INICIO_DE_TUDO, hoje, hoje)
  const doMes = taxa(itens, mes, fim, hoje)
  const meses = mesesDoAno(ano).filter((m) => m <= hoje)
  const ids = new Set(itens.map((i) => i.habito.id))
  const memos = dados.registros
    .filter((r) => r.memo && ids.has(r.habitoId) && r.dia >= mes && r.dia <= fim)
    .sort((a, b) => b.dia.localeCompare(a.dia) || b.criadoEm - a.criadoEm)
  const j = JANELAS.find((x) => x.valor === janela)!
  const datas = janelas(janela, hoje)
  const pares = [
    { nome: j.atual, de: datas.atual[0], ate: datas.atual[1] },
    { nome: j.anterior, de: datas.anterior[0], ate: datas.anterior[1] },
  ]

  return (
    <>
      <Voltar titulo="Estatísticas" />
      <div className="linha-botoes">
        <button type="button" className="botao claro pequeno" onClick={() => setResumo('mes')}>
          Resumo de {nomeMes}
        </button>
        <button type="button" className="botao claro pequeno" onClick={() => setResumo('ano')}>
          Retrospectiva de {ano}
        </button>
      </div>
      {todos.length === 0 ? (
        <div className="vazio">
          <p className="vazio-titulo">Seus números vão aparecer aqui</p>
          <p>Crie um hábito em Hoje e registre o primeiro dia.</p>
          <a className="botao" href="#/hoje">
            Ir para Hoje
          </a>
        </div>
      ) : (
        <>
          <div className="filtros" role="group" aria-label="Filtrar por hábito">
            <button type="button" className="ficha" aria-pressed={!um} onClick={() => setEscolhido(null)}>
              Geral
            </button>
            {todos.map(({ habito }) => (
              <button
                key={habito.id}
                type="button"
                className="ficha"
                aria-pressed={um?.habito.id === habito.id}
                onClick={() => setEscolhido(habito.id)}
              >
                {habito.emoji} {habito.nome}
              </button>
            ))}
          </div>

          <section className="bloco">
            {um ? (
              <NumerosDoHabito item={um} hoje={hoje} mes={mes} cumprido={porcento(doMes)} />
            ) : (
              <Numeros
                itens={[
                  { nome: 'Dias seguidos em 100%', valor: perfeitos.atual },
                  { nome: 'Recorde', valor: perfeitos.recorde },
                  { nome: 'Dias em 100% no total', valor: perfeitos.total },
                  { nome: `Cumprido em ${nomeMes}`, valor: pct(porcento(doMes)), nota: `${doMes.feitas} de ${doMes.previstas}` },
                ]}
              />
            )}
          </section>

          <section className="bloco">
            <Calendario
              mes={mes}
              aoMudar={setMes}
              limite={hoje}
              dia={(d) => {
                const f = d > hoje ? null : conclusaoDoDia(itens, d)
                return {
                  rotulo: `${diaPorExtenso(d)}${f === null ? '' : `, ${Math.floor(f * 100)}%`}`,
                  dentro: <Anel fracao={f} />,
                  classe: d === hoje ? 'hoje' : '',
                }
              }}
            />
          </section>

          <section className="bloco">
            <h2 className="subtitulo">Taxa por mês em {ano}</h2>
            <Barras
              maximo={100}
              itens={meses.map((m) => {
                const t = porcento(taxa(itens, m, fimDoMes(m), hoje))
                return { id: m, nome: nomeDoMes(m), valor: t ?? 0, texto: pct(t) }
              })}
            />
            <p className="suave">Só conta o que chegou a 100% da meta. Hoje entra quando for concluído.</p>
          </section>

          {um && (
            <section className="bloco">
              <h2 className="subtitulo">Volume por mês em {ano}</h2>
              <Barras
                itens={meses.map((m) => {
                  const v = somaEntre(um.totais, m, fimDoMes(m))
                  return { id: m, nome: nomeDoMes(m), valor: v, texto: formatarValor(um.habito, v) }
                })}
              />
            </section>
          )}

          <section className="bloco">
            <h2 className="subtitulo">{ano} dia a dia</h2>
            <MapaDoAno itens={itens} ano={ano} hoje={hoje} />
            <LegendaEscala de="0%" ate="100%" />
          </section>

          <section className="bloco">
            <h2 className="subtitulo">Comparar</h2>
            <div className="fichas" role="group" aria-label="Período da comparação">
              {JANELAS.map((x) => (
                <button key={x.valor} type="button" className="ficha" aria-pressed={x.valor === janela} onClick={() => setJanela(x.valor)}>
                  {x.nome}
                </button>
              ))}
            </div>
            <Barras
              maximo={100}
              itens={pares.map((p) => {
                const t = porcento(taxa(itens, p.de, p.ate, hoje))
                return { id: p.nome, nome: p.nome, valor: t ?? 0, texto: pct(t) }
              })}
            />
            {um && (
              <>
                <h3>Volume</h3>
                <Barras
                  itens={pares.map((p) => {
                    const v = somaEntre(um.totais, p.de, p.ate)
                    return { id: p.nome, nome: p.nome, valor: v, texto: formatarValor(um.habito, v) }
                  })}
                />
              </>
            )}
          </section>

          <section className="bloco">
            <h2 className="subtitulo">Memos de {mesEAno(mes)}</h2>
            {memos.length === 0 ? (
              <p className="suave">Nenhum memo neste mês.</p>
            ) : (
              <ul className="registros">
                {memos.map((r) => {
                  const h = dados.habitos.find((x) => x.id === r.habitoId)
                  return (
                    <li key={r.id} className="registro">
                      <span className="suave">
                        {dataCurta(r.dia)}, {h?.emoji} {h?.nome}
                      </span>
                      <p className="registro-memo">{r.memo}</p>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </>
      )}
      {resumo && (
        <VerResumo
          tipo={resumo}
          de={resumo === 'mes' ? mes : `${ano}-01-01`}
          ate={resumo === 'mes' ? fim : `${ano}-12-31`}
          hoje={hoje}
          aoFechar={() => setResumo(null)}
        />
      )}
    </>
  )
}
