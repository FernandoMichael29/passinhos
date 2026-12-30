import { useState } from 'react'
import { criarSubtema, excluirMateria, excluirSubtema, salvarMateria } from '../../banco/acoesFoco'
import { banco } from '../../banco/banco'
import type { Materia, Subtema } from '../../dominio/foco'
import type { Cor } from '../../dominio/tipos'
import { CampoCor, CampoDuracao, CampoEmoji } from '../../ui/Campos'
import { Confirmar, Folha } from '../../ui/Folha'
import { Icone } from '../../ui/Icone'

const SUGESTOES = ['📚', '✏️', '💻', '🎨', '📐', '🧮', '🗣️', '🎹', '🔬', '⚖️', '🌎', '🛋️']

export function FormMateria({ materia, subtemas, aoFechar }: { materia: Materia | undefined; subtemas: Subtema[]; aoFechar: () => void }) {
  const [nome, setNome] = useState(materia?.nome ?? '')
  const [emoji, setEmoji] = useState(materia?.emoji ?? '📚')
  const [cor, setCor] = useState<Cor>(materia?.cor ?? 'menta')
  const [meta, setMeta] = useState<number | null>(materia?.metaSemanal ?? 0)
  const [novos, setNovos] = useState<string[]>([])
  const [subtema, setSubtema] = useState('')
  const [erro, setErro] = useState('')
  const [excluir, setExcluir] = useState(false)

  function adicionar() {
    const n = subtema.trim()
    if (!n) return
    if (materia) void criarSubtema(banco, materia.id, n)
    else setNovos([...novos, n])
    setSubtema('')
  }

  async function salvar() {
    if (!nome.trim()) return setErro('Dê um nome à matéria.')
    if (meta === null) return setErro('Confira as horas e os minutos da meta.')
    try {
      const id = await salvarMateria(banco, materia?.id ?? null, { nome: nome.trim(), emoji: emoji || '📚', cor, metaSemanal: meta || null })
      // O que ficou digitado sem tocar em Adicionar também entra.
      for (const n of subtema.trim() ? [...novos, subtema.trim()] : novos) await criarSubtema(banco, id, n)
      void navigator.storage?.persist?.()
      aoFechar()
    } catch {
      setErro('Não foi possível salvar. Tente de novo.')
    }
  }

  return (
    <Folha titulo={materia ? 'Editar matéria' : 'Nova matéria'} aoFechar={aoFechar}>
      <form
        className="form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          void salvar()
        }}
      >
        <section className="bloco">
          <label className="campo">
            <span>Nome</span>
            <input value={nome} maxLength={60} autoComplete="off" onChange={(e) => setNome(e.target.value)} />
          </label>
          <CampoDuracao legenda="Meta por semana (opcional)" segundos={materia?.metaSemanal ?? 0} aoMudar={setMeta} />
          <CampoEmoji valor={emoji} aoMudar={setEmoji} sugestoes={SUGESTOES} />
          <CampoCor valor={cor} aoMudar={setCor} />
        </section>
        <section className="bloco">
          <h3>Subtemas</h3>
          {(subtemas.length > 0 || novos.length > 0) && (
            <ul className="registros">
              {subtemas.map((s) => (
                <li key={s.id} className="registro registro-linha">
                  <input
                    className="registro-texto"
                    aria-label={`Nome do subtema ${s.nome}`}
                    defaultValue={s.nome}
                    maxLength={60}
                    onBlur={(e) => {
                      const n = e.target.value.trim()
                      if (n) void banco.subtemas.update(s.id, { nome: n })
                      else e.target.value = s.nome
                    }}
                  />
                  <button type="button" className="redondo" aria-label={`Excluir subtema ${s.nome}`} onClick={() => void excluirSubtema(banco, s.id)}>
                    <Icone nome="lixeira" tamanho={20} />
                  </button>
                </li>
              ))}
              {novos.map((n, i) => (
                <li key={`${n}${i}`} className="registro registro-linha">
                  <span className="registro-texto">{n}</span>
                  <button type="button" className="redondo" aria-label={`Tirar ${n}`} onClick={() => setNovos(novos.filter((_, x) => x !== i))}>
                    <Icone nome="fechar" tamanho={20} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="linha-campos">
            <label className="campo">
              <span>Novo subtema</span>
              <input
                value={subtema}
                maxLength={60}
                autoComplete="off"
                onChange={(e) => setSubtema(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return
                  e.preventDefault()
                  adicionar()
                }}
              />
            </label>
            <button type="button" className="botao claro" onClick={adicionar}>
              Adicionar
            </button>
          </div>
          {subtemas.length > 0 && <p className="suave">Ao excluir um subtema, as sessões dele continuam na matéria.</p>}
        </section>
        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}
        <button type="submit" className="botao grande">
          Salvar
        </button>
        {materia && (
          <>
            <button
              type="button"
              className="botao texto"
              onClick={() => void banco.materias.update(materia.id, { arquivadaEm: Date.now() }).then(aoFechar)}
            >
              Arquivar e manter o histórico
            </button>
            <button type="button" className="botao texto perigo-texto" onClick={() => setExcluir(true)}>
              Excluir matéria
            </button>
          </>
        )}
      </form>
      {excluir && materia && (
        <Confirmar
          titulo="Excluir para sempre?"
          texto={<p>“{materia.nome}” será apagada com os subtemas e todas as sessões. Não dá para desfazer. Para manter o histórico, use Arquivar.</p>}
          confirmar="Excluir"
          perigo
          aoCancelar={() => setExcluir(false)}
          aoConfirmar={() => void excluirMateria(banco, materia.id).then(aoFechar)}
        />
      )}
    </Folha>
  )
}
