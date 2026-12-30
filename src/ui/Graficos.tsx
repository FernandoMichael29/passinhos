import type { ReactNode } from 'react'
import { diaDaSemana, diaDoMes, fimDoMes, inicioDoMes, intervalo, mesEAno, SEMANA_CURTA, somarMeses, type Dia } from '../dominio/datas'
import { Icone } from './Icone'

export function Anel({ fracao }: { fracao: number | null }) {
  const volta = 2 * Math.PI * 17
  const f = Math.min(1, fracao ?? 0)
  return (
    <svg className={f >= 1 ? 'anel cheio' : 'anel'} viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="17" className="anel-fundo" />
      {f > 0 && (
        <circle cx="20" cy="20" r="17" className="anel-valor" strokeDasharray={`${volta * f} ${volta}`} transform="rotate(-90 20 20)" />
      )}
    </svg>
  )
}

/** Números de destaque, dois por linha. */
export function Numeros({ itens }: { itens: { nome: string; valor: ReactNode; nota?: string }[] }) {
  return (
    <dl className="numeros">
      {itens.map((i) => (
        <div key={i.nome}>
          <dt>{i.nome}</dt>
          <dd>{i.valor}</dd>
          {i.nota && <dd className="suave">{i.nota}</dd>}
        </div>
      ))}
    </dl>
  )
}

export interface Barra {
  id: string
  nome: string
  valor: number
  texto: string
  cor?: string
}

/** Barras horizontais de uma série. O valor vem escrito, então a cor nunca é a única pista. */
export function Barras({ itens, maximo }: { itens: Barra[]; maximo?: number }) {
  const max = maximo ?? Math.max(...itens.map((i) => i.valor), 0)
  return (
    <ul className="barras">
      {itens.map((i) => (
        <li key={i.id}>
          <span className="barras-nome">{i.nome}</span>
          <span className="barras-valor">{i.texto}</span>
          <span className="barras-trilho" aria-hidden="true">
            <span style={{ width: `${max > 0 ? Math.min(100, (i.valor / max) * 100) : 0}%`, background: i.cor }} />
          </span>
        </li>
      ))}
    </ul>
  )
}

/** Mês com semana começando na segunda. */
export function Calendario({
  mes,
  aoMudar,
  limite,
  dia: desenhar,
  aoTocar,
}: {
  mes: Dia
  aoMudar: (mes: Dia) => void
  /** Último mês que pode ser aberto. */
  limite?: Dia
  dia: (d: Dia) => { classe?: string; rotulo: string; dentro?: ReactNode; inativo?: boolean }
  aoTocar?: (d: Dia) => void
}) {
  const inicio = inicioDoMes(mes)
  return (
    <div className="calendario">
      <div className="semana-topo">
        <button type="button" className="redondo" aria-label="Mês anterior" onClick={() => aoMudar(somarMeses(inicio, -1))}>
          <Icone nome="voltar" />
        </button>
        <span aria-live="polite">{mesEAno(inicio)}</span>
        <button
          type="button"
          className="redondo"
          aria-label="Próximo mês"
          disabled={limite !== undefined && somarMeses(inicio, 1) > limite}
          onClick={() => aoMudar(somarMeses(inicio, 1))}
        >
          <Icone nome="adiante" />
        </button>
      </div>
      <div className="calendario-grade">
        {SEMANA_CURTA.map((s) => (
          <span key={s} className="calendario-nome" aria-hidden="true">
            {s}
          </span>
        ))}
        {intervalo(inicio, fimDoMes(inicio)).map((d, i) => {
          const c = desenhar(d)
          const props = {
            className: `calendario-dia ${c.classe ?? ''}`,
            'aria-label': c.rotulo,
            style: i === 0 ? { gridColumnStart: diaDaSemana(d) + 1 } : undefined,
          }
          const dentro = (
            <span className="calendario-numero">
              {c.dentro}
              {diaDoMes(d)}
            </span>
          )
          return aoTocar ? (
            <button key={d} type="button" {...props} disabled={c.inativo} onClick={() => aoTocar(d)}>
              {dentro}
            </button>
          ) : (
            <span key={d} role="img" {...props}>
              {dentro}
            </span>
          )
        })}
      </div>
    </div>
  )
}

/** Verde do claro ao escuro: só intensidade. */
const ESCALA = ['#ebe8d9', '#cdd8bd', '#a7bb99', '#7e9a77', '#56694f'] as const
export const tomDaEscala = (fracao: number): string => ESCALA[fracao <= 0 ? 0 : fracao >= 1 ? 4 : fracao < 0.34 ? 1 : fracao < 0.67 ? 2 : 3]!

export function LegendaEscala({ de, ate }: { de: string; ate: string }) {
  return (
    <p className="legenda suave">
      {de}
      {ESCALA.map((c) => (
        <span key={c} style={{ background: c }} />
      ))}
      {ate}
    </p>
  )
}
