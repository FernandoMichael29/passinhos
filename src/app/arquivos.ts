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

const LADO_MAXIMO = 1000

/** Foto reduzida em JPEG, como data URL, para caber no banco e no backup. */
export async function comprimirFoto(arquivo: File): Promise<string> {
  const url = URL.createObjectURL(arquivo)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const escala = Math.min(1, LADO_MAXIMO / Math.max(img.naturalWidth, img.naturalHeight))
    const tela = document.createElement('canvas')
    tela.width = Math.round(img.naturalWidth * escala)
    tela.height = Math.round(img.naturalHeight * escala)
    const c = tela.getContext('2d')!
    // JPEG não tem transparência; sem isto o fundo ficaria preto.
    c.fillStyle = '#fff'
    c.fillRect(0, 0, tela.width, tela.height)
    c.drawImage(img, 0, 0, tela.width, tela.height)
    return tela.toDataURL('image/jpeg', 0.75)
  } finally {
    URL.revokeObjectURL(url)
  }
}
