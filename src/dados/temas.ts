import type { CategoriaEstudo, Tema } from '../dominio/estudos'
import biblia from './temas/biblia.json'
import curiosidades from './temas/curiosidades.json'
import design from './temas/design.json'
import eua from './temas/eua.json'
import ingles from './temas/ingles.json'
import politica from './temas/politica.json'

const ARQUIVOS: Record<CategoriaEstudo, { id: string; titulo: string; detalhe: string }[]> = { design, politica, biblia, eua, curiosidades, ingles }

/** 100 temas por categoria. Os ids não podem mudar: ligam o tema ao que ela já estudou. */
export const TEMAS: readonly Tema[] = Object.entries(ARQUIVOS).flatMap(([categoria, lista]) =>
  lista.map((t) => ({ ...t, categoria: categoria as CategoriaEstudo, oculto: false })),
)
