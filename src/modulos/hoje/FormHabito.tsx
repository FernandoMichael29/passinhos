import { useState, type ReactNode } from 'react'
import { criarCategoria, excluirHabito, salvarHabito } from '../../banco/acoes'
import { banco, novoId } from '../../banco/banco'
import { diaValido, SEMANA_CURTA, type Dia } from '../../dominio/datas'
import { lerNumero, UNIDADES, UNIDADES_TEMPO, type UnidadeTempo } from '../../dominio/formato'
import {
  CORES,
  type Categoria,
  type Cor,
  type Frequencia,
  type PeriodoDoDia,
  type PeriodoMeta,
  type TipoHabito,
} from '../../dominio/tipos'
import { PALETA } from '../../ui/cores'
import { Confirmar, Folha } from '../../ui/Folha'
import { Icone } from '../../ui/Icone'
import type { Item } from './Hoje'

const EMOJIS = ['🌷', '💧', '📖', '📚', '🏠', '🍎', '🧘‍♀️', '🏃‍♀️', '😴', '💊', '✍️', '🎧']
const PROPRIA = '__propria__'

const FREQUENCIAS: { tipo: Frequencia['tipo']; nome: string }[] = [
  { tipo: 'todos', nome: 'Todos os dias' },
  { tipo: 'diasSemana', nome: 'Dias da semana' },
  { tipo: 'vezesSemana', nome: 'X dias por semana' },
  { tipo: 'diasMes', nome: 'Dias do mês' },
  { tipo: 'vezesMes', nome: 'X dias por mês' },
  { tipo: 'aCada', nome: 'A cada X dias' },
]

/** Primeiro símbolo digitado, sem partir emojis compostos. */
const primeiroSimbolo = (t: string): string =>
  [...new Intl.Segmenter('pt-BR', { granularity: 'grapheme' }).segment(t.trim())].at(-1)?.segment ?? ''

function Escolha<T extends string>({
  legenda,
  opcoes,
  valor,
  aoMudar,
}: {
  legenda: string
  opcoes: readonly { valor: T; nome: string }[]
  valor: T
  aoMudar: (v: T) => void
}) {
  return (
    <div className="campo" role="group" aria-label={legenda}>
      <span>{legenda}</span>
      <div className="fichas">
        {opcoes.map((o) => (
          <button key={o.valor} type="button" className="ficha" aria-pressed={o.valor === valor} onClick={() => aoMudar(o.valor)}>
            {o.nome}
          </button>
        ))}
      </div>
    </div>
  )
}

function Chave({ nome, ligada, aoMudar, ajuda }: { nome: string; ligada: boolean; aoMudar: (v: boolean) => void; ajuda?: ReactNode }) {
  return (
    <label className="chave">
      <span>
        {nome}
        {ajuda && <small>{ajuda}</small>}
      </span>
      <input type="checkbox" role="switch" checked={ligada} onChange={(e) => aoMudar(e.target.checked)} />
    </label>
  )
}

const paraTexto = (n: number) => String(Math.round(n * 1000) / 1000).replace('.', ',')

export function FormHabito({
  item,
  categorias,
  temRegistros,
  hoje,
  aoFechar,
}: {
  item: Item | undefined
  categorias: Categoria[]
  temRegistros: boolean
  hoje: Dia
  aoFechar: () => void
}) {
  const h = item?.habito
  const regra = item?.regras.reduce((a, b) => (b.validaDe > a.validaDe ? b : a))
  const f = regra?.frequencia
  const fator = h?.tipo === 'tempo' ? UNIDADES_TEMPO[h.unidade as UnidadeTempo] : 1
  const conhecida = !h || h.tipo === 'tempo' || (UNIDADES as readonly string[]).includes(h.unidade)

  const [nome, setNome] = useState(h?.nome ?? '')
  const [descricao, setDescricao] = useState(h?.descricao ?? '')
  const [emoji, setEmoji] = useState(h?.emoji ?? '🌷')
  const [cor, setCor] = useState<Cor>(h?.cor ?? 'rosa')
  const [categoriaId, setCategoriaId] = useState(h?.categoriaId ?? '')
  const [novaCategoria, setNovaCategoria] = useState('')
  const [tipo, setTipo] = useState<TipoHabito>(h?.tipo ?? 'quantidade')
  const [unidade, setUnidade] = useState(h?.tipo === 'quantidade' ? (conhecida ? h.unidade : PROPRIA) : 'vezes')
  const [unidadePropria, setUnidadePropria] = useState(conhecida ? '' : h!.unidade)
  const [unidadeTempo, setUnidadeTempo] = useState<UnidadeTempo>(h?.tipo === 'tempo' ? (h.unidade as UnidadeTempo) : 'min')
  const [meta, setMeta] = useState(regra ? paraTexto(regra.meta / fator) : '')
  const [atalhos, setAtalhos] = useState(h?.atalhos.map((a) => ({ rotulo: a.rotulo, valor: paraTexto(a.valor / fator) })) ?? [])
  const [periodoMeta, setPeriodoMeta] = useState<PeriodoMeta>(regra?.periodoMeta ?? 'dia')
  const [freq, setFreq] = useState<Frequencia['tipo']>(f?.tipo ?? 'todos')
  const [diasSemana, setDiasSemana] = useState<number[]>(f?.tipo === 'diasSemana' ? f.dias : [])
  const [diasMes, setDiasMes] = useState<number[]>(f?.tipo === 'diasMes' ? f.dias : [])
  const [vezes, setVezes] = useState(f?.tipo === 'vezesSemana' || f?.tipo === 'vezesMes' ? String(f.vezes) : '3')
  const [intervalo, setIntervalo] = useState(f?.tipo === 'aCada' ? String(f.intervalo) : '2')
  const [periodoDoDia, setPeriodoDoDia] = useState<PeriodoDoDia>(h?.periodoDoDia ?? 'qualquer')
  const [comLembrete, setComLembrete] = useState(!!h?.lembrete)
  const [hora, setHora] = useState(h?.lembrete?.hora ?? '08:00')
  const [memoAoConcluir, setMemoAoConcluir] = useState(h?.memoAoConcluir ?? false)
  const [inicio, setInicio] = useState(h?.inicio ?? hoje)
  const [comFim, setComFim] = useState(!!h?.fim)
  const [fim, setFim] = useState(h?.fim ?? hoje)
  const [erro, setErro] = useState('')
  const [remover, setRemover] = useState<'arquivar' | 'excluir' | null>(null)

  const alternar = (lista: number[], n: number) => (lista.includes(n) ? lista.filter((x) => x !== n) : [...lista, n].sort((a, b) => a - b))

  function montarFrequencia(): Frequencia | string {
    if (periodoMeta !== 'dia') return { tipo: 'todos' }
    const v = Number(vezes)
    const i = Number(intervalo)
    switch (freq) {
      case 'todos':
        return { tipo: 'todos' }
      case 'diasSemana':
        return diasSemana.length ? { tipo: freq, dias: diasSemana } : 'Escolha pelo menos um dia da semana.'
      case 'diasMes':
        return diasMes.length ? { tipo: freq, dias: diasMes } : 'Escolha pelo menos um dia do mês.'
      case 'vezesSemana':
        return Number.isInteger(v) && v >= 1 && v <= 7 ? { tipo: freq, vezes: v } : 'Os dias por semana vão de 1 a 7.'
      case 'vezesMes':
        return Number.isInteger(v) && v >= 1 && v <= 31 ? { tipo: freq, vezes: v } : 'Os dias por mês vão de 1 a 31.'
      case 'aCada':
        return Number.isInteger(i) && i >= 1 && i <= 365 ? { tipo: freq, intervalo: i } : 'O intervalo vai de 1 a 365 dias.'
    }
  }

  async function salvar() {
    const f1 = tipo === 'tempo' ? UNIDADES_TEMPO[unidadeTempo] : 1
    const valorMeta = lerNumero(meta)
    const frequencia = montarFrequencia()
    const listaAtalhos = atalhos
      .filter((a) => a.valor.trim())
      .map((a) => ({ rotulo: a.rotulo.trim(), valor: (lerNumero(a.valor) ?? 0) * f1 }))
    if (!nome.trim()) return setErro('Dê um nome ao hábito.')
    if (valorMeta === null || valorMeta <= 0) return setErro('Digite uma meta maior que zero.')
    if (typeof frequencia === 'string') return setErro(frequencia)
    if (listaAtalhos.some((a) => a.valor <= 0)) return setErro('Cada atalho precisa de um valor maior que zero.')
    if (unidade === PROPRIA && tipo === 'quantidade' && !unidadePropria.trim()) return setErro('Escreva o nome da sua unidade.')
    if (!diaValido(inicio)) return setErro('Escolha a data de início.')
    if (comFim && (!diaValido(fim) || fim < inicio)) return setErro('A data de fim precisa ser depois do início.')
    if (comLembrete && !hora) return setErro('Escolha o horário do lembrete.')

    try {
      const categoria =
        categoriaId === '__nova__' ? (novaCategoria.trim() ? await criarCategoria(banco, novaCategoria.trim()) : null) : categoriaId || null
      const antigo = h?.lembrete
      await salvarHabito(
        banco,
        h?.id ?? null,
        {
          nome: nome.trim(),
          descricao: descricao.trim(),
          emoji: emoji || '🌷',
          cor,
          categoriaId: categoria,
          tipo,
          unidade: tipo === 'tempo' ? unidadeTempo : unidade === PROPRIA ? unidadePropria.trim() : unidade,
          atalhos: listaAtalhos,
          periodoDoDia,
          lembrete: comLembrete ? { hora, uid: antigo?.uid ?? novoId(), sequencia: antigo ? antigo.sequencia + 1 : 0 } : null,
          memoAoConcluir,
          inicio,
          fim: comFim ? fim : null,
        },
        { frequencia, periodoMeta, meta: valorMeta * f1 },
        hoje,
      )
      void navigator.storage?.persist?.()
      aoFechar()
    } catch {
      setErro('Não foi possível salvar. Confira se o iPhone tem espaço livre e tente de novo.')
    }
  }

  return (
    <Folha titulo={h ? 'Editar hábito' : 'Novo hábito'} aoFechar={aoFechar}>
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
          <label className="campo">
            <span>Descrição (opcional)</span>
            <input value={descricao} maxLength={200} autoComplete="off" onChange={(e) => setDescricao(e.target.value)} />
          </label>
          <div className="campo">
            <label htmlFor="emoji">Emoji</label>
            <div className="fichas">
              <input id="emoji" className="emoji-campo" value={emoji} autoComplete="off" onChange={(e) => setEmoji(primeiroSimbolo(e.target.value))} />
              {EMOJIS.map((e) => (
                <button key={e} type="button" className="ficha emoji" aria-label={`Usar ${e}`} aria-pressed={emoji === e} onClick={() => setEmoji(e)}>
                  {e}
                </button>
              ))}
            </div>
          </div>
          <div className="campo" role="group" aria-label="Cor">
            <span>Cor</span>
            <div className="fichas">
              {CORES.map((c) => (
                <button
                  key={c}
                  type="button"
                  className="cor"
                  aria-label={PALETA[c].nome}
                  aria-pressed={cor === c}
                  style={{ background: PALETA[c].forte }}
                  onClick={() => setCor(c)}
                >
                  {cor === c && <Icone nome="feito" />}
                </button>
              ))}
            </div>
          </div>
          <label className="campo">
            <span>Categoria</span>
            <select value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)}>
              <option value="">Sem categoria</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
              <option value="__nova__">Nova categoria…</option>
            </select>
          </label>
          {categoriaId === '__nova__' && (
            <label className="campo">
              <span>Nome da categoria</span>
              <input value={novaCategoria} maxLength={40} autoComplete="off" onChange={(e) => setNovaCategoria(e.target.value)} />
            </label>
          )}
        </section>

        <section className="bloco">
          <h3>Meta</h3>
          {temRegistros ? (
            <p className="suave">A medida não muda depois do primeiro registro, para o histórico continuar certo.</p>
          ) : (
            <Escolha
              legenda="Medir por"
              valor={tipo}
              aoMudar={setTipo}
              opcoes={[
                { valor: 'quantidade', nome: 'Quantidade' },
                { valor: 'tempo', nome: 'Tempo' },
              ]}
            />
          )}
          <div className="linha-campos">
            <label className="campo">
              <span>Valor</span>
              <input inputMode="decimal" value={meta} onChange={(e) => setMeta(e.target.value)} />
            </label>
            {tipo === 'tempo' ? (
              <label className="campo">
                <span>Unidade</span>
                <select value={unidadeTempo} onChange={(e) => setUnidadeTempo(e.target.value as UnidadeTempo)}>
                  <option value="s">segundos</option>
                  <option value="min">minutos</option>
                  <option value="h">horas</option>
                </select>
              </label>
            ) : (
              <label className="campo">
                <span>Unidade</span>
                <select value={unidade} disabled={temRegistros} onChange={(e) => setUnidade(e.target.value)}>
                  {UNIDADES.map((u) => (
                    <option key={u} value={u}>
                      {u || 'sem unidade'}
                    </option>
                  ))}
                  <option value={PROPRIA}>unidade própria…</option>
                </select>
              </label>
            )}
          </div>
          {tipo === 'quantidade' && unidade === PROPRIA && (
            <label className="campo">
              <span>Sua unidade</span>
              <input value={unidadePropria} maxLength={20} autoComplete="off" disabled={temRegistros} onChange={(e) => setUnidadePropria(e.target.value)} />
            </label>
          )}
          <Escolha
            legenda="Alcançar a meta"
            valor={periodoMeta}
            aoMudar={setPeriodoMeta}
            opcoes={[
              { valor: 'dia', nome: 'Por dia' },
              { valor: 'semana', nome: 'Por semana' },
              { valor: 'mes', nome: 'Por mês' },
            ]}
          />
          {periodoMeta === 'dia' && (
            <>
              <label className="campo">
                <span>Frequência</span>
                <select value={freq} onChange={(e) => setFreq(e.target.value as Frequencia['tipo'])}>
                  {FREQUENCIAS.map((o) => (
                    <option key={o.tipo} value={o.tipo}>
                      {o.nome}
                    </option>
                  ))}
                </select>
              </label>
              {freq === 'diasSemana' && (
                <div className="fichas" role="group" aria-label="Dias da semana">
                  {SEMANA_CURTA.map((d, i) => (
                    <button key={d} type="button" className="ficha" aria-pressed={diasSemana.includes(i)} onClick={() => setDiasSemana(alternar(diasSemana, i))}>
                      {d}
                    </button>
                  ))}
                </div>
              )}
              {freq === 'diasMes' && (
                <>
                  <div className="grade-mes" role="group" aria-label="Dias do mês">
                    {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                      <button key={d} type="button" className="ficha" aria-pressed={diasMes.includes(d)} onClick={() => setDiasMes(alternar(diasMes, d))}>
                        {d}
                      </button>
                    ))}
                  </div>
                  <p className="suave">Em meses mais curtos, 29, 30 e 31 passam para o último dia.</p>
                </>
              )}
              {(freq === 'vezesSemana' || freq === 'vezesMes') && (
                <label className="campo">
                  <span>{freq === 'vezesSemana' ? 'Quantos dias por semana' : 'Quantos dias por mês'}</span>
                  <input inputMode="numeric" value={vezes} onChange={(e) => setVezes(e.target.value)} />
                </label>
              )}
              {freq === 'aCada' && (
                <label className="campo">
                  <span>Intervalo em dias</span>
                  <input inputMode="numeric" value={intervalo} onChange={(e) => setIntervalo(e.target.value)} />
                </label>
              )}
            </>
          )}
          {h && <p className="suave">Mudanças na meta e na frequência valem de hoje em diante.</p>}
        </section>

        <section className="bloco">
          <h3>Atalhos</h3>
          <p className="suave">Botões para somar rápido, como “Copo” com 200. O primeiro é usado pelo + da tela Hoje.</p>
          {atalhos.map((a, i) => (
            <div key={i} className="linha-campos">
              <label className="campo">
                <span>Nome</span>
                <input value={a.rotulo} maxLength={20} autoComplete="off" onChange={(e) => setAtalhos(atalhos.map((x, j) => (j === i ? { ...x, rotulo: e.target.value } : x)))} />
              </label>
              <label className="campo">
                <span>Valor</span>
                <input inputMode="decimal" value={a.valor} onChange={(e) => setAtalhos(atalhos.map((x, j) => (j === i ? { ...x, valor: e.target.value } : x)))} />
              </label>
              <button type="button" className="redondo" aria-label="Remover atalho" onClick={() => setAtalhos(atalhos.filter((_, j) => j !== i))}>
                <Icone nome="lixeira" tamanho={20} />
              </button>
            </div>
          ))}
          {atalhos.length < 4 && (
            <button type="button" className="botao claro" onClick={() => setAtalhos([...atalhos, { rotulo: '', valor: '' }])}>
              Adicionar atalho
            </button>
          )}
        </section>

        <section className="bloco">
          <h3>Quando</h3>
          <Escolha
            legenda="Período do dia"
            valor={periodoDoDia}
            aoMudar={setPeriodoDoDia}
            opcoes={[
              { valor: 'qualquer', nome: 'Qualquer' },
              { valor: 'manha', nome: 'Manhã' },
              { valor: 'tarde', nome: 'Tarde' },
              { valor: 'noite', nome: 'Noite' },
            ]}
          />
          <Chave nome="Lembrete" ligada={comLembrete} aoMudar={setComLembrete} ajuda="Pelo Calendário do iPhone. Adicione o evento ao abrir o hábito." />
          {comLembrete && (
            <label className="campo">
              <span>Horário</span>
              <input type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
            </label>
          )}
          <label className="campo">
            <span>Começa em</span>
            <input type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
          </label>
          <Chave nome="Tem data para terminar" ligada={comFim} aoMudar={setComFim} />
          {comFim && (
            <label className="campo">
              <span>Termina em</span>
              <input type="date" value={fim} min={inicio} onChange={(e) => setFim(e.target.value)} />
            </label>
          )}
          <Chave nome="Abrir para escrever um memo ao concluir" ligada={memoAoConcluir} aoMudar={setMemoAoConcluir} />
        </section>

        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}
        <button type="submit" className="botao grande">
          Salvar
        </button>
        {h && (
          <div className="linha-botoes">
            <button type="button" className="botao claro" onClick={() => setRemover('arquivar')}>
              Arquivar
            </button>
            <button type="button" className="botao texto perigo-texto" onClick={() => setRemover('excluir')}>
              Excluir
            </button>
          </div>
        )}
      </form>

      {remover === 'arquivar' && h && (
        <Confirmar
          titulo="Arquivar hábito?"
          texto={<p>Ele sai da tela Hoje e o histórico fica guardado. Você pode trazer de volta em Ajustes.</p>}
          confirmar="Arquivar"
          aoCancelar={() => setRemover(null)}
          aoConfirmar={() => void banco.habitos.update(h.id, { arquivadoEm: Date.now() }).then(aoFechar)}
        />
      )}
      {remover === 'excluir' && h && (
        <Confirmar
          titulo="Excluir para sempre?"
          texto={
            <p>
              “{h.nome}” e todos os registros dele serão apagados. Não dá para desfazer. Para só tirar da tela, prefira arquivar.
            </p>
          }
          confirmar="Excluir tudo"
          perigo
          aoCancelar={() => setRemover(null)}
          aoConfirmar={() => void excluirHabito(banco, h.id).then(aoFechar)}
        />
      )}
    </Folha>
  )
}
