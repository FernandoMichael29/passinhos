const TRACOS = {
  hoje: 'M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4v-5H9v5H5a1 1 0 0 1-1-1z',
  biblia: 'M6 4h11a1 1 0 0 1 1 1v15H7a2 2 0 0 1-2-2V5a1 1 0 0 1 1-1zM5 18a2 2 0 0 1 2-2h11M11.5 7v6M9.5 9h4',
  estudos: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 4v16M4 12h16M6.3 6.3l11.4 11.4M17.7 6.3 6.3 17.7',
  foco: 'M12 7a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM12 10.5V14l2.5 1.5M9.5 3h5',
  mais: 'M5.5 12h.01M12 12h.01M18.5 12h.01',
  adicionar: 'M12 5v14M5 12h14',
  feito: 'm5 12.5 4.5 4.5L19 7.5',
  tocar: 'M8 5.5v13l10.5-6.5z',
  pausar: 'M9 6v12M15 6v12',
  fechar: 'M6 6l12 12M18 6 6 18',
  adiante: 'm9 5 7 7-7 7',
  voltar: 'm15 5-7 7 7 7',
  subir: 'm6 15 6-6 6 6',
  descer: 'm6 9 6 6 6-6',
  editar: 'M5 19h3.5L19 8.5 15.5 5 5 15.5zM13.5 7l3.5 3.5',
  lixeira: 'M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12M10.5 10.5v5M13.5 10.5v5',
  sino: 'M12 4a5 5 0 0 0-5 5c0 5-2 6-2 7h14c0-1-2-2-2-7a5 5 0 0 0-5-5zM10 19a2 2 0 0 0 4 0',
  chama: 'M12 3c1 3.5 5.5 5.5 5.5 10.5a5.5 5.5 0 0 1-11 0c0-2 1-3.500 2-4.500.5 1.500 1.200 2 2 2C11 8.500 10.500 6 12 3z',
  estatisticas: 'M5 20V11M12 20V4M19 20v-6',
  metas: 'M6 21V4M6 5h11l-2.500 3.500L17 12H6',
  dias: 'M5 6h14v14H5zM5 10.500h14M9 3.500V7M15 3.500V7',
  ciclo: 'M12 3.500s6 6.500 6 10.500a6 6 0 0 1-12 0c0-4 6-10.500 6-10.500z',
  backup: 'M12 4v10M8 10.500l4 4 4-4M5 16v3a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3',
  ajustes: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5',
} as const

export type NomeIcone = keyof typeof TRACOS

export function Icone({ nome, tamanho = 24 }: { nome: NomeIcone; tamanho?: number }) {
  return (
    <svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={nome === 'mais' ? 3 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={TRACOS[nome]} />
    </svg>
  )
}
