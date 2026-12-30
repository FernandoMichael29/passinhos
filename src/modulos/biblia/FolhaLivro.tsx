import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useAjuste } from '../../app/ganchos'
import { apagarLeitura, HABITO_BIBLIA, registrarLeitura } from '../../banco/acoesBiblia'
import { banco } from '../../banco/banco'
import {
  descreverTrecho,
  juntarCapitulos,
  porcentoLido,
  trechoValido,
  versiculosDoTrecho,
  type EstadoLivro,
  type LeituraBiblia,
  type ProgressoLivro,
  type TrechoBiblico,
} from '../../dominio/biblia'
import { dataCurta, diaValido, type Dia } from '../../dominio/datas'
import { formatarNumero, lerNumero } from '../../dominio/formato'
import { progressoEm, regraEm, totaisPorDia } from '../../dominio/habitos'
import type { Habito } from '../../dominio/tipos'
import { Escolha } from '../../ui/Campos'
import { Confirmar, Folha } from '../../ui/Folha'
import { Icone } from '../../ui/Icone'

type Quando = 'hoje' | 'outro' | 'antes'

function Lista({ nome, rotulo, valor, ate, aoMudar }: { nome: string; rotulo: string; valor: number; ate: number; aoMudar: (n: number) => void }) {
  return (
    <label className="campo">
      <span>{nome}</span>
      <select aria-label={rotulo} value={valor} onChange={(e) => aoMudar(Number(e.target.value))}>
        {Array.from({ length: ate }, (_, i) => (
          <option key={i} value={i + 1}>
            {i + 1}
          </option>
        ))}
      </select>
    </label>
  )
}

export function FolhaLivro({
  progresso: p,
  marca,
  leituras,
  capitulo = 1,
  hoje,
  aoFechar,
}: {
  progresso: ProgressoLivro
  marca: EstadoLivro['estado'] | undefined
  leituras: LeituraBiblia[]
  /** Capítulo que já abre escolhido. */
  capitulo?: number
  hoje: Dia
  aoFechar: () => void
}) {
  const l = p.livro
  const total = l.versiculos.length
  const fimDoCapitulo = (c: number) => l.versiculos[c - 1]!
  const [modo, setModo] = useState<'capitulos' | 'trecho'>('capitulos')
  const [marcados, setMarcados] = useState<ReadonlySet<number>>(() => new Set(p.lidos > 0 || capitulo > 1 || total === 1 ? [capitulo] : []))
  const [de, setDe] = useState({ cap: capitulo, ver: 1 })
  const [ate, setAte] = useState({ cap: capitulo, ver: fimDoCapitulo(capitulo) })
  const [quando, setQuando] = useState<Quando>('hoje')
  const [outro, setOutro] = useState(hoje)
  const [valor, setValor] = useState<string | null>(null)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [apagar, setApagar] = useState<LeituraBiblia | null>(null)
  const ligado = useAjuste<string>(HABITO_BIBLIA)

  const dia = quando === 'antes' ? null : quando === 'hoje' ? hoje : outro
  const habito = useLiveQuery(async () => {
    const h = ligado ? await banco.habitos.get(ligado) : undefined
    if (!h) return null
    const regras = await banco.regrasHabito.where('habitoId').equals(h.id).toArray()
    return { h, regras, totais: totaisPorDia(await banco.registros.where('habitoId').equals(h.id).toArray(), h.id) }
  }, [ligado])

  const trechos: TrechoBiblico[] =
    modo === 'capitulos'
      ? juntarCapitulos(l, marcados)
      : [{ livro: l.id, deCap: de.cap, deVer: de.ver, ateCap: ate.cap, ateVer: ate.ver }]
  const validos = trechos.length > 0 && trechos.every(trechoValido)

  /** Quanto somar no hábito, na unidade dele. Sem unidade conhecida, o que falta para a meta. */
  function sugestao(h: Habito): number {
    const unidade = h.unidade.toLowerCase()
    if (h.tipo === 'quantidade' && validos) {
      if (unidade.startsWith('cap')) return trechos.reduce((s, t) => s + t.ateCap - t.deCap + 1, 0)
      if (unidade.startsWith('vers')) return trechos.reduce((s, t) => s + versiculosDoTrecho(t), 0)
    }
    const regra = dia && diaValido(dia) ? regraEm(habito!.regras, dia) : undefined
    if (!regra) return 0
    const prog = progressoEm(regra, habito!.totais, dia!)
    const falta = Math.max(0, prog.meta - prog.valor)
    return h.tipo === 'tempo' ? Math.ceil(falta / 60) : falta
  }

  async function salvar() {
    setErro('')
    setAviso('')
    if (!validos) return setErro(modo === 'capitulos' ? 'Toque em pelo menos um capítulo.' : 'O fim do trecho precisa vir depois do começo.')
    if (dia !== null && (!diaValido(dia) || dia > hoje)) return setErro('Escolha hoje ou um dia que já passou.')
    let marcar: { habitoId: string; valor: number } | null = null
    if (habito && dia) {
      const n = valor === null ? sugestao(habito.h) : valor.trim() === '' ? 0 : lerNumero(valor)
      if (n === null) return setErro('Confira o valor para o hábito.')
      if (n > 0) marcar = { habitoId: habito.h.id, valor: habito.h.tipo === 'tempo' ? Math.round(n * 60) : n }
    }
    try {
      await registrarLeitura(banco, trechos, dia, marcar)
      void navigator.storage?.persist?.()
      setMarcados(new Set())
      setValor(null)
      setAviso(marcar ? `Leitura guardada e somada em ${habito!.h.nome}.` : 'Leitura guardada.')
    } catch {
      setErro('Não foi possível salvar. Tente de novo.')
    }
  }

  const alternar = (c: number) => {
    const novo = new Set(marcados)
    if (!novo.delete(c)) novo.add(c)
    setMarcados(novo)
    setAviso('')
  }
  const marcarEstado = (e: EstadoLivro['estado']) =>
    void (marca === e ? banco.estadoLivros.delete(l.id) : banco.estadoLivros.put({ id: l.id, estado: e }))

  return (
    <Folha titulo={l.nome} aoFechar={aoFechar}>
      <section className="bloco">
        <p className="resumo-valor">{formatarNumero(porcentoLido(p.lidos, p.total))}%</p>
        <p className="suave">
          {formatarNumero(p.lidos)} de {formatarNumero(p.total)} versículos, {total} {total === 1 ? 'capítulo' : 'capítulos'}
        </p>
        <div className="fichas">
          <button type="button" className="ficha" aria-pressed={marca === 'foco'} onClick={() => marcarEstado('foco')}>
            Em foco
          </button>
          <button type="button" className="ficha" aria-pressed={marca === 'pulado'} onClick={() => marcarEstado('pulado')}>
            Pular por agora
          </button>
        </div>
      </section>

      <section className="bloco">
        <Escolha
          legenda="O que você leu?"
          valor={modo}
          aoMudar={setModo}
          opcoes={[
            { valor: 'capitulos', nome: 'Capítulos' },
            { valor: 'trecho', nome: 'Trecho exato' },
          ]}
        />
        {modo === 'capitulos' ? (
          <>
            <div className="grade-mes">
              {l.versiculos.map((n, i) => {
                const lidos = p.porCapitulo[i]!
                return (
                  <button
                    key={i}
                    type="button"
                    className={`ficha capitulo ${lidos === n ? 'lido' : lidos > 0 ? 'parcial' : ''}`}
                    aria-pressed={marcados.has(i + 1)}
                    aria-label={`Capítulo ${i + 1}${lidos === n ? ', lido' : lidos ? `, ${lidos} de ${n} versículos lidos` : ''}`}
                    onClick={() => alternar(i + 1)}
                  >
                    {i + 1}
                  </button>
                )
              })}
            </div>
            {total > 1 && (
              <button
                type="button"
                className="botao texto pequeno"
                onClick={() => setMarcados(marcados.size === total ? new Set() : new Set(l.versiculos.map((_, i) => i + 1)))}
              >
                {marcados.size === total ? 'Limpar escolha' : 'Escolher todos'}
              </button>
            )}
          </>
        ) : (
          <>
            <div className="linha-campos">
              <Lista
                nome="Do capítulo"
                rotulo="Capítulo inicial"
                valor={de.cap}
                ate={total}
                aoMudar={(cap) => {
                  setDe({ cap, ver: 1 })
                  if (cap > ate.cap) setAte({ cap, ver: fimDoCapitulo(cap) })
                }}
              />
              <Lista nome="versículo" rotulo="Versículo inicial" valor={de.ver} ate={fimDoCapitulo(de.cap)} aoMudar={(ver) => setDe({ ...de, ver })} />
            </div>
            <div className="linha-campos">
              <Lista nome="Até o capítulo" rotulo="Capítulo final" valor={ate.cap} ate={total} aoMudar={(cap) => setAte({ cap, ver: fimDoCapitulo(cap) })} />
              <Lista nome="versículo" rotulo="Versículo final" valor={ate.ver} ate={fimDoCapitulo(ate.cap)} aoMudar={(ver) => setAte({ ...ate, ver })} />
            </div>
          </>
        )}
        <Escolha<Quando>
          legenda="Quando?"
          valor={quando}
          aoMudar={(q) => {
            setQuando(q)
            setValor(null)
          }}
          opcoes={[
            { valor: 'hoje', nome: 'Hoje' },
            { valor: 'outro', nome: 'Outro dia' },
            { valor: 'antes', nome: 'Já tinha lido' },
          ]}
        />
        {quando === 'outro' && (
          <label className="campo">
            <span>Dia da leitura</span>
            <input type="date" max={hoje} value={outro} onChange={(e) => setOutro(e.target.value)} />
          </label>
        )}
        {quando === 'antes' && <p className="suave">Entra na porcentagem, mas não marca nenhum dia.</p>}
        {habito && dia && (
          <label className="campo">
            <span>
              Somar em {habito.h.emoji} {habito.h.nome} ({habito.h.tipo === 'tempo' ? 'minutos' : habito.h.unidade || 'quantidade'})
            </span>
            <input inputMode="decimal" value={valor ?? String(sugestao(habito.h)).replace('.', ',')} onChange={(e) => setValor(e.target.value)} />
          </label>
        )}
        {validos && <p>{trechos.map(descreverTrecho).join('; ')}</p>}
        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}
        {aviso && <p role="status">{aviso}</p>}
        <button type="button" className="botao" onClick={() => void salvar()}>
          Registrar leitura
        </button>
      </section>

      {leituras.length > 0 && (
        <section className="bloco">
          <h3>Leituras deste livro</h3>
          <ul className="registros">
            {[...leituras]
              .sort((a, b) => b.criadoEm - a.criadoEm)
              .map((x) => (
                <li key={x.id} className="registro registro-linha">
                  <span className="registro-texto">
                    <strong>{descreverTrecho(x)}</strong>
                    <span className="suave">{x.dia ? dataCurta(x.dia) : 'lido antes'}</span>
                  </span>
                  <button type="button" className="redondo" aria-label={`Apagar leitura de ${descreverTrecho(x)}`} onClick={() => setApagar(x)}>
                    <Icone nome="lixeira" tamanho={20} />
                  </button>
                </li>
              ))}
          </ul>
        </section>
      )}
      {apagar && (
        <Confirmar
          titulo="Apagar leitura?"
          texto={
            <p>
              {descreverTrecho(apagar)} sai do progresso. {apagar.registroId && 'O registro criado no hábito também sai. '}Não dá para desfazer.
            </p>
          }
          confirmar="Apagar"
          perigo
          aoCancelar={() => setApagar(null)}
          aoConfirmar={() => {
            void apagarLeitura(banco, apagar.id)
            setApagar(null)
          }}
        />
      )}
    </Folha>
  )
}
