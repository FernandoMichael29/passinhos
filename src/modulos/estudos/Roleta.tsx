import { useEffect, useRef, useState } from 'react'
import { sortear, type Tema } from '../../dominio/estudos'
import { CORES } from '../../dominio/tipos'
import { PALETA } from '../../ui/cores'

const GIRO_MS = 4200
const ponto = (graus: number, r: number) => {
  const a = ((graus - 90) * Math.PI) / 180
  return `${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`
}
const cortar = (t: string) => (t.length > 17 ? `${t.slice(0, 16).trimEnd()}…` : t)

/** Roda com os temas sorteados. O vencedor é definido antes do giro; a animação só leva até ele. */
export function Roleta({ temas, vistos, evitar, aoSair }: { temas: Tema[]; vistos: ReadonlySet<string>; evitar: string | null; aoSair: (t: Tema) => void }) {
  const [fatias, setFatias] = useState(() => sortear(temas, vistos, evitar)?.fatias ?? [])
  const [angulo, setAngulo] = useState(0)
  const [girando, setGirando] = useState(false)
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(espera.current), [])

  function girar() {
    const s = sortear(temas, vistos, evitar)
    if (!s) return
    const passo = 360 / s.fatias.length
    const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches
    setFatias(s.fatias)
    setGirando(true)
    // Para com o meio da fatia vencedora no ponteiro, em cima, com uma folga para parecer natural.
    const alvo = 360 - (s.vencedor + 0.5) * passo + (Math.random() - 0.5) * passo * 0.6
    setAngulo((a) => a - (a % 360) + 360 * 5 + alvo)
    espera.current = setTimeout(
      () => {
        setGirando(false)
        aoSair(s.fatias[s.vencedor]!)
      },
      calmo ? 0 : GIRO_MS + 250,
    )
  }

  const passo = 360 / fatias.length
  return (
    <div className="roleta">
      <span className="roleta-ponteiro" aria-hidden="true" />
      <svg viewBox="-104 -104 208 208" aria-hidden="true" style={{ transform: `rotate(${angulo}deg)`, transition: `transform ${GIRO_MS}ms cubic-bezier(0.12, 0.7, 0.1, 1)` }}>
        <circle r="103" fill="#fffdf8" />
        {fatias.map((t, i) => {
          const meio = (i + 0.5) * passo
          return (
            <g key={t.id}>
              {fatias.length === 1 ? (
                <circle r="99" fill={PALETA[CORES[0]].fundo} />
              ) : (
                <path
                  d={`M0 0 L${ponto(i * passo, 99)} A99 99 0 ${passo > 180 ? 1 : 0} 1 ${ponto((i + 1) * passo, 99)} Z`}
                  fill={PALETA[CORES[i % CORES.length]!].forte}
                  stroke="#fffdf8"
                  strokeWidth="1.5"
                />
              )}
              <text transform={`rotate(${meio - 90}) translate(94 0)`} textAnchor="end" dominantBaseline="central">
                {cortar(t.titulo)}
              </text>
            </g>
          )
        })}
        <circle r="13" fill="#fffdf8" />
        <circle r="6" fill="#5c7057" />
      </svg>
      <button type="button" className="botao" disabled={girando || fatias.length === 0} onClick={girar}>
        {girando ? 'Girando…' : evitar ? 'Girar de novo' : 'Girar a roleta'}
      </button>
    </div>
  )
}
