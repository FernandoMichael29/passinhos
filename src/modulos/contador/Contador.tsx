import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useAgora } from '../../app/ganchos'
import { banco } from '../../banco/banco'
import { diaPorExtenso } from '../../dominio/datas'
import { contar, type Contagem, type Evento } from '../../dominio/eventos'
import { formatarNumero } from '../../dominio/formato'
import { varsDaCor } from '../../ui/cores'
import { Icone } from '../../ui/Icone'
import { Voltar } from '../mais/Mais'
import { FormEvento } from './FormEvento'

const conta = (n: number, um: string, varios: string) => `${formatarNumero(n)} ${n === 1 ? um : varios}`
const dois = (n: number) => String(n).padStart(2, '0')

function Tempo({ evento, c }: { evento: Evento; c: Contagem }) {
  const p = c.partes
  if (c.situacao === 'hoje') {
    return (
      <>
        <p className="evento-hoje">É hoje!</p>
        {evento.hora && <p>Às {evento.hora}</p>}
      </>
    )
  }
  const passou = c.situacao === 'passou'
  if (passou && !evento.seguirContando) return <p className="evento-numero">Já aconteceu</p>
  const corridos = conta(c.corridos, 'dia corrido', 'dias corridos')
  if (evento.modo === 'resumido') {
    return (
      <p>
        {passou ? 'Já se passaram' : c.corridos === 1 ? 'Falta' : 'Faltam'} <span className="evento-numero">{conta(c.corridos, 'dia', 'dias')}</span>
      </p>
    )
  }
  const grandes = [
    p.anos > 0 && conta(p.anos, 'ano', 'anos'),
    p.meses > 0 && conta(p.meses, 'mês', 'meses'),
    (p.dias > 0 || p.anos + p.meses === 0) && conta(p.dias, 'dia', 'dias'),
  ].filter((x) => x !== false)
  return (
    <>
      <p>{passou ? 'Já se passaram' : 'Faltam'}</p>
      <p className="evento-numero">{new Intl.ListFormat('pt-BR').format(grandes)}</p>
      <p className="evento-relogio" role="timer">
        {dois(p.horas)}:{dois(p.minutos)}:{dois(p.segundos)}
      </p>
      <p>{corridos}</p>
    </>
  )
}

export function Contador() {
  const [form, setForm] = useState<{ id: string | null } | null>(null)
  const eventos = useLiveQuery(() => banco.eventos.toArray())
  const agora = new Date(useAgora(true))
  if (!eventos) return null
  const itens = eventos
    .filter((e) => e.arquivadoEm === null)
    .map((evento) => ({ evento, c: contar(evento, agora) }))
    // Primeiro hoje e os próximos; depois os que já passaram, do mais recente para o mais antigo.
    .sort((a, b) => Number(a.c.situacao === 'passou') - Number(b.c.situacao === 'passou') || a.c.corridos - b.c.corridos)
  const arquivados = eventos.filter((e) => e.arquivadoEm !== null)

  return (
    <>
      <Voltar titulo="Contador de Dias">
        <button type="button" className="redondo destaque" aria-label="Novo evento" onClick={() => setForm({ id: null })}>
          <Icone nome="adicionar" />
        </button>
      </Voltar>
      {itens.length === 0 ? (
        <div className="vazio">
          <p className="vazio-titulo">Qual data você está esperando?</p>
          <p>Uma viagem, um aniversário, um dia especial. A contagem fica aqui.</p>
          <button type="button" className="botao" onClick={() => setForm({ id: null })}>
            Criar evento
          </button>
        </div>
      ) : (
        <ul className="cartoes">
          {itens.map(({ evento, c }) => (
            <li key={evento.id} className={c.situacao === 'hoje' ? 'evento e-hoje' : 'evento'} style={varsDaCor(evento.cor)}>
              {evento.foto && <img className="evento-foto" src={evento.foto} alt="" />}
              <div className="evento-topo">
                <span className="cartao-emoji" aria-hidden="true">
                  {evento.emoji}
                </span>
                <span className="cartao-texto">
                  <strong className="cartao-nome">{evento.nome}</strong>
                  {evento.categoria && <span className="cartao-valor">{evento.categoria}</span>}
                </span>
                <button type="button" className="redondo" aria-label={`Editar ${evento.nome}`} onClick={() => setForm({ id: evento.id })}>
                  <Icone nome="editar" tamanho={20} />
                </button>
              </div>
              <div className="evento-corpo">
                <Tempo evento={evento} c={c} />
                <p className="evento-data">
                  {diaPorExtenso(c.data)} de {c.data.slice(0, 4)}
                  {evento.hora && c.situacao !== 'hoje' && `, ${evento.hora}`}
                  {evento.repeticao !== 'nunca' && `. Repete todo ${evento.repeticao === 'mensal' ? 'mês' : 'ano'}`}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
      {arquivados.length > 0 && (
        <details className="bloco ajuda">
          <summary>Arquivados</summary>
          <ul className="registros">
            {arquivados.map((e) => (
              <li key={e.id} className="registro registro-linha">
                <span className="registro-texto">
                  {e.emoji} {e.nome}
                </span>
                <button type="button" className="botao claro pequeno" onClick={() => void banco.eventos.update(e.id, { arquivadoEm: null })}>
                  Trazer de volta
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
      {form && <FormEvento evento={eventos.find((e) => e.id === form.id)} aoFechar={() => setForm(null)} />}
    </>
  )
}
