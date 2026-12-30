import { useState } from 'react'
import { adicionarPasso, apagarMovimento, movimentar, SaldoInsuficiente } from '../../banco/acoesMetas'
import { banco } from '../../banco/banco'
import { diaDoMes, type Dia } from '../../dominio/datas'
import {
  formatarCentavos,
  lerCentavos,
  progressoDaMeta,
  somarCentavos,
  type Deposito,
  type Meta,
  type PassoMeta,
} from '../../dominio/metas'
import { varsDaCor } from '../../ui/cores'
import { Confirmar } from '../../ui/Folha'
import { Icone } from '../../ui/Icone'

const dataCurta = (dia: Dia) =>
  `${diaDoMes(dia)} de ${new Intl.DateTimeFormat('pt-BR', { month: 'short', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${dia}T00:00:00Z`))
    .replace(/^de /, '')}`

function Passo({ passo }: { passo: PassoMeta }) {
  const [editando, setEditando] = useState(false)
  const [texto, setTexto] = useState(passo.texto)
  if (editando) {
    return (
      <li className="passo">
        <form
          className="linha-campos"
          onSubmit={(e) => {
            e.preventDefault()
            if (texto.trim()) void banco.passosMeta.update(passo.id, { texto: texto.trim() })
            setEditando(false)
          }}
        >
          <input aria-label="Texto do passo" value={texto} maxLength={200} autoFocus onChange={(e) => setTexto(e.target.value)} />
          <button type="submit" className="redondo" aria-label="Salvar passo">
            <Icone nome="feito" />
          </button>
          <button type="button" className="redondo" aria-label="Apagar passo" onClick={() => void banco.passosMeta.delete(passo.id)}>
            <Icone nome="lixeira" tamanho={20} />
          </button>
        </form>
      </li>
    )
  }
  return (
    <li className="passo">
      <label className="passo-marca">
        <input
          type="checkbox"
          checked={passo.feitoEm !== null}
          onChange={(e) => void banco.passosMeta.update(passo.id, { feitoEm: e.target.checked ? Date.now() : null })}
        />
        <span>{passo.texto}</span>
      </label>
      <button
        type="button"
        className="redondo"
        aria-label={`Editar passo ${passo.texto}`}
        onClick={() => {
          setTexto(passo.texto)
          setEditando(true)
        }}
      >
        <Icone nome="editar" tamanho={20} />
      </button>
    </li>
  )
}

function Plano({ meta, passos }: { meta: Meta; passos: PassoMeta[] }) {
  const [novo, setNovo] = useState('')
  return (
    <section className="meta-parte">
      <h3>Plano de ação</h3>
      {passos.length > 0 && (
        <ul>
          {passos.map((p) => (
            <Passo key={p.id} passo={p} />
          ))}
        </ul>
      )}
      <form
        className="linha-campos"
        onSubmit={(e) => {
          e.preventDefault()
          if (!novo.trim()) return
          void adicionarPasso(banco, meta.id, novo.trim())
          setNovo('')
        }}
      >
        <input aria-label="Novo passo" placeholder="Novo passo" value={novo} maxLength={200} autoComplete="off" onChange={(e) => setNovo(e.target.value)} />
        <button type="submit" className="redondo destaque" aria-label="Adicionar passo">
          <Icone nome="adicionar" />
        </button>
      </form>
    </section>
  )
}

function Cofrinho({ meta, depositos, hoje }: { meta: Meta; depositos: Deposito[]; hoje: Dia }) {
  const [valor, setValor] = useState('')
  const [nota, setNota] = useState('')
  const [erro, setErro] = useState('')
  const [apagar, setApagar] = useState<Deposito | null>(null)
  const saldo = somarCentavos(depositos)
  const falta = (meta.alvoCentavos ?? 0) - saldo

  async function mover(sinal: 1 | -1) {
    const centavos = lerCentavos(valor)
    if (centavos === null || centavos <= 0) return setErro('Digite um valor maior que zero.')
    try {
      await movimentar(banco, meta.id, centavos * sinal, hoje, nota.trim())
      setValor('')
      setNota('')
      setErro('')
    } catch (e) {
      setErro(e instanceof SaldoInsuficiente ? `Só há ${formatarCentavos(saldo)} no cofrinho.` : 'Não foi possível salvar. Tente de novo.')
    }
  }

  return (
    <section className="meta-parte">
      <h3>Cofrinho</h3>
      <p>{falta > 0 ? `Faltam ${formatarCentavos(falta)}` : falta < 0 ? `${formatarCentavos(-falta)} além do alvo` : 'Valor alvo alcançado'}</p>
      <form
        className="form-valor"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          void mover(1)
        }}
      >
        <div className="linha-campos">
          <label className="campo">
            <span>Valor (R$)</span>
            <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} />
          </label>
          <label className="campo">
            <span>Nota (opcional)</span>
            <input value={nota} maxLength={80} autoComplete="off" onChange={(e) => setNota(e.target.value)} />
          </label>
        </div>
        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}
        <div className="linha-botoes">
          <button type="submit" className="botao">
            Guardar
          </button>
          <button type="button" className="botao claro" onClick={() => void mover(-1)}>
            Retirar
          </button>
        </div>
      </form>
      {depositos.length > 0 && (
        <ul className="registros">
          {[...depositos]
            .sort((a, b) => b.criadoEm - a.criadoEm)
            .map((d) => (
              <li key={d.id} className="registro registro-linha">
                <span className="registro-texto">
                  <strong>
                    {d.centavos < 0 ? '−' : '+'} {formatarCentavos(Math.abs(d.centavos))}
                  </strong>
                  <span className="suave">{dataCurta(d.dia)}</span>
                  {d.nota && <span className="registro-memo">{d.nota}</span>}
                </span>
                <button type="button" className="redondo" aria-label="Apagar lançamento" onClick={() => setApagar(d)}>
                  <Icone nome="lixeira" tamanho={20} />
                </button>
              </li>
            ))}
        </ul>
      )}
      {apagar && (
        <Confirmar
          titulo="Apagar lançamento?"
          texto={<p>{formatarCentavos(Math.abs(apagar.centavos))} sai do histórico e o saldo é refeito. Não dá para desfazer.</p>}
          confirmar="Apagar"
          perigo
          aoCancelar={() => setApagar(null)}
          aoConfirmar={() => {
            setApagar(null)
            apagarMovimento(banco, apagar.id).then(
              () => setErro(''),
              () => setErro('Apagar este depósito deixaria o saldo negativo. Apague antes a retirada.'),
            )
          }}
        />
      )}
    </section>
  )
}

export function CartaoMeta({
  meta,
  passos,
  depositos,
  hoje,
  aberta,
  aoAlternar,
  aoEditar,
}: {
  meta: Meta
  passos: PassoMeta[]
  depositos: Deposito[]
  hoje: Dia
  aberta: boolean
  aoAlternar: () => void
  aoEditar: () => void
}) {
  const p = progressoDaMeta(meta, passos, depositos)
  const feitos = passos.filter((x) => x.feitoEm !== null).length
  const resumo = [
    meta.tipo === 'financeira' && `${formatarCentavos(somarCentavos(depositos))} de ${formatarCentavos(meta.alvoCentavos ?? 0)}`,
    passos.length > 0 ? `${feitos} de ${passos.length} ${passos.length === 1 ? 'passo' : 'passos'}` : meta.tipo === 'plano' && 'Sem plano de ação',
  ].filter(Boolean)
  const atrasada = !p.completa && meta.prazo !== null && meta.prazo < hoje

  return (
    <li className={p.completa ? 'meta completo' : 'meta'} style={varsDaCor(meta.cor)}>
      <button type="button" className="meta-topo" aria-expanded={aberta} onClick={aoAlternar}>
        <span className="cartao-emoji" aria-hidden="true">
          {meta.emoji}
        </span>
        <span className="cartao-texto">
          <span className="cartao-nome">{meta.nome}</span>
          <span className="cartao-valor">{resumo.join(', ')}</span>
          <span className="cartao-info">
            {p.completa ? (
              <span className="selo">
                <Icone nome="feito" tamanho={14} />
                Concluída
              </span>
            ) : (
              <span>{p.porcento}%</span>
            )}
            {meta.prazo && <span>{atrasada ? `Prazo passou em ${dataCurta(meta.prazo)}` : `Até ${dataCurta(meta.prazo)}`}</span>}
          </span>
        </span>
        <Icone nome={aberta ? 'subir' : 'descer'} />
      </button>
      <div className="barra meta-barra" role="progressbar" aria-label={`Progresso de ${meta.nome}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={p.porcento}>
        <span style={{ transform: `scaleX(${p.fracao})` }} />
      </div>
      {aberta && (
        <div className="meta-corpo">
          {meta.descricao && <p className="registro-memo">{meta.descricao}</p>}
          {meta.tipo === 'financeira' && <Cofrinho meta={meta} depositos={depositos} hoje={hoje} />}
          <Plano meta={meta} passos={passos} />
          <div className="linha-botoes">
            {meta.tipo === 'plano' && passos.length === 0 && (
              <button
                type="button"
                className="botao claro"
                onClick={() => void banco.metas.update(meta.id, { concluidaEm: meta.concluidaEm === null ? Date.now() : null })}
              >
                {meta.concluidaEm === null ? 'Marcar como concluída' : 'Reabrir meta'}
              </button>
            )}
            <button type="button" className="botao texto" onClick={aoEditar}>
              Editar meta
            </button>
          </div>
        </div>
      )}
    </li>
  )
}
