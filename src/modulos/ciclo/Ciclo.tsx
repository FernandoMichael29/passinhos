import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useHoje } from '../../app/ganchos'
import { banco, novoId } from '../../banco/banco'
import { cicloDoDia, conferirCiclo, diaDoCiclo, historico, medias, previsoes, type Ciclo as TipoCiclo } from '../../dominio/ciclo'
import { dataCurta, diaPorExtenso, diaValido, diferencaDias, inicioDoMes, somarMeses, type Dia } from '../../dominio/datas'
import { Chave } from '../../ui/Campos'
import { Confirmar, Folha } from '../../ui/Folha'
import { Calendario, Numeros } from '../../ui/Graficos'
import { Voltar } from '../mais/Mais'

const dias = (n: number) => `${n} ${n === 1 ? 'dia' : 'dias'}`

function FormCiclo({ ciclo, inicial, ciclos, hoje, aoFechar }: { ciclo: TipoCiclo | undefined; inicial: Dia; ciclos: TipoCiclo[]; hoje: Dia; aoFechar: () => void }) {
  const [inicio, setInicio] = useState(ciclo?.inicio ?? inicial)
  const [terminou, setTerminou] = useState(ciclo ? ciclo.fim !== null : false)
  const [fim, setFim] = useState(ciclo?.fim ?? (inicio > hoje ? inicio : hoje))
  const [erro, setErro] = useState('')
  const [excluir, setExcluir] = useState(false)

  async function salvar() {
    if (!diaValido(inicio) || (terminou && !diaValido(fim))) return setErro('Escolha as datas.')
    const novo = { id: ciclo?.id ?? novoId(), inicio, fim: terminou ? fim : null, criadoEm: ciclo?.criadoEm ?? Date.now() }
    const problema = conferirCiclo(ciclos, novo, hoje)
    if (problema) return setErro(problema)
    try {
      await banco.ciclos.put(novo)
      void navigator.storage?.persist?.()
      aoFechar()
    } catch {
      setErro('Não foi possível salvar. Tente de novo.')
    }
  }

  return (
    <Folha titulo={ciclo ? 'Editar período' : 'Marcar menstruação'} aoFechar={aoFechar}>
      <form
        className="form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          void salvar()
        }}
      >
        <section className="bloco">
          <label className="campo">
            <span>Primeiro dia</span>
            <input type="date" max={hoje} value={inicio} onChange={(e) => setInicio(e.target.value)} />
          </label>
          <Chave nome="Já terminou" ligada={terminou} aoMudar={setTerminou} />
          {terminou && (
            <label className="campo">
              <span>Último dia</span>
              <input type="date" max={hoje} value={fim} onChange={(e) => setFim(e.target.value)} />
            </label>
          )}
        </section>
        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}
        <button type="submit" className="botao grande">
          Salvar
        </button>
        {ciclo && (
          <button type="button" className="botao texto perigo-texto" onClick={() => setExcluir(true)}>
            Apagar período
          </button>
        )}
      </form>
      {excluir && ciclo && (
        <Confirmar
          titulo="Apagar período?"
          texto={<p>O período que começou em {dataCurta(ciclo.inicio)} sai do histórico e das médias. Não dá para desfazer.</p>}
          confirmar="Apagar"
          perigo
          aoCancelar={() => setExcluir(false)}
          aoConfirmar={() => void banco.ciclos.delete(ciclo.id).then(aoFechar)}
        />
      )}
    </Folha>
  )
}

export function Ciclo() {
  const hoje = useHoje()
  const [mes, setMes] = useState(() => inicioDoMes(hoje))
  const [form, setForm] = useState<{ id: string | null; dia: Dia } | null>(null)
  const ciclos = useLiveQuery(() => banco.ciclos.toArray())
  if (!ciclos) return null

  const h = historico(ciclos)
  const m = medias(ciclos)
  const futuras = previsoes(ciclos, 6)
  const proxima = futuras[0]
  const aberto = h.at(-1)?.ciclo.fim === null ? h.at(-1)!.ciclo : undefined
  const hojeEm = cicloDoDia(ciclos, hoje, hoje)
  const doCiclo = diaDoCiclo(ciclos, hoje)
  const falta = proxima ? diferencaDias(hoje, proxima.inicio) : 0
  const maior = Math.max(m.ciclo, ...h.map((c) => c.duracao ?? 0), doCiclo ?? 0)

  return (
    <>
      <Voltar titulo="Ciclo" />
      <section className="bloco ciclo-status">
        {doCiclo === null ? (
          <p>Marque o primeiro dia da sua última menstruação para começar.</p>
        ) : (
          <>
            <p className="resumo-valor">Dia {doCiclo} do ciclo</p>
            {aberto && <p>Menstruação desde {dataCurta(aberto.inicio)}</p>}
            {proxima && (
              <p>
                {falta > 0
                  ? `Próxima prevista para ${dataCurta(proxima.inicio)}, em cerca de ${dias(falta)}`
                  : falta === 0
                    ? 'A previsão é que comece hoje'
                    : `A estimativa era ${dataCurta(proxima.inicio)}, há ${dias(-falta)}`}
              </p>
            )}
          </>
        )}
        {aberto ? (
          <button type="button" className="botao" onClick={() => void banco.ciclos.update(aberto.id, { fim: hoje })}>
            Terminou hoje
          </button>
        ) : (
          !hojeEm && (
            <button
              type="button"
              className="botao"
              onClick={() => {
                void banco.ciclos.add({ id: novoId(), inicio: hoje, fim: null, criadoEm: Date.now() })
                void navigator.storage?.persist?.()
              }}
            >
              Começou hoje
            </button>
          )
        )}
        <button type="button" className="botao claro" onClick={() => setForm({ id: null, dia: hoje })}>
          Marcar outras datas
        </button>
      </section>

      <section className="bloco">
        <Calendario
          mes={mes}
          aoMudar={setMes}
          limite={somarMeses(inicioDoMes(hoje), 6)}
          dia={(d) => {
            const marcado = cicloDoDia(ciclos, d, hoje)
            const previsto = !marcado && d >= hoje && futuras.some((p) => d >= p.inicio && d <= p.fim)
            return {
              classe: `${marcado ? 'fluxo' : previsto ? 'previsto' : ''} ${d === hoje ? 'hoje' : ''}`,
              rotulo: `${diaPorExtenso(d)}${marcado ? ', menstruação' : previsto ? ', previsão' : ''}`,
              inativo: d > hoje,
            }
          }}
          aoTocar={(d) => setForm({ id: cicloDoDia(ciclos, d, hoje)?.id ?? null, dia: d })}
        />
        <p className="legenda-ciclo suave">
          <span className="fluxo" /> Menstruação <span className="previsto" /> Previsão
        </p>
        <p className="suave">Toque em um dia para marcar ou corrigir.</p>
      </section>

      <p className="aviso">
        A previsão é só uma estimativa pela média dos seus ciclos. <strong>Não serve como método contraceptivo</strong> nem para saber os dias férteis.
      </p>

      {h.length > 0 && (
        <>
          <section className="bloco">
            <h2 className="subtitulo">Médias</h2>
            <Numeros
              itens={[
                { nome: 'Duração do ciclo', valor: dias(m.ciclo), nota: m.base ? `de ${m.menor} a ${m.maior} dias` : 'valor comum, até ter dois ciclos' },
                { nome: 'Menstruação', valor: dias(m.menstruacao), nota: h.some((c) => c.menstruacao) ? undefined : 'valor comum, até ter dados' },
              ]}
            />
            <p className="suave">
              {m.base ? `Calculadas com ${m.base === 1 ? 'o último ciclo completo' : `os últimos ${m.base} ciclos completos`}. ` : ''}
              Intervalos com menos de 15 ou mais de 60 dias ficam fora da média.
            </p>
          </section>
          <section className="bloco">
            <h2 className="subtitulo">Histórico</h2>
            <ul className="ciclos">
              {[...h].reverse().map(({ ciclo, duracao, menstruacao }) => {
                const total = duracao ?? doCiclo ?? 1
                const fluxo = menstruacao ?? diferencaDias(ciclo.inicio, hoje) + 1
                return (
                  <li key={ciclo.id}>
                    <button type="button" onClick={() => setForm({ id: ciclo.id, dia: ciclo.inicio })}>
                      <span className="barras-nome">{dataCurta(ciclo.inicio)}</span>
                      <span className="barras-valor">{duracao === null ? `atual, dia ${doCiclo}` : dias(duracao)}</span>
                      <span className="ciclo-trilho" aria-hidden="true">
                        <span style={{ width: `${(total / maior) * 100}%` }}>
                          <span style={{ width: `${Math.min(100, (fluxo / total) * 100)}%` }} />
                        </span>
                      </span>
                      <span className="suave">Menstruação: {menstruacao === null ? 'em andamento' : dias(menstruacao)}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        </>
      )}
      {form && (
        <FormCiclo ciclo={ciclos.find((c) => c.id === form.id)} inicial={form.dia} ciclos={ciclos} hoje={hoje} aoFechar={() => setForm(null)} />
      )}
    </>
  )
}
