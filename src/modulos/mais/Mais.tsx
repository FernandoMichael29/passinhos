import { Icone, type NomeIcone } from '../../ui/Icone'

const ITENS: { nome: string; icone: NomeIcone; rota?: string }[] = [
  { nome: 'Estatísticas', icone: 'estatisticas' },
  { nome: 'Metas 2027', icone: 'metas' },
  { nome: 'Contador de Dias', icone: 'dias' },
  { nome: 'Ciclo', icone: 'ciclo' },
  { nome: 'Backup', icone: 'backup', rota: 'mais/backup' },
  { nome: 'Ajustes', icone: 'ajustes', rota: 'mais/ajustes' },
]

export function Voltar({ titulo }: { titulo: string }) {
  return (
    <header className="topo">
      <a className="redondo" href="#/mais" aria-label="Voltar para Mais">
        <Icone nome="voltar" />
      </a>
      <h1 className="titulo">{titulo}</h1>
    </header>
  )
}

export function Mais() {
  return (
    <>
      <h1 className="titulo">Mais</h1>
      <ul className="menu">
        {ITENS.map((i) => (
          <li key={i.nome}>
            {i.rota ? (
              <a href={`#/${i.rota}`}>
                <Icone nome={i.icone} />
                <span>{i.nome}</span>
                <Icone nome="adiante" tamanho={20} />
              </a>
            ) : (
              <div className="menu-breve">
                <Icone nome={i.icone} />
                <span>{i.nome}</span>
                <small>Em breve</small>
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}
