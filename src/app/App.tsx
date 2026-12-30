import { useEffect, useState } from 'react'
import { primeiroDado } from '../banco/acoes'
import { banco } from '../banco/banco'
import { Biblia } from '../modulos/biblia/Biblia'
import { Ciclo } from '../modulos/ciclo/Ciclo'
import { Contador } from '../modulos/contador/Contador'
import { Estatisticas } from '../modulos/estatisticas/Estatisticas'
import { Estudos } from '../modulos/estudos/Estudos'
import { Foco } from '../modulos/foco/Foco'
import { Hoje } from '../modulos/hoje/Hoje'
import { Ajustes } from '../modulos/mais/Ajustes'
import { Backup } from '../modulos/mais/Backup'
import { Mais } from '../modulos/mais/Mais'
import { Metas } from '../modulos/metas/Metas'
import { Icone, type NomeIcone } from '../ui/Icone'
import { atualizarApp, useHaVersaoNova } from './atualizacao'
import { useRota } from './ganchos'

const ABAS: { rota: string; nome: string; icone: NomeIcone }[] = [
  { rota: 'hoje', nome: 'Hoje', icone: 'hoje' },
  { rota: 'biblia', nome: 'Bíblia', icone: 'biblia' },
  { rota: 'estudos', nome: 'Estudos', icone: 'estudos' },
  { rota: 'foco', nome: 'Foco', icone: 'foco' },
  { rota: 'mais', nome: 'Mais', icone: 'mais' },
]

function Tela({ rota }: { rota: string }) {
  if (rota === 'biblia') return <Biblia />
  if (rota === 'estudos') return <Estudos />
  if (rota === 'foco') return <Foco />
  if (rota === 'mais') return <Mais />
  if (rota === 'mais/estatisticas') return <Estatisticas />
  if (rota === 'mais/dias') return <Contador />
  if (rota === 'mais/ciclo') return <Ciclo />
  if (rota === 'mais/metas') return <Metas />
  if (rota === 'mais/backup') return <Backup />
  if (rota === 'mais/ajustes') return <Ajustes />
  return <Hoje />
}

function Atualizacao() {
  const [indo, setIndo] = useState(false)
  if (!useHaVersaoNova()) return null
  return (
    <div className="aviso-atualizacao" role="status">
      <span>{indo ? 'Atualizando. Seus dados continuam aqui.' : 'Há uma versão nova. Seus dados continuam aqui.'}</span>
      <button
        type="button"
        className="botao pequeno"
        disabled={indo}
        onClick={() => {
          setIndo(true)
          void atualizarApp()
        }}
      >
        Atualizar
      </button>
    </div>
  )
}

export function App() {
  const rota = useRota()
  const aba = rota.split('/')[0]

  useEffect(() => {
    // Pede só depois que existe algo a proteger.
    void primeiroDado(banco).then((d) => {
      if (d !== null) void navigator.storage?.persist?.()
    })
  }, [rota])

  useEffect(() => {
    // Com chaves: scrollTo devolve uma Promise em navegadores novos, e o React a trataria como limpeza.
    window.scrollTo(0, 0)
  }, [rota])

  return (
    <>
      <main>
        <Tela rota={rota} />
      </main>
      <Atualizacao />
      <nav className="rodape" aria-label="Principal">
        {ABAS.map((a) => (
          <a key={a.rota} href={`#/${a.rota}`} aria-current={aba === a.rota ? 'page' : undefined}>
            <Icone nome={a.icone} />
            <span>{a.nome}</span>
          </a>
        ))}
      </nav>
    </>
  )
}
