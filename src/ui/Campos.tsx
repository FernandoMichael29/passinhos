import { useState, type ReactNode } from 'react'
import { lerNumero } from '../dominio/formato'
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

/** Duração em horas e minutos. Devolve segundos, ou `null` se algo não for número. */
export function CampoDuracao({
  legenda,
  segundos,
  comSegundos = false,
  aoMudar,
}: {
  legenda: string
  /** Valor inicial. */
  segundos: number
  comSegundos?: boolean
  aoMudar: (segundos: number | null) => void
}) {
  const [partes, setPartes] = useState(() =>
    [Math.floor(segundos / 3600), Math.floor((segundos % 3600) / 60), segundos % 60].map((n) => (segundos ? String(n) : '')),
  )
  return (
    <div className="campo" role="group" aria-label={legenda}>
      <span>{legenda}</span>
      <div className="linha-campos">
        {['Horas', 'Minutos', 'Segundos'].slice(0, comSegundos ? 3 : 2).map((nome, i) => (
          <label key={nome} className="campo">
            <span>{nome}</span>
            <input
              inputMode="numeric"
              placeholder="0"
              value={partes[i]}
              onChange={(e) => {
                const novas = partes.map((p, x) => (x === i ? e.target.value : p))
                setPartes(novas)
                const n = novas.map((p) => (p.trim() === '' ? 0 : lerNumero(p)))
                aoMudar(n.includes(null) ? null : Math.round(n[0]! * 3600 + n[1]! * 60 + (comSegundos ? n[2]! : 0)))
              }}
            />
          </label>
        ))}
      </div>
    </div>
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
