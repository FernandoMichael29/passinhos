import { somarDias, type Dia } from '../dominio/datas'
import { agendadoEm } from '../dominio/habitos'
import type { Habito, RegraHabito } from '../dominio/tipos'

const BYDAY = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'] as const

const escapar = (t: string) =>
  t.replaceAll('\\', '\\\\').replaceAll(';', '\\;').replaceAll(',', '\\,').replace(/\r?\n/g, '\\n')

/** Linhas de no máximo 75 bytes, como pede a RFC 5545, sem cortar emoji no meio. */
export function dobrar(linha: string): string {
  const codificador = new TextEncoder()
  let saida = ''
  let bytes = 0
  for (const letra of linha) {
    const n = codificador.encode(letra).length
    if (bytes + n > 75) {
      saida += '\r\n '
      bytes = 1
    }
    saida += letra
    bytes += n
  }
  return saida
}

/** Uma regra por evento. Dias do mês viram eventos separados, para tratar meses curtos. */
function recorrencias(regra: RegraHabito): { rrule: string; soDiaDoMes?: number }[] {
  const f = regra.frequencia
  if (regra.periodoMeta !== 'dia') return [{ rrule: 'FREQ=DAILY' }]
  switch (f.tipo) {
    case 'todos':
    case 'vezesSemana':
    case 'vezesMes':
      return [{ rrule: 'FREQ=DAILY' }]
    case 'aCada':
      return [{ rrule: `FREQ=DAILY;INTERVAL=${f.intervalo}` }]
    case 'diasSemana':
      return [{ rrule: `FREQ=WEEKLY;WKST=MO;BYDAY=${[...f.dias].sort((a, b) => a - b).map((d) => BYDAY[d]).join(',')}` }]
    case 'diasMes':
      return [...f.dias].sort((a, b) => a - b).map((d) => {
        if (d <= 28) return { rrule: `FREQ=MONTHLY;BYMONTHDAY=${d}`, soDiaDoMes: d }
        if (d === 31) return { rrule: 'FREQ=MONTHLY;BYMONTHDAY=-1', soDiaDoMes: d }
        const dias = Array.from({ length: d - 27 }, (_, i) => 28 + i).join(',')
        return { rrule: `FREQ=MONTHLY;BYMONTHDAY=${dias};BYSETPOS=-1`, soDiaDoMes: d }
      })
  }
}

function primeiraData(habito: Habito, regra: RegraHabito, hoje: Dia, soDiaDoMes?: number): Dia | null {
  const alvo: RegraHabito =
    soDiaDoMes === undefined ? regra : { ...regra, frequencia: { tipo: 'diasMes', dias: [soDiaDoMes] } }
  let dia = hoje > habito.inicio ? hoje : habito.inicio
  for (let i = 0; i < 400; i++, dia = somarDias(dia, 1)) if (agendadoEm(habito, alvo, dia)) return dia
  return null
}

/**
 * Evento recorrente com alerta na hora. O horário é "flutuante" (sem fuso):
 * 8h continua sendo 8h se ela viajar. Devolve null se não há data futura.
 */
export function gerarIcs(habito: Habito, regra: RegraHabito, hoje: Dia, agora: Date = new Date()): string | null {
  if (!habito.lembrete) return null
  const { hora, uid, sequencia } = habito.lembrete
  const horario = `${hora.replace(':', '')}00`
  const carimbo = agora.toISOString().replace(/[-:]|\.\d{3}/g, '')
  const titulo = escapar(`${habito.emoji} ${habito.nome}`.trim())
  const eventos: string[] = []
  recorrencias(regra).forEach(({ rrule, soDiaDoMes }, i) => {
    const inicio = primeiraData(habito, regra, hoje, soDiaDoMes)
    if (!inicio) return
    const ate = habito.fim ? `;UNTIL=${habito.fim.replaceAll('-', '')}T235959` : ''
    eventos.push(
      'BEGIN:VEVENT',
      `UID:${uid}-${i}@passinhos`,
      `SEQUENCE:${sequencia}`,
      `DTSTAMP:${carimbo}`,
      `DTSTART:${inicio.replaceAll('-', '')}T${horario}`,
      'DURATION:PT15M',
      `RRULE:${rrule}${ate}`,
      `SUMMARY:${titulo}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${titulo}`,
      'TRIGGER:PT0S',
      'END:VALARM',
      'END:VEVENT',
    )
  })
  if (eventos.length === 0) return null
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Passinhos//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', ...eventos, 'END:VCALENDAR', '']
    .map(dobrar)
    .join('\r\n')
}
