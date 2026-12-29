import { useAgora } from '../../app/ganchos'
import { alternarPausa, iniciarCronometro, registrar } from '../../banco/acoes'
import { banco } from '../../banco/banco'
import type { Dia } from '../../dominio/datas'
import { progressoEm, regraEm, sequenciaAtual, vezesNoPeriodo } from '../../dominio/habitos'
import { formatarProgresso, formatarSequencia, formatarValor, relogio } from '../../dominio/formato'
import { estaRodando, segundosDecorridos } from '../../dominio/tempo'
import type { CronometroAtivo } from '../../dominio/tipos'
import { varsDaCor } from '../../ui/cores'
import { Icone } from '../../ui/Icone'
import type { Item } from './Hoje'

export function CartaoHabito({
  item,
  dia,
  hoje,
  cronometro,
  outroCronometro,
  aoAbrir,
  aoRegistrar,
}: {
  item: Item
  dia: Dia
  hoje: Dia
  cronometro: CronometroAtivo | undefined
  /** Há cronômetro em outro hábito ou dia: abrir o detalhe, que pede confirmação. */
  outroCronometro: boolean
  aoAbrir: (memoDe?: string) => void
  aoRegistrar: (registroId: string, texto: string) => void
}) {
  const { habito, regras, totais } = item
  const regra = regraEm(regras, dia)!
  const rodando = cronometro ? estaRodando(cronometro.trechos) : false
  const agora = useAgora(rodando)
  const correndo = cronometro ? segundosDecorridos(cronometro.trechos, agora) : 0
  const p = progressoEm(regra, correndo ? new Map(totais).set(dia, (totais.get(dia) ?? 0) + correndo) : totais, dia)
  const vezes = vezesNoPeriodo(regra, totais, dia)
  const sequencia = sequenciaAtual(habito, regras, totais, hoje)
  const pct = Math.floor(p.fracao * 100)

  // Um toque soma o primeiro atalho; sem atalho, soma 1 quando a meta é pequena. Senão, abre para digitar.
  const passo = habito.atalhos[0]?.valor ?? (p.meta <= 20 ? 1 : null)

  async function somar() {
    if (passo === null || (p.completo && p.meta === 1)) return aoAbrir()
    const id = await registrar(banco, { habitoId: habito.id, dia, valor: passo, origem: 'atalho' })
    aoRegistrar(id, `${habito.nome}: +${formatarValor(habito, passo)}`)
    if (habito.memoAoConcluir && !p.completo && p.valor + passo >= p.meta) aoAbrir(id)
  }

  return (
    <li className={p.completo ? 'cartao completo' : 'cartao'} style={varsDaCor(habito.cor)}>
      <span className="cartao-barra" style={{ transform: `scaleX(${Math.min(1, p.fracao)})` }} aria-hidden="true" />
      <button type="button" className="cartao-corpo" onClick={() => aoAbrir()}>
        <span className="cartao-emoji" aria-hidden="true">
          {habito.emoji}
        </span>
        <span className="cartao-texto">
          <span className="cartao-nome">{habito.nome}</span>
          <span className="cartao-valor">
            {formatarProgresso(habito, p.valor, p.meta)}
            {regra.periodoMeta !== 'dia' && (regra.periodoMeta === 'semana' ? ' na semana' : ' no mês')}
          </span>
          <span className="cartao-info">
            {p.completo ? (
              <span className="selo">
                <Icone nome="feito" tamanho={14} />
                {pct > 100 ? `Concluído, ${pct}%` : 'Concluído'}
              </span>
            ) : (
              <span>{pct}%</span>
            )}
            {vezes && (
              <span>
                {vezes.feitas} de {vezes.alvo} dias
              </span>
            )}
            {sequencia.total > 0 && (
              <span className="chama">
                <Icone nome="chama" tamanho={14} />
                {formatarSequencia(sequencia.total, sequencia.unidade)}
              </span>
            )}
          </span>
        </span>
      </button>
      {habito.tipo === 'tempo' ? (
        cronometro ? (
          <button
            type="button"
            className="cartao-acao com-tempo"
            aria-label={rodando ? `Pausar ${habito.nome}` : `Continuar ${habito.nome}`}
            onClick={() => void alternarPausa(banco)}
          >
            <Icone nome={rodando ? 'pausar' : 'tocar'} tamanho={20} />
            <span>{relogio(correndo)}</span>
          </button>
        ) : (
          <button
            type="button"
            className="cartao-acao"
            aria-label={dia === hoje ? `Iniciar cronômetro de ${habito.nome}` : `Anotar tempo de ${habito.nome}`}
            onClick={() => (dia === hoje && !outroCronometro ? void iniciarCronometro(banco, habito.id) : aoAbrir())}
          >
            <Icone nome={dia === hoje ? 'tocar' : 'adicionar'} />
          </button>
        )
      ) : (
        <button type="button" className="cartao-acao" aria-label={`Registrar ${habito.nome}`} onClick={() => void somar()}>
          <Icone nome={p.completo ? 'feito' : 'adicionar'} />
        </button>
      )}
    </li>
  )
}
