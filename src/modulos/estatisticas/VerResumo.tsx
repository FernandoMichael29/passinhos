import { useLiveQuery } from 'dexie-react-hooks'
import { banco } from '../../banco/banco'
import { diaLocal, mesEAno, nomeDoMes, type Dia } from '../../dominio/datas'
import { formatarNumero, formatarTempo } from '../../dominio/formato'
import { totaisPorDia } from '../../dominio/habitos'
import { montarResumo, resumoVazio, type Periodo } from '../../dominio/resumo'
import { Slides, type Slide } from '../../ui/Slides'

export async function lerFontes() {
  const [habitos, regras, registros, leituras, estudos, foco, metas, materias] = await Promise.all([
    banco.habitos.orderBy('ordem').toArray(),
    banco.regrasHabito.toArray(),
    banco.registros.toArray(),
    banco.leiturasBiblia.toArray(),
    banco.sessoesEstudo.toArray(),
    banco.sessoesFoco.toArray(),
    banco.metas.toArray(),
    banco.materias.toArray(),
  ])
  return {
    itens: habitos.map((habito) => ({
      habito,
      regras: regras.filter((r) => r.habitoId === habito.id),
      totais: totaisPorDia(registros, habito.id),
    })),
    leituras,
    estudos,
    foco,
    metas: metas.flatMap((m) => (m.concluidaEm === null ? [] : [diaLocal(new Date(m.concluidaEm))])),
    nomes: new Map(habitos.map((h) => [h.id, `${h.emoji} ${h.nome}`])),
    materias: new Map(materias.map((m) => [m.id, m.nome])),
  }
}

const conta = (n: number, um: string, varios: string) => `${formatarNumero(n)} ${n === 1 ? um : varios}`

export function VerResumo({ tipo, de, ate, hoje, aoFechar }: Periodo & { hoje: Dia; aoFechar: () => void }) {
  const f = useLiveQuery(lerFontes)
  if (!f) return null
  const r = montarResumo(f, de, ate, hoje)
  const periodo = tipo === 'mes' ? nomeDoMes(de) : de.slice(0, 4)
  const slides: Slide[] = [
    {
      id: 'inicio',
      emoji: '🌲',
      antes: tipo === 'mes' ? 'Seu mês em' : 'Sua retrospectiva de',
      valor: periodo,
      depois: resumoVazio(r)
        ? 'Ainda não há nada anotado neste período.'
        : ate >= hoje
          ? 'Até aqui, foi assim. Deslize para ver.'
          : 'Deslize para ver como foi.',
    },
  ]
  if (r.diasAtivos) {
    slides.push({
      id: 'ativos',
      emoji: '🌿',
      antes: 'Você cuidou dos seus hábitos em',
      valor: conta(r.diasAtivos, 'dia', 'dias'),
      depois: r.taxa === null ? '' : `e cumpriu ${r.taxa}% do que estava previsto.`,
    })
  }
  if (r.diasPerfeitos) {
    slides.push({
      id: 'perfeitos',
      emoji: '✨',
      antes: 'Dias com tudo em 100%',
      valor: String(r.diasPerfeitos),
      depois: `A maior sequência teve ${conta(r.recorde, 'dia', 'dias')}.`,
    })
  }
  if (r.melhorHabito) {
    slides.push({
      id: 'melhor',
      emoji: '🏅',
      antes: 'Seu hábito mais constante',
      valor: f.nomes.get(r.melhorHabito.id) ?? '',
      depois: `com ${r.melhorHabito.taxa}% cumprido.`,
    })
  }
  if (r.versiculos) {
    slides.push({
      id: 'biblia',
      emoji: '📖',
      antes: 'Na Bíblia, você avançou',
      valor: conta(r.versiculos, 'versículo', 'versículos'),
      depois: r.livros.length ? `e terminou ${new Intl.ListFormat('pt-BR').format(r.livros)}.` : 'Cada trecho conta.',
    })
  }
  if (r.estudos) {
    slides.push({ id: 'estudos', emoji: '🎡', antes: 'Na roleta de estudos', valor: conta(r.estudos, 'tema', 'temas'), depois: 'com pesquisa e apresentação.' })
  }
  if (r.foco) {
    slides.push({
      id: 'foco',
      emoji: '⏳',
      antes: 'Tempo de foco',
      valor: formatarTempo(r.foco < 60 ? r.foco : Math.floor(r.foco / 60) * 60),
      depois: r.materia ? `A matéria com mais tempo foi ${f.materias.get(r.materia)}.` : '',
    })
  }
  if (r.metas) slides.push({ id: 'metas', emoji: '🎯', antes: 'Metas alcançadas', valor: String(r.metas), depois: 'Parabéns por chegar lá!' })
  if (slides.length > 1) slides.push({ id: 'fim', emoji: '💚', antes: '', valor: 'Um dia de cada vez', depois: 'Que venha o próximo passo.' })
  return <Slides titulo={tipo === 'mes' ? `Resumo de ${mesEAno(de)}` : `Retrospectiva de ${periodo}`} slides={slides} aoFechar={aoFechar} />
}
