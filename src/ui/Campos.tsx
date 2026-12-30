import type { ReactNode } from 'react'
import { CORES, type Cor } from '../dominio/tipos'
import { PALETA } from './cores'
import { Icone } from './Icone'

const EMOJIS = ['🌷', '💧', '📖', '📚', '🏠', '🍎', '🧘‍♀️', '🏃‍♀️', '😴', '💊', '✍️', '🎧']

/** Último símbolo digitado, sem partir emojis compostos. */
const ultimoSimbolo = (t: string): string =>
  [...new Intl.Segmenter('pt-BR', { granularity: 'grapheme' }).segment(t.trim())].at(-1)?.segment ?? ''

export function Escolha<T extends string>({
  legenda,
  opcoes,
  valor,
  aoMudar,
}: {
  legenda: string
  opcoes: readonly { valor: T; nome: string }[]
  valor: T
  aoMudar: (v: T) => void
}) {
  return (
    <div className="campo" role="group" aria-label={legenda}>
      <span>{legenda}</span>
      <div className="fichas">
        {opcoes.map((o) => (
          <button key={o.valor} type="button" className="ficha" aria-pressed={o.valor === valor} onClick={() => aoMudar(o.valor)}>
            {o.nome}
          </button>
        ))}
      </div>
    </div>
  )
}

export function Chave({ nome, ligada, aoMudar, ajuda }: { nome: string; ligada: boolean; aoMudar: (v: boolean) => void; ajuda?: ReactNode }) {
  return (
    <label className="chave">
      <span>
        {nome}
        {ajuda && <small>{ajuda}</small>}
      </span>
      <input type="checkbox" role="switch" checked={ligada} onChange={(e) => aoMudar(e.target.checked)} />
    </label>
  )
}

export function CampoEmoji({ valor, aoMudar, sugestoes = EMOJIS }: { valor: string; aoMudar: (v: string) => void; sugestoes?: string[] }) {
  return (
    <div className="campo">
      <label htmlFor="emoji">Emoji</label>
      <div className="fichas">
        <input id="emoji" className="emoji-campo" value={valor} autoComplete="off" onChange={(e) => aoMudar(ultimoSimbolo(e.target.value))} />
        {sugestoes.map((e) => (
          <button key={e} type="button" className="ficha emoji" aria-label={`Usar ${e}`} aria-pressed={valor === e} onClick={() => aoMudar(e)}>
            {e}
          </button>
        ))}
      </div>
    </div>
  )
}

export function CampoCor({ valor, aoMudar }: { valor: Cor; aoMudar: (v: Cor) => void }) {
  return (
    <div className="campo" role="group" aria-label="Cor">
      <span>Cor</span>
      <div className="fichas">
        {CORES.map((c) => (
          <button
            key={c}
            type="button"
            className="cor"
            aria-label={PALETA[c].nome}
            aria-pressed={valor === c}
            style={{ background: PALETA[c].forte }}
            onClick={() => aoMudar(c)}
          >
            {valor === c && <Icone nome="feito" />}
          </button>
        ))}
      </div>
    </div>
  )
}
