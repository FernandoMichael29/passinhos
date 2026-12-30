import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useHoje } from '../../app/ganchos'
import { banco } from '../../banco/banco'
import { anoPadrao, progressoDaMeta } from '../../dominio/metas'
import { Icone } from '../../ui/Icone'
import { Voltar } from '../mais/Mais'
import { CartaoMeta } from './CartaoMeta'
import { FormMeta } from './FormMeta'

type Filtro = 'todas' | 'semPlano' | 'andamento' | 'concluidas'
const FILTROS: { valor: Filtro; nome: string }[] = [
  { valor: 'todas', nome: 'Todas' },
  { valor: 'semPlano', nome: 'Sem plano de ação' },
  { valor: 'andamento', nome: 'Em andamento' },
  { valor: 'concluidas', nome: 'Concluídas' },
]

export function Metas() {
  const hoje = useHoje()
  const [ano, setAno] = useState(() => anoPadrao(hoje))
  const [filtro, setFiltro] = useState<Filtro>('todas')
  const [aberta, setAberta] = useState<string | null>(null)
  const [form, setForm] = useState<{ id: string | null } | null>(null)
  const dados = useLiveQuery(async () => {
    const [metas, passos, depositos] = await Promise.all([
      banco.metas.orderBy('ordem').toArray(),
      banco.passosMeta.orderBy('ordem').toArray(),
      banco.depositos.toArray(),
    ])
    return { metas, passos, depositos }
  })
  if (!dados) return null

  const itens = dados.metas
    .filter((m) => m.ano === ano)
    .map((meta) => {
      const passos = dados.passos.filter((p) => p.metaId === meta.id)
      const depositos = dados.depositos.filter((d) => d.metaId === meta.id)
      return { meta, passos, depositos, progresso: progressoDaMeta(meta, passos, depositos) }
    })
  const concluidas = itens.filter((i) => i.progresso.completa).length
  const media = itens.length ? Math.floor(itens.reduce((s, i) => s + i.progresso.fracao * 100, 0) / itens.length) : 0
  const visiveis = itens.filter((i) => {
    if (filtro === 'semPlano') return i.passos.length === 0
    if (filtro === 'andamento') return !i.progresso.completa
    if (filtro === 'concluidas') return i.progresso.completa
    return true
  })

  return (
    <>
      <Voltar titulo={`Metas ${ano}`}>
        <button type="button" className="redondo destaque" aria-label="Nova meta" onClick={() => setForm({ id: null })}>
          <Icone nome="adicionar" />
        </button>
      </Voltar>
      <section className="semana" aria-label="Ano">
        <div className="semana-topo">
          <button type="button" className="redondo" aria-label="Ano anterior" onClick={() => setAno(ano - 1)}>
            <Icone nome="voltar" />
          </button>
          <span>
            {itens.length ? `${concluidas} de ${itens.length} concluídas, ${media}% no geral` : `Nenhuma meta em ${ano}`}
          </span>
          <button type="button" className="redondo" aria-label="Próximo ano" onClick={() => setAno(ano + 1)}>
            <Icone nome="adiante" />
          </button>
        </div>
      </section>
      {itens.length === 0 ? (
        <div className="vazio">
          <p className="vazio-titulo">O que você quer viver em {ano}?</p>
          <p>Crie uma meta e divida em passos, ou abra um cofrinho para juntar dinheiro.</p>
          <button type="button" className="botao" onClick={() => setForm({ id: null })}>
            Criar meta
          </button>
        </div>
      ) : (
        <>
          <div className="filtros" role="group" aria-label="Filtrar metas">
            {FILTROS.map((f) => (
              <button key={f.valor} type="button" className="ficha" aria-pressed={filtro === f.valor} onClick={() => setFiltro(f.valor)}>
                {f.nome}
              </button>
            ))}
          </div>
          {visiveis.length === 0 ? (
            <div className="vazio">
              <p>Nenhuma meta neste filtro.</p>
            </div>
          ) : (
            <ul className="cartoes">
              {visiveis.map(({ meta, passos, depositos }) => (
                <CartaoMeta
                  key={meta.id}
                  meta={meta}
                  passos={passos}
                  depositos={depositos}
                  hoje={hoje}
                  aberta={aberta === meta.id}
                  aoAlternar={() => setAberta(aberta === meta.id ? null : meta.id)}
                  aoEditar={() => setForm({ id: meta.id })}
                />
              ))}
            </ul>
          )}
        </>
      )}
      {form && <FormMeta meta={dados.metas.find((m) => m.id === form.id)} ano={ano} aoFechar={() => setForm(null)} />}
    </>
  )
}
