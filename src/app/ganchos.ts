import { useEffect, useState, useSyncExternalStore } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { banco } from '../banco/banco'
import { diaLocal, type Dia } from '../dominio/datas'

/** Dia de hoje; vira sozinho à meia-noite e quando o app volta para a frente. */
export function useHoje(): Dia {
  const [hoje, setHoje] = useState(() => diaLocal())
  useEffect(() => {
    const conferir = () => setHoje(diaLocal())
    const t = setInterval(conferir, 15_000)
    document.addEventListener('visibilitychange', conferir)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', conferir)
    }
  }, [])
  return hoje
}

/** Instante atual, atualizado a cada segundo enquanto `ativo`. Serve só para desenhar o relógio. */
export function useAgora(ativo: boolean): number {
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => {
    const conferir = () => setAgora(Date.now())
    conferir()
    if (!ativo) return
    const t = setInterval(conferir, 1000)
    document.addEventListener('visibilitychange', conferir)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', conferir)
    }
  }, [ativo])
  return agora
}

const ouvirRota = (f: () => void) => {
  window.addEventListener('hashchange', f)
  return () => window.removeEventListener('hashchange', f)
}

export const useRota = (): string =>
  useSyncExternalStore(ouvirRota, () => location.hash.replace(/^#\/?/, '') || 'hoje')

export function useDados() {
  return useLiveQuery(async () => {
    const [categorias, habitos, regras, registros, cronometro] = await Promise.all([
      banco.categorias.orderBy('ordem').toArray(),
      banco.habitos.orderBy('ordem').toArray(),
      banco.regrasHabito.toArray(),
      banco.registros.toArray(),
      banco.cronometroAtivo.get('ativo'),
    ])
    return { categorias, habitos, regras, registros, cronometro }
  })
}

/** Valor guardado em ajustes. `undefined` enquanto carrega, `null` se não existe. */
export function useAjuste<T extends string | number | boolean>(chave: string): T | null | undefined {
  return useLiveQuery(async () => ((await banco.ajustes.get(chave))?.valor ?? null) as T | null, [chave])
}

export const guardarAjuste = (chave: string, valor: string | number | boolean | null) => banco.ajustes.put({ chave, valor })

export type Dados = NonNullable<ReturnType<typeof useDados>>

/** Aberto pela Tela de Início? */
export const instalado = (): boolean =>
  matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
