import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { instalado, useAgora, useDados, useHoje } from '../../app/ganchos'
import { backupAtrasado } from '../../backup/backup'
import { concluirCronometro } from '../../banco/acoes'
import { banco } from '../../banco/banco'
import { diaDoMes, diaPorExtenso, SEMANA_CURTA, semanaDe, somarDias, type Dia } from '../../dominio/datas'
import { agendadoEm, conclusaoDoDia, regraEm, totaisPorDia, type Totais } from '../../dominio/habitos'
import { relogio } from '../../dominio/formato'
import { estaRodando, segundosDecorridos } from '../../dominio/tempo'
import type { CronometroAtivo, Habito, PeriodoDoDia, RegraHabito } from '../../dominio/tipos'
import { Icone } from '../../ui/Icone'
import { CartaoHabito } from './CartaoHabito'
import { DetalheHabito } from './DetalheHabito'
import { FormHabito } from './FormHabito'

export interface Item {
  habito: Habito
  regras: RegraHabito[]
  totais: Totais
}

const PERIODOS: { valor: PeriodoDoDia; nome: string }[] = [
  { valor: 'manha', nome: 'Manhã' },
  { valor: 'tarde', nome: 'Tarde' },
  { valor: 'noite', nome: 'Noite' },
  { valor: 'qualquer', nome: 'A qualquer hora' },
]

function Anel({ fracao }: { fracao: number | null }) {
  const volta = 2 * Math.PI * 17
  const f = fracao ?? 0
  return (
    <svg className={f >= 1 ? 'anel cheio' : 'anel'} viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="17" className="anel-fundo" />
      {f > 0 && (
        <circle cx="20" cy="20" r="17" className="anel-valor" strokeDasharray={`${volta * f} ${volta}`} transform="rotate(-90 20 20)" />
      )}
    </svg>
  )
}

function BarraSemanal({ dia, hoje, itens, aoEscolher }: { dia: Dia; hoje: Dia; itens: Item[]; aoEscolher: (d: Dia) => void }) {
  const dias = semanaDe(dia)
  const proxima = somarDias(dias[0]!, 7)
  return (
    <section className="semana" aria-label="Semana">
      <div className="semana-topo">
        <button type="button" className="redondo" aria-label="Semana anterior" onClick={() => aoEscolher(somarDias(dia, -7))}>
          <Icone nome="voltar" />
        </button>
        <span>{diaPorExtenso(dia)}</span>
        <button
          type="button"
          className="redondo"
          aria-label="Próxima semana"
          disabled={proxima > hoje}
          onClick={() => aoEscolher(somarDias(dia, 7) > hoje ? hoje : somarDias(dia, 7))}
        >
          <Icone nome="adiante" />
        </button>
      </div>
      <div className="semana-dias">
        {dias.map((d, i) => {
          const f = d > hoje ? null : conclusaoDoDia(itens, d)
          const pct = f === null ? '' : `, ${Math.floor(f * 100)}% concluído`
          return (
            <button
              key={d}
              type="button"
              className="dia"
              disabled={d > hoje}
              aria-pressed={d === dia}
              aria-label={`${diaPorExtenso(d)}${pct}`}
              onClick={() => aoEscolher(d)}
            >
              <span className={d === hoje ? 'dia-nome hoje' : 'dia-nome'}>{SEMANA_CURTA[i]}</span>
              <span className="dia-numero">
                <Anel fracao={f} />
                {diaDoMes(d)}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

function Avisos({ habitos }: { habitos: Habito[] }) {
  const ultimo = useLiveQuery(async () => ((await banco.ajustes.get('ultimoBackup'))?.valor as number | null | undefined) ?? null)
  const primeiro = habitos.length ? Math.min(...habitos.map((h) => h.criadoEm)) : null
  return (
    <>
      {!instalado() && (
        <div className="aviso">
          <strong>Instale antes de começar</strong>
          <p>
            No iPhone, abra este link no Safari, toque em Compartilhar e depois em “Adicionar à Tela de Início”. Use sempre o app
            instalado: o que for anotado aqui no navegador não aparece nele.
          </p>
        </div>
      )}
      {ultimo !== undefined && backupAtrasado(ultimo, primeiro) && (
        <a className="aviso aviso-link" href="#/mais/backup">
          <span>
            <strong>Hora do backup</strong>
            <br />
            {ultimo === null ? 'Você ainda não guardou nenhum.' : 'O último tem mais de 7 dias.'}
          </span>
          <Icone nome="adiante" />
        </a>
      )}
    </>
  )
}

function CronometroSolto({ cronometro, habito }: { cronometro: CronometroAtivo; habito: Habito | undefined }) {
  const agora = useAgora(estaRodando(cronometro.trechos))
  return (
    <div className="aviso aviso-link">
      <span>
        <strong>
          {habito?.emoji} {habito?.nome}: {relogio(segundosDecorridos(cronometro.trechos, agora))}
        </strong>
        <br />
        Cronômetro de {diaPorExtenso(cronometro.dia)}
      </span>
      <button type="button" className="botao pequeno" onClick={() => void concluirCronometro(banco)}>
        Concluir
      </button>
    </div>
  )
}

const LOGO = `${import.meta.env.BASE_URL}icone.svg`

export function Hoje() {
  const hoje = useHoje()
  const dados = useDados()
  const [diaEscolhido, setDia] = useState<Dia | null>(null)
  const [categoria, setCategoria] = useState<string | null>(null)
  const [aberto, setAberto] = useState<{ id: string; memoDe?: string } | null>(null)
  const [form, setForm] = useState<{ id: string | null } | null>(null)
  const [desfazer, setDesfazer] = useState<{ registroId: string; texto: string } | null>(null)

  // Sem dia escolhido, a tela acompanha o dia de hoje na virada da meia-noite.
  const dia = diaEscolhido ?? hoje

  useEffect(() => {
    if (!desfazer) return
    const t = setTimeout(() => setDesfazer(null), 6000)
    return () => clearTimeout(t)
  }, [desfazer])

  const itens = useMemo<Item[]>(
    () =>
      (dados?.habitos ?? [])
        .filter((h) => h.arquivadoEm === null)
        .map((habito) => ({
          habito,
          regras: dados!.regras.filter((r) => r.habitoId === habito.id),
          totais: totaisPorDia(dados!.registros, habito.id),
        })),
    [dados],
  )

  if (!dados) return null

  const doDia = itens.filter(({ habito, regras }) => {
    const regra = regraEm(regras, dia)
    return regra && agendadoEm(habito, regra, dia)
  })
  const visiveis = doDia.filter((i) => categoria === null || i.habito.categoriaId === categoria)
  const usadas = dados.categorias.filter((c) => itens.some((i) => i.habito.categoriaId === c.id))
  const grupos = PERIODOS.map((p) => ({ ...p, itens: visiveis.filter((i) => i.habito.periodoDoDia === p.valor) })).filter((g) => g.itens.length)
  const itemAberto = itens.find((i) => i.habito.id === aberto?.id)

  // Cronômetro que não aparece em nenhum cartão visível: de ontem, de outro dia ou fora do filtro.
  const c = dados.cronometro
  const solto = c && !(c.dia === dia && visiveis.some((i) => i.habito.id === c.habitoId)) ? c : null

  return (
    <>
      <header className="topo">
        <img className="logo" src={LOGO} alt="" width={40} height={40} />
        <h1 className="titulo">{dia === hoje ? 'Hoje' : 'Outro dia'}</h1>
        {dia !== hoje && (
          <button type="button" className="botao claro pequeno" onClick={() => setDia(null)}>
            Voltar para hoje
          </button>
        )}
        <button type="button" className="redondo destaque" aria-label="Novo hábito" onClick={() => setForm({ id: null })}>
          <Icone nome="adicionar" />
        </button>
      </header>

      <BarraSemanal dia={dia} hoje={hoje} itens={itens} aoEscolher={(d) => setDia(d === hoje ? null : d)} />
      <Avisos habitos={dados.habitos} />
      {solto && <CronometroSolto cronometro={solto} habito={dados.habitos.find((h) => h.id === solto.habitoId)} />}

      {usadas.length > 0 && (
        <div className="filtros" role="group" aria-label="Filtrar por categoria">
          <button type="button" className="ficha" aria-pressed={categoria === null} onClick={() => setCategoria(null)}>
            Todos
          </button>
          {usadas.map((c) => (
            <button key={c.id} type="button" className="ficha" aria-pressed={categoria === c.id} onClick={() => setCategoria(c.id)}>
              {c.nome}
            </button>
          ))}
        </div>
      )}

      {itens.length === 0 ? (
        <div className="vazio">
          <img className="logo" src={LOGO} alt="" width={96} height={96} />
          <p className="vazio-titulo">Um dia de cada vez</p>
          <p>Crie seu primeiro hábito com a unidade, a meta e os dias que combinam com você.</p>
          <button type="button" className="botao" onClick={() => setForm({ id: null })}>
            Criar hábito
          </button>
        </div>
      ) : visiveis.length === 0 ? (
        <div className="vazio">
          <p>Nenhum hábito para este dia{categoria ? ' nesta categoria' : ''}.</p>
        </div>
      ) : (
        grupos.map((g) => (
          <section key={g.valor} className="grupo">
            {(grupos.length > 1 || g.valor !== 'qualquer') && <h2 className="subtitulo">{g.nome}</h2>}
            <ul className="cartoes">
              {g.itens.map((item) => (
                <CartaoHabito
                  key={item.habito.id}
                  item={item}
                  dia={dia}
                  hoje={hoje}
                  cronometro={c?.habitoId === item.habito.id && c.dia === dia ? c : undefined}
                  outroCronometro={!!c && !(c.habitoId === item.habito.id && c.dia === dia)}
                  aoAbrir={(memoDe) => setAberto({ id: item.habito.id, memoDe })}
                  aoRegistrar={(registroId, texto) => setDesfazer({ registroId, texto })}
                />
              ))}
            </ul>
          </section>
        ))
      )}

      {desfazer && (
        <div className="desfazer" role="status">
          <span>{desfazer.texto}</span>
          <button
            type="button"
            onClick={() => {
              void banco.registros.delete(desfazer.registroId)
              setDesfazer(null)
            }}
          >
            Desfazer
          </button>
        </div>
      )}

      {itemAberto && !form && (
        <DetalheHabito
          item={itemAberto}
          registros={dados.registros.filter((r) => r.habitoId === itemAberto.habito.id && r.dia === dia)}
          cronometro={dados.cronometro}
          dia={dia}
          hoje={hoje}
          memoDe={aberto?.memoDe}
          aoFechar={() => setAberto(null)}
          aoEditar={() => setForm({ id: itemAberto.habito.id })}
        />
      )}
      {form && (
        <FormHabito
          item={itens.find((i) => i.habito.id === form.id)}
          categorias={dados.categorias}
          temRegistros={dados.registros.some((r) => r.habitoId === form.id)}
          hoje={hoje}
          aoFechar={() => setForm(null)}
        />
      )}
    </>
  )
}
