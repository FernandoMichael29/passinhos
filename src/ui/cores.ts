import type { CSSProperties } from 'react'
import type { Cor } from '../dominio/tipos'

export const TEXTO = '#4A3B52'

/** `fundo` = cartão em andamento; `forte` = progresso e cartão concluído. Contraste coberto por teste. */
export const PALETA: Record<Cor, { nome: string; fundo: string; forte: string }> = {
  rosa: { nome: 'Rosa', fundo: '#FDE6EF', forte: '#F5AECB' },
  lilas: { nome: 'Lilás', fundo: '#EFE7FC', forte: '#C9B3F2' },
  azul: { nome: 'Azul', fundo: '#E3F1FD', forte: '#A3D0F5' },
  menta: { nome: 'Menta', fundo: '#E0F6EE', forte: '#97DDC3' },
  pessego: { nome: 'Pêssego', fundo: '#FEECDD', forte: '#FBC79A' },
  amarelo: { nome: 'Amarelo', fundo: '#FEF6D8', forte: '#F5DC82' },
  coral: { nome: 'Coral', fundo: '#FDE5E3', forte: '#F8AFA8' },
  lavanda: { nome: 'Lavanda', fundo: '#E8EAFC', forte: '#B3BBF3' },
}

export const varsDaCor = (cor: Cor): CSSProperties =>
  ({ '--fundo': PALETA[cor].fundo, '--forte': PALETA[cor].forte }) as CSSProperties
