import { useState } from 'react'
import { salvarSessaoFoco } from '../../banco/acoesFoco'
import { banco } from '../../banco/banco'
import { diaValido, fimDaSemana, inicioDaSemana, type Dia } from '../../dominio/datas'
import { somarSegundos, type Materia, type SessaoFoco, type Subtema } from '../../dominio/foco'
import { formatarTempo } from '../../dominio/formato'
import { CampoDuracao } from '../../ui/Campos'
import { varsDaCor } from '../../ui/cores'
import { Confirmar, Folha } from '../../ui/Folha'

const hora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })

/** Resumo de uma sessão recém-concluída, edição ou anotação à mão. */
export function FormSessao({
  sessao,
  recemConcluida,
  materias,
  subtemas,
  sessoes,
  hoje,
  aoFechar,
}: {
  sessao: SessaoFoco | undefined
  recemConcluida: boolean
  materias: Materia[]
  subtemas: Subtema[]
  sessoes: SessaoFoco[]
  hoje: Dia
  aoFechar: () => void
}) {
  const disponiveis = materias.filter((m) => m.arquivadaEm === null || m.id === sessao?.materiaId)
  const [materiaId, setMateriaId] = useState(sessao?.materiaId ?? disponiveis[0]!.id)
  const [subtemaId, setSubtemaId] = useState(sessao?.subtemaId ?? '')
  const [dia, setDia] = useState(sessao?.dia ?? hoje)
  const [segundos, setSegundos] = useState<number | null>(sessao?.segundos ?? 0)
  const [nota, setNota] = useState(sessao?.nota ?? '')
  const [erro, setErro] = useState('')
  const [excluir, setExcluir] = useState(false)
  const meus = subtemas.filter((s) => s.materiaId === materiaId)
  const materia = materias.find((m) => m.id === materiaId)

  async function salvar() {
    if (!segundos) return setErro('Digite um tempo maior que zero.')
    if (!diaValido(dia) || dia > hoje) return setErro('Escolha hoje ou um dia que já passou.')
    try {
      await salvarSessaoFoco(banco, sessao ?? null, {
        materiaId,
        subtemaId: meus.some((s) => s.id === subtemaId) ? subtemaId : null,
        dia,
        segundos,
        nota: nota.trim(),
      })
      aoFechar()
    } catch {
      setErro('Não foi possível salvar. Tente de novo.')
    }
  }

  const daMateria = sessoes.filter((s) => s.materiaId === sessao?.materiaId)
  const primeiro = sessao?.trechos[0]
  const ultimo = sessao?.trechos.at(-1)

  return (
    <Folha titulo={recemConcluida ? 'Resumo da sessão' : sessao ? 'Editar sessão' : 'Anotar sessão'} aoFechar={aoFechar}>
      {recemConcluida && sessao && materia && (
        <section className="resumo completo" style={varsDaCor(materia.cor)}>
          <p>
            {materia.emoji} {materia.nome}
          </p>
          <p className="resumo-valor">{formatarTempo(sessao.segundos)}</p>
          {primeiro && ultimo && (
            <p>
              Das {hora.format(primeiro.inicio)} às {hora.format(ultimo.fim!)}
              {sessao.trechos.length > 1 && `, em ${sessao.trechos.length} partes`}
            </p>
          )}
          <p>
            Hoje: {formatarTempo(somarSegundos(daMateria, hoje, hoje))}. Na semana:{' '}
            {formatarTempo(somarSegundos(daMateria, inicioDaSemana(hoje), fimDaSemana(hoje)))}.
          </p>
        </section>
      )}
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
            <span>Nota (opcional)</span>
            <textarea rows={2} maxLength={1000} value={nota} onChange={(e) => setNota(e.target.value)} />
          </label>
          <label className="campo">
            <span>Matéria</span>
            <select value={materiaId} onChange={(e) => setMateriaId(e.target.value)}>
              {disponiveis.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.emoji} {m.nome}
                </option>
              ))}
            </select>
          </label>
          {meus.length > 0 && (
            <label className="campo">
              <span>Subtema</span>
              <select value={subtemaId} onChange={(e) => setSubtemaId(e.target.value)}>
                <option value="">Nenhum</option>
                {meus.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nome}
                  </option>
                ))}
              </select>
            </label>
          )}
          <CampoDuracao legenda="Tempo de foco" segundos={sessao?.segundos ?? 0} comSegundos={!!sessao} aoMudar={setSegundos} />
          <label className="campo">
            <span>Dia</span>
            <input type="date" max={hoje} value={dia} onChange={(e) => setDia(e.target.value)} />
          </label>
          {!!sessao?.trechos.length && <p className="suave">Se mudar o tempo ou o dia, a sessão deixa de ter horário de início e fim.</p>}
        </section>
        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}
        <button type="submit" className="botao grande">
          Salvar
        </button>
        {sessao && (
          <button type="button" className="botao texto perigo-texto" onClick={() => setExcluir(true)}>
            Apagar sessão
          </button>
        )}
      </form>
      {excluir && sessao && (
        <Confirmar
          titulo="Apagar sessão?"
          texto={<p>{formatarTempo(sessao.segundos)} de foco serão apagados. Não dá para desfazer.</p>}
          confirmar="Apagar"
          perigo
          aoCancelar={() => setExcluir(false)}
          aoConfirmar={() => void banco.sessoesFoco.delete(sessao.id).then(aoFechar)}
        />
      )}
    </Folha>
  )
}
