import { useRef, useState } from 'react'
import { Folha } from './Folha'

export interface Slide {
  id: string
  emoji: string
  antes: string
  valor: string
  depois: string
}

/** Telas deslizáveis, uma informação por vez. Também dá para usar os botões. */
export function Slides({ titulo, slides, aoFechar }: { titulo: string; slides: Slide[]; aoFechar: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [atual, setAtual] = useState(0)
  const ir = (n: number) => {
    const el = ref.current!
    const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollTo({ left: n * el.clientWidth, behavior: calmo ? 'auto' : 'smooth' })
  }
  const ultimo = atual >= slides.length - 1
  return (
    <Folha titulo={titulo} aoFechar={aoFechar}>
      <div
        ref={ref}
        className="slides"
        tabIndex={0}
        role="group"
        aria-label="Deslize para o lado"
        onScroll={(e) => setAtual(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
      >
        {slides.map((s, i) => (
          <section key={s.id} className={`slide tom-${i % 4}`} aria-label={`${i + 1} de ${slides.length}`}>
            <span className="slide-emoji" aria-hidden="true">
              {s.emoji}
            </span>
            {s.antes && <p>{s.antes}</p>}
            <p className="slide-valor">{s.valor}</p>
            {s.depois && <p>{s.depois}</p>}
          </section>
        ))}
      </div>
      <div className="slides-pontos" aria-hidden="true">
        {slides.map((s, i) => (
          <span key={s.id} className={i === atual ? 'atual' : ''} />
        ))}
      </div>
      <div className="linha-botoes">
        <button type="button" className="botao claro" disabled={atual === 0} onClick={() => ir(atual - 1)}>
          Voltar
        </button>
        <button type="button" className="botao" onClick={() => (ultimo ? aoFechar() : ir(atual + 1))}>
          {ultimo ? 'Fechar' : 'Próxima'}
        </button>
      </div>
    </Folha>
  )
}
