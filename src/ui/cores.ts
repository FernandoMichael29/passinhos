import type { CSSProperties } from 'react'
import type { Cor } from '../dominio/tipos'

export const TEXTO = '#2F3B2D'

/** `fundo` = cartão em andamento; `forte` = progresso e cartão concluído. Contraste coberto por teste. */
export const PALETA: Record<Cor, { nome: string; fundo: string; forte: string }> = {
  rosa: { nome: 'Rosa', fundo: '#F3E1DC', forte: '#DDB1A6' },
  lilas: { nome: 'Lilás', fundo: '#E9E3EC', forte: '#C3B4CC' },
  azul: { nome: 'Azul', fundo: '#DFE9EA', forte: '#A6BFC5' },
  menta: { nome: 'Verde', fundo: '#DCE2C9', forte: '#9DB394' },
  pessego: { nome: 'Pêssego', fundo: '#F6E6D6', forte: '#E6BE98' },
  amarelo: { nome: 'Amarelo', fundo: '#F4ECCF', forte: '#DFCB8C' },
  coral: { nome: 'Coral', fundo: '#F4DDD3', forte: '#DDA58F' },
  lavanda: { nome: 'Lavanda', fundo: '#E3E6EE', forte: '#AFB8CF' },
}

export const varsDaCor = (cor: Cor): CSSProperties =>
  ({ '--fundo': PALETA[cor].fundo, '--forte': PALETA[cor].forte }) as CSSProperties
