import { useState } from 'react'
import { excluirMeta, salvarMeta } from '../../banco/acoesMetas'
import { banco } from '../../banco/banco'
import { diaValido } from '../../dominio/datas'
import { lerCentavos, type Meta } from '../../dominio/metas'
import type { Cor } from '../../dominio/tipos'
import { CampoCor, CampoEmoji, Chave, Escolha } from '../../ui/Campos'
import { Confirmar, Folha } from '../../ui/Folha'

const SUGESTOES = ['🎯', '💰', '✈️', '📚', '🏠', '💍', '🎓', '💪', '🙏', '🚗', '🌱', '❤️']

export function FormMeta({ meta, ano, aoFechar }: { meta: Meta | undefined; ano: number; aoFechar: () => void }) {
  const [nome, setNome] = useState(meta?.nome ?? '')
  const [descricao, setDescricao] = useState(meta?.descricao ?? '')
  const [emoji, setEmoji] = useState(meta?.emoji ?? '🎯')
  const [cor, setCor] = useState<Cor>(meta?.cor ?? 'lilas')
  const [tipo, setTipo] = useState<Meta['tipo']>(meta?.tipo ?? 'plano')
  const [alvo, setAlvo] = useState(meta?.alvoCentavos ? (meta.alvoCentavos / 100).toFixed(2).replace('.', ',') : '')
  const [comPrazo, setComPrazo] = useState(!!meta?.prazo)
  const [prazo, setPrazo] = useState(meta?.prazo ?? `${ano}-12-31`)
  const [erro, setErro] = useState('')
  const [excluir, setExcluir] = useState(false)

  async function salvar() {
    const centavos = lerCentavos(alvo)
    if (!nome.trim()) return setErro('Dê um nome à meta.')
    if (tipo === 'financeira' && (centavos === null || centavos <= 0)) return setErro('Digite um valor alvo maior que zero.')
    if (comPrazo && !diaValido(prazo)) return setErro('Escolha a data do prazo.')
    try {
      await salvarMeta(banco, meta?.id ?? null, {
        ano: meta?.ano ?? ano,
        nome: nome.trim(),
        descricao: descricao.trim(),
        emoji: emoji || '🎯',
        cor,
        tipo,
        alvoCentavos: tipo === 'financeira' ? centavos : null,
        prazo: comPrazo ? prazo : null,
      })
      void navigator.storage?.persist?.()
      aoFechar()
    } catch {
      setErro('Não foi possível salvar. Confira se o iPhone tem espaço livre e tente de novo.')
    }
  }

  return (
    <Folha titulo={meta ? 'Editar meta' : `Nova meta de ${ano}`} aoFechar={aoFechar}>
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
            <span>Descrição (opcional)</span>
            <textarea rows={2} maxLength={500} value={descricao} onChange={(e) => setDescricao(e.target.value)} />
          </label>
          {!meta && (
            <Escolha
              legenda="Tipo de meta"
              valor={tipo}
              aoMudar={setTipo}
              opcoes={[
                { valor: 'plano', nome: 'Com passos' },
                { valor: 'financeira', nome: 'Cofrinho' },
              ]}
            />
          )}
          {tipo === 'financeira' && (
            <label className="campo">
              <span>Valor alvo (R$)</span>
              <input inputMode="decimal" value={alvo} onChange={(e) => setAlvo(e.target.value)} />
            </label>
          )}
          <Chave nome="Tem prazo" ligada={comPrazo} aoMudar={setComPrazo} />
          {comPrazo && (
            <label className="campo">
              <span>Prazo</span>
              <input type="date" value={prazo} onChange={(e) => setPrazo(e.target.value)} />
            </label>
          )}
          <CampoEmoji valor={emoji} aoMudar={setEmoji} sugestoes={SUGESTOES} />
          <CampoCor valor={cor} aoMudar={setCor} />
        </section>
        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}
        <button type="submit" className="botao grande">
          Salvar
        </button>
        {meta && (
          <button type="button" className="botao texto perigo-texto" onClick={() => setExcluir(true)}>
            Excluir meta
          </button>
        )}
      </form>
      {excluir && meta && (
        <Confirmar
          titulo="Excluir para sempre?"
          texto={
            <p>
              “{meta.nome}” será apagada com {meta.tipo === 'financeira' ? 'os passos e os depósitos' : 'os passos'}. Não dá para desfazer.
            </p>
          }
          confirmar="Excluir"
          perigo
          aoCancelar={() => setExcluir(false)}
          aoConfirmar={() => void excluirMeta(banco, meta.id).then(aoFechar)}
        />
      )}
    </Folha>
  )
}
