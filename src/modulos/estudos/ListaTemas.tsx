import { useState } from 'react'
import { banco, novoId } from '../../banco/banco'
import { TEMAS } from '../../dados/temas'
import { INFO_ESTUDO, type CategoriaEstudo, type Tema } from '../../dominio/estudos'
import { Chave } from '../../ui/Campos'
import { Folha } from '../../ui/Folha'
import { Icone } from '../../ui/Icone'

const DO_APP = new Set(TEMAS.map((t) => t.id))
const simples = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

function FormTema({ tema, categoria, aoFechar }: { tema: Tema | null; categoria: CategoriaEstudo; aoFechar: () => void }) {
  const [titulo, setTitulo] = useState(tema?.titulo ?? '')
  const [detalhe, setDetalhe] = useState(tema?.detalhe ?? '')
  const [oculto, setOculto] = useState(tema?.oculto ?? false)
  const [erro, setErro] = useState('')
  const doApp = tema !== null && DO_APP.has(tema.id)
  return (
    <form
      className="form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        if (!titulo.trim()) return setErro('Escreva o tema.')
        banco.temas
          .put({ id: tema?.id ?? novoId(), categoria, titulo: titulo.trim(), detalhe: detalhe.trim(), oculto })
          .then(aoFechar, () => setErro('Não foi possível salvar. Tente de novo.'))
      }}
    >
      <section className="bloco">
        <label className="campo">
          <span>Tema</span>
          <input value={titulo} maxLength={120} autoComplete="off" onChange={(e) => setTitulo(e.target.value)} />
        </label>
        <label className="campo">
          <span>O que pesquisar (opcional)</span>
          <textarea rows={3} maxLength={500} value={detalhe} onChange={(e) => setDetalhe(e.target.value)} />
        </label>
        <Chave nome="Aparece na roleta" ligada={!oculto} aoMudar={(v) => setOculto(!v)} />
        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}
        <div className="linha-botoes">
          <button type="button" className="botao claro" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="submit" className="botao">
            Salvar tema
          </button>
        </div>
        {tema && (
          <button type="button" className="botao texto" onClick={() => void banco.temas.delete(tema.id).then(aoFechar)}>
            {doApp ? 'Voltar ao texto original' : 'Excluir tema'}
          </button>
        )}
        {tema && !doApp && <p className="suave">O que você já estudou continua no histórico.</p>}
      </section>
    </form>
  )
}

export function ListaTemas({
  categoria,
  temas,
  vistos,
  aoEscolher,
  aoFechar,
}: {
  categoria: CategoriaEstudo
  temas: Tema[]
  vistos: ReadonlySet<string>
  aoEscolher: (t: Tema) => void
  aoFechar: () => void
}) {
  const [busca, setBusca] = useState('')
  const [editando, setEditando] = useState<Tema | 'novo' | null>(null)
  const achados = temas.filter((t) => simples(`${t.titulo} ${t.detalhe}`).includes(simples(busca.trim())))
  return (
    <Folha titulo={INFO_ESTUDO[categoria].nome} aoFechar={aoFechar}>
      {editando === 'novo' ? (
        <FormTema tema={null} categoria={categoria} aoFechar={() => setEditando(null)} />
      ) : (
        <div className="linha-campos">
          <label className="campo">
            <span>Buscar tema</span>
            <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} />
          </label>
          <button type="button" className="botao claro" onClick={() => setEditando('novo')}>
            Novo tema
          </button>
        </div>
      )}
      <section className="bloco">
        {achados.length === 0 && <p>Nenhum tema encontrado.</p>}
        <ul className="registros">
          {achados.map((t) => (
            <li key={t.id} className="registro">
              {typeof editando === 'object' && editando?.id === t.id ? (
                <FormTema tema={t} categoria={categoria} aoFechar={() => setEditando(null)} />
              ) : (
                <div className="registro-linha">
                  <button type="button" className="tema" onClick={() => aoEscolher(t)}>
                    <strong>{t.titulo}</strong>
                    <span className="suave">
                      {vistos.has(t.id) && 'Já estudado. '}
                      {t.oculto && 'Fora da roleta. '}
                      {t.detalhe}
                    </span>
                  </button>
                  <button type="button" className="redondo" aria-label={`Editar ${t.titulo}`} onClick={() => setEditando(t)}>
                    <Icone nome="editar" tamanho={20} />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
    </Folha>
  )
}
