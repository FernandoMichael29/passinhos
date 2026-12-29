/** Baixa pelo link clássico. */
export function baixar(arquivo: File): void {
  const url = URL.createObjectURL(arquivo)
  const a = document.createElement('a')
  a.href = url
  a.download = arquivo.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/** Abre a folha de compartilhamento do iPhone; onde ela não aceita o arquivo, baixa. `false` = a pessoa cancelou. */
export async function entregar(arquivo: File): Promise<boolean> {
  if (navigator.canShare?.({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo] })
      return true
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return false
    }
  }
  baixar(arquivo)
  return true
}
