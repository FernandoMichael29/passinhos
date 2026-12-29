import { useEffect, useRef, type ReactNode } from 'react'
import { Icone } from './Icone'

/** Painel que sobe por cima da tela. Usa <dialog>, que já prende o foco e fecha com Esc. */
export function Folha({
  titulo,
  aoFechar,
  children,
  acao,
}: {
  titulo: string
  aoFechar: () => void
  children: ReactNode
  acao?: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className="folha"
      aria-label={titulo}
      onCancel={(e) => {
        e.preventDefault()
        aoFechar()
      }}
    >
      <header className="folha-topo">
        <button type="button" className="redondo" aria-label="Fechar" onClick={aoFechar}>
          <Icone nome="fechar" />
        </button>
        <h2>{titulo}</h2>
        <span className="folha-acao">{acao}</span>
      </header>
      <div className="folha-corpo">{children}</div>
    </dialog>
  )
}

export function Confirmar({
  titulo,
  texto,
  confirmar,
  perigo = false,
  aoConfirmar,
  aoCancelar,
}: {
  titulo: string
  texto: ReactNode
  confirmar: string
  perigo?: boolean
  aoConfirmar: () => void
  aoCancelar: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className="confirmar"
      aria-label={titulo}
      onCancel={(e) => {
        e.preventDefault()
        aoCancelar()
      }}
    >
      <h2>{titulo}</h2>
      <div className="confirmar-texto">{texto}</div>
      <div className="confirmar-botoes">
        <button type="button" className="botao claro" onClick={aoCancelar}>
          Cancelar
        </button>
        <button type="button" className={`botao ${perigo ? 'perigo' : ''}`} onClick={aoConfirmar}>
          {confirmar}
        </button>
      </div>
    </dialog>
  )
}
