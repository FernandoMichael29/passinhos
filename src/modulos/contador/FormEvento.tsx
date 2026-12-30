import { useRef, useState } from 'react'
import { comprimirFoto } from '../../app/arquivos'
import { banco, novoId } from '../../banco/banco'
import { diaLocal, diaValido } from '../../dominio/datas'
import type { Evento } from '../../dominio/eventos'
import type { Cor } from '../../dominio/tipos'
import { CampoCor, CampoEmoji, Chave, Escolha } from '../../ui/Campos'
import { Confirmar, Folha } from '../../ui/Folha'

const SUGESTOES = ['🎉', '💍', '✈️', '🎂', '❤️', '🏖️', '🎓', '🏠', '👶', '🎄', '⛪', '📅']

export function FormEvento({ evento, aoFechar }: { evento: Evento | undefined; aoFechar: () => void }) {
  const campoFoto = useRef<HTMLInputElement>(null)
  const [nome, setNome] = useState(evento?.nome ?? '')
  const [dia, setDia] = useState(evento?.dia ?? diaLocal())
  const [comHora, setComHora] = useState(!!evento?.hora)
  const [hora, setHora] = useState(evento?.hora ?? '12:00')
  const [categoria, setCategoria] = useState(evento?.categoria ?? '')
  const [emoji, setEmoji] = useState(evento?.emoji ?? '🎉')
  const [cor, setCor] = useState<Cor>(evento?.cor ?? 'pessego')
  const [foto, setFoto] = useState(evento?.foto ?? null)
  const [repeticao, setRepeticao] = useState<Evento['repeticao']>(evento?.repeticao ?? 'nunca')
  const [modo, setModo] = useState<Evento['modo']>(evento?.modo ?? 'completo')
  const [seguir, setSeguir] = useState(evento?.seguirContando ?? true)
  const [erro, setErro] = useState('')
  const [excluir, setExcluir] = useState(false)

  async function salvar() {
    if (!nome.trim()) return setErro('Dê um nome ao evento.')
    if (!diaValido(dia)) return setErro('Escolha a data.')
    if (comHora && !/^\d\d:\d\d$/.test(hora)) return setErro('Escolha a hora.')
    try {
      await banco.eventos.put({
        id: evento?.id ?? novoId(),
        nome: nome.trim(),
        dia,
        hora: comHora ? hora : null,
        categoria: categoria.trim(),
        emoji: emoji || '🎉',
        cor,
        foto,
        repeticao,
        modo,
        seguirContando: seguir,
        arquivadoEm: evento?.arquivadoEm ?? null,
        criadoEm: evento?.criadoEm ?? Date.now(),
      })
      void navigator.storage?.persist?.()
      aoFechar()
    } catch {
      setErro('Não foi possível salvar. Confira se o iPhone tem espaço livre e tente de novo.')
    }
  }

  return (
    <Folha titulo={evento ? 'Editar evento' : 'Novo evento'} aoFechar={aoFechar}>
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
            <input value={nome} maxLength={80} autoComplete="off" onChange={(e) => setNome(e.target.value)} />
          </label>
          <label className="campo">
            <span>Data</span>
            <input type="date" value={dia} onChange={(e) => setDia(e.target.value)} />
          </label>
          <Chave nome="Tem hora marcada" ligada={comHora} aoMudar={setComHora} />
          {comHora && (
            <label className="campo">
              <span>Hora</span>
              <input type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
            </label>
          )}
          <Escolha
            legenda="Repetir"
            valor={repeticao}
            aoMudar={setRepeticao}
            opcoes={[
              { valor: 'nunca', nome: 'Nunca' },
              { valor: 'mensal', nome: 'Todo mês' },
              { valor: 'anual', nome: 'Todo ano' },
            ]}
          />
          <Escolha
            legenda="Contagem"
            valor={modo}
            aoMudar={setModo}
            opcoes={[
              { valor: 'completo', nome: 'Completa' },
              { valor: 'resumido', nome: 'Só os dias' },
            ]}
          />
          {repeticao === 'nunca' && (
            <Chave nome="Seguir contando depois" ajuda="Mostra quanto tempo já passou" ligada={seguir} aoMudar={setSeguir} />
          )}
        </section>
        <section className="bloco">
          <label className="campo">
            <span>Categoria (opcional)</span>
            <input value={categoria} maxLength={40} autoComplete="off" onChange={(e) => setCategoria(e.target.value)} />
          </label>
          <CampoEmoji valor={emoji} aoMudar={setEmoji} sugestoes={SUGESTOES} />
          <CampoCor valor={cor} aoMudar={setCor} />
          <div className="campo">
            <span>Foto de capa (opcional)</span>
            {foto && <img className="evento-foto" src={foto} alt="Foto escolhida" />}
            <div className="linha-botoes">
              <button type="button" className="botao claro" onClick={() => campoFoto.current!.click()}>
                {foto ? 'Trocar foto' : 'Escolher foto'}
              </button>
              {foto && (
                <button type="button" className="botao texto" onClick={() => setFoto(null)}>
                  Tirar foto
                </button>
              )}
            </div>
            <input
              ref={campoFoto}
              type="file"
              accept="image/*"
              hidden
              aria-label="Arquivo da foto"
              onChange={(e) => {
                const arquivo = e.target.files?.[0]
                e.target.value = ''
                if (arquivo) comprimirFoto(arquivo).then(setFoto, () => setErro('Não foi possível abrir esta foto. Tente outra.'))
              }}
            />
            <p className="suave">A foto é reduzida e fica só neste aparelho e no seu backup.</p>
          </div>
        </section>
        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}
        <button type="submit" className="botao grande">
          Salvar
        </button>
        {evento && (
          <>
            <button type="button" className="botao texto" onClick={() => void banco.eventos.update(evento.id, { arquivadoEm: Date.now() }).then(aoFechar)}>
              Arquivar
            </button>
            <button type="button" className="botao texto perigo-texto" onClick={() => setExcluir(true)}>
              Excluir evento
            </button>
          </>
        )}
      </form>
      {excluir && evento && (
        <Confirmar
          titulo="Excluir para sempre?"
          texto={<p>“{evento.nome}” será apagado{evento.foto ? ' com a foto' : ''}. Não dá para desfazer.</p>}
          confirmar="Excluir"
          perigo
          aoCancelar={() => setExcluir(false)}
          aoConfirmar={() => void banco.eventos.delete(evento.id).then(aoFechar)}
        />
      )}
    </Folha>
  )
}
