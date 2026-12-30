import { useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { banco } from '../banco/banco'
import { Hoje } from '../modulos/hoje/Hoje'
import { Ajustes } from '../modulos/mais/Ajustes'
import { Backup } from '../modulos/mais/Backup'
import { Mais } from '../modulos/mais/Mais'
import { Metas } from '../modulos/metas/Metas'
import { Icone, type NomeIcone } from '../ui/Icone'
import { useRota } from './ganchos'

const ABAS: { rota: string; nome: string; icone: NomeIcone }[] = [
  { rota: 'hoje', nome: 'Hoje', icone: 'hoje' },
  { rota: 'biblia', nome: 'Bíblia', icone: 'biblia' },
  { rota: 'estudos', nome: 'Estudos', icone: 'estudos' },
  { rota: 'foco', nome: 'Foco', icone: 'foco' },
  { rota: 'mais', nome: 'Mais', icone: 'mais' },
]

const EM_BREVE: Record<string, { nome: string; texto: string }> = {
  biblia: { nome: 'Bíblia', texto: 'Aqui você vai acompanhar a leitura dos 66 livros.' },
  estudos: { nome: 'Estudos', texto: 'Aqui vai ficar a roleta de temas de estudo.' },
  foco: { nome: 'Foco', texto: 'Aqui você vai cronometrar suas sessões por matéria.' },
}

function Tela({ rota }: { rota: string }) {
  if (rota === 'mais') return <Mais />
  if (rota === 'mais/metas') return <Metas />
  if (rota === 'mais/backup') return <Backup />
  if (rota === 'mais/ajustes') return <Ajustes />
  const breve = EM_BREVE[rota]
  if (breve) {
    return (
      <>
        <h1 className="titulo">{breve.nome}</h1>
        <div className="vazio">
          <p className="vazio-titulo">Em breve</p>
          <p>{breve.texto}</p>
        </div>
      </>
    )
  }
  return <Hoje />
}

function Atualizacao() {
  const {
    needRefresh: [ha],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, r) {
      // No iPhone o app fica aberto por dias; procurar versão nova ao voltar para a frente.
      if (r) document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && navigator.onLine) r.update().catch(() => {})
      })
    },
  })
  if (!ha) return null
  return (
    <div className="aviso-atualizacao" role="status">
      <span>Há uma versão nova. Seus dados continuam aqui.</span>
      <button type="button" className="botao pequeno" onClick={() => void updateServiceWorker(true)}>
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
    void Promise.all([banco.habitos.count(), banco.metas.count()]).then(([h, m]) => {
      if (h + m > 0) void navigator.storage?.persist?.()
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
