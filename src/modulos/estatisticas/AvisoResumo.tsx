import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { banco } from '../../banco/banco'
import { nomeDoMes, type Dia } from '../../dominio/datas'
import { montarResumo, resumosDaVez, resumoVazio, type Periodo } from '../../dominio/resumo'
import { Icone } from '../../ui/Icone'
import { lerFontes, VerResumo } from './VerResumo'

const chave = (p: Periodo) => `resumoVisto:${p.tipo === 'ano' ? p.de.slice(0, 4) : p.de.slice(0, 7)}`

/** Convite na virada do mês e do ano. Some depois de aberto ou dispensado. */
export function AvisoResumo({ hoje }: { hoje: Dia }) {
  const [aberto, setAberto] = useState<Periodo | null>(null)
  const pendentes = useLiveQuery(async () => {
    const vez: Periodo[] = []
    for (const p of resumosDaVez(hoje)) if (!(await banco.ajustes.get(chave(p)))) vez.push(p)
    if (vez.length === 0) return []
    const fontes = await lerFontes()
    return vez.filter((p) => !resumoVazio(montarResumo(fontes, p.de, p.ate, hoje)))
  }, [hoje])
  const visto = (p: Periodo) => void banco.ajustes.put({ chave: chave(p), valor: true })
  return (
    <>
      {pendentes?.map((p) => {
        const nome = p.tipo === 'ano' ? `Sua retrospectiva de ${p.de.slice(0, 4)}` : `Seu resumo de ${nomeDoMes(p.de)}`
        return (
          <div key={chave(p)} className="convite">
            <button
              type="button"
              className="convite-abrir"
              onClick={() => {
                setAberto(p)
                visto(p)
              }}
            >
              <span aria-hidden="true">🌲</span>
              <span>
                <strong>{nome}</strong>
                <br />
                Toque para ver
              </span>
            </button>
            <button type="button" className="redondo" aria-label={`Dispensar: ${nome}`} onClick={() => visto(p)}>
              <Icone nome="fechar" tamanho={20} />
            </button>
          </div>
        )
      })}
      {aberto && <VerResumo {...aberto} hoje={hoje} aoFechar={() => setAberto(null)} />}
    </>
  )
}
