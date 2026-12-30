import { useSyncExternalStore } from 'react'

const BASE = import.meta.env.BASE_URL
const ESPERA_MS = 4000

let ha = false
const ouvintes = new Set<() => void>()
function avisar() {
  ha = true
  ouvintes.forEach((f) => f())
}

export const useHaVersaoNova = (): boolean =>
  useSyncExternalStore(
    (f) => {
      ouvintes.add(f)
      return () => ouvintes.delete(f)
    },
    () => ha,
  )

export function registrarServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  let controlada = navigator.serviceWorker.controller !== null
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // A primeira instalação também passa por aqui; só é versão nova se já havia uma no comando.
    if (controlada) avisar()
    controlada = true
  })
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`${BASE}sw.js`, { scope: BASE })
      .then((r) => {
        if (r.waiting && r.active) avisar()
        r.addEventListener('updatefound', () => {
          const novo = r.installing
          const eraAtualizacao = r.active !== null
          novo?.addEventListener('statechange', () => {
            if (novo.state === 'installed' && eraAtualizacao) avisar()
          })
        })
        // No iPhone o app fica aberto por dias; procurar versão nova ao voltar para a frente.
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible' && navigator.onLine) r.update().catch(() => {})
        })
      })
      .catch(() => {})
  })
}

const mudar = (sw: ServiceWorker, pronto: () => boolean) =>
  new Promise<void>((ok) => {
    if (pronto()) return ok()
    sw.addEventListener('statechange', () => pronto() && ok())
    setTimeout(ok, ESPERA_MS)
  })

/**
 * Passa para a versão nova e recarrega sempre, mesmo quando:
 * - a versão nova já foi ativada sozinha (app aberto desde a primeira vez), ou
 * - ela não responde ao pedido, o que acontece no iPhone. Aí o registro é refeito pela rede.
 * Nada disso mexe no banco de dados.
 */
export async function atualizarApp(): Promise<void> {
  try {
    const r = await navigator.serviceWorker.getRegistration(BASE)
    if (r?.installing) {
      const novo = r.installing
      await mudar(novo, () => novo.state !== 'installing')
    }
    const parada = r?.waiting
    if (r && parada) {
      parada.postMessage({ type: 'SKIP_WAITING' })
      await mudar(parada, () => parada.state === 'activated')
      // Só refaz o registro com o site no ar, senão ela ficaria sem o app.
      if (r.waiting === parada && (await fetch(`${BASE}sw.js`, { cache: 'no-store' })).ok) await r.unregister()
    }
  } catch {
    // Sem rede ou sem resposta: recarregar ainda abre a versão que está no aparelho.
  }
  location.reload()
}

/** Pergunta ao site se há versão nova. O aviso aparece sozinho quando ela termina de baixar. */
export async function procurarVersao(): Promise<'nova' | 'atual' | 'erro'> {
  try {
    const r = await navigator.serviceWorker.getRegistration(BASE)
    if (!r) return 'erro'
    await r.update()
    return ha || r.installing || r.waiting ? 'nova' : 'atual'
  } catch {
    return 'erro'
  }
}
