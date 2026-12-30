import { useState } from 'react'
import { baixar, entregar } from '../../app/arquivos'
import { useAgora } from '../../app/ganchos'
import {
  alternarPausa,
  concluirCronometro,
  descartarCronometro,
  editarRegistro,
  iniciarCronometro,
  registrar,
} from '../../banco/acoes'
import { banco } from '../../banco/banco'
import { gerarIcs } from '../../calendario/ics'
import { diaPorExtenso, type Dia } from '../../dominio/datas'
import {
  descreverRegra,
  formatarProgresso,
  formatarSequencia,
  formatarTempo,
  formatarValor,
  lerNumero,
  relogio,
  repeticaoNoRelogio,
} from '../../dominio/formato'
import { progressoEm, regraEm, sequenciaAtual } from '../../dominio/habitos'
import { estaRodando, segundosDecorridos } from '../../dominio/tempo'
import type { CronometroAtivo, Habito, Registro } from '../../dominio/tipos'
import { varsDaCor } from '../../ui/cores'
import { Confirmar, Folha } from '../../ui/Folha'
import { Icone } from '../../ui/Icone'
import type { Item } from './Hoje'

/** Entrada de valor: um número com a unidade ou, para tempo, horas, minutos e segundos. */
function FormValor({
  habito,
  inicial,
  memoInicial = '',
  botao,
  aoSalvar,
}: {
  habito: Habito
  inicial?: number
  memoInicial?: string
  botao: string
  aoSalvar: (valor: number, memo: string) => Promise<unknown>
}) {
  const tempo = habito.tipo === 'tempo'
  const v = inicial ?? 0
  const [n, setN] = useState(inicial === undefined ? '' : String(inicial).replace('.', ','))
  const [h, setH] = useState(inicial === undefined ? '' : String(Math.floor(v / 3600)))
  const [m, setM] = useState(inicial === undefined ? '' : String(Math.floor((v % 3600) / 60)))
  const [s, setS] = useState(inicial === undefined ? '' : String(v % 60))
  const [memo, setMemo] = useState(memoInicial)
  const [erro, setErro] = useState('')

  async function salvar() {
    const partes = [h, m, s].map((t) => (t.trim() === '' ? 0 : lerNumero(t)))
    const valor = tempo
      ? partes.includes(null)
        ? null
        : Math.round(partes[0]! * 3600 + partes[1]! * 60 + partes[2]!)
      : lerNumero(n)
    if (valor === null || valor <= 0) return setErro('Digite um valor maior que zero.')
    await aoSalvar(valor, memo.trim())
    setErro('')
    if (inicial === undefined) {
      setN('')
      setH('')
      setM('')
      setS('')
      setMemo('')
    }
  }

  return (
    <form
      className="form-valor"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        void salvar()
      }}
    >
      {tempo ? (
        <div className="linha-campos">
          {(
            [
              ['Horas', h, setH],
              ['Minutos', m, setM],
              ['Segundos', s, setS],
            ] as const
          ).map(([nome, valor, mudar]) => (
            <label key={nome} className="campo">
              <span>{nome}</span>
              <input inputMode="numeric" placeholder="0" value={valor} onChange={(e) => mudar(e.target.value)} />
            </label>
          ))}
        </div>
      ) : (
        <label className="campo">
          <span>Quantidade{habito.unidade && ` (${habito.unidade})`}</span>
          <input inputMode="decimal" value={n} onChange={(e) => setN(e.target.value)} />
        </label>
      )}
      <label className="campo">
        <span>Memo (opcional)</span>
        <textarea rows={2} value={memo} onChange={(e) => setMemo(e.target.value)} />
      </label>
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      <button type="submit" className="botao">
        {botao}
      </button>
    </form>
  )
}

const ORIGEM = { manual: 'anotado', atalho: 'atalho', cronometro: 'cronômetro', biblia: 'leitura da Bíblia' } as const

function LinhaRegistro({ habito, r, aberto, aoApagar }: { habito: Habito; r: Registro; aberto: boolean; aoApagar: () => void }) {
  const [editando, setEditando] = useState(aberto)
  const hora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })
  const primeiro = r.trechos[0]
  const ultimo = r.trechos.at(-1)
  return (
    <li className="registro">
      <div className="registro-linha">
        <span className="registro-texto">
          <strong>{formatarValor(habito, r.valor)}</strong>
          <span className="suave">
            {primeiro && ultimo ? `${hora.format(primeiro.inicio)} às ${hora.format(ultimo.fim ?? ultimo.inicio)}` : ORIGEM[r.origem]}
          </span>
          {r.memo && <span className="registro-memo">{r.memo}</span>}
        </span>
        <button type="button" className="redondo" aria-label="Editar registro" aria-expanded={editando} onClick={() => setEditando(!editando)}>
          <Icone nome="editar" tamanho={20} />
        </button>
        <button type="button" className="redondo" aria-label="Apagar registro" onClick={aoApagar}>
          <Icone nome="lixeira" tamanho={20} />
        </button>
      </div>
      {editando && (
        <FormValor
          habito={habito}
          inicial={r.valor}
          memoInicial={r.memo}
          botao="Salvar registro"
          aoSalvar={async (valor, memo) => {
            await editarRegistro(banco, r, valor, memo)
            setEditando(false)
          }}
        />
      )}
    </li>
  )
}

function Lembrete({ item, hoje }: { item: Item; hoje: Dia }) {
  const { habito, regras } = item
  const [aviso, setAviso] = useState('')
  if (!habito.lembrete) return null
  const repetir = repeticaoNoRelogio(regraEm(regras, hoje) ?? regras[0]!)

  function arquivo(): File | null {
    const texto = gerarIcs(habito, regraEm(regras, hoje)!, hoje)
    if (!texto) {
      setAviso('Este hábito não tem mais datas futuras.')
      return null
    }
    return new File([texto], 'lembrete-pinheiro.ics', { type: 'text/calendar' })
  }

  return (
    <section className="bloco">
      <h3>
        <Icone nome="sino" tamanho={20} /> Lembrete às {habito.lembrete.hora}
      </h3>
      {repetir ? (
        <>
          <p>Para tocar de verdade, crie um alarme no iPhone. Ele não usa e-mail nem internet e toca até no modo silencioso.</p>
          <ol className="passos">
            <li>Abra o app Relógio, toque em Alarmes e no botão +.</li>
            <li>
              Escolha <strong>{habito.lembrete.hora}</strong>.
            </li>
            <li>
              Em Repetir, marque <strong>{repetir}</strong>.
            </li>
            <li>
              Em Etiqueta, escreva <strong>{habito.nome}</strong> e salve.
            </li>
          </ol>
          <p className="suave">Se mudar o horário ou os dias aqui, mude também no Relógio.</p>
        </>
      ) : (
        <p>O alarme do Relógio só repete por dia da semana. Para esta frequência, use o Calendário.</p>
      )}
      <details className="ajuda" open={!repetir}>
        <summary>{repetir ? 'Prefere um aviso discreto no Calendário?' : 'Aviso no Calendário'}</summary>
        <div className="ajuda-corpo">
          <p>
            O Calendário dá um toque curto. Adicione o evento uma vez, salve em uma agenda do iCloud e confira se “Alerta” está em “Na hora
            do evento”. Se mudar o horário ou os dias, apague o evento antigo e adicione de novo.
          </p>
          <div className="linha-botoes">
            <button
              type="button"
              className="botao claro"
              onClick={() => {
                const a = arquivo()
                if (a) void entregar(a)
              }}
            >
              Adicionar ao Calendário
            </button>
            <button
              type="button"
              className="botao texto"
              onClick={() => {
                const a = arquivo()
                if (a) baixar(a)
              }}
            >
              Não abriu? Baixar arquivo
            </button>
          </div>
          <p>Não tocou? Em Ajustes, Notificações, Calendário, ligue as notificações e os sons. O modo silencioso e os Focos também calam esse aviso.</p>
        </div>
      </details>
      {aviso && (
        <p className="erro" role="alert">
          {aviso}
        </p>
      )}
    </section>
  )
}

export function DetalheHabito({
  item,
  registros,
  cronometro,
  dia,
  hoje,
  memoDe,
  aoFechar,
  aoEditar,
}: {
  item: Item
  registros: Registro[]
  cronometro: CronometroAtivo | undefined
  dia: Dia
  hoje: Dia
  /** Registro que abre pronto para receber o memo. */
  memoDe: string | undefined
  aoFechar: () => void
  aoEditar: () => void
}) {
  const { habito, regras, totais } = item
  const [apagar, setApagar] = useState<Registro | null>(null)
  const [trocar, setTrocar] = useState(false)
  const [escrever, setEscrever] = useState(memoDe)
  const meu = cronometro?.habitoId === habito.id && cronometro.dia === dia ? cronometro : undefined
  const outro = cronometro && !meu
  const rodando = meu ? estaRodando(meu.trechos) : false
  const agora = useAgora(rodando)
  const correndo = meu ? segundosDecorridos(meu.trechos, agora) : 0
  const regra = regraEm(regras, dia)!
  const p = progressoEm(regra, correndo ? new Map(totais).set(dia, (totais.get(dia) ?? 0) + correndo) : totais, dia)
  const sequencia = sequenciaAtual(habito, regras, totais, hoje)
  const falta = p.meta - p.valor

  async function concluir() {
    const id = await concluirCronometro(banco)
    if (id && habito.memoAoConcluir && p.completo) setEscrever(id)
  }

  return (
    <Folha
      titulo={`${habito.emoji} ${habito.nome}`}
      aoFechar={aoFechar}
      acao={
        <button type="button" className="redondo" aria-label="Editar hábito" onClick={aoEditar}>
          <Icone nome="editar" />
        </button>
      }
    >
      <section className={p.completo ? 'resumo completo' : 'resumo'} style={varsDaCor(habito.cor)}>
        <p className="suave">{diaPorExtenso(dia)}</p>
        <p className="resumo-valor">{formatarProgresso(habito, p.valor, p.meta)}</p>
        <div className="barra" role="progressbar" aria-label="Progresso" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.floor(p.fracao * 100))}>
          <span style={{ transform: `scaleX(${Math.min(1, p.fracao)})` }} />
        </div>
        <p>
          {p.completo
            ? falta < 0
              ? `Meta concluída, com ${formatarValor(habito, -falta)} a mais`
              : 'Meta concluída'
            : `${Math.floor(p.fracao * 100)}%, falta ${formatarValor(habito, falta)}`}
        </p>
        <p className="suave">
          {descreverRegra(habito, regra)}. Sequência: {formatarSequencia(sequencia.total, sequencia.unidade)}
        </p>
        {habito.descricao && <p>{habito.descricao}</p>}
      </section>

      {habito.tipo === 'tempo' && dia === hoje && (
        <section className="bloco cronometro">
          {meu ? (
            <>
              <p className="cronometro-relogio" role="timer">
                {relogio(correndo)}
              </p>
              <div className="linha-botoes">
                <button type="button" className="botao claro" onClick={() => void alternarPausa(banco)}>
                  {rodando ? 'Pausar' : 'Continuar'}
                </button>
                <button type="button" className="botao" onClick={() => void concluir()}>
                  Concluir
                </button>
              </div>
              <button type="button" className="botao texto" onClick={() => void descartarCronometro(banco)}>
                Descartar esta sessão
              </button>
              <p className="suave">O tempo continua certo com a tela bloqueada, mas o app não toca alarme.</p>
            </>
          ) : (
            <button type="button" className="botao" onClick={() => (outro ? setTrocar(true) : void iniciarCronometro(banco, habito.id))}>
              Iniciar cronômetro
            </button>
          )}
        </section>
      )}

      <section className="bloco">
        <h3>Registrar</h3>
        {habito.atalhos.length > 0 && (
          <div className="filtros">
            {habito.atalhos.map((a, i) => (
              <button
                key={i}
                type="button"
                className="ficha"
                onClick={() => void registrar(banco, { habitoId: habito.id, dia, valor: a.valor, origem: 'atalho' })}
              >
                {a.rotulo} +{formatarValor(habito, a.valor)}
              </button>
            ))}
          </div>
        )}
        <FormValor
          habito={habito}
          botao="Adicionar"
          aoSalvar={(valor, memo) => registrar(banco, { habitoId: habito.id, dia, valor, memo, origem: 'manual' })}
        />
      </section>

      {registros.length > 0 && (
        <section className="bloco">
          <h3>Registros do dia</h3>
          <ul className="registros">
            {[...registros]
              .sort((a, b) => a.criadoEm - b.criadoEm)
              .map((r) => (
                <LinhaRegistro key={r.id} habito={habito} r={r} aberto={r.id === escrever} aoApagar={() => setApagar(r)} />
              ))}
          </ul>
        </section>
      )}

      <Lembrete item={item} hoje={hoje} />

      {apagar && (
        <Confirmar
          titulo="Apagar registro?"
          texto={<p>{formatarValor(habito, apagar.valor)} sai deste dia. Não dá para desfazer.</p>}
          confirmar="Apagar"
          perigo
          aoCancelar={() => setApagar(null)}
          aoConfirmar={() => {
            void banco.registros.delete(apagar.id)
            setApagar(null)
          }}
        />
      )}
      {trocar && cronometro && (
        <Confirmar
          titulo="Trocar de cronômetro?"
          texto={
            <p>
              Já existe um cronômetro com {formatarTempo(segundosDecorridos(cronometro.trechos, Date.now()))}. Ele será concluído e
              salvo antes de começar este.
            </p>
          }
          confirmar="Salvar e começar"
          aoCancelar={() => setTrocar(false)}
          aoConfirmar={() => {
            void iniciarCronometro(banco, habito.id)
            setTrocar(false)
          }}
        />
      )}
    </Folha>
  )
}
